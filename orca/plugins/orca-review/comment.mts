import { randomUUID } from 'node:crypto'
import { readFileSync, realpathSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { appendComment, appendReply, readSnapshot, serializeSnapshot, type CommentMessage } from './review-format.mts'

function usage(): never {
  throw new Error([
    'Usage: node comment.mts <review.orca-review.json> <diff-id> <path> <old|new> <line> <body>',
    '       node comment.mts <review.orca-review.json> <diff-id> --reply-to <thread-id> <body>'
  ].join('\n'))
}

try {
  const [filename = '', diffId = '', ...args] = process.argv.slice(2)
  const [path, side, line] = args
  const isReply = args.length === 3 && path === '--reply-to' && !!side
  const isRoot = args.length === 4 && (side === 'old' || side === 'new') && /^[1-9]\d*$/.test(line)
  if (!filename.endsWith('.orca-review.json') || !/^[a-f0-9]{64}$/.test(diffId) || (!isReply && !isRoot)) usage()

  const file = realpathSync(filename)
  if (!file.endsWith('.orca-review.json')) throw new Error('Expected a local review snapshot file.')
  const original = readFileSync(file, 'utf8')
  const snapshot = readSnapshot(original)
  if (snapshot.diffId !== diffId) throw new Error('Diff ID changed. Read the review snapshot again.')
  const message: CommentMessage = {
    id: randomUUID(), author: 'agent', body: args.at(-1)!, createdAt: new Date().toISOString()
  }
  const result = isRoot
    ? appendComment(snapshot, { ...message, path, side, line: Number(line) })
    : appendReply(snapshot, side, message)
  const comment = result.comments.at(-1)!
  const updated = serializeSnapshot(result)

  const temporary = join(dirname(file), `.${basename(file)}.${comment.id}.tmp`)
  try {
    writeFileSync(temporary, updated, { flag: 'wx', mode: 0o600 })
    if (readFileSync(file, 'utf8') !== original) throw new Error('The review changed. Read it again before retrying.')
    renameSync(temporary, file)
  } finally {
    try { unlinkSync(temporary) } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }
  }

  console.log(JSON.stringify(comment))
} catch (error) {
  console.error(`Could not add comment: ${(error as Error).message}`)
  process.exitCode = 1
}
