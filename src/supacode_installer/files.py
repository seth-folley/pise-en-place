"""Private storage, bundle validation, and same-volume rename primitives."""
import contextlib
import ctypes
import fcntl
import hashlib
import json
import os
import plistlib
import re
import stat
import subprocess
import sys
import tempfile
from pathlib import Path

PRODUCT = 'supacode.app'
BUNDLE_ID = 'app.supabit.supacode'
EXECUTABLE = 'supacode'
TAG = re.compile(r'v([0-9]+\.[0-9]+\.[0-9]+)')
TOKEN = re.compile(r'[0-9a-f]{32}')
SHA = re.compile(r'[0-9a-f]{40}')
DEBUG_ENTITLEMENT = 'com.apple.security.cs.disable-library-validation'


class Failure(Exception):
    def __init__(self, status, message, **details):
        super().__init__(message)
        self.status = status
        self.details = details

    def result(self):
        return dict(self.details, status=self.status, error=str(self))


def log(message):
    print(message, file=sys.stderr, flush=True)


def run(args, *, capture=False, status='command_failed', **kwargs):
    try:
        return subprocess.run([str(x) for x in args], check=True, stdin=subprocess.DEVNULL,
                              stdout=subprocess.PIPE if capture else sys.stderr, **kwargs).stdout
    except (subprocess.SubprocessError, OSError) as exc:
        raise Failure(status, f'{Path(args[0]).name} failed: {exc}') from exc


def private_dir(path):
    path.mkdir(mode=0o700, parents=True, exist_ok=True)
    info = path.lstat()
    if (path.resolve() != path or not stat.S_ISDIR(info.st_mode) or info.st_uid != os.getuid()
            or info.st_mode & 0o077):
        raise Failure('unsafe_storage', f'Not a user-private directory: {path}')
    return path


def sync_dir(path):
    with_fd = os.open(path, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        os.fsync(with_fd)
    finally:
        os.close(with_fd)


def write_json(path, data):
    fd, name = tempfile.mkstemp(prefix='.write-', dir=path.parent)
    try:
        with os.fdopen(fd, 'w') as out:
            json.dump(data, out, sort_keys=True)
            out.write('\n')
            out.flush()
            os.fsync(out.fileno())
        os.replace(name, path)
        sync_dir(path.parent)
    finally:
        Path(name).unlink(missing_ok=True)


def read_json(path):
    if path.is_symlink():
        raise Failure('unsafe_storage', f'Refusing symlink: {path}')
    try:
        with path.open() as source:
            data = json.load(source)
    except FileNotFoundError:
        return None
    except (ValueError, OSError) as exc:
        raise Failure('invalid_state', f'Cannot read {path}: {exc}') from exc
    if not isinstance(data, dict):
        raise Failure('invalid_state', f'Expected an object at {path}')
    return data


@contextlib.contextmanager
def lock(state, *, wait=False):
    fd = os.open(state / 'lock', os.O_RDWR | os.O_CREAT | os.O_NOFOLLOW, 0o600)
    try:
        try:
            fcntl.flock(fd, fcntl.LOCK_EX | (0 if wait else fcntl.LOCK_NB))
        except BlockingIOError as exc:
            raise Failure('busy', 'Another installer invocation owns the lock.') from exc
        yield
    finally:
        os.close(fd)


def identity(path):
    """Stable across a rename; reject symlinks and non-directories, including dangling links."""
    try:
        info = path.lstat()
    except FileNotFoundError:
        return None
    if not stat.S_ISDIR(info.st_mode) or path.resolve() != path:
        raise Failure('unsafe_destination', f'Not a real directory: {path}')
    return [info.st_dev, info.st_ino]


def rename(source, target, *, swap=False):
    """Atomic exchange (upgrade) or exclusive rename (first install/rollback)."""
    function = ctypes.CDLL(None, use_errno=True).renamex_np
    function.argtypes = [ctypes.c_char_p, ctypes.c_char_p, ctypes.c_uint]
    function.restype = ctypes.c_int
    if function(os.fsencode(source), os.fsencode(target), 0x2 if swap else 0x4):
        err = ctypes.get_errno()
        raise OSError(err, f'{os.strerror(err)}: {source} -> {target}')


def bundle_digest(root):
    """Hash typed, length-framed paths, modes, links and file content; also count copy bytes."""
    digest, size = hashlib.sha256(), 0

    def field(value):
        digest.update(len(value).to_bytes(8, 'big'))
        digest.update(value)

    def visit(path):
        nonlocal size
        info = path.lstat()
        field(os.fsencode(path.relative_to(root)))
        field(str(info.st_mode).encode())
        if stat.S_ISDIR(info.st_mode):
            entries = sorted(path.iterdir(), key=os.fsencode)
            field(str(len(entries)).encode())
            for entry in entries:
                visit(entry)
        elif stat.S_ISREG(info.st_mode):
            size += max(info.st_size, info.st_blocks * 512)
            content = hashlib.sha256()
            with path.open('rb') as source:
                for block in iter(lambda: source.read(2**20), b''):
                    content.update(block)
            field(content.digest())
        elif stat.S_ISLNK(info.st_mode):
            link = os.readlink(path)
            if os.path.isabs(link) or not path.resolve(strict=True).is_relative_to(root):
                raise ValueError(f'Link escapes the app: {path}')
            field(os.fsencode(link))
        else:
            raise ValueError(f'Unsupported bundle entry: {path}')

    visit(root)
    return digest.hexdigest(), size


def inspect_bundle(path, system, *, version=None):
    try:
        if not identity(path):
            raise ValueError('bundle does not exist')
        contents = path / 'Contents'
        info_path = contents / 'Info.plist'
        executable = contents / 'MacOS' / EXECUTABLE
        if any(p.resolve() != p or p.is_symlink() for p in (info_path, executable)):
            raise ValueError('linked Info.plist or executable')
        if not stat.S_ISREG(info_path.stat().st_mode) or not stat.S_ISREG(executable.stat().st_mode):
            raise ValueError('Info.plist or executable is not a regular file')
        with info_path.open('rb') as stream:
            info = plistlib.load(stream)
        if (not isinstance(info, dict) or info.get('CFBundleIdentifier') != BUNDLE_ID
                or info.get('CFBundleExecutable') != EXECUTABLE or info.get('CFBundlePackageType') != 'APPL'
                or not os.access(executable, os.X_OK)):
            raise ValueError('unexpected app identity or non-executable entry point')
        if version is not None and info.get('CFBundleShortVersionString') != version:
            raise ValueError(f'expected bundle version {version}')
        result = bundle_digest(path)
        system.verify_debug_signature(path)
        return result
    except (OSError, ValueError, RuntimeError, Failure, plistlib.InvalidFileException) as exc:
        raise Failure('invalid_bundle', f'{path}: {exc}') from exc
