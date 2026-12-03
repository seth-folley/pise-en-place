import type { EditorContent, EditorDocumentApi } from 'orca/frame'
import { mergeComments, readSnapshot, type Snapshot } from '../review-format.mts'

type ReviewDocument = { snapshot: Snapshot } | { original: EditorContent }

export function startReviewSession(editor: EditorDocumentApi) {
  return editor.session<ReviewDocument>({
    decode(content) {
      if (content.kind === 'text') {
        try { return { snapshot: readSnapshot(content.text) } } catch { /* Keep invalid input intact. */ }
      }
      return { original: content }
    },
    encode(value) {
      return 'snapshot' in value
        ? { kind: 'text', text: JSON.stringify(value.snapshot) + '\n' }
        : value.original
    },
    merge(base, outside, mine) {
      return 'snapshot' in base && 'snapshot' in outside && 'snapshot' in mine
        ? { snapshot: mergeComments(base.snapshot, outside.snapshot, mine.snapshot) }
        : outside
    }
  })
}
