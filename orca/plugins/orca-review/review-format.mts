export const MAX_SNAPSHOT_BYTES = 1024 * 1024
export const MAX_VISIBLE_DIFF_ROWS = 6000
export const MAX_COMMENT_LENGTH = 4000

export type Side = 'old' | 'new'
export type CommentAnchor = { path: string; side: Side; line: number }
export type CommentMessage = {
  id: string
  author: 'human' | 'agent'
  body: string
  createdAt: string
}
export type ReviewComment = CommentAnchor & CommentMessage & { replyTo?: string }
export const scopes = ['unstaged', 'staged', 'branch', 'pr'] as const
export type Scope = typeof scopes[number]
export const commitPattern = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/
export const githubRepoName = '[a-z0-9][a-z0-9-]*\\/(?!\\.{1,2}(?:/|$))[a-z0-9_.-]+'
export const githubPRPattern = new RegExp(`^https://github\\.com/(${githubRepoName})/pull/([1-9][0-9]*)$`, 'i')
export type Revision = { base: string; head: string; mergeBase: string; pr?: string }
export type Change = { path: string; oldPath?: string; status: string; patch: string }
export type Snapshot = {
  version: 1
  diffId: string
  scope: Scope
  capturedAt: string
  revision?: Revision
  files: Change[]
  comments: ReviewComment[]
}

const statusPattern = /^[ACDMRT][0-9]*$/

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function isChange(value: unknown): value is Change {
  return record(value) && typeof value.path === 'string' && value.path.length > 0 &&
    (value.oldPath === undefined || (typeof value.oldPath === 'string' && value.oldPath.length > 0)) &&
    typeof value.status === 'string' && statusPattern.test(value.status) &&
    typeof value.patch === 'string' && value.patch.startsWith('diff --git ')
}

function isComment(value: unknown): value is ReviewComment {
  return record(value) && typeof value.id === 'string' && value.id.length > 0 &&
    (value.author === 'human' || value.author === 'agent') &&
    (value.replyTo === undefined || (typeof value.replyTo === 'string' && value.replyTo.length > 0)) &&
    typeof value.body === 'string' && value.body.trim().length > 0 && value.body.length <= MAX_COMMENT_LENGTH &&
    typeof value.createdAt === 'string' && Number.isFinite(Date.parse(value.createdAt)) &&
    typeof value.path === 'string' && value.path.length > 0 &&
    (value.side === 'old' || value.side === 'new') &&
    typeof value.line === 'number' && Number.isSafeInteger(value.line) && value.line > 0
}

export function sameAnchor(first: CommentAnchor, second: CommentAnchor): boolean {
  return first.path === second.path && first.side === second.side && first.line === second.line
}

function belongsToThread(reply: ReviewComment, root: ReviewComment | undefined): boolean {
  return !!root && root.replyTo === undefined && sameAnchor(reply, root)
}

function readRevision(value: unknown, scope: Scope): Revision | undefined {
  if (scope === 'staged' || scope === 'unstaged') {
    if (value === undefined) return undefined
  } else if (record(value)) {
    const { base, head, mergeBase, pr } = value
    const validPR = scope === 'pr' ? typeof pr === 'string' && githubPRPattern.test(pr) : pr === undefined
    if (validPR && typeof base === 'string' && commitPattern.test(base) &&
        typeof head === 'string' && commitPattern.test(head) &&
        typeof mergeBase === 'string' && commitPattern.test(mergeBase)) {
      return { base, head, mergeBase, ...(typeof pr === 'string' ? { pr } : {}) }
    }
  }
  throw new Error('Invalid revision for this review snapshot.')
}

export function readSnapshot(text: string): Snapshot {
  const value: unknown = JSON.parse(text)
  if (!record(value) || value.version !== 1 ||
      typeof value.diffId !== 'string' || !/^[a-f0-9]{64}$/.test(value.diffId) ||
      !scopes.includes(value.scope as Scope) ||
      typeof value.capturedAt !== 'string' || !Number.isFinite(Date.parse(value.capturedAt)) ||
      !Array.isArray(value.files) || !value.files.every(isChange)) {
    throw new Error('Expected a version 1 Orca review snapshot.')
  }
  const comments = value.comments === undefined ? [] : value.comments
  if (!Array.isArray(comments) || !comments.every(isComment)) throw new Error('Invalid review comments.')
  const byId = new Map(comments.map((comment) => [comment.id, comment]))
  if (byId.size !== comments.length ||
      comments.some((note) => note.replyTo !== undefined && !belongsToThread(note, byId.get(note.replyTo)))) {
    throw new Error('Invalid review threads.')
  }
  const scope = value.scope as Scope
  const revision = readRevision(value.revision, scope)
  return {
    version: 1, diffId: value.diffId, scope,
    capturedAt: value.capturedAt, ...(revision ? { revision } : {}), files: value.files, comments
  }
}

export function serializeSnapshot({ version, diffId, scope, capturedAt, revision, files, comments }: Snapshot): string {
  // Use the same field order for equivalent editor and disk snapshots (also hashed by Notify agent).
  const text = JSON.stringify({ version, diffId, scope, capturedAt, revision, files, comments }) + '\n'
  if (new TextEncoder().encode(text).byteLength > MAX_SNAPSHOT_BYTES) {
    throw new Error('Review snapshots are limited to 1 MiB.')
  }
  return text
}

export function anchorLine(row: DiffRow, side: Side): number | undefined {
  return side === 'old' ? row.oldLine : row.newLine
}

