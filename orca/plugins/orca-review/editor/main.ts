import {
  appendComment, appendReply, diffRows, MAX_COMMENT_LENGTH, MAX_VISIBLE_DIFF_ROWS, sameAnchor, sameDiff,
  type Change, type CommentAnchor, type ReviewComment, type Side, type Snapshot
} from '../review-format.mts'
import { showAgentPicker } from './notify'
import { startReviewSession } from './sync'

const root = document.getElementById('review')!
let activePath: string | undefined
let previousSnapshot: Snapshot | undefined
type CommentTarget = CommentAnchor & { threadId?: string }
let draft: (CommentTarget & { body: string }) | undefined

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K, className: string, text?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

const status = element('p', 'review-status')
status.setAttribute('role', 'status')

function header(snapshot?: Snapshot): HTMLElement {
  const bar = element('header', 'topbar')
  bar.append(element('h1', 'title', 'Review'), element('span', 'badge', 'Snapshot'))
  if (snapshot) {
    const { revision } = snapshot
    const scope = {
      staged: 'Staged changes',
      unstaged: 'Unstaged changes',
      branch: 'Branch changes',
      pr: `PR #${revision?.pr?.split('/').at(-1) ?? ''}`
    }[snapshot.scope]
    const count = snapshot.files.length
    const details = element('span', 'details', `${scope} · ${count} ${count === 1 ? 'file' : 'files'}`)
    if (revision) {
      details.title = [revision.pr, `Base tip: ${revision.base}`, `Merge base: ${revision.mergeBase}`, `Head: ${revision.head}`]
        .filter(Boolean).join('\n')
    }
    const id = element('code', 'diff-id', snapshot.diffId.slice(0, 8))
    id.title = `Captured ${snapshot.capturedAt} · ${snapshot.diffId}`
    const notify = element('button', 'comment-button toolbar-notify', 'Notify agent')
    notify.type = 'button'
    notify.onclick = () => showAgentPicker(snapshot)
    bar.append(details, id, notify)
  }
  return bar
}

const labels: Record<string, string> = {
  A: 'Added', C: 'Copied', D: 'Deleted', M: 'Modified', R: 'Renamed', T: 'Type changed'
}

function describeLine(side: Side, line: number) {
  return `${side === 'old' ? 'Old' : 'New'} line ${line}`
}

function sameTarget(first: CommentTarget, second: CommentTarget) {
  return first.threadId === second.threadId && sameAnchor(first, second)
}

function targetKey(target: CommentTarget) {
  return target.threadId === undefined ? `${target.side}:${target.line}` : `reply:${target.threadId}`
}

function focusTarget(parent: HTMLElement, target: CommentTarget) {
  parent.querySelector<HTMLButtonElement>(`[data-target="${CSS.escape(targetKey(target))}"]`)?.focus()
}

function annotationRow(child: HTMLElement) {
  const row = element('tr', 'annotation-row')
  const cell = element('td', 'annotation-cell')
  cell.colSpan = 3
  cell.append(child)
  row.append(cell)
  return row
}

function writeMessage(container: HTMLElement, comment: ReviewComment) {
  const info = element('div', 'comment-byline')
  info.append(element('strong', 'comment-author', comment.author === 'human' ? 'Human' : 'Agent'))
  if (comment.replyTo === undefined) {
    info.append(element('span', 'details', describeLine(comment.side, comment.line)))
  }
  container.append(info, element('p', 'comment-body', comment.body))
}

function threadCard(
  thread: ReviewComment, replies: ReviewComment[],
  start: (target: CommentTarget) => void, cancel: (target: CommentTarget) => void
) {
  const card = element('article', 'comment-card')
  writeMessage(card, thread)
  if (replies.length) {
    const list = element('ol', 'reply-list')
    list.setAttribute('aria-label', 'Replies')
    for (const reply of replies) {
      const item = element('li', 'reply-item')
      writeMessage(item, reply)
      list.append(item)
    }
    card.append(list)
  }
  if (!session.readOnly) {
    const { path, side, line, id } = thread
    const target = { path, side, line, threadId: id }
    if (draft && sameTarget(draft, target)) {
      card.append(commentForm(target, draft.body, () => cancel(target)))
    } else {
      const reply = element('button', 'comment-button reply-button', 'Reply')
      reply.type = 'button'
      reply.dataset.target = targetKey(target)
      reply.onclick = () => start(target)
      card.append(reply)
    }
  }
  return annotationRow(card)
}

