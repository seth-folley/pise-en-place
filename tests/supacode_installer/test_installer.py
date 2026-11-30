"""Deterministic offline fixtures; never use the real application or its state."""
import contextlib
import io
import json
import os
import plistlib
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from supacode_installer import install
from supacode_installer.cli import main
from supacode_installer.files import BUNDLE_ID, PRODUCT, Failure, lock, private_dir, read_json, write_json
from supacode_installer.macos import MacOS
from supacode_installer.release import DEFAULT_REPO, Upstream, notes


def app(path, version='1.2.3', identifier=BUNDLE_ID):
    bin_dir = path / 'Contents/MacOS'
    bin_dir.mkdir(parents=True)
    (bin_dir.parent / 'Info.plist').write_bytes(plistlib.dumps(dict(
        CFBundleIdentifier=identifier, CFBundleExecutable='supacode', CFBundlePackageType='APPL',
        CFBundleShortVersionString=version)))
    executable = bin_dir / 'supacode'
    executable.write_text('#!/bin/sh\nexit 0\n')
    executable.chmod(0o755)
    (bin_dir.parent / 'link').symlink_to('Info.plist')


class System(MacOS):
    instances = ()
    allow_write = True

    def verify_debug_signature(self, path):
        pass

    def running(self, path):
        return list(self.instances)

    def accessible(self, path):
        return self.allow_write

    def bootstrap(self, plist):
        raise Failure('helper_start_failed', 'fixture refuses startup')

    def bootout(self, label):
        pass


class FixtureUpstream:
    def __init__(self, repo=DEFAULT_REPO):
        self.repo = repo
        self.tag = 'v1.2.3'
        self.builds = 0
        self.online = True

    def resolve(self):
        if not self.online:
            raise Failure('release_unavailable', 'fixture is offline')
        return dict(repo=self.repo, tag=self.tag, commit='c'*40, tag_object='a'*40,
                    notes_url=notes(self.tag, self.repo))

    def build(self, release):
        self.builds += 1
        work = self.cache / f'build-{self.builds}'
        product = work / PRODUCT
        app(product, release['tag'][1:])
        return work, product

    def clean(self, work):
        shutil.rmtree(work)


class HelpTests(unittest.TestCase):
    def invoke(self, *args, exit_code=0):
        out = io.StringIO()
        with contextlib.redirect_stdout(out), patch('supacode_installer.cli.private_dir') as storage, \
                patch('supacode_installer.cli.dispatch') as dispatch:
            self.assertEqual(main(list(args)), exit_code)
            storage.assert_not_called()
            dispatch.assert_not_called()
        return out.getvalue().rstrip()

    def test_help_aliases_and_json_report_the_same_help_without_accessing_state(self):
        help_text = self.invoke('-h')
        self.assertEqual(self.invoke('--help'), help_text)
        self.assertEqual(json.loads(self.invoke('--json', '--help')), {'status': 'help', 'usage': help_text})
        for text in ('/Applications/supacode.app', 'Uses the network', 'offline',
                     '(no subcommand)', 'not install success', 'not a dry run', 'interactive consent'):
            self.assertIn(text, help_text)

    def test_subcommand_help_aliases_and_json(self):
        for command, detail in [('check', 'Requires network access'), ('prepare', 'Prints the stage ID'),
                                ('install', '<stage-id> [--relaunch]')]:
            with self.subTest(command=command):
                help_text = self.invoke(command, '-h')
                self.assertTrue(help_text.startswith(f'Usage: supacode-install [--json] {command}'))
                self.assertIn(detail, help_text)
                self.assertEqual(self.invoke(command, '--help'), help_text)
                self.assertEqual(json.loads(self.invoke(command, '--help', '--json')),
                                 {'status': 'help', 'usage': help_text})

    def test_install_help_takes_precedence_and_unknown_command_remains_an_error(self):
        self.assertEqual(self.invoke('install', 'a' * 32, '--relaunch', '--help'),
                         self.invoke('install', '--help'))
        self.assertEqual(json.loads(self.invoke('unknown', '--help', '--json', exit_code=2))['status'],
                         'usage_error')


class InstallerTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(prefix='supacode-install-tests-')
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name).resolve()
        self.apps = self.root / 'Applications'
        self.apps.mkdir()
        self.dest = self.apps / PRODUCT
        self.state = self.root / 'state'
        self.cache = self.root / 'cache'
        self.xdg = self.root / 'xdg'
        self.config = self.xdg / 'supacode-install' / 'config.json'
        self.config.parent.mkdir(parents=True)
        config_env = patch.dict(os.environ, {'XDG_CONFIG_HOME': str(self.xdg)})
        config_env.start()
        self.addCleanup(config_env.stop)
        self.upstream = FixtureUpstream()
        self.upstream.cache = self.cache
        self.sources = {DEFAULT_REPO: self.upstream}
        self.system = System()

    def upstream_for(self, cache, state, repo):
        return self.sources[repo]

    def cli(self, *args):
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            code = main([*args, '--json'], paths=(self.state, self.cache, self.apps), system=self.system,
                        upstream_factory=self.upstream_for)
        return code, json.loads(out.getvalue())  # Reject extra output or multiple results.

    def prepare(self):
        code, result = self.cli('prepare')
        self.assertEqual(code, 0, result)
        return result['stage_id']

    def test_offline_old_stage_reuse_and_noop(self):
        self.assertEqual(self.cli('check')[1]['installed']['status'], 'absent')
        stage_id = self.prepare()
        self.assertEqual(self.prepare(), stage_id)
        self.assertEqual(self.upstream.builds, 1)
        self.upstream.tag = 'v1.2.4'
        self.assertNotEqual(stage_id, self.prepare())
        shutil.rmtree(self.cache)
        self.upstream.online = False
        self.assertEqual(self.cli('check')[1]['status'], 'release_unavailable')
        self.assertEqual(self.cli('install', stage_id)[1]['tag'], 'v1.2.3')
        self.assertEqual(self.cli('install', stage_id)[1]['status'], 'up_to_date')
        self.upstream.online, self.upstream.tag = True, 'v1.2.3'
        self.assertEqual(self.cli('check')[1]['status'], 'up_to_date')
        self.assertEqual(self.cli()[1]['status'], 'up_to_date')
        self.assertEqual(self.upstream.builds, 2)
        shutil.rmtree(self.dest)
        self.assertEqual(self.cli('check')[1]['installed']['status'], 'absent')
        app(self.dest, '1.2.2')
        self.assertEqual(self.cli('check')[1]['installed']['status'], 'unmanaged')

    def test_config_selects_fork_but_offline_install_uses_the_stage_source(self):
        upstream_stage = self.prepare()
        fork = 'someone/supacode'
        self.sources[fork] = FixtureUpstream(fork)
        self.sources[fork].cache = self.cache
        config = self.config
        write_json(config, {'repo': 'Someone/Supacode'})
        check = self.cli('check')[1]
        self.assertEqual(check['repo'], fork)
        self.assertEqual(check['notes_url'], notes('v1.2.3', fork))
        fork_stage = self.prepare()
        self.assertNotEqual(upstream_stage, fork_stage)
        self.assertEqual(self.prepare(), fork_stage)

        config.write_text('invalid now')
        self.assertEqual(self.cli('check')[1]['status'], 'invalid_config')
        self.assertEqual(self.cli('prepare')[1]['status'], 'invalid_config')
        self.assertEqual(self.cli('install', fork_stage)[1]['repo'], fork)
        self.assertEqual(read_json(self.state / 'receipt.json')['repo'], fork)

        config.unlink()
        check = self.cli('check')[1]
        self.assertEqual(check['status'], 'update_available')  # Same tag and commit, different repo.
        self.assertEqual(check['repo'], DEFAULT_REPO)
        self.assertEqual(check['installed']['repo'], fork)
        with patch('sys.stdin', autospec=True) as stdin, patch('sys.stderr', autospec=True) as stderr:
            stdin.isatty.return_value = stderr.isatty.return_value = True
            for args in [('install', upstream_stage), ('install', upstream_stage, '--relaunch'), ()]:
                result = self.cli(*args)[1]
                self.assertEqual(result['status'], 'source_switch_required')
                self.assertEqual(result['installed_repo'], fork)
                self.assertEqual(result['repo'], DEFAULT_REPO)
            stdin.readline.assert_not_called()
        self.assertEqual(read_json(self.state / 'receipt.json')['repo'], fork)

        tty = io.StringIO('yes\n')
        with patch.object(tty, 'isatty', return_value=True), patch('sys.stdin', tty), \
                patch('sys.stderr.isatty', return_value=True), contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(main(['install', upstream_stage], paths=(self.state, self.cache, self.apps),
                                  system=self.system, upstream_factory=self.upstream_for), 0)
        self.assertEqual(self.cli('check')[1]['status'], 'up_to_date')
        self.assertEqual(read_json(self.state / 'receipt.json')['repo'], DEFAULT_REPO)

    def test_config_location_defaults_to_dot_config_if_xdg_is_empty_or_relative(self):
        home_config = self.root / '.config' / 'supacode-install' / 'config.json'
        home_config.parent.mkdir(parents=True)
        write_json(home_config, {'repo': DEFAULT_REPO})
        self.config.write_text('invalid XDG config')
        for override in ('', 'relative'):
            with self.subTest(override=override), patch.dict(os.environ, {'HOME': str(self.root),
                                                                         'XDG_CONFIG_HOME': override}):
                self.assertEqual(self.cli('check')[1]['repo'], DEFAULT_REPO)
                home_config.write_text('invalid default config')
                error = self.cli('check')[1]
                self.assertEqual(error['status'], 'invalid_config')
                self.assertIn(str(home_config), error['error'])
                write_json(home_config, {'repo': DEFAULT_REPO})

    def test_legacy_fallback_warns_on_stderr_without_migrating_and_primary_takes_precedence(self):
        old = private_dir(self.state) / 'config.json'
        repo = 'someone/supacode'
        self.sources[repo] = FixtureUpstream(repo)
        write_json(old, {'repo': repo})
        before = old.read_bytes()
        err = io.StringIO()
        with contextlib.redirect_stderr(err):
            self.assertEqual(self.cli('check')[1]['repo'], repo)
        self.assertIn('Using legacy config', err.getvalue())
        self.assertIn(str(old), err.getvalue())
        self.assertIn(str(self.config), err.getvalue())
        self.assertFalse(self.config.exists())
        self.assertEqual(old.read_bytes(), before)

        write_json(self.config, {'repo': DEFAULT_REPO})
        err = io.StringIO()
        with contextlib.redirect_stderr(err):
            self.assertEqual(self.cli('check')[1]['repo'], DEFAULT_REPO)
        self.assertEqual(err.getvalue(), '')
        self.assertEqual(old.read_bytes(), before)

        self.config.write_text('not JSON')
        error = self.cli('check')[1]
        self.assertEqual(error['status'], 'invalid_config')
        self.assertIn(str(self.config), error['error'])
        self.assertEqual(old.read_bytes(), before)

    def test_invalid_config_cannot_select_a_path_or_extra_setting(self):
        config = self.config
        for value in ({}, {'repo': None}, {'repo': 'https://github.com/someone/supacode'}, {'repo': 'someone/..'},
                      {'repo': '../supacode'}, {'repo': 'someone/supacode', 'branch': 'main'}):
            with self.subTest(value=value):
                write_json(config, value)
                self.assertEqual(self.cli('check')[1]['status'], 'invalid_config')
        config.unlink()
        config.symlink_to(self.root / 'elsewhere.json')
        self.assertEqual(self.cli('prepare')[1]['status'], 'invalid_config')

    def test_legacy_stage_and_receipt_are_attributed_to_upstream(self):
        stage = self.prepare()
        manifest = self.state / 'stages' / stage / 'stage.json'
        legacy = read_json(manifest)
        legacy.pop('repo')
        legacy['schema'] = 1
        write_json(manifest, legacy)
        self.assertEqual(self.prepare(), stage)
        self.assertEqual(self.cli('install', stage)[1]['status'], 'installed')
        receipt = self.state / 'receipt.json'
        legacy_receipt = read_json(receipt)
        legacy_receipt.pop('repo')
        write_json(receipt, legacy_receipt)
        result = self.cli('check')[1]
        self.assertEqual(result['status'], 'up_to_date')
        self.assertEqual(result['installed']['repo'], DEFAULT_REPO)

    def test_unsafe_and_unmanaged_destinations_never_prompt_in_json(self):
        stage = self.prepare()
        with patch('sys.stdin', autospec=True) as stdin, patch('sys.stderr', autospec=True) as stderr:
            stdin.isatty.return_value = stderr.isatty.return_value = True
            app(self.dest)
            self.assertEqual(self.cli('install', stage, '--relaunch')[1]['status'], 'adoption_required')
            self.assertEqual(self.cli()[1]['status'], 'adoption_required')
            stdin.readline.assert_not_called()
        shutil.rmtree(self.dest)
        app(self.dest, identifier='example.invalid')
        self.assertEqual(self.cli('install', stage)[1]['status'], 'destination_conflict')
        shutil.rmtree(self.dest)
        self.dest.symlink_to(self.root / 'missing')
        self.assertEqual(self.cli('install', stage)[1]['status'], 'unsafe_destination')
        self.assertTrue(self.dest.is_symlink())

    def test_explicit_adoption_closed(self):
        stage = self.prepare()
        app(self.dest, '1.2.2')
        for reply, expected in [('N\n', 1), ('yes\n', 0)]:
            tty = io.StringIO(reply)
            with patch.object(tty, 'isatty', return_value=True), patch('sys.stdin', tty), \
                    patch('sys.stderr.isatty', return_value=True), contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(main(['install', stage], paths=(self.state, self.cache, self.apps),
                                      system=self.system, upstream_factory=lambda *_: self.upstream), expected)
        self.assertEqual(self.cli('check')[1]['installed']['status'], 'managed')

    def test_running_keeps_stage_and_helper_start_failure_no_mutation(self):
        stage = self.prepare()
        self.system.instances = ('101:123',)
        status = self.cli('install', stage)[1]
        self.assertEqual(status['status'], 'app_running')
        self.assertEqual(status['resume_command'], f'supacode-install install {stage} --relaunch')
        self.assertEqual(self.cli()[1]['status'], 'app_running')
        self.system.instances = ()
        result = self.cli('install', stage, '--relaunch')[1]
        self.assertEqual(result['status'], 'helper_start_failed')
        self.assertEqual(read_json(Path(result['result_file']))['status'], 'helper_start_failed')
        self.assertFalse(self.dest.exists())
        self.assertFalse((self.state / 'handoff.json').exists())

    def test_invalid_stage_or_digest(self):
        self.assertEqual(self.cli('install', '../../foo')[1]['status'], 'invalid_stage')
        stage = self.prepare()
        staged_app = self.state / 'stages' / stage / PRODUCT
        (staged_app / 'Contents/MacOS/supacode').write_text('corrupted executable')
        self.assertEqual(self.cli('install', stage)[1]['status'], 'invalid_stage')
        self.assertFalse(self.dest.exists())
        self.assertNotEqual(self.prepare(), stage)

    def test_permission_copy_failure_and_lock(self):
        stage = self.prepare()
        with lock(self.state):
            self.assertEqual(self.cli('install', stage)[1]['status'], 'busy')
        self.system.allow_write = False
        self.assertEqual(self.cli('install', stage)[1]['status'], 'permission_denied')
        self.system.allow_write = True
        self.assertEqual(self.cli('install', stage)[1]['status'], 'installed')
        prior = self.dest.stat().st_ino
        self.upstream.tag = 'v1.2.4'
        stage = self.prepare()

        def broken_copy(source, target):
            target.mkdir()
            raise Failure('copy_failed', 'injected incomplete copy')

        with patch.object(self.system, 'copy', side_effect=broken_copy):
            self.assertEqual(self.cli('install', stage)[1]['status'], 'copy_failed')
        self.assertEqual(self.dest.stat().st_ino, prior)
        self.assertFalse(list(self.apps.glob('.supacode-install-*')))
        self.assertEqual(self.cli('install', stage)[1]['status'], 'installed')

    def test_interrupted_atomic_upgrade_recovers_before_retry(self):
        old_stage = self.prepare()
        self.assertEqual(self.cli('install', old_stage)[1]['status'], 'installed')
        inode = self.dest.stat().st_ino
        self.upstream.tag = 'v1.2.4'
        new_stage = self.prepare()
        original = install.write_json

        def crash(path, payload):
            if path.name == 'receipt.json':
                raise KeyboardInterrupt
            return original(path, payload)

        with patch.object(install, 'write_json', side_effect=crash):
            self.assertEqual(self.cli('install', new_stage)[1]['status'], 'interrupted')
        self.assertNotEqual(self.dest.stat().st_ino, inode)
        self.assertEqual(self.cli('check')[1]['status'], 'recovery_required')
        self.assertEqual(self.cli('prepare')[1]['status'], 'recovery_required')
        self.system.instances = ('101:123',)
        self.assertEqual(self.cli('install', new_stage)[1]['status'], 'recovery_required')
        self.system.instances = ()
        self.assertEqual(self.cli('install', new_stage)[1]['recovery'], 'rolled_back')
        self.assertEqual(self.dest.stat().st_ino, inode)
        self.assertEqual(self.cli('install', new_stage)[1]['status'], 'installed')

    def test_interrupted_after_receipt_commit_keeps_new_version(self):
        stage = self.prepare()
        with patch.object(install.Installer, 'finish', side_effect=KeyboardInterrupt):
            self.assertEqual(self.cli('install', stage)[1]['status'], 'interrupted')
        self.assertEqual(self.cli('install', stage)[1]['recovery'], 'committed')
        self.assertEqual(self.cli('check')[1]['status'], 'up_to_date')


