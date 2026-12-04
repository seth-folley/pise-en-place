import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  commitPattern, githubPRPattern, githubRepoName, MAX_SNAPSHOT_BYTES, serializeSnapshot, splitGitDiff,
  type Revision, type Snapshot
} from './review-format.mts'
import { publishReviewSnapshot, resolveWorktree } from './worktree-storage.mts'

type PinnedPr = { pr: string; base: string; head: string }
type Capture = { scope: 'unstaged' | 'staged' } | { scope: 'branch'; base: string } |
  { scope: 'pr'; pr: string; pinned?: PinnedPr }
type Git = (args: string[]) => string
const noFetchOptions = ['--no-lazy-fetch', '--no-optional-locks', '-c', 'core.fsmonitor=false']

function run(cwd: string, executable: string, args: string[]): string {
  return execFileSync(executable, args, {
    cwd, encoding: 'utf8', maxBuffer: MAX_SNAPSHOT_BYTES, timeout: 60_000,
    stdio: ['ignore', 'pipe', 'pipe']
  })
}

function parseArgs(args: string[]): Capture {
  const [flag, value] = args
  if (args.length === 0) return { scope: 'unstaged' }
  if (args.length === 1 && flag === '--staged') return { scope: 'staged' }
  if (args.length === 2 && value && !value.startsWith('-')) {
    if (flag === '--base') return { scope: 'branch', base: value }
    if (flag === '--pr') return { scope: 'pr', pr: value }
  }
  // Internal handoff from Pi's already-verified PR metadata. No second GitHub observation.
  if (args.length === 5 && flag === '--no-fetch' && value === '--pinned-pr') {
    const [, , pr, base, head] = args
    if (!githubPRPattern.test(pr) || !commitPattern.test(base) || !commitPattern.test(head)) {
      throw new Error('A pinned PR requires a canonical GitHub PR URL and full base/head commit IDs.')
    }
    return { scope: 'pr', pr, pinned: { pr, base, head } }
  }
  throw new Error('Usage: node capture.mts [--staged | --base <ref> | --pr <number-or-GitHub-URL>]')
}

