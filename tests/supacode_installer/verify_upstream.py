"""Opt-in real build and closed-app install in a disposable directory; never open it."""
import contextlib
import io
import json
import os
import sys
import tempfile
from pathlib import Path
from unittest.mock import patch

from supacode_installer.cli import main


def verify():
    with tempfile.TemporaryDirectory(prefix='supacode-install-upstream-', dir='/private/tmp') as directory:
        root = Path(directory)
        applications = root / 'Applications'
        applications.mkdir()
        paths = (root / 'state', root / 'cache', applications)

        def invoke(*args):
            out = io.StringIO()
            with contextlib.redirect_stdout(out), patch.dict(os.environ, {'XDG_CONFIG_HOME': str(root / 'config')}):
                code = main(['--json', *args], paths=paths)
            print(out.getvalue(), end='', flush=True)
            if code:
                sys.exit(code)
            return json.loads(out.getvalue())

        stage = invoke('prepare')['stage_id']
        result = invoke('install', stage)
        if result['status'] != 'installed' or invoke('check')['installed'].get('stage_id') != stage:
            sys.exit('The disposable installation did not match its receipt.')


if __name__ == '__main__':
    verify()