function commentForm(target: CommentTarget, text: string, cancel: () => void) {
  const replying = target.threadId !== undefined
  const form = element('form', replying ? 'reply-composer' : 'comment-card composer')
  const location = describeLine(target.side, target.line).toLowerCase()
  const label = element('label', 'comment-label', replying ? 'Write a reply' : `Comment on ${location}`)
  const input = element('textarea', 'comment-input')
  input.name = 'comment'
  input.required = true
  input.maxLength = MAX_COMMENT_LENGTH
  input.rows = 3
  input.value = text
  input.oninput = () => { if (draft && sameTarget(draft, target)) draft.body = input.value }
  label.append(input)
  const controls = element('div', 'comment-actions')
  const cancelButton = element('button', 'comment-button', 'Cancel')
  cancelButton.type = 'button'
  cancelButton.onclick = cancel
  const submit = element('button', 'comment-button primary', replying ? 'Add reply' : 'Add comment')
  submit.type = 'submit'
  const error = element('p', 'comment-error')
  error.setAttribute('role', 'alert')
  controls.append(cancelButton, submit)
  form.append(label, error, controls)
  form.onsubmit = (event) => {
    event.preventDefault()
    try {
      const value = session.value
      if (!('snapshot' in value) || !previousSnapshot || !sameDiff(previousSnapshot, value.snapshot)) {
        throw new Error('The snapshot changed. Choose the line again.')
      }
      if (session.readOnly) throw new Error('This review is read-only.')
      const { threadId, ...anchor } = target
      const message = {
        body: input.value, id: crypto.randomUUID(), author: 'human' as const, createdAt: new Date().toISOString()
      }
      const snapshot = threadId === undefined
        ? appendComment(value.snapshot, { ...message, ...anchor })
        : appendReply(value.snapshot, threadId, message)
      session.change({ snapshot })
      draft = undefined
      status.textContent = ''
      renderValue(session.value)
      focusTarget(root, target)
      void session.flush().catch(() => { status.textContent = 'Orca could not apply the comment yet. Try saving the tab.' })
    } catch (reason) {
      error.textContent = (reason as Error).message
    }
  }
  return form
}

function renderFile(file: Change, notes: ReviewComment[], destination: HTMLElement, top = 0) {
  const heading = element('header', 'file-heading')
  heading.append(element('h2', 'file-title', file.path))
  if (file.oldPath) heading.append(element('div', 'details old-path', `From ${file.oldPath}`))

  const rows = diffRows(file.patch)
  const diff = element('div', 'diff')
  diff.tabIndex = 0
  diff.setAttribute('role', 'region')
  diff.setAttribute('aria-label', `Unified diff for ${file.path}`)

  function start(target: CommentTarget) {
    if (draft?.body.trim() && !sameTarget(draft, target)) {
      status.textContent = 'Add or cancel your current draft before starting another.'
      destination.querySelector('textarea')?.focus()
      return
    }
    if (!draft || !sameTarget(draft, target)) draft = { ...target, body: '' }
    status.textContent = ''
    renderFile(file, notes, destination, diff.scrollTop)
    destination.querySelector('textarea')?.focus()
  }

  function cancel(target: CommentTarget) {
    draft = undefined
    status.textContent = ''
    renderFile(file, notes, destination, diff.scrollTop)
    focusTarget(destination, target)
  }

  if (rows.length === 0) {
    diff.append(element('p', 'message', 'No line changes to display.'))
  } else {
    const table = element('table', 'patch')
    const cols = element('colgroup', '')
    cols.append(element('col', 'number-column'), element('col', 'number-column'), element('col', ''))
    const cells = element('thead', '')
    const columns = element('tr', 'column-headings')
    for (const label of ['Old', 'New', 'Change']) {
      const column = element('th', '', label)
      column.scope = 'col'
      columns.append(column)
    }
    cells.append(columns)
    const body = element('tbody', '')
    const threadsByLine = new Map<string, ReviewComment[]>()
    const repliesByThread = new Map<string, ReviewComment[]>()
    for (const note of notes) {
      const groups = note.replyTo === undefined ? threadsByLine : repliesByThread
      const key = note.replyTo ?? targetKey(note)
      const list = groups.get(key) ?? []
      list.push(note)
      groups.set(key, list)
    }
    for (const row of rows.slice(0, MAX_VISIBLE_DIFF_ROWS)) {
      const line = element('tr', row.kind)
      const text = element('td', 'code')
      const sign = row.kind === 'added' ? '+' : row.kind === 'removed' ? '−' : ''
      text.append(element('span', 'sign', sign), element('code', '', row.text))
      const anchors: CommentAnchor[] = []
      function gutter(side: Side, number: number | undefined) {
        const cell = element('td', 'number')
        if (number === undefined) return cell
        const anchor = { path: file.path, side, line: number }
        anchors.push(anchor)
        if (session.readOnly) {
          cell.textContent = String(number)
        } else {
          const button = element('button', 'line-button', String(number))
          button.type = 'button'
          button.dataset.target = targetKey(anchor)
          button.title = `Add comment on ${describeLine(side, number).toLowerCase()}`
          button.setAttribute('aria-label', button.title)
          button.onclick = () => start(anchor)
          cell.append(button)
        }
        return cell
      }
      line.append(gutter('old', row.oldLine), gutter('new', row.newLine), text)
      body.append(line)
      for (const anchor of anchors) {
        for (const thread of threadsByLine.get(targetKey(anchor)) ?? []) {
          body.append(threadCard(thread, repliesByThread.get(thread.id) ?? [], start, cancel))
        }
        if (draft && sameTarget(draft, anchor)) {
          body.append(annotationRow(commentForm(anchor, draft.body, () => cancel(anchor))))
        }
      }
    }
    table.append(cols, cells, body)
    diff.append(table)
    if (rows.length > MAX_VISIBLE_DIFF_ROWS) {
      diff.append(element('p', 'message', `Showing the first ${MAX_VISIBLE_DIFF_ROWS.toLocaleString()} rows of this file.`))
    }
  }

  if (!session.readOnly && rows.some((row) => row.oldLine || row.newLine)) {
    heading.append(element('div', 'details', 'Click an old or new line number to comment. Save the tab to keep your comments.'))
  }
  destination.replaceChildren(heading, diff)
  diff.scrollTop = top
}