export function appendComment(snapshot: Snapshot, comment: ReviewComment): Snapshot {
  const note = { ...comment, body: comment.body.trim() }
  if (!isComment(note)) throw new Error(`Enter a comment of 1–${MAX_COMMENT_LENGTH} characters on a diff line.`)
  if (snapshot.comments.some(({ id }) => id === note.id)) throw new Error('Comment ID already exists.')
  if (note.replyTo !== undefined && !belongsToThread(note, snapshot.comments.find(({ id }) => id === note.replyTo))) {
    throw new Error('That reply does not belong to a thread in this snapshot.')
  }
  const file = snapshot.files.find(({ path }) => path === note.path)
  if (!file || !diffRows(file.patch).slice(0, MAX_VISIBLE_DIFF_ROWS).some((row) => anchorLine(row, note.side) === note.line)) {
    throw new Error('That file, side, and line are not visible in this snapshot.')
  }
  const updated = { ...snapshot, comments: [...snapshot.comments, note] }
  serializeSnapshot(updated)
  return updated
}

export function appendReply(snapshot: Snapshot, threadId: string, message: CommentMessage): Snapshot {
  const root = snapshot.comments.find(({ id, replyTo }) => id === threadId && replyTo === undefined)
  if (!root) throw new Error('Thread not found. Reply to the original comment ID.')
  const { path, side, line } = root
  return appendComment(snapshot, { ...message, path, side, line, replyTo: threadId })
}

export function sameDiff(first: Snapshot, second: Snapshot): boolean {
  return first.diffId === second.diffId && first.scope === second.scope &&
    first.revision?.base === second.revision?.base && first.revision?.head === second.revision?.head &&
    first.revision?.mergeBase === second.revision?.mergeBase && first.revision?.pr === second.revision?.pr &&
    first.files.length === second.files.length && first.files.every((file, index) => {
      const other = second.files[index]
      return file.path === other.path && file.oldPath === other.oldPath &&
        file.status === other.status && file.patch === other.patch
    })
}

// The snapshot is immutable; merge independent additions, never re-anchor comments on a new patch.
export function mergeComments(base: Snapshot, outside: Snapshot, mine: Snapshot): Snapshot {
  if (!sameDiff(base, outside) || !sameDiff(base, mine)) return outside
  const seen = new Set([...base.comments, ...outside.comments].map(({ id }) => id))
  const local = mine.comments.filter(({ id }) => !seen.has(id))
  const roots = new Map([...outside.comments, ...local]
    .filter(({ replyTo }) => replyTo === undefined).map((root) => [root.id, root]))
  const applicable = local.filter((note) => note.replyTo === undefined || belongsToThread(note, roots.get(note.replyTo)))
  return applicable.length ? { ...outside, comments: [...outside.comments, ...applicable] } : outside
}

// One Git invocation supplies NUL-delimited paths and the patch in the same file order.
export function splitGitDiff(output: string): Change[] {
  if (!output) return []

  const boundary = output.indexOf('\0\0')
  if (boundary < 0) throw new Error('Git did not return a raw/patch boundary.')
  const fields = output.slice(0, boundary).split('\0')
  const patches = output.slice(boundary + 2).split(/(?=^diff --git )/m)
  const changes: Change[] = []
  let chunk = 0
  for (let i = 0; i < fields.length;) {
    const status = /^:[0-7]+ [0-7]+ [a-f0-9]+ [a-f0-9]+ ([A-Z][0-9]*)$/.exec(fields[i++])?.[1]
    if (status === 'U') throw new Error('Resolve the merge conflicts before capturing a review.')
    if (!status || !statusPattern.test(status)) throw new Error('Unexpected Git raw diff status.')

    const sourcePath = fields[i++]
    const moved = status.startsWith('R') || status.startsWith('C')
    const path = moved ? fields[i++] : sourcePath
    // Git emits a delete patch followed by an add patch for a type change (e.g. symlink → file).
    const filePatches = patches.slice(chunk, chunk + (status === 'T' ? 2 : 1))
    chunk += status === 'T' ? 2 : 1
    if (!path || !sourcePath || chunk > patches.length ||
        filePatches.some((part) => !part.startsWith('diff --git '))) {
      throw new Error('Could not match the Git patch to its changed files.')
    }
    changes.push({ path, ...(moved ? { oldPath: sourcePath } : {}), status, patch: filePatches.join('') })
  }
  if (chunk !== patches.length) throw new Error('Could not match the Git patch to its changed files.')
  return changes
}

export type DiffRow = {
  kind: 'hunk' | 'context' | 'added' | 'removed' | 'meta'
  text: string
  oldLine?: number
  newLine?: number
}

export function diffRows(patch: string): DiffRow[] {
  const rows: DiffRow[] = []
  const lines = patch.split('\n')
  if (lines.at(-1) === '') lines.pop()
  let oldLine = 0
  let newLine = 0
  let oldLeft = 0
  let newLeft = 0
  for (const line of lines) {
    const hunk = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(line)
    if (hunk) {
      oldLine = Number(hunk[1])
      newLine = Number(hunk[3])
      oldLeft = Number(hunk[2] ?? 1)
      newLeft = Number(hunk[4] ?? 1)
      rows.push({ kind: 'hunk', text: line })
    } else if (line.startsWith('-') && oldLeft > 0) {
      rows.push({ kind: 'removed', oldLine: oldLine++, text: line.slice(1) })
      oldLeft--
    } else if (line.startsWith('+') && newLeft > 0) {
      rows.push({ kind: 'added', newLine: newLine++, text: line.slice(1) })
      newLeft--
    } else if (line.startsWith(' ') && oldLeft > 0 && newLeft > 0) {
      rows.push({ kind: 'context', oldLine: oldLine++, newLine: newLine++, text: line.slice(1) })
      oldLeft--
      newLeft--
    } else if (!/^(?:diff --git |index |--- |\+\+\+ )/.test(line)) {
      rows.push({ kind: 'meta', text: line })
    }
  }
  return rows
}
