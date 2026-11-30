"""macOS system interfaces. No automation by application name or bundle ID."""
import json
import os
import plistlib
import re
import subprocess
import time

from .files import DEBUG_ENTITLEMENT, Failure, log, run

# Passing arguments to JXA's run() avoids interpolating a path into executable code.
APPKIT = r'''
ObjC.import('AppKit');
function run(argv) {
    const [operation, input, key] = argv;
    const path = ObjC.unwrap($.NSURL.fileURLWithPath(input).URLByResolvingSymlinksInPath.path);
    const found = [];
    const apps = $.NSWorkspace.sharedWorkspace.runningApplications;
    for (let i = 0; i < apps.count; i++) {
        const app = apps.objectAtIndex(i), url = app.bundleURL;
        if (app.terminated || !url || url.isNil()) continue;
        if (ObjC.unwrap(url.URLByResolvingSymlinksInPath.path) !== path) continue;
        const date = app.launchDate;
        const instance = `${app.processIdentifier}:${date && !date.isNil() ? date.timeIntervalSince1970 : '?'}`;
        if (operation === 'quit') {
            if (instance === key) return !instance.endsWith(':?') && app.terminate ? 'requested' : 'refused';
        } else {
            found.push(instance);
        }
    }
    return operation === 'quit' ? 'gone' : JSON.stringify(found);
}
'''


class MacOS:
    quit_timeout = 45
    startup_timeout = 15

    def verify_debug_signature(self, path):
        run(['/usr/bin/codesign', '--verify', '--deep', '--strict', path], status='invalid_signature')
        entitlements = run(['/usr/bin/codesign', '-d', '--entitlements', ':-', path], capture=True,
                           stderr=subprocess.PIPE, status='invalid_signature')
        if not entitlements or plistlib.loads(entitlements).get(DEBUG_ENTITLEMENT) is not True:
            raise Failure('invalid_signature', 'The upstream Debug signing entitlement is missing.')

    def appkit(self, operation, path, key=''):
        return run(['/usr/bin/osascript', '-l', 'JavaScript', '-e', APPKIT, operation, path, key],
                   capture=True, status='running_state_unavailable', timeout=10).decode().strip()

    def running(self, path):
        return json.loads(self.appkit('list', path))

    def quit(self, path, instances):
        for instance in instances:
            if self.appkit('quit', path, instance) == 'refused':
                raise Failure('quit_refused', 'The application refused normal termination; nothing was replaced.')
        deadline = time.monotonic() + self.quit_timeout
        while True:
            now = self.running(path)
            if set(now) - set(instances):
                raise Failure('app_running', 'A new instance opened; nothing was replaced.')
            if not now:
                return
            if time.monotonic() >= deadline:
                raise Failure('quit_timeout', 'The application did not exit (quit may have been canceled); nothing was replaced.')
            time.sleep(0.25)

    def open(self, path):
        run(['/usr/bin/open', '-n', path], status='launch_failed', timeout=15)
        deadline = time.monotonic() + 12
        while time.monotonic() < deadline:
            if self.running(path):
                return
            time.sleep(0.25)
        raise Failure('launch_failed', f'No running instance appeared at {path} after opening it.')

    def copy(self, source, target):
        run(['/usr/bin/ditto', source, target], status='copy_failed')

    def accessible(self, path):
        return os.access(path, os.W_OK | os.X_OK)

    def bootstrap(self, plist):
        run(['/bin/launchctl', 'bootstrap', f'gui/{os.getuid()}', plist],
            status='helper_start_failed', timeout=10)

    def bootout(self, label):
        try:
            run(['/bin/launchctl', 'bootout', self.service(label)], stderr=subprocess.PIPE, timeout=10)
        except Failure:
            # A failed bootstrap, or an already removed one-shot job, has nothing to unload.
            pass

    def service(self, label):
        if not re.fullmatch(r'org\.piseenplace\.supacode-install\.[a-f0-9]{32}', label):
            raise ValueError('Invalid helper label')
        return f'gui/{os.getuid()}/{label}'

    def notify_failure(self, status, result_path):
        # Best effort; the JSON and log are authoritative even if notifications are disabled.
        try:
            script = ('on run argv\n display notification (item 2 of argv) '
                      'with title "Supacode installer" subtitle (item 1 of argv)\n end run')
            run(['/usr/bin/osascript', '-e', script, status, result_path], timeout=5)
        except Failure as exc:
            log(f'Could not display notification: {exc}')