function render(snapshot: Snapshot) {
  if (!snapshot.files.length) {
    activePath = undefined
    root.replaceChildren(header(snapshot), element('p', 'message',
      snapshot.scope === 'staged' ? 'No staged changes in this snapshot.' : 'No unstaged changes in this snapshot.'))
    return
  }
  const layout = element('div', 'layout')
  const files = element('nav', 'files')
  files.setAttribute('aria-label', 'Changed files')
  const list = element('ul', 'file-list')
  const destination = element('section', 'selected-file')
  const buttons: HTMLButtonElement[] = []

  const scrollTop = root.querySelector('.diff')?.scrollTop ?? 0
  const notesByPath = new Map<string, ReviewComment[]>()
  for (const note of snapshot.comments) {
    const notes = notesByPath.get(note.path) ?? []
    notes.push(note)
    notesByPath.set(note.path, notes)
  }

  function select(index: number, top = 0) {
    const file = snapshot.files[index]
    if (draft && draft.path !== file.path) {
      if (draft.body.trim()) {
        status.textContent = 'Add or cancel your current draft before switching files.'
        destination.querySelector('textarea')?.focus()
        return
      }
      draft = undefined
    }
    activePath = file.path
    buttons.forEach((button, i) => {
      if (i === index) button.setAttribute('aria-current', 'true')
      else button.removeAttribute('aria-current')
    })
    renderFile(file, notesByPath.get(file.path) ?? [], destination, top)
  }

  snapshot.files.forEach((file, index) => {
    const change = file.status[0]
    const button = element('button', 'file-button')
    button.type = 'button'
    button.title = `${labels[change]}: ${file.path}`
    button.append(element('span', `file-status status-${change}`, change), element('span', 'path', file.path))
    const count = notesByPath.get(file.path)?.filter(({ replyTo }) => replyTo === undefined).length
    if (count) {
      const badge = element('span', 'comment-count', `${count}`)
      badge.setAttribute('aria-label', `${count} ${count === 1 ? 'thread' : 'threads'}`)
      button.append(badge)
    }
    button.addEventListener('click', () => select(index))
    const item = element('li', '')
    item.append(button)
    list.append(item)
    buttons.push(button)
  })
  files.append(list)
  layout.append(files, destination)
  root.replaceChildren(header(snapshot), status, layout)
  select(Math.max(0, snapshot.files.findIndex((file) => file.path === activePath)), scrollTop)
}

function renderValue(value: typeof session.value) {
  if (!('snapshot' in value)) {
    previousSnapshot = undefined
    draft = undefined
    root.replaceChildren(header(), element('p', 'message error',
      'Could not read this review snapshot. Capture a new one and reopen it.'))
    return
  }
  if (!previousSnapshot || !sameDiff(previousSnapshot, value.snapshot)) {
    draft = undefined
    status.textContent = ''
  } else if (draft?.threadId !== undefined) {
    const target = draft
    if (!value.snapshot.comments.some((note) => note.id === target.threadId && note.replyTo === undefined && sameAnchor(note, target))) {
      draft = undefined
      status.textContent = 'The thread changed on disk. The reply draft was not saved.'
    }
  }
  const focused = document.activeElement instanceof HTMLTextAreaElement
  previousSnapshot = value.snapshot
  render(value.snapshot)
  if (focused) root.querySelector('textarea')?.focus({ preventScroll: true })
}

const editor = orca.document
if (!editor) throw new Error('Review must run in an Orca custom editor.')
const session = await startReviewSession(editor)
renderValue(session.value)
session.onReplace(renderValue)
