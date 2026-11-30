"""A durable reservation bridges the CLI's lock and a one-shot GUI launchd job."""
import os
import plistlib
import shutil
import time
import uuid
from pathlib import Path

from .files import TOKEN, Failure, lock, log, private_dir, read_json, write_json
from .install import Installer
from .macos import MacOS
from .release import Stages, public


def label(token):
    return f'org.piseenplace.supacode-install.{token}'


class Handoff:
    def __init__(self, installer):
        self.installer = installer
        self.state, self.system = installer.state, installer.system
        self.reservation = self.state / 'handoff.json'

    def directory(self, token):
        if not isinstance(token, str) or not TOKEN.fullmatch(token):
            raise Failure('invalid_state', 'Invalid helper reservation ID.')
        return self.state / 'handoffs' / token

    def clear_or_block(self):
        reserved = read_json(self.reservation)
        if reserved is None:
            return
        token = reserved['token']
        result = self.directory(token) / 'result.json'
        if not result.exists() and time.time() < reserved['deadline']:
            raise Failure('busy', 'The GUI helper has reserved the install.', result_file=str(result))
        self.system.bootout(label(token))
        if not result.exists():
            write_json(result, dict(status='helper_interrupted', stage_id=reserved['stage_id'],
                                    error='The GUI helper did not finish. Retry install to recover any interrupted swap.'))
        self.reservation.unlink()

    def copy_runtime(self, job):
        # Do not depend on the initiating checkout, PATH, or terminal staying around.
        shutil.copytree(Path(__file__).resolve().parent, job / 'supacode_installer',
                        ignore=shutil.ignore_patterns('__pycache__'))

    def start(self, record, previous):
        token = uuid.uuid4().hex
        private_dir(self.state / 'handoffs')
        job = private_dir(self.directory(token))
        info = dict(token=token, deadline=time.time() + self.system.startup_timeout + 10, stage_id=record['stage_id'],
                    record=record, previous=previous, applications=str(self.installer.applications))
        result = job / 'result.json'
        details = dict(public(record), result_file=str(result), log_file=str(job / 'helper.log'))
        plist = job / 'job.plist'
        try:
            self.copy_runtime(job)
            plist.write_bytes(plistlib.dumps(dict(
                Label=label(token), RunAtLoad=True, LimitLoadToSessionType='Aqua',
                ProgramArguments=['/usr/bin/python3', '-B', '-E', '-s', '-m', 'supacode_installer', str(self.state), token],
                WorkingDirectory=str(job), StandardOutPath=details['log_file'], StandardErrorPath=details['log_file'])))
            write_json(self.reservation, info)
            self.system.bootstrap(plist)
            deadline = time.monotonic() + self.system.startup_timeout
            while time.monotonic() < deadline:
                if result.exists():
                    outcome = read_json(result)
                    raise Failure('helper_start_failed', outcome.get('error', 'Helper exited before readiness.'))
                ready = read_json(job / 'ready.json')
                if ready and ready.get('token') == token:
                    # The caller still holds the lock until it has flushed the acknowledgment.
                    write_json(job / 'accepted.json', {'token': token})
                    return dict(status='handoff_accepted', **details)
                time.sleep(0.1)
            raise Failure('helper_start_failed', 'The GUI helper did not acknowledge readiness.')
        except (Failure, OSError) as exc:
            self.system.bootout(label(token))
            self.reservation.unlink(missing_ok=True)
            error = Failure('helper_start_failed', str(exc), **details)
            write_json(result, error.result())
            raise error from exc


def helper(state, token):
    """Only used from the copy placed in launchd's explicit working directory."""
    private_dir(state)
    system = MacOS()
    handoff = Handoff(Installer(state, Path('/Applications'), system))
    job = handoff.directory(token)
    if Path.cwd() != job or not job.is_dir():
        raise Failure('invalid_state', 'Not the reserved helper working directory.')
    result = job / 'result.json'
    request = read_json(handoff.reservation)
    if not request or request['token'] != token:
        raise Failure('invalid_state', 'No matching helper reservation.')
    installer = Installer(state, Path(request['applications']), system)
    details = public(request['record'])
    try:
        system.running(installer.destination)
        write_json(job / 'ready.json', {'token': token})
        while time.time() < request['deadline']:
            if read_json(job / 'accepted.json') == {'token': token}:
                break
            time.sleep(0.1)
        else:
            raise Failure('helper_start_failed', 'The caller did not accept the helper before the deadline.')
        with lock(state, wait=True):
            if read_json(handoff.reservation) != request:
                raise Failure('helper_interrupted', 'The helper no longer owns the reservation.')
            try:
                installer.require_no_recovery()
                stage, product, size = Stages(state, installer.destination, system, None).load(request['stage_id'])
                if stage != request['record']:
                    raise Failure('invalid_stage', 'Stage metadata changed after handoff.')
                outcome = installer.install(stage, product, size, request['previous'], relaunch=True)
            except Failure as exc:
                outcome = dict(details)
                outcome.update(exc.result())
            except Exception as exc:
                outcome = dict(status='helper_failed', error=str(exc), **details)
            write_json(result, outcome)
            handoff.reservation.unlink()
    except Exception as exc:
        log(f'Helper error: {exc}')
        outcome = dict(status='helper_failed', error=str(exc), **details)
        # The CLI retains the reservation until the outcome is visible (or the deadline expires).
        if not result.exists():
            write_json(result, outcome)
    if outcome['status'] != 'installed':
        system.notify_failure(outcome['status'], result)
    # Exec as the final action: booting out our own job can terminate this process.
    os.execv('/bin/launchctl', ['/bin/launchctl', 'bootout', system.service(label(token))])
