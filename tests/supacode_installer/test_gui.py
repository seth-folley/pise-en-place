"""Opt-in macOS GUI proof: use real launchd, AppKit, signing and disposable apps only."""
import json
import os
import shutil
import signal
import subprocess
import sys
import tempfile
import time
import unittest
import uuid
from pathlib import Path
from unittest.mock import patch

from supacode_installer import files
from supacode_installer.cli import main
from supacode_installer.files import BUNDLE_ID, PRODUCT, private_dir, read_json, write_json
from supacode_installer.handoff import Handoff, label
from supacode_installer.macos import MacOS
from test_installer import FixtureUpstream, app

RUNTIME_HOOKS = '''

class FixtureMacOS(MacOS):
    quit_timeout = 2

    def running(self, path):
        if (path.parent / 'helper-mode').read_text() == 'fail-ready':
            raise Failure('running_state_unavailable', 'injected pre-readiness failure')
        return super().running(path)

    def quit(self, path, instances):
        mode = (path.parent / 'helper-mode').read_text()
        if mode == 'wait-for-terminal':
            deadline = time.monotonic() + 15
            while not (path.parent / 'terminal-gone').exists() and time.monotonic() < deadline:
                time.sleep(0.1)
            if not (path.parent / 'terminal-gone').exists():
                raise Failure('test_timeout', 'Invoking terminal was not killed')
        super().quit(path, instances)
        if mode == 'reopen':
            super().open(path)

    def open(self, path):
        if (path.parent / 'helper-mode').read_text() == 'fail-launch':
            raise Failure('launch_failed', 'injected launch failure')
        super().open(path)

MacOS = FixtureMacOS
'''

ROLLBACK_HOOK = '''

_write_json = write_json

def write_json(path, data):
    if path.name == 'receipt.json' and data['tag'] == 'v1.2.4':
        marker = __import__('pathlib').Path(data['destination']).parent / 'helper-mode'
        if marker.read_text() == 'fail-receipt':
            raise OSError('injected receipt write failure after exchange')
    return _write_json(path, data)
'''


def fixture_install(state, cache, apps, identifier, stage, restart=False, terminal=False):
    assert apps.parent == state.parent == cache.parent
    assert apps.parent.name.startswith('supacode-install-gui-') and apps.parent.is_relative_to(Path('/private/tmp'))
    assert identifier.startswith('org.piseenplace.fixture.')
    original = Handoff.copy_runtime

    def copy_runtime(self, job):
        original(self, job)
        package = job / 'supacode_installer'
        file = package / 'files.py'
        file.write_text(file.read_text().replace(repr(BUNDLE_ID), repr(identifier)))
        for name, extra in [('macos.py', RUNTIME_HOOKS), ('install.py', ROLLBACK_HOOK)]:
            with (package / name).open('a') as stream:
                stream.write(extra)

    with patch.object(Handoff, 'copy_runtime', copy_runtime), patch.object(files, 'BUNDLE_ID', identifier), \
            patch.dict(os.environ, {'XDG_CONFIG_HOME': str(state.parent / 'xdg')}):
        status = main(['--json', 'install', stage] + (['--relaunch'] if restart else []), paths=(state, cache, apps))
    if terminal and status == 0:
        time.sleep(60)  # The test kills this synthetic invoking terminal's process group.
    return status


def read_marker(path):
    try:
        return path.read_text()
    except FileNotFoundError:
        return None


def wait_for(fn, timeout=25):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        result = fn()
        if result:
            return result
        time.sleep(0.1)
    raise AssertionError('Timed out waiting for disposable GUI fixture')


