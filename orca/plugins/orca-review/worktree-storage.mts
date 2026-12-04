import { execFileSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import {
  closeSync, constants, fstatSync, linkSync, lstatSync, mkdirSync, openSync, readdirSync,
  readSync, realpathSync, statSync, unlinkSync, writeFileSync
} from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, isAbsolute, join, relative, sep } from 'node:path'
import { serializeSnapshot, type Snapshot } from './review-format.mts'

export type Worktree = { version: 1; worktreePath: string; gitCommonDir: string; gitCommonDirId: string }
export type PublishedReview = { snapshotPath: string; worktreeRoot?: string }
const metadataName = 'worktree.json'
const metadataLimit = 64 * 1024
const worktreeReviewParents = ['tmp', '.tmp']
const missing = (error: unknown) => (error as NodeJS.ErrnoException).code === 'ENOENT'
const alreadyExists = (error: unknown) => (error as NodeJS.ErrnoException).code === 'EEXIST'

export function resolveWorktree(cwd: string, gitOptions: readonly string[] = []): Worktree {
  const gitPath = (...args: string[]) => realpathSync(execFileSync('git', [...gitOptions, 'rev-parse', ...args], {
    cwd, encoding: 'utf8', timeout: 5000, stdio: ['ignore', 'pipe', 'pipe']
  }).replace(/\r?\n$/, ''))
  const worktreePath = gitPath('--show-toplevel')
  const gitCommonDir = gitPath('--path-format=absolute', '--git-common-dir')
  // Identify the Git repository, not a remote or a checkout generation. A different
  // repository installed at the same path must not inherit the snapshots.
  return { version: 1, worktreePath, gitCommonDir, gitCommonDirId: gitDirectoryIdentity(gitCommonDir) }
}

function gitDirectoryIdentity(path: string) {
  const stat = statSync(path, { bigint: true })
  return `${stat.dev}:${stat.ino}:${stat.birthtimeNs}`
}

function directoryName(worktreePath: string) {
  const name = basename(worktreePath).replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64)
  const hash = createHash('sha256').update(worktreePath).digest('hex').slice(0, 16)
  return `${name || 'worktree'}-${hash}`
}

// An untrusted writable ancestor could replace otherwise safe path components.
function trustedAncestry(directory: string): boolean {
  const uid = process.getuid?.()
  const parent = dirname(directory)
  if (directory !== parent && !trustedAncestry(parent)) return false
  const stat = lstatSync(directory, { throwIfNoEntry: false })
  if (!stat?.isDirectory() || (uid !== undefined && stat.uid !== uid && stat.uid !== 0)) return false
  // A root-/user-owned sticky directory (e.g. /tmp) protects entries owned by us or root.
  return !(stat.mode & 0o022) || !!(stat.mode & 0o1000)
}

function storageRoot(home: string) {
  const path = realpathSync(home)
  if (!trustedAncestry(path)) throw new Error('The home directory has unsafe ownership or permissions.')
  return join(path, '.local', 'share', 'orca-review', 'worktrees')
}

function outsideWorktree(directory: string, worktreePath: string) {
  const fromWorktree = relative(worktreePath, directory)
  return isAbsolute(fromWorktree) || fromWorktree === '..' || fromWorktree.startsWith(`..${sep}`)
}

// Check each component before descending. Recursive mkdir could follow an existing symlink.
function managedDirectory(path: string, create: boolean, privateMode: boolean) {
  if (create) {
    try { mkdirSync(path, { mode: 0o700 }) } catch (error) { if (!alreadyExists(error)) throw error }
  }
  const stat = lstatSync(path, { throwIfNoEntry: false })
  if (!stat) return false
  if (!stat.isDirectory() || realpathSync(path) !== path) {
    throw new Error(`Review storage is not a real directory: ${path}`)
  }
  const uid = process.getuid?.()
  if ((uid !== undefined && uid !== stat.uid) || (stat.mode & (privateMode ? 0o077 : 0o022))) {
    throw new Error(`Review storage has unsafe ownership or permissions: ${path}`)
  }
  return true
}

