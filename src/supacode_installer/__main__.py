"""Private launchd entry point, run from the handoff's code snapshot."""
import os
import sys
from pathlib import Path

from .handoff import helper

if __name__ == '__main__':
    os.umask(0o077)
    if len(sys.argv) != 3 or os.getuid() == 0:
        sys.exit('Invalid GUI helper invocation')
    helper(Path(sys.argv[1]), sys.argv[2])
