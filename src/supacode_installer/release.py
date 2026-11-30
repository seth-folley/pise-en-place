"""Resolve and pin an upstream release, and publish immutable-by-convention stages."""
import json
import os
import re
import shutil
import uuid
from pathlib import Path

from .files import (BUNDLE_ID, EXECUTABLE, PRODUCT, SHA, TAG, TOKEN, Failure,
                    inspect_bundle, log, private_dir, read_json, rename, run, sync_dir, write_json)

DEFAULT_REPO = 'supabitapp/supacode'
REPO_NAME = re.compile(r'[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?/[a-zA-Z0-9_.-]{1,100}')


def normalize_repo(value):
    if (not isinstance(value, str) or not REPO_NAME.fullmatch(value)
            or value.split('/')[1] in ('.', '..')):
        raise ValueError('Expected a GitHub repository in OWNER/REPO form, not a URL or local path.')
    return value.lower()


def config_path():
    base = Path(os.environ.get('XDG_CONFIG_HOME', ''))
    if not base.is_absolute():
        base = Path.home() / '.config'
    return base / 'supacode-install' / 'config.json'


def configured_repo(state):
    primary = path = config_path()
    try:
        config = read_json(path)
        if config is None:
            path = state / 'config.json'
            config = read_json(path)
        if config is None:
            return DEFAULT_REPO
        if set(config) != {'repo'}:
            raise ValueError('Expected exactly one setting: repo.')
        repo = normalize_repo(config['repo'])
        if path != primary:
            log(f'Using legacy config at {path}. To migrate, copy it to {primary}.')
        return repo
    except (Failure, ValueError) as exc:
        raise Failure('invalid_config', f'{path}: {exc}') from exc


def source_of(record):
    # Older upstream pins, stages and receipts did not store a repository.
    if 'repo' not in record and record.get('schema', 1) == 1:
        return DEFAULT_REPO
    return normalize_repo(record.get('repo'))


def same_release(left, right):
    return source_of(left) == source_of(right) and all(left.get(k) == right[k] for k in ('tag', 'commit'))


def notes(tag, repo=DEFAULT_REPO):
    return f'https://github.com/{repo}/releases/tag/{tag}'


def public(record):
    return dict(repo=source_of(record), **{
        key: record[key] for key in ('tag', 'commit', 'stage_id', 'notes_url', 'destination') if key in record
    })