function checkStorageDirectory(directory: string, create: boolean) {
  const worktrees = dirname(directory)
  const store = dirname(worktrees)
  const share = dirname(store)
  return managedDirectory(dirname(share), create, false) && managedDirectory(share, create, false) &&
    managedDirectory(store, create, true) && managedDirectory(worktrees, create, true) &&
    managedDirectory(directory, create, true)
}

function readMetadata(directory: string): Worktree | undefined {
  let fd: number
  try { fd = openSync(join(directory, metadataName), constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK) }
  catch (error) { if (missing(error)) return; throw error }
  try {
    const stat = fstatSync(fd)
    const uid = process.getuid?.()
    if (!stat.isFile() || stat.size > metadataLimit || (stat.mode & 0o077) || (uid !== undefined && stat.uid !== uid)) {
      throw new Error(`Unsafe ${metadataName} in ${directory}`)
    }
    const bytes = Buffer.alloc(stat.size + 1)
    const length = readSync(fd, bytes, 0, bytes.length, 0)
    if (length !== stat.size) throw new Error(`Review storage metadata changed in ${directory}`)
    const data = JSON.parse(bytes.toString('utf8', 0, length)) as Partial<Worktree> | null
    if (data?.version !== 1 || typeof data.worktreePath !== 'string' || !isAbsolute(data.worktreePath) ||
        typeof data.gitCommonDir !== 'string' || !isAbsolute(data.gitCommonDir) ||
        typeof data.gitCommonDirId !== 'string' || !/^\d+:\d+:-?\d+$/.test(data.gitCommonDirId)) {
      throw new Error(`Invalid ${metadataName} in ${directory}`)
    }
    return { version: 1, worktreePath: data.worktreePath, gitCommonDir: data.gitCommonDir, gitCommonDirId: data.gitCommonDirId }
  } finally { closeSync(fd) }
}