class ReleaseTests(unittest.TestCase):
    def test_release_sources_scope_pins_and_git_caches(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp).resolve()
            state = private_dir(root / 'state')
            tag = 'v1.2.3'
            data = dict(tag_name=tag, draft=False, prerelease=False, published_at='2026-01-01T00:00:00Z')
            upstream = Upstream(root / 'cache', state)
            fork = Upstream(root / 'cache', state, 'someone/supacode')
            self.assertNotEqual(upstream.git_dir, fork.git_dir)
            self.assertEqual(fork.url, 'https://github.com/someone/supacode.git')
            for source, sha in ((upstream, 'a' * 40), (fork, 'b' * 40)):
                release = dict(repo=source.repo, tag=tag, commit=sha, tag_object=sha, notes_url=notes(tag, source.repo))
                with patch('supacode_installer.release.run', return_value=json.dumps(data).encode()) as curl, \
                        patch.object(source, 'resolve_tag', return_value=release):
                    self.assertEqual(source.resolve(), release)
                    self.assertEqual(curl.call_args.args[0][-1], f'https://api.github.com/repos/{source.repo}/releases/latest')
                    pin = source.tags / f'{tag}.json'
                    self.assertEqual(read_json(pin), release)
                    if source is upstream:
                        legacy = dict(release)
                        legacy.pop('repo')
                        write_json(pin, legacy)
                        self.assertEqual(source.resolve(), release)
            self.assertNotEqual(read_json(upstream.tags / f'{tag}.json')['commit'],
                                read_json(fork.tags / f'{tag}.json')['commit'])

    def test_build_settings_normalize_worktree_prefix_only(self):
        with tempfile.TemporaryDirectory(dir='/private/tmp') as temp:
            root = Path(temp)
            work = root / 'work'
            built = work / 'Debug'
            (built / PRODUCT).mkdir(parents=True)
            (work / 'alias').symlink_to(built)
            outside = root / 'outside'
            (outside / PRODUCT).mkdir(parents=True)
            (work / 'escape').symlink_to(outside)
            upstream = Upstream(root / 'cache', root / 'state')

            def product(directory):
                settings = dict(CONFIGURATION='Debug', PRODUCT_TYPE='com.apple.product-type.application',
                                PRODUCT_BUNDLE_IDENTIFIER=BUNDLE_ID, FULL_PRODUCT_NAME=PRODUCT,
                                EXECUTABLE_NAME='supacode', BUILT_PRODUCTS_DIR=str(directory))
                with patch('supacode_installer.release.run', return_value=json.dumps([
                        {'buildSettings': settings}]).encode()):
                    return upstream.product(work)

            self.assertEqual(product(built), built / PRODUCT)
            self.assertEqual(product(Path('/tmp') / built.relative_to('/private/tmp')), built / PRODUCT)
            for invalid in (work / 'alias', work / 'escape', outside):
                with self.subTest(directory=invalid), self.assertRaises(Failure) as failure:
                    product(invalid)
                self.assertEqual(failure.exception.status, 'build_settings_failed')

    def test_stability_and_annotated_and_moved_tag(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp).resolve()
            repo = root / 'upstream'
            repo.mkdir()

            def git(*args):
                env = dict(os.environ, GIT_AUTHOR_NAME='Fixture', GIT_AUTHOR_EMAIL='fixture@localhost',
                           GIT_COMMITTER_NAME='Fixture', GIT_COMMITTER_EMAIL='fixture@localhost',
                           GIT_CONFIG_GLOBAL='/dev/null', GIT_CONFIG_NOSYSTEM='1')
                return subprocess.check_output(['/usr/bin/git', '-C', str(repo), *args], env=env).decode().strip()

            git('init', '-q')
            git('commit', '-qm', 'one', '--allow-empty')
            git('tag', '-am', 'annotated', 'v1.2.3')
            upstream = Upstream(root / 'cache', private_dir(root / 'state'))
            upstream.url = str(repo)
            release = dict(tag_name='v1.2.3', draft=False, prerelease=False, published_at='2026-01-01T00:00:00Z')
            for overrides in (dict(tag_name='tip'), dict(tag_name='main'), dict(tag_name='v1.2.3-rc.1'),
                              dict(draft=True), dict(prerelease=True), dict(published_at=None)):
                with patch.object(upstream, 'latest', return_value=dict(release, **overrides)):
                    with self.assertRaises(Failure) as failure:
                        upstream.resolve()
                    self.assertEqual(failure.exception.status, 'invalid_release')
            with patch.object(upstream, 'latest', return_value=release):
                first = upstream.resolve()
                self.assertNotEqual(first['tag_object'], first['commit'])
                self.assertEqual(first['commit'], git('rev-parse', 'HEAD'))
                self.assertEqual(first, upstream.resolve())
                git('commit', '-qm', 'two', '--allow-empty')
                git('tag', '-fam', 'moved', 'v1.2.3')
                with self.assertRaises(Failure) as failure:
                    upstream.resolve()
                self.assertEqual(failure.exception.status, 'moved_tag')
                self.assertEqual(failure.exception.details['previous_commit'], first['commit'])


if __name__ == '__main__':
    unittest.main()
