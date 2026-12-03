import { execFileSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { mkdirSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import {
  commitPattern, githubPRPattern, githubRepoName, MAX_SNAPSHOT_BYTES, serializeSnapshot, splitGitDiff,
  type Revision, type Snapshot
} from './review-format.mts'

type Capture = { scope: 'unstaged' | 'staged' } | { scope: 'branch'; base: string } | { scope: 'pr'; pr: string }

function run(cwd: string, executable: string, args: string[]): string {
  return execFileSync(executable, args, {
    cwd, encoding: 'utf8', maxBuffer: MAX_SNAPSHOT_BYTES, timeout: 60_000,
    stdio: ['ignore', 'pipe', 'pipe']
  })
}

const git = (cwd: string, args: string[]) => run(cwd, 'git', ['--no-replace-objects', ...args])

function parseArgs(args: string[]): Capture {
  const [flag, value] = args
  if (args.length === 0) return { scope: 'unstaged' }
  if (args.length === 1 && flag === '--staged') return { scope: 'staged' }
  if (args.length === 2 && value && !value.startsWith('-')) {
    if (flag === '--base') return { scope: 'branch', base: value }
    if (flag === '--pr') return { scope: 'pr', pr: value }
  }
  throw new Error('Usage: node capture.mts [--staged | --base <ref> | --pr <number-or-GitHub-URL>]')
}

function resolveCommit(root: string, ref: string) {
  try {
    return git(root, ['rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`]).trim()
  } catch {
    throw new Error(`Cannot resolve ${JSON.stringify(ref)} to a local commit.`)
  }
}

function mergeBase(root: string, base: string, head: string) {
  let result: string
  try {
    result = git(root, ['merge-base', '--all', base, head]).trim()
  } catch {
    throw new Error('The base and head do not have an available common ancestor.')
  }
  if (!commitPattern.test(result)) throw new Error('The base and head have multiple merge bases; cannot pin a single diff.')
  return result
}

const repoPattern = new RegExp(`^${githubRepoName}$`, 'i')
const remotePattern = new RegExp(`^(?:https://github\\.com/|git@github\\.com:|ssh://git@github\\.com/)(${githubRepoName})$`, 'i')

function matchRemote(root: string, repo: string) {
  // Match a configured fetch URL, not an arbitrary URL returned by remote metadata.
  for (const name of git(root, ['remote']).trim().split('\n').filter(Boolean)) {
    const url = git(root, ['config', '--get', `remote.${name}.url`]).trim()
    if (remotePattern.exec(url.replace(/\/$/, '').replace(/\.git$/i, ''))?.[1].toLowerCase() === repo.toLowerCase()) {
      return url
    }
  }
  throw new Error(`Run capture in an Orca worktree with a GitHub fetch remote for ${repo}.`)
}

function prRevision(root: string, input: string): Revision {
  const url = githubPRPattern.exec(input)
  const number = url?.[2] ?? (/^[1-9][0-9]*$/.test(input) ? input : undefined)
  if (!number) throw new Error('Pass a PR number or a https://github.com/OWNER/REPO/pull/NUMBER URL.')
  const repo = url?.[1] ?? run(root, 'gh', ['repo', 'view', '--json', 'nameWithOwner', '--jq', '.nameWithOwner']).trim()
  if (!repoPattern.test(repo)) throw new Error('Could not determine the GitHub repository for this PR.')
  const remote = matchRemote(root, repo)
  const pr = JSON.parse(run(root, 'gh', ['api', '--hostname', 'github.com', '--method', 'GET',
    `repos/${repo}/pulls/${number}`, '--jq', '{base: .base.sha, head: .head.sha}'])) as { base?: unknown; head?: unknown }
  const { base, head } = pr
  if (typeof base !== 'string' || !commitPattern.test(base) || typeof head !== 'string' || !commitPattern.test(head)) {
    throw new Error('GitHub did not report valid base and head commit IDs.')
  }

  function hasCommit(id: string) {
    try { return git(root, ['cat-file', '-t', id]).trim() === 'commit' } catch { return false }
  }
  const missing = [...new Set([base, head])].filter((id) => !hasCommit(id))
  if (missing.length) {
    try {
      git(root, ['fetch', '--no-tags', '--no-prune', '--no-prune-tags', '--no-recurse-submodules',
        '--no-write-fetch-head', '--no-auto-maintenance', '--', remote, ...missing])
    } catch {
      throw new Error('Could not fetch the pinned PR commits. Check Git credentials for the matching remote and retry capture.')
    }
    if (!missing.every(hasCommit)) throw new Error('A pinned PR commit is still missing after fetching.')
  }
  return { base, head, mergeBase: mergeBase(root, base, head), pr: `https://github.com/${repo}/pull/${number}` }
}

function capture(input: Capture): string {
  const root = realpathSync(git(process.cwd(), ['rev-parse', '--show-toplevel']).replace(/\r?\n$/, ''))
  const { scope } = input
  const relative = `.tmp/orca-review/${scope}-${randomUUID().slice(0, 8)}.orca-review.json`
  try {
    git(root, ['check-ignore', '--quiet', '--', relative])
  } catch {
    throw new Error('The snapshot location is not ignored by Git. Ignore .tmp/orca-review/ first.')
  }

  let revision: Revision | undefined
  if (scope === 'branch' || scope === 'pr') {
    if (git(root, ['rev-parse', '--is-shallow-repository']).trim() === 'true') {
      throw new Error('Branch and PR capture require a non-shallow checkout to find the correct merge base.')
    }
    if (scope === 'branch') {
      const base = resolveCommit(root, input.base)
      const head = resolveCommit(root, 'HEAD')
      revision = { base, head, mergeBase: mergeBase(root, base, head) }
    } else {
      revision = prRevision(root, input.pr)
    }
  }
  const output = git(root, [
    'diff', ...(scope === 'staged' ? ['--cached'] : []), '--raw', '-z', '--patch',
    '--no-color', '--no-ext-diff', '--no-textconv', '--no-relative', '--find-renames',
    '--submodule=short', '--output-indicator-new=+', '--output-indicator-old=-',
    '--output-indicator-context= ', '--unified=3', ...(revision ? [revision.mergeBase, revision.head] : []), '--'
  ])
  const diffId = createHash('sha256').update(scope + '\0')
  if (revision) diffId.update(JSON.stringify(revision) + '\0')
  const snapshot: Snapshot = {
    version: 1, diffId: diffId.update(output).digest('hex'), scope, capturedAt: new Date().toISOString(),
    ...(revision ? { revision } : {}), files: splitGitDiff(output), comments: []
  }
  const contents = serializeSnapshot(snapshot)

  const path = join(root, relative)
  const directory = dirname(path)
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  if (realpathSync(directory) !== directory) throw new Error('The review directory must not be a symlink.')
  writeFileSync(path, contents, { flag: 'wx', mode: 0o600 })
  return path
}

try {
  console.log(capture(parseArgs(process.argv.slice(2))))
} catch (error) {
  const cause = error as Error & { stderr?: string; code?: string }
  const detail = cause.code === 'ENOBUFS' ? 'Command output exceeds the 1 MiB snapshot limit.'
    : cause.stderr?.trim() || cause.message
  console.error(`Could not capture review: ${detail}`)
  process.exitCode = 1
}