class Upstream:
    def __init__(self, cache, state, repo=DEFAULT_REPO):
        self.repo = normalize_repo(repo)
        self.url = f'https://github.com/{self.repo}.git'
        self.api = f'https://api.github.com/repos/{self.repo}/releases/latest'
        scope = Path(*self.repo.split('/'))
        self.cache = cache if self.repo == DEFAULT_REPO else cache / 'forks' / scope
        self.tags = state / 'tags' if self.repo == DEFAULT_REPO else state / 'fork-tags' / scope
        self.git_dir = self.cache / 'upstream.git'
        self.env = {k: v for k, v in os.environ.items() if not k.startswith('GIT_')}
        for key in ('MAKEFLAGS', 'MAKEOVERRIDES', 'MAKEFILES', 'MFLAGS', 'CI', 'XCODEBUILD_FLAGS',
                    'SUPACODE_SKIP_PREFLIGHT', 'BASH_ENV', 'ENV'):
            self.env.pop(key, None)
        self.env.update(GIT_TERMINAL_PROMPT='0', GIT_CONFIG_NOSYSTEM='1', GIT_CONFIG_GLOBAL='/dev/null')

    def latest(self):
        raw = run(['/usr/bin/curl', '-q', '-fsS', '--proto', '=https', '--connect-timeout', '10', '--max-time',
                   '30', '-H', 'Accept: application/vnd.github+json', self.api],
                  capture=True, status='release_unavailable')
        try:
            return json.loads(raw)
        except ValueError as exc:
            raise Failure('release_unavailable', 'GitHub did not return valid release JSON.') from exc

    def git(self, *args, cwd=None, capture=False, status='fetch_failed', **kwargs):
        prefix = ['--git-dir', self.git_dir] if cwd is None else []
        return run(['/usr/bin/git', *prefix, *args], cwd=cwd, env=self.env, capture=capture,
                   status=status, **kwargs)

    def resolve(self):
        tag = None
        try:
            data = self.latest()
            candidate = data.get('tag_name') if isinstance(data, dict) else None
            if (not isinstance(candidate, str) or not TAG.fullmatch(candidate) or data.get('draft') is not False
                    or data.get('prerelease') is not False or not data.get('published_at')):
                raise Failure('invalid_release', 'GitHub latest did not identify a published stable version tag.')
            tag = candidate
            private_dir(self.cache)
            pin = private_dir(self.tags) / f'{tag}.json'
            release = self.resolve_tag(tag)
            previous = read_json(pin)
            if previous is not None and {'repo': DEFAULT_REPO, **previous} != release:
                raise Failure('moved_tag', f'{tag} changed since it was first seen; refusing the new tag.',
                              **public(release), previous_commit=previous.get('commit'))
            if previous is None:
                write_json(pin, release)
            return release
        except Failure as exc:
            exc.details.setdefault('repo', self.repo)
            if tag is not None:
                exc.details.setdefault('tag', tag)
                exc.details.setdefault('notes_url', notes(tag, self.repo))
            raise

    def resolve_tag(self, tag):
        if not self.git_dir.exists():
            self.git('init', '--bare', '--quiet')
        ref = f'refs/tags/{tag}'
        self.git('-c', 'http.followRedirects=false', 'fetch', '--quiet', '--no-tags', '--depth=1',
                 self.url, f'+{ref}:refs/installer/latest', timeout=180)
        tag_object = self.git('rev-parse', '--verify', 'refs/installer/latest', capture=True).decode().strip()
        commit = self.git('rev-parse', '--verify', 'refs/installer/latest^{commit}', capture=True).decode().strip()
        if not all(SHA.fullmatch(value) for value in (tag_object, commit)):
            raise Failure('invalid_release', 'Git did not resolve the release tag to a commit.')
        return dict(repo=self.repo, tag=tag, commit=commit, tag_object=tag_object, notes_url=notes(tag, self.repo))

    def build(self, release):
        work = self.cache / f'build-{uuid.uuid4().hex}'
        try:
            # Resolve a release's relative submodule URLs against the selected GitHub repo.
            self.git('config', 'remote.origin.url', self.url, status='checkout_failed')
            self.git('worktree', 'add', '--quiet', '--detach', work, release['commit'], status='checkout_failed')
            self.git('submodule', 'update', '--init', '--recursive', cwd=work, status='checkout_failed')
            log(f"Building {self.repo} {release['tag']} ({release['commit']}) in {work}")
            make = shutil.which('gmake', path=self.env.get('PATH')) or '/usr/bin/make'
            run([make, 'doctor'], cwd=work, env=self.env, status='prerequisites_failed')
            run([make, 'build-app'], cwd=work, env=self.env, status='build_failed')
            return work, self.product(work)
        except BaseException:
            self.clean(work)
            raise

    def product(self, work):
        env = self.env.copy()
        selector = work / 'scripts/select-developer-dir.sh'
        if selector.is_file():
            env['DEVELOPER_DIR'] = run([selector], cwd=work, env=env, capture=True,
                                       status='build_settings_failed').decode().strip()
        raw = run(['/usr/bin/xcodebuild', '-workspace', 'supacode.xcworkspace', '-scheme', 'supacode',
                   '-configuration', 'Debug', '-derivedDataPath', work / '.build/DerivedData',
                   '-showBuildSettings', '-json'], cwd=work, env=env, capture=True, status='build_settings_failed')
        try:
            apps = [row['buildSettings'] for row in json.loads(raw)
                    if row['buildSettings'].get('PRODUCT_TYPE') == 'com.apple.product-type.application'
                    and row['buildSettings'].get('PRODUCT_BUNDLE_IDENTIFIER') == BUNDLE_ID]
            settings, = apps
            if (settings['CONFIGURATION'] != 'Debug' or settings['FULL_PRODUCT_NAME'] != PRODUCT
                    or settings['EXECUTABLE_NAME'] != EXECUTABLE):
                raise ValueError('Unexpected Debug product or executable')
            product = Path(settings['BUILT_PRODUCTS_DIR']) / settings['FULL_PRODUCT_NAME']
            if product.is_absolute() and '..' not in product.parts:
                # Xcode can report /tmp where the installer uses /private/tmp.
                # Normalize the worktree prefix only; never follow links inside it.
                for parent in reversed(product.parents):
                    if parent.resolve(strict=True) == work:
                        canonical = work / product.relative_to(parent)
                        if canonical.resolve(strict=True) == canonical:
                            return canonical
                        break
            raise ValueError(f'Product is outside the owned worktree or is symlinked: {product}')
        except (KeyError, TypeError, ValueError, OSError) as exc:
            raise Failure('build_settings_failed', f'Cannot identify the Debug product: {exc}') from exc

    def clean(self, work):
        if not work.exists():
            return
        try:
            self.git('worktree', 'remove', '--force', work)
        except Failure:
            log(f'Could not remove the installer build worktree: {work}')


