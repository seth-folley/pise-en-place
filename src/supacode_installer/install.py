"""Offline installation, with a journal around the atomic exchange and receipt commit."""
import os
import shutil
import uuid

from .files import (PRODUCT, TOKEN, Failure, identity, inspect_bundle, read_json, rename,
                    sync_dir, write_json)
from .release import public, receipt_matches, same_release, source_of


class Installer:
    def __init__(self, state, applications, system):
        self.system = system
        self.state, self.applications = state, applications
        self.destination = applications / PRODUCT
        self.journal = state / 'transaction.json'
        self.receipt = state / 'receipt.json'

    def destination_identity(self):
        if identity(self.applications) is None:
            raise Failure('unsafe_destination', f'Application directory does not exist: {self.applications}')
        return identity(self.destination)

    def installed(self):
        if self.destination_identity() is None:
            return {'status': 'absent'}
        try:
            digest, _ = inspect_bundle(self.destination, self.system)
        except Failure:
            return {'status': 'unmanaged'}
        receipt = read_json(self.receipt)
        if receipt_matches(receipt, self.destination, digest):
            return dict(public(receipt), status='managed')
        return {'status': 'unmanaged'}

    def previous(self, record, consent):
        old = self.destination_identity()
        if old is None:
            return None, None
        try:
            digest, _ = inspect_bundle(self.destination, self.system)
        except Failure as exc:
            raise Failure('destination_conflict', f'Refusing to replace {self.destination}: {exc}') from exc
        receipt = read_json(self.receipt)
        incoming_repo = source_of(record)
        if not receipt_matches(receipt, self.destination, digest):
            if not consent(f'Adopt the unmanaged Debug app at {self.destination} and replace it with a build from {incoming_repo}? [y/N] '):
                raise Failure('adoption_required', 'Existing Debug app is unmanaged; explicit interactive adoption is required.')
        elif source_of(receipt) != incoming_repo:
            installed_repo = source_of(receipt)
            if not consent(f'Switch the installed app from {installed_repo} to {incoming_repo}? [y/N] '):
                raise Failure('source_switch_required', 'Switching the installed source requires explicit interactive consent.',
                              installed_repo=installed_repo)
        return old, digest

    def verify_previous(self, old, digest):
        if (self.destination_identity() != old or
                (old is not None and inspect_bundle(self.destination, self.system)[0] != digest)):
            raise Failure('destination_changed', 'Destination changed after preflight; refusing replacement.')

    def scratch(self, tx):
        token = tx.get('token')
        if not isinstance(token, str) or not TOKEN.fullmatch(token) or tx.get('destination') != str(self.destination):
            raise Failure('invalid_state', f'Invalid install journal: {self.journal}')
        return self.applications / f'.supacode-install-{token}'

    def finish(self, scratch, scratch_id, *, keep_backup=False):
        current = identity(scratch)
        if current is not None and current != scratch_id:
            raise Failure('recovery_required', f'The temporary directory was replaced: {scratch}')
        if not keep_backup and current is not None:
            shutil.rmtree(scratch)
            sync_dir(self.applications)
        self.journal.unlink()
        sync_dir(self.state)

    def recover(self):
        """Idempotently finalize a committed receipt or roll an uncommitted exchange back."""
        tx = read_json(self.journal)
        if tx is None:
            return None
        scratch = self.scratch(tx)
        incoming = scratch / PRODUCT
        old, new = tx['old'], tx['new']
        receipt = read_json(self.receipt)
        committed = receipt and receipt.get('transaction') == tx['token']
        try:
            current = self.destination_identity()
            scratch_now = identity(scratch)
            if scratch_now is not None and scratch_now != tx['scratch_id']:
                raise ValueError('The temporary directory was replaced')
            if committed:
                if (current != new or not receipt_matches(receipt, self.destination,
                                                          inspect_bundle(self.destination, self.system)[0])):
                    raise ValueError('Committed destination no longer matches its receipt')
                keep = bool(old and tx['relaunch'] and not tx.get('relaunch_done'))
                if keep:
                    if (identity(incoming) != old or
                            inspect_bundle(incoming, self.system)[0] != tx['old_digest']):
                        raise ValueError('Cannot verify the previous backup')
                self.finish(scratch, tx['scratch_id'], keep_backup=keep)
                result = dict(status='recovered', recovery='committed', **public(receipt))
                if keep:
                    result['backup_path'] = str(incoming)
                    result['recovery_instructions'] = 'Verify the installed app opens; the previous copy was retained.'
                return result
            if new is not None and current == new:
                if old is not None:
                    if (identity(incoming) != old or
                            inspect_bundle(incoming, self.system)[0] != tx['old_digest']):
                        raise ValueError('Cannot verify the previous backup')
                elif identity(incoming) is not None:
                    raise ValueError('Temporary path unexpectedly occupied')
                if self.system.running(self.destination):
                    raise ValueError('Close the destination app normally before retrying recovery')
                rename(incoming, self.destination, swap=True) if old else rename(self.destination, incoming)
                sync_dir(scratch)
                sync_dir(self.applications)
            elif current != old:
                raise ValueError('Destination is not the preflight or installed copy')
            # If a same-volume exchange succeeded but a new app appeared before it,
            # never delete an unrecognized app now parked at the temporary path.
            parked = identity(incoming)
            if new is not None and parked not in (new, None):
                raise ValueError('Unexpected bundle at the temporary path')
            self.finish(scratch, tx['scratch_id'])
            return dict(status='recovered', recovery='rolled_back')
        except (ValueError, OSError, Failure) as exc:
            raise Failure('recovery_required', f'{exc}. Journal: {self.journal}', backup_path=str(incoming),
                          recovery_instructions='Keep the journal, stage, and temporary copy. Correct the reported issue and retry install.') from exc

    def install(self, record, staged, size, previous, *, relaunch=False):
        details = public(record)
        dest = self.destination
        old, old_digest = previous
        self.verify_previous(old, old_digest)
        if not relaunch and self.system.running(dest):
            raise Failure('app_running', 'The target app is running; nothing was replaced.', **details)
        receipt = read_json(self.receipt)
        if (not relaunch and old_digest == record['digest'] and receipt_matches(receipt, dest, old_digest)
                and same_release(receipt, record)):
            return dict(status='up_to_date', **details)
        if not self.system.accessible(self.applications) or (old and not self.system.accessible(dest)):
            raise Failure('permission_denied', f'Cannot write to {self.applications} or replace {dest}.', **details)
        if shutil.disk_usage(self.applications).free < size + 16 * 2**20:
            raise Failure('insufficient_space', f'Not enough room for a sibling copy in {self.applications}.', **details)

        tx = dict(token=uuid.uuid4().hex, old=old, old_digest=old_digest, new=None, destination=str(dest), relaunch=relaunch)
        scratch = self.scratch(tx)
        incoming = scratch / PRODUCT
        quit_completed = False
        scratch.mkdir(mode=0o700)
        tx['scratch_id'] = identity(scratch)
        try:
            sync_dir(self.applications)
            write_json(self.journal, tx)
            self.system.copy(staged, incoming)
            copied, _ = inspect_bundle(incoming, self.system)
            if copied != record['digest']:
                raise Failure('copy_failed', 'Temporary sibling did not match the staged bundle.')
            tx['new'] = identity(incoming)
            write_json(self.journal, tx)
            self.verify_previous(old, old_digest)
            if relaunch:
                running = self.system.running(dest)
                if running:
                    self.system.quit(dest, running)
                    quit_completed = True
            self.verify_previous(old, old_digest)
            if self.system.running(dest):
                raise Failure('app_running', 'The target app opened before replacement; nothing was replaced.')
            if self.destination_identity() != old:
                raise Failure('destination_changed', 'Destination changed immediately before replacement.')
            rename(incoming, dest, swap=bool(old))
            sync_dir(scratch)
            sync_dir(self.applications)
            if (self.destination_identity() != tx['new'] or identity(incoming) != old
                    or (old and inspect_bundle(incoming, self.system)[0] != old_digest)
                    or inspect_bundle(dest, self.system)[0] != record['digest']):
                raise Failure('replacement_failed', 'Installed bundle or backup did not match preflight.')
            write_json(self.receipt, dict(record, transaction=tx['token']))
        except (OSError, Failure) as exc:
            try:
                recovered = self.recover()
                if recovered is None and identity(scratch) == tx['scratch_id']:
                    scratch.rmdir()  # The journal was never published; no copy or swap took place.
            except (Failure, OSError) as recovery:
                if isinstance(recovery, OSError):
                    recovery = Failure('recovery_required', str(recovery), backup_path=str(incoming))
                raise Failure(recovery.status, f'{exc}; rollback not completed: {recovery}',
                              **details, **recovery.details) from exc
            result = dict(details)
            if recovered and recovered['recovery'] == 'committed':
                result.update({k: v for k, v in recovered.items() if k != 'status'})
                raise Failure('post_commit_failed', f'Installed, but finalization failed: {exc}', **result) from exc
            if quit_completed and old:
                try:
                    self.verify_previous(old, old_digest)
                    if not self.system.running(dest):
                        self.system.open(dest)
                        result['previous_reopened'] = True
                except (OSError, Failure) as reopen:
                    result['restore_launch_error'] = str(reopen)
                    result['recovery_instructions'] = f'The previous copy is at {dest}; open it manually.'
            status = exc.status if isinstance(exc, Failure) else 'replacement_failed'
            raise Failure(status, str(exc), **result) from exc

        if relaunch:
            try:
                self.system.open(dest)
            except (OSError, Failure) as exc:
                self.finish(scratch, tx['scratch_id'], keep_backup=bool(old))
                raise Failure('launch_failed', f'Installed and verified, but could not reopen {dest}: {exc}',
                              **details, installed=True, backup_path=str(incoming) if old else None,
                              recovery_instructions='Try opening the installed path manually. Keep the backup until the new app is verified.') from exc
        if relaunch:
            write_json(self.journal, dict(tx, relaunch_done=True))
        self.finish(scratch, tx['scratch_id'])
        return dict(status='installed', relaunched=relaunch, **details)

    def require_no_recovery(self):
        if read_json(self.journal) is not None:
            raise Failure('recovery_required', f'Interrupted install found at {self.journal}. Run install with a stage ID to recover.')
        return None
