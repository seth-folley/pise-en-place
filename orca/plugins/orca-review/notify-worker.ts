import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import type { Activate } from 'orca/worker'
import { listRequest, sendRequest } from './notify-protocol.mts'
import { notifications } from './notify-service.mts'

const exec = promisify(execFile)

function executable() {
  if (process.platform === 'darwin') {
    const bundle = join(dirname(process.execPath), '..', 'Resources', 'bin', 'orca')
    if (existsSync(bundle)) return bundle
    const standard = '/Applications/Orca.app/Contents/Resources/bin/orca'
    if (existsSync(standard)) return standard
  }
  return 'orca'
}

async function run(args: string[], cwd?: string): Promise<unknown> {
  let stdout: string
  try {
    ({ stdout } = await exec(executable(), [...args, '--environment', 'local', '--json'], {
      cwd, encoding: 'utf8', timeout: 20000, maxBuffer: 4 * 1024 * 1024
    }))
  } catch (error) {
    const failure = error as Error & { code?: string; stdout?: string }
    if (failure.code === 'ENOENT') throw new Error('The Orca CLI was not found on this desktop.')
    if (!failure.stdout) throw new Error('Orca did not return a receipt. Check the agent before retrying.')
    stdout = failure.stdout
  }
  let envelope
  try { envelope = JSON.parse(stdout) }
  catch { throw new Error('Orca did not return a receipt. Check the agent before retrying.') }
  if (envelope.ok !== true) {
    const message = envelope.error?.message
    throw new Error(typeof message === 'string' ? message : 'Orca refused the notification.')
  }
  return envelope.result
}

const activate: Activate = (orca) => {
  const service = notifications(run, fileURLToPath(new URL('comment.mts', import.meta.url)))
  orca.panels.handle(listRequest, async (input) => {
    try { return { ok: true, value: await service.list(input) } }
    catch (error) { return { ok: false, message: (error as Error).message } }
  })
  orca.panels.handle(sendRequest, async (input) => {
    try { return { ok: true, value: await service.send(input) } }
    catch (error) { return { ok: false, message: (error as Error).message } }
  })
}

export default activate