class Stages:
    def __init__(self, state, destination, system, upstream):
        self.directory = state / 'stages'
        self.destination, self.system, self.upstream = destination, system, upstream

    def load(self, stage_id):
        if not TOKEN.fullmatch(stage_id):
            raise Failure('invalid_stage', 'Expected an opaque stage ID (32 lowercase hexadecimal digits).')
        try:
            directory = self.directory / stage_id
            if not directory.is_dir():
                raise ValueError('No such stage')
            private_dir(directory)
            record = read_json(directory / 'stage.json') or {}
            tag = TAG.fullmatch(record['tag'])
            repo = source_of(record)
            if (record['schema'] not in (1, 2) or (record['schema'] == 1 and repo != DEFAULT_REPO)
                    or not tag or not SHA.fullmatch(record['commit'])
                    or not SHA.fullmatch(record['tag_object']) or record['stage_id'] != stage_id
                    or record['notes_url'] != notes(record['tag'], repo) or record['destination'] != str(self.destination)):
                raise ValueError('Unexpected stage metadata')
            product = directory / PRODUCT
            digest, size = inspect_bundle(product, self.system, version=tag[1])
            if record['digest'] != digest:
                raise ValueError('Bundle digest does not match the stage record')
            return dict(record, repo=repo), product, size
        except (Failure, ValueError, KeyError, TypeError, OSError) as exc:
            raise Failure('invalid_stage', str(exc), stage_id=stage_id) from exc

    def prepare(self, release):
        private_dir(self.directory)
        for path in sorted(self.directory.iterdir()):
            if not TOKEN.fullmatch(path.name) or not path.is_dir() or path.is_symlink():
                continue
            try:
                private_dir(path)
                manifest = read_json(path / 'stage.json')
                if manifest and source_of(manifest) == release['repo'] and all(
                        manifest.get(k) == release[k] for k in ('tag', 'commit', 'tag_object', 'notes_url')):
                    record, _, _ = self.load(path.name)
                    return record, True
            except (Failure, ValueError) as exc:
                log(f'Ignoring unusable stage {path.name}: {exc}')
        stage_id = uuid.uuid4().hex
        temp = self.directory / f'.{stage_id}.staging'
        work, product = self.upstream.build(release)
        try:
            digest, _ = inspect_bundle(product, self.system, version=TAG.fullmatch(release['tag'])[1])
            private_dir(temp)
            self.system.copy(product, temp / PRODUCT)
            copied, _ = inspect_bundle(temp / PRODUCT, self.system)
            if digest != copied:
                raise Failure('copy_failed', 'Staged bundle did not match the build.')
            record = dict(release, schema=2, stage_id=stage_id, digest=digest, destination=str(self.destination))
            write_json(temp / 'stage.json', record)
            rename(temp, self.directory / stage_id)
            sync_dir(self.directory)
            return record, False
        finally:
            self.upstream.clean(work)
            if temp.exists():
                shutil.rmtree(temp)


def receipt_matches(receipt, destination, digest):
    if not receipt or not digest or receipt.get('digest') != digest or receipt.get('destination') != str(destination):
        return False
    try:
        repo = source_of(receipt)
        tag = receipt.get('tag', '')
        return bool(TAG.fullmatch(tag) and SHA.fullmatch(receipt.get('commit', ''))
                    and receipt.get('notes_url') == notes(tag, repo))
    except (ValueError, TypeError):
        return False
