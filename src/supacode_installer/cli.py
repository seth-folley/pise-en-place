"""Public command and shared dispatch. No user-configurable destination."""
import json
import os
import sys
from pathlib import Path

from .files import Failure, lock, log, private_dir
from .handoff import Handoff
from .install import Installer
from .macos import MacOS
from .release import DEFAULT_REPO, Stages, Upstream, configured_repo, public, same_release

USAGE = 'Usage: supacode-install [--json] [check | prepare | install <stage-id> [--relaunch]]'
HELP = f'''{USAGE}

Build a Debug version of the latest stable Supacode release for macOS.
Installs to /Applications/supacode.app. Source defaults to {DEFAULT_REPO}.
To select a fork, use ~/.config/supacode-install/config.json (honors XDG_CONFIG_HOME).

Commands:
  check               Compare the installed app with the latest stable release.
                      Uses the network; does not build or install.
  prepare             Resolve the latest release and build or reuse a verified
                      stage. Prints a stage ID; does not change the installed app.
  install <stage-id>  Install that exact stage offline, without building.
                      If the app is running, stop without replacing it.
  (no subcommand)     Check, prepare if needed, and install. If the app is
                      running, ask before restarting it. Without a prompt or on
                      decline, leave the stage ready and print a resume command.

Options:
  --relaunch          With install: quit normally if running, install, and open
                      the app. Handoff accepted is not install success; read the
                      reported final result file for the outcome.
  --json              Print one JSON result and never prompt. This is not a dry run.
  -h, --help          Show help. Put after a subcommand for its specific help.

Replacing an unmanaged Debug app always requires separate interactive consent.

Examples:
  supacode-install check
  supacode-install prepare
  supacode-install install <stage-id>
  supacode-install install <stage-id> --relaunch'''

HELP_FLAGS = ('-h', '--help')
COMMAND_HELP = {
    'check': '''Usage: supacode-install [--json] check

Compare the installed app with the latest published stable release.
Requires network access. Does not build, quit, or install the app.

  --json      Print one JSON result and never prompt.
  -h, --help  Show this help without checking for an update.''',
    'prepare': '''Usage: supacode-install [--json] prepare

Resolve the latest stable release and build or reuse a verified Debug stage.
Requires network access. Prints the stage ID to use with the offline install
command. Does not quit or change the installed app.

  --json      Print one JSON result and never prompt.
  -h, --help  Show this help without preparing a stage.''',
    'install': '''Usage: supacode-install [--json] install <stage-id> [--relaunch]

Install an exact stage ID from prepare. Uses no network and does not build.
Without --relaunch, stop if the target app is running. Replacing an
unmanaged Debug app requires separate interactive consent.

  --relaunch  Quit normally if running, install, and open the app. Read the
              reported final result file to see if installation and reopening succeeded.
  --json      Print one JSON result and never prompt. This is not a dry run.
  -h, --help  Show this help without a stage ID or any installation.''',
}


def help_for(args):
    if len(args) == 1 and args[0] in HELP_FLAGS:
        return HELP
    if args and any(arg in HELP_FLAGS for arg in args[1:]):
        return COMMAND_HELP.get(args[0])
    return None


def confirm(prompt, machine):
    if machine or not (sys.stdin.isatty() and sys.stderr.isatty()):
        return False
    print(prompt, end='', file=sys.stderr, flush=True)
    return sys.stdin.readline().strip().lower() in ('y', 'yes')


