import { serializeSnapshot, type Snapshot } from './review-format.mts'

export const listRequest = 'review.notify.targets'
export const sendRequest = 'review.notify.send'

export type ReviewRef = {
  diffId: string
  capturedAt: string
  digest: string
}
export type AgentTarget = {
  key: string
  name: string
  detail: string
  kind: 'chat' | 'terminal' | 'new'
}
export type NotifyResult<T> = { ok: true; value: T } | { ok: false; message: string }

export function agentLabel({ name, detail }: AgentTarget) {
  return detail ? `${name} — ${detail}` : name
}

export async function reviewRef(snapshot: Snapshot): Promise<ReviewRef> {
  // Match the review on disk, including unsaved changes to comment content.
  const bytes = new TextEncoder().encode(serializeSnapshot(snapshot))
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  const digest = Array.from(hash, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return { diffId: snapshot.diffId, capturedAt: snapshot.capturedAt, digest }
}