@unittest.skipUnless(os.getenv('SUPACODE_INSTALL_GUI_TESTS') == '1', 'opt in to disposable GUI tests')
class GuiIntegration(unittest.TestCase):
    def test_handoff_lifecycle(self):
        self.tmp = tempfile.TemporaryDirectory(prefix='supacode-install-gui-', dir='/private/tmp')
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.state = private_dir(self.root / 'state')
        self.apps = private_dir(self.root / 'Applications')
        self.other = private_dir(self.root / 'Other Applications')
        self.cache = self.root / 'cache'
        self.system = MacOS()
        self.identifier = 'org.piseenplace.fixture.' + uuid.uuid4().hex
        self.dest = self.apps / PRODUCT
        self.other_app = self.other / PRODUCT
        self.addCleanup(self.stop_fixtures)
        binary = self.root / 'fixture'
        subprocess.run(['/usr/bin/swiftc', str(Path(__file__).with_name('FixtureApp.swift')), '-o', str(binary)], check=True)
        self.fixture_app(self.other_app, binary, '1.2.1')

        class SignedUpstream(FixtureUpstream):
            def build(inner, release):
                target = self.cache / release['tag']
                product = target / PRODUCT
                self.fixture_app(product, binary, release['tag'][1:])
                return target, product

        upstream = SignedUpstream('someone/supacode')
        # Prepared and handed-off fork stages must not reread the current source config.
        config_dir = private_dir(self.root / 'xdg' / 'supacode-install')
        write_json(config_dir / 'config.json', {'repo': 'supabitapp/supacode'})
        with patch.object(files, 'BUNDLE_ID', self.identifier):
            from supacode_installer.release import Stages
            stages = Stages(self.state, self.dest, self.system, upstream)
            before = stages.prepare(upstream.resolve())[0]['stage_id']
            upstream.tag = 'v1.2.4'
            after = stages.prepare(upstream.resolve())[0]['stage_id']
        self.assertEqual(self.invoke(before)['status'], 'installed')
        self.system.open(self.dest)
        self.system.open(self.other_app)
        self.assertEqual(wait_for(lambda: read_marker(self.other / 'launched')), '1.2.1')
        initial = self.system.running(self.dest)
        other = self.system.running(self.other_app)
        self.assertTrue(initial and other)
        self.assertEqual(self.invoke(after)['status'], 'app_running')

        self.mode(helper='fail-ready')
        startup = self.invoke(after, restart=True)
        self.assertEqual(startup['status'], 'helper_start_failed', startup)
        self.assertEqual(read_json(Path(startup['result_file']))['status'], 'helper_start_failed')
        self.assertEqual(self.system.running(self.dest), initial)
        self.assertFalse((self.apps / 'quit-requested').exists())

        self.mode(app='cancel')
        result = self.result(self.invoke(after, restart=True))
        # Cocoa can report that the request was sent even if the delegate cancels it.
        self.assertIn(result['status'], ('quit_refused', 'quit_timeout'), result)
        self.assertEqual((self.apps / 'quit-requested').read_text(), 'cancel')
        self.assertEqual(self.system.running(self.dest), initial)
        self.assertEqual((self.apps / 'launched').read_text(), '1.2.3')

        self.mode(helper='reopen')
        result = self.result(self.invoke(after, restart=True))
        self.assertEqual(result['status'], 'app_running', result)
        self.assertEqual((self.apps / 'launched').read_text(), '1.2.3')
        self.assertNotEqual(self.system.running(self.dest), initial)

        self.mode(helper='fail-receipt')
        result = self.result(self.invoke(after, restart=True))
        self.assertEqual(result['status'], 'replacement_failed', result)
        self.assertTrue(result['previous_reopened'], result)
        self.assertEqual(read_json(self.state / 'receipt.json')['tag'], 'v1.2.3')
        self.assertEqual((self.apps / 'launched').read_text(), '1.2.3')

        self.mode(helper='wait-for-terminal')
        p = subprocess.Popen(self.args(after, restart=True, terminal=True), start_new_session=True,
                             stdout=subprocess.PIPE, text=True)
        try:
            line = p.stdout.readline()
            ack = json.loads(line)
            self.assertEqual(ack['status'], 'handoff_accepted', ack)
            self.assertFalse(Path(ack['result_file']).exists())
            self.assertEqual(self.invoke(after)['status'], 'busy')
            os.killpg(p.pid, signal.SIGHUP)
            self.assertEqual(p.wait(timeout=5), -signal.SIGHUP)
            (self.apps / 'terminal-gone').touch()
            result = self.result(ack)
            self.assertEqual(result['status'], 'installed')
            self.assertEqual(result['repo'], upstream.repo)
        finally:
            if p.poll() is None:
                p.kill()
                p.wait()
            p.stdout.close()
        wait_for(lambda: read_marker(self.apps / 'launched') == '1.2.4')
        self.assertEqual(self.system.running(self.other_app), other)
        self.assertFalse((self.other / 'quit-requested').exists())

        self.mode(helper='fail-launch')
        result = self.result(self.invoke(before, restart=True))
        self.assertEqual(result['status'], 'launch_failed', result)
        self.assertTrue(result['installed'])
        self.assertEqual(read_json(self.state / 'receipt.json')['tag'], 'v1.2.3')
        self.assertTrue(Path(result['backup_path']).is_dir())
        self.assertFalse(self.system.running(self.dest))
        self.assertEqual(self.system.running(self.other_app), other)

        # terminateLater deliberately never replies, so test this last.
        self.mode(app='hold')
        self.system.open(self.dest)
        held = self.system.running(self.dest)
        result = self.result(self.invoke(after, restart=True))
        self.assertEqual(result['status'], 'quit_timeout', result)
        self.assertEqual((self.apps / 'quit-requested').read_text(), 'hold')
        self.assertEqual(self.system.running(self.dest), held)
        self.assertEqual(read_json(self.state / 'receipt.json')['tag'], 'v1.2.3')

    def mode(self, app='accept', helper='normal'):
        (self.apps / 'mode').write_text(app)
        (self.apps / 'helper-mode').write_text(helper)

    def fixture_app(self, path, executable, version):
        app(path, version, identifier=self.identifier)
        shutil.copyfile(executable, path / 'Contents/MacOS/supacode')
        (path / 'Contents/link').unlink()  # The signed fixture does not need bundle symlinks.
        entitlements = self.root / 'entitlements.plist'
        import plistlib
        entitlements.write_bytes(plistlib.dumps({files.DEBUG_ENTITLEMENT: True}))
        subprocess.run(['/usr/bin/codesign', '--force', '--sign', '-', '--entitlements', str(entitlements), str(path)], check=True)

    def args(self, stage, *, restart=False, terminal=False):
        return ['/usr/bin/python3', '-B', __file__, str(self.state), str(self.cache), str(self.apps), self.identifier,
                stage, str(int(restart)), str(int(terminal))]

    def invoke(self, stage, *, restart=False):
        p = subprocess.run(self.args(stage, restart=restart), capture_output=True, text=True, timeout=30)
        try:
            return json.loads(p.stdout)
        except ValueError:
            self.fail(f'No result from isolated CLI: {p.stdout}\n{p.stderr}')

    def job_exists(self, token):
        return subprocess.run(['/bin/launchctl', 'print', self.system.service(label(token))],
                              stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL).returncode == 0

    def result(self, ack):
        self.assertEqual(ack['status'], 'handoff_accepted', ack)
        path = Path(ack['result_file'])
        try:
            result = wait_for(lambda: read_json(path))
            wait_for(lambda: not self.job_exists(path.parent.name))
        except AssertionError as exc:
            self.fail(f'{exc}: {Path(ack["log_file"]).read_text()}')
        return result

    def stop_fixtures(self):
        for job in (self.state / 'handoffs').glob('*'):
            self.system.bootout(label(job.name))
        for path in [self.dest, self.other_app]:
            for instance in self.system.running(path):
                # Emergency cleanup only for a PID AppKit verified at our exact disposable URL.
                try:
                    os.kill(int(instance.split(':')[0]), signal.SIGTERM)
                except ProcessLookupError:
                    pass


if __name__ == '__main__':
    state, cache, apps, identifier, stage, restart, terminal = sys.argv[1:]
    sys.exit(fixture_install(Path(state), Path(cache), Path(apps), identifier, stage, restart == '1', terminal == '1'))