def dispatch(args, machine, installer, upstream_for, handoff):
    stages = Stages(installer.state, installer.destination, installer.system, None)
    operation = args[0] if args else 'update'
    handoff.clear_or_block()
    if operation in ('check', 'prepare'):
        installer.require_no_recovery()
    if operation == 'install':
        # Validate the requested stage before recovering or modifying the destination.
        record, product, size = stages.load(args[1])
    if operation in ('install', 'update'):
        recovered = installer.recover()
        if recovered:
            # Do not automatically start a new upgrade after repairing an interrupted one.
            return recovered
    if operation in ('check', 'update', 'prepare'):
        upstream = upstream_for(configured_repo(installer.state))
        stages = Stages(installer.state, installer.destination, installer.system, upstream)
        release = upstream.resolve()
        installed = installer.installed() if operation != 'prepare' else None
        current = bool(installed and installed.get('status') == 'managed' and same_release(installed, release))
        if operation == 'check':
            return dict(status='up_to_date' if current else 'update_available', installed=installed, **public(release))
        if operation == 'update' and current:
            return dict(status='up_to_date', installed=installed, **public(release))
        try:
            record, reused = stages.prepare(release)
            if operation == 'prepare':
                return dict(status='prepared', reused=reused, **public(record))
            record, product, size = stages.load(record['stage_id'])
        except Failure as exc:
            for key, value in public(release).items():
                exc.details.setdefault(key, value)
            raise

    resume = f"supacode-install install {record['stage_id']} --relaunch"
    try:
        installer.destination_identity()
        relaunch = operation == 'install' and len(args) == 3
        running = bool(installer.system.running(installer.destination)) if not relaunch else False
        if running and operation == 'install':
            raise Failure('app_running', 'The target app is running; nothing was replaced.')
        if running and not confirm('Quit, install, and reopen? [y/N] ', machine):
            return dict(status='app_running', resume_command=resume, **public(record))
        previous = installer.previous(record, lambda prompt: confirm(prompt, machine))
        if relaunch or running:
            return handoff.start(record, previous)
        return installer.install(record, product, size, previous)
    except Failure as exc:
        for key, value in public(record).items():
            exc.details.setdefault(key, value)
        if exc.status == 'app_running':
            exc.details['resume_command'] = resume
        raise


def emit(result, machine):
    if machine:
        print(json.dumps(result, sort_keys=True), flush=True)
        return
    headline = result['status'].replace('_', ' ')
    if result.get('tag'):
        headline += f": {result['tag']} ({result['commit']})" if result.get('commit') else f": {result['tag']}"
    print(headline)
    installed = result.get('installed')
    if isinstance(installed, dict):
        label = installed.get('tag', installed['status'])
        source = f" ({installed['repo']})" if installed.get('repo') else ''
        print(f'Installed: {label}{source}')
    names = {'repo': 'Source', 'installed_repo': 'Installed source', 'notes_url': 'Release notes', 'stage_id': 'Stage ID', 'destination': 'Destination',
             'error': 'Error', 'resume_command': 'Resume', 'result_file': 'Final result', 'log_file': 'Helper log',
             'recovery': 'Recovery', 'backup_path': 'Backup', 'recovery_instructions': 'Next step',
             'usage': 'Command'}
    for key, name in names.items():
        if result.get(key):
            print(f'{name}: {result[key]}')
    if result['status'] == 'handoff_accepted':
        print('The helper accepted the restart; installation has not been reported complete.')
    sys.stdout.flush()


def main(argv, *, paths=None, system=None, upstream_factory=Upstream):
    machine = '--json' in argv
    args = [arg for arg in argv if arg != '--json']
    try:
        help_text = help_for(args)
        if help_text is not None:
            if machine:
                emit(dict(status='help', usage=help_text), machine)
            else:
                print(help_text)
            return 0
        if argv.count('--json') > 1 or (args not in ([], ['check'], ['prepare']) and
                not (args[:1] == ['install'] and (len(args) == 2 or (len(args) == 3 and args[2] == '--relaunch')))):
            raise Failure('usage_error', USAGE)
        if sys.platform != 'darwin' or os.getuid() == 0:
            raise Failure('unsupported_environment', 'Run this command as a non-root user on macOS.')
        os.umask(0o077)
        if paths is None:
            home = Path.home().resolve()
            paths = (home / 'Library/Application Support/supacode-install',
                     home / 'Library/Caches/supacode-install', Path('/Applications'))
        state, cache, applications = paths
        private_dir(state)
        system = system or MacOS()
        installer = Installer(state, applications, system)
        with lock(state):
            result = dispatch(args, machine, installer, lambda repo: upstream_factory(cache, state, repo), Handoff(installer))
            emit(result, machine)
        return 0 if result['status'] != 'app_running' else 1
    except Failure as exc:
        emit(exc.result(), machine)
        return 2 if exc.status == 'usage_error' else 1
    except (OSError, ValueError, KeyError, TypeError) as exc:
        emit(dict(status='installer_error', error=str(exc)), machine)
        return 1
    except KeyboardInterrupt:
        log('Interrupted; an accepted helper can still finish independently.')
        emit(dict(status='interrupted'), machine)
        return 130
