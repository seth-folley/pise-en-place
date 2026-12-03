import { agentLabel, listRequest, reviewRef, sendRequest, type AgentTarget, type NotifyResult, type ReviewRef } from '../notify-protocol.mts'
import type { Snapshot } from '../review-format.mts'

type Targets = { workspaceId: string; agents: AgentTarget[] }

export function showAgentPicker(snapshot: Snapshot) {
  if (document.getElementById('agent-picker')) return
  const dialog = document.createElement('dialog')
  dialog.id = 'agent-picker'
  dialog.setAttribute('aria-labelledby', 'agent-picker-title')

  const form = document.createElement('form')
  form.innerHTML = `
    <h2 id="agent-picker-title">Notify agent</h2>
    <p>The agent will be asked to review the saved diff and all discussions.</p>
    <label>Agent<select name="target" disabled></select></label>
    <p role="status" class="agent-picker-status">Finding agents in this workspace…</p>
    <div class="comment-actions">
      <button type="button" class="comment-button">Cancel</button>
      <button type="submit" class="comment-button primary" disabled>Notify</button>
    </div>`
  const select = form.querySelector('select')!
  const status = form.querySelector<HTMLElement>('[role="status"]')!
  const cancel = form.querySelector<HTMLButtonElement>('button[type="button"]')!
  const submit = form.querySelector<HTMLButtonElement>('button[type="submit"]')!
  let workspaceId: string | undefined
  let ref: ReviewRef | undefined
  let sending = false
  const liveTargets = new Map<string, AgentTarget>()

  function reportError(error: unknown, fallback: string) {
    status.textContent = error instanceof Error ? error.message : fallback
    status.classList.add('error')
    cancel.textContent = 'Close'
  }

  cancel.onclick = () => dialog.close()
  dialog.addEventListener('cancel', (event) => { if (sending) event.preventDefault() })
  dialog.addEventListener('close', () => dialog.remove(), { once: true })
  select.onchange = () => {
    const target = liveTargets.get(select.value)
    submit.disabled = !target
    submit.textContent = target?.kind === 'new' ? 'Start agent' : 'Notify'
  }
  form.onsubmit = async (event) => {
    event.preventDefault()
    if (!workspaceId || !ref || sending || submit.disabled || !liveTargets.has(select.value)) return
    const key = select.value
    sending = true
    select.disabled = submit.disabled = cancel.disabled = true
    status.textContent = liveTargets.get(key)?.kind === 'new' ? 'Starting agent…' : 'Sending notification…'
    try {
      const result = await orca.plugin.request(sendRequest, { ...ref, workspaceId, key }, { timeoutMs: 65000 }) as NotifyResult<string>
      if (!result.ok) throw new Error(result.message)
      status.textContent = result.value
      cancel.textContent = 'Close'
    } catch (error) {
      reportError(error, 'Orca did not confirm delivery. Check the selected agent before trying again.')
    } finally {
      sending = false
      cancel.disabled = false
      cancel.focus()
    }
  }

  dialog.append(form)
  document.body.append(dialog)
  dialog.showModal()
  void (async () => {
    try {
      ref = await reviewRef(snapshot)
      if (!dialog.open) return
      const result = await orca.plugin.request(listRequest, ref, { timeoutMs: 45000 }) as NotifyResult<Targets>
      if (!result.ok) throw new Error(result.message)
      if (!dialog.open) return
      workspaceId = result.value.workspaceId
      if (result.value.agents.length === 0) {
        status.textContent = 'No open or installed agents are available here.'
        return
      }
      select.append(new Option('Choose an agent…', '', true, true))
      const open = document.createElement('optgroup')
      open.label = 'Open agents'
      const launch = document.createElement('optgroup')
      launch.label = 'Start a new agent'
      for (const target of result.value.agents) {
        liveTargets.set(target.key, target)
        const group = target.kind === 'new' ? launch : open
        group.append(new Option(agentLabel(target), target.key))
      }
      if (open.children.length) select.append(open)
      if (launch.children.length) select.append(launch)
      select.disabled = false
      status.textContent = ''
      select.focus()
    } catch (error) {
      if (dialog.open) reportError(error, 'Could not find agents in this workspace.')
    }
  })()
}