function initializeMetadata(directory: string, worktree: Worktree) {
  // Publish a complete file without replacing metadata another capture may have written.
  const temp = join(dirname(directory), `.worktree-${randomUUID()}.tmp`)
  writeFileSync(temp, JSON.stringify(worktree, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
  try { linkSync(temp, join(directory, metadataName)) }
  catch (error) { if (!alreadyExists(error)) throw error }
  finally { unlinkSync(temp) }
}

function verifyMetadata(directory: string, worktree: Worktree, metadata = readMetadata(directory)) {
  if (!metadata || metadata.worktreePath !== worktree.worktreePath || metadata.gitCommonDir !== worktree.gitCommonDir ||
      metadata.gitCommonDirId !== worktree.gitCommonDirId) {
    throw new Error(`Review storage does not match this Git worktree: ${directory}`)
  }
}

export function storageDirectory(worktree: Worktree, { home = homedir(), create = false } = {}) {
  const directory = join(storageRoot(home), directoryName(worktree.worktreePath))
  if (!outsideWorktree(directory, worktree.worktreePath)) {
    if (!create) return
    throw new Error('Review storage must be outside the Git worktree.')
  }
  if (!checkStorageDirectory(directory, create)) return
  if (create && !readMetadata(directory) && readdirSync(directory).length === 0) {
    initializeMetadata(directory, worktree)
  }
  verifyMetadata(directory, worktree)
  return directory
}

function assertWorktreeUnchanged(worktree: Worktree) {
  if (realpathSync(worktree.worktreePath) !== worktree.worktreePath || gitDirectoryIdentity(worktree.gitCommonDir) !== worktree.gitCommonDirId) {
    throw new Error('The Git worktree changed since capture; snapshot was not saved.')
  }
}

function snapshotPaths(directory: string, scope: Snapshot['scope']) {
  return {
    path: join(directory, `${scope}-${randomUUID().slice(0, 8)}.orca-review.json`),
    temp: join(directory, `.review-${randomUUID()}.tmp`),
  }
}

function writeSnapshot({ path, temp }: ReturnType<typeof snapshotPaths>, contents: string) {
  // Publish a complete new file; never replace a review an editor could already hold.
  writeFileSync(temp, contents, { flag: 'wx', mode: 0o600 })
  try { linkSync(temp, path) } finally { unlinkSync(temp) }
  return path
}

function publishPrivateSnapshot(worktree: Worktree, snapshot: Snapshot): string {
  assertWorktreeUnchanged(worktree)
  const contents = serializeSnapshot(snapshot)
  const directory = storageDirectory(worktree, { create: true })
  if (!directory) throw new Error('Review storage became unavailable during capture.')
  return writeSnapshot(snapshotPaths(directory, snapshot.scope), contents)
}

function gitIgnores(worktreePath: string, path: string) {
  try {
    execFileSync('git', ['--no-lazy-fetch', '--no-optional-locks', '--no-replace-objects', '-c', 'core.fsmonitor=false',
      'check-ignore', '--quiet', '--', relative(worktreePath, path)], {
      cwd: worktreePath, timeout: 1_000, stdio: 'ignore',
    })
    return true
  } catch {
    // A failed or unsupported check does not prove this path is ignored.
    return false
  }
}

/** Save a review for an explicitly targeted workspace without changing Git ignore rules. */
export function publishWorktreeSnapshot(worktree: Worktree, snapshot: Snapshot): string | undefined {
  assertWorktreeUnchanged(worktree)
  if (!trustedAncestry(worktree.worktreePath)) return
  for (const name of worktreeReviewParents) {
    const parent = join(worktree.worktreePath, name)
    const directory = join(parent, 'orca-review')
    try {
      // Check existing components before asking Git about a path that could traverse a symlink.
      if (managedDirectory(parent, false, false)) managedDirectory(directory, false, true)
    } catch { continue }
    const paths = snapshotPaths(directory, snapshot.scope)
    // Check the exact paths, not just the directory: Git can unignore individual files.
    if (!gitIgnores(worktree.worktreePath, paths.path) || !gitIgnores(worktree.worktreePath, paths.temp)) continue
    const contents = serializeSnapshot(snapshot)
    managedDirectory(parent, true, false)
    managedDirectory(directory, true, true)
    return writeSnapshot(paths, contents)
  }
}

export function publishReviewSnapshot(worktree: Worktree, snapshot: Snapshot): PublishedReview {
  const snapshotPath = publishWorktreeSnapshot(worktree, snapshot)
  return snapshotPath ? { snapshotPath, worktreeRoot: worktree.worktreePath }
    : { snapshotPath: publishPrivateSnapshot(worktree, snapshot) }
}

// Older captures, or manually opened external files, open in their parent folder workspace. Only an
// exact, verified storage directory can stand in for its originating Git worktree.
export function worktreeForStorageFolder(directory: string, home = homedir()) {
  if (dirname(directory) !== storageRoot(home) || !checkStorageDirectory(directory, false)) return
  const metadata = readMetadata(directory)
  if (!metadata || basename(directory) !== directoryName(metadata.worktreePath) ||
      !outsideWorktree(directory, metadata.worktreePath)) return
  const worktree = resolveWorktree(metadata.worktreePath)
  verifyMetadata(directory, worktree, metadata)
  return worktree
}

export function savedReviewDirectories(worktree: Worktree, home = homedir()) {
  const directories: string[] = []
  const storage = storageDirectory(worktree, { home })
  if (storage) directories.push(storage)
  for (const name of worktreeReviewParents) {
    const directory = join(worktree.worktreePath, name, 'orca-review')
    // Legacy locations need not have private modes, but must not redirect elsewhere.
    if (trustedAncestry(directory) && realpathSync(directory) === directory) directories.push(directory)
  }
  return directories
}