function resolveCommit(git: Git, ref: string) {
  try {
    return git(['rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`]).trim()
  } catch {
    throw new Error(`Cannot resolve ${JSON.stringify(ref)} to a local commit.`)
  }
}

function mergeBase(git: Git, base: string, head: string) {
  let result: string
  try {
    result = git(['merge-base', '--all', base, head]).trim()
  } catch {
    throw new Error('The base and head do not have an available common ancestor.')
  }
  if (!commitPattern.test(result)) throw new Error('The base and head have multiple merge bases; cannot pin a single diff.')
  return result
}

const repoPattern = new RegExp(`^${githubRepoName}$`, 'i')
const remotePattern = new RegExp(`^(?:https://github\\.com/|git@github\\.com:|ssh://git@github\\.com/)(${githubRepoName})$`, 'i')

function matchRemote(git: Git, repo: string) {
  // Match a configured fetch URL, not an arbitrary URL returned by remote metadata.
  for (const name of git(['remote']).trim().split('\n').filter(Boolean)) {
    const url = git(['config', '--get', `remote.${name}.url`]).trim()
    if (remotePattern.exec(url.replace(/\/$/, '').replace(/\.git$/i, ''))?.[1].toLowerCase() === repo.toLowerCase()) {
      return url
    }
  }
  throw new Error(`Run capture in an Orca worktree with a GitHub fetch remote for ${repo}.`)
}

function prRevision(root: string, git: Git, input: string): Revision {
  const url = githubPRPattern.exec(input)
  const number = url?.[2] ?? (/^[1-9][0-9]*$/.test(input) ? input : undefined)
  if (!number) throw new Error('Pass a PR number or a https://github.com/OWNER/REPO/pull/NUMBER URL.')
  const repo = url?.[1] ?? run(root, 'gh', ['repo', 'view', '--json', 'nameWithOwner', '--jq', '.nameWithOwner']).trim()
  if (!repoPattern.test(repo)) throw new Error('Could not determine the GitHub repository for this PR.')
  const remote = matchRemote(git, repo)
  const pr = JSON.parse(run(root, 'gh', ['api', '--hostname', 'github.com', '--method', 'GET',
    `repos/${repo}/pulls/${number}`, '--jq', '{base: .base.sha, head: .head.sha}'])) as { base?: unknown; head?: unknown }
  const { base, head } = pr
  if (typeof base !== 'string' || !commitPattern.test(base) || typeof head !== 'string' || !commitPattern.test(head)) {
    throw new Error('GitHub did not report valid base and head commit IDs.')
  }
  return pinnedRevision(git, { base, head, pr: `https://github.com/${repo}/pull/${number}` }, remote)
}

function pinnedRevision(git: Git, { base, head, pr }: PinnedPr, fetchRemote?: string): Revision {
  function hasCommit(id: string) {
    try { return git(['cat-file', '-t', id]).trim() === 'commit' } catch { return false }
  }
  const missing = [...new Set([base, head])].filter((id) => !hasCommit(id))
  if (missing.length) {
    if (!fetchRemote) throw new Error(`Required pinned PR commit(s) unavailable locally: ${missing.join(', ')}. No fetch was attempted.`)
    try {
      git(['fetch', '--no-tags', '--no-prune', '--no-prune-tags', '--no-recurse-submodules',
        '--no-write-fetch-head', '--no-auto-maintenance', '--', fetchRemote, ...missing])
    } catch {
      throw new Error('Could not fetch the pinned PR commits. Check Git credentials for the matching remote and retry capture.')
    }
    if (!missing.every(hasCommit)) throw new Error('A pinned PR commit is still missing after fetching.')
  }
  return { base, head, mergeBase: mergeBase(git, base, head), pr }
}

function capture(input: Capture, placementJson: boolean): string {
  const { scope } = input
  const pinned = scope === 'pr' ? input.pinned : undefined
  const gitOptions = ['--no-replace-objects', ...(pinned ? noFetchOptions : [])]
  const worktree = resolveWorktree(process.cwd(), pinned ? gitOptions : [])
  const root = worktree.worktreePath
  const git: Git = args => run(root, 'git', [...gitOptions, ...args])

  let revision: Revision | undefined
  if (scope === 'branch' || scope === 'pr') {
    if (git(['rev-parse', '--is-shallow-repository']).trim() === 'true') {
      throw new Error('Branch and PR capture require a non-shallow checkout to find the correct merge base.')
    }
    if (scope === 'branch') {
      const base = resolveCommit(git, input.base)
      const head = resolveCommit(git, 'HEAD')
      revision = { base, head, mergeBase: mergeBase(git, base, head) }
    } else if (pinned) {
      matchRemote(git, githubPRPattern.exec(pinned.pr)![1])
      revision = pinnedRevision(git, pinned)
    } else {
      revision = prRevision(root, git, input.pr)
    }
  }
  const diffArgs = [
    'diff', ...(scope === 'staged' ? ['--cached'] : []), '--raw', '-z', '--patch',
    '--no-color', '--no-ext-diff', '--no-textconv', '--no-relative', '--find-renames',
    '--submodule=short', '--output-indicator-new=+', '--output-indicator-old=-',
    '--output-indicator-context= ', '--unified=3', ...(revision ? [revision.mergeBase, revision.head] : []), '--'
  ]
  let output: string
  try { output = git(diffArgs) } catch (error) {
    const cause = error as Error & { code?: string; stderr?: string }
    if (!pinned || cause.code === 'ENOBUFS') throw error
    throw new Error(`Could not read the pinned diff with lazy fetching disabled: ${cause.stderr?.trim() || cause.message}`)
  }
  const diffId = createHash('sha256').update(scope + '\0')
  if (revision) diffId.update(JSON.stringify(revision) + '\0')
  const snapshot: Snapshot = {
    version: 1, diffId: diffId.update(output).digest('hex'), scope, capturedAt: new Date().toISOString(),
    ...(revision ? { revision } : {}), files: splitGitDiff(output), comments: []
  }
  if (!pinned) {
    const published = publishReviewSnapshot(worktree, snapshot)
    return placementJson ? JSON.stringify(published) : published.snapshotPath
  }
  // Do not publish an editable file until Pi has finished selecting its optional notes.
  const contents = serializeSnapshot(snapshot)
  return `{"worktree":${JSON.stringify(worktree)},"snapshot":${contents.trimEnd()}}`
}

try {
  const args = process.argv.slice(2)
  // Pi needs the exact worktree root; bare shell capture still prints just the path.
  const placementJson = args[0] === '--placement-json'
  console.log(capture(parseArgs(placementJson ? args.slice(1) : args), placementJson))
} catch (error) {
  const cause = error as Error & { stderr?: string; code?: string }
  const detail = cause.code === 'ENOBUFS' ? 'Command output exceeds the 1 MiB snapshot limit.'
    : cause.stderr?.trim() || cause.message
  console.error(`Could not capture review: ${detail}`)
  process.exitCode = 1
}
