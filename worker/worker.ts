// The plugin's Node worker. It does what the sandboxed editor frame can't: put the editor's PNG
// on the OS clipboard (Copy), and write it to a temp file and type its path into a terminal
// (Send). The editor uploads the image in base64 chunks (each request is capped at 64 KiB),
// then asks for `clip.copy` or `send.image`.
import { execFile } from 'node:child_process'
import { mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { OrcaWorkerApi } from 'orca/worker'
import { clipboardCommands, isPng, isSafeId, type ClipCommand } from './clipboard'
import { buildTargets, filesToPrune, pickTarget, quotePath, savedTargetKey, type SendTargets } from './send'

const MAX_BYTES = 64 * 1024 * 1024
const DIR = join(tmpdir(), 'orca-image-canvas')
const uploads = new Map<string, string[]>()

function fail(code: string, message: string): never {
  throw Object.assign(new Error(message), { code })
}

function run(c: ClipCommand): Promise<void> {
  return new Promise((resolve, reject) => {
    execFile(
      c.cmd,
      c.args,
      { timeout: 15_000, windowsHide: true, env: { ...process.env, ...c.env } },
      (err, _stdout, stderr) => (err ? reject(new Error(String(stderr || err.message).trim())) : resolve())
    )
  })
}

/** Keeps the folder from growing: see `filesToPrune` for what stays. */
async function prune() {
  const names = (await readdir(DIR)).filter((f) => f.endsWith('.png'))
  const files = await Promise.all(names.map(async (name) => ({ name, mtimeMs: (await stat(join(DIR, name))).mtimeMs })))
  await Promise.all(filesToPrune(files, Date.now()).map((f) => rm(join(DIR, f), { force: true })))
}

/** Joins a finished upload, checks it is a PNG, and writes it as `<name>.png`. */
async function writeUpload(input: unknown, name: (id: string) => string): Promise<string> {
  const { id, count } = (input ?? {}) as { id?: unknown; count?: unknown }
  if (!isSafeId(id) || typeof count !== 'number') {
    fail('invalid_params', 'needs { id, count }')
  }
  const parts = uploads.get(id)
  uploads.delete(id)
  if (!parts || parts.length !== count || parts.some((p) => typeof p !== 'string')) {
    fail('invalid_params', 'the image upload is incomplete')
  }
  const bytes = Buffer.from(parts.join(''), 'base64')
  if (bytes.length > MAX_BYTES || !isPng(bytes)) {
    fail('invalid_params', 'not a PNG image')
  }
  await mkdir(DIR, { recursive: true })
  const file = join(DIR, `${name(id)}.png`)
  await writeFile(file, bytes)
  await prune().catch(() => undefined)
  return file
}

export default function activate(orca: OrcaWorkerApi): void {
  const host = orca.host

  orca.panels.handle('clip.chunk', (input) => {
    const { id, index, data } = (input ?? {}) as { id?: unknown; index?: unknown; data?: unknown }
    if (!isSafeId(id) || typeof index !== 'number' || typeof data !== 'string') {
      fail('invalid_params', 'clip.chunk needs { id, index, data }')
    }
    let parts = uploads.get(id)
    if (!parts) {
      if (uploads.size >= 4) {
        uploads.delete(uploads.keys().next().value!) // drop an abandoned upload
      }
      parts = []
      uploads.set(id, parts)
    }
    parts[index] = data
    return null
  })

  orca.panels.handle('clip.copy', async (input) => {
    const file = await writeUpload(input, (id) => id)
    let lastError = 'no clipboard tool found'
    for (const c of clipboardCommands(process.platform, file)) {
      try {
        await run(c)
        return { path: file }
      } catch (err) {
        lastError = err instanceof Error ? err.message : String(err)
      }
    }
    orca.log(`clipboard failed: ${lastError}`)
    fail('action_failed', `could not set the clipboard (${lastError}); the image is at ${file}`)
  })

  /** The focused workspace's terminals, agents first, and which one Send goes to. */
  orca.panels.handle('send.targets', async (): Promise<SendTargets> => {
    const context = await host.call('workspace.readContext')
    if (!context) {
      return { workspace: null, targets: [], defaultId: null, remote: false }
    }
    const agents = await host.call('agents.list').then((r) => r.agents, () => [])
    const targets = buildTargets(agents, context.terminals)
    const workspaceId = context.workspaceId ?? context.displayName
    const saved = await orca.storage.get(savedTargetKey(workspaceId)).catch(() => null)
    let remote = false
    if (context.workspaceId && host.has('workspace.list')) {
      const list = await host.call('workspace.list').catch(() => null)
      const row = list?.workspaces.find((w) => w.id === context.workspaceId)
      remote = !!row?.hostId && row.hostId !== 'local'
    }
    return {
      workspace: { id: workspaceId, name: context.displayName },
      targets,
      defaultId: pickTarget(typeof saved === 'string' ? saved : null, targets),
      remote
    }
  })

  /** Writes the upload as `send-<ts>.png` and types its path into the terminal, without Enter. */
  orca.panels.handle('send.image', async (input) => {
    const { terminalId, workspaceId, remember } = (input ?? {}) as {
      terminalId?: unknown
      workspaceId?: unknown
      remember?: unknown
    }
    if (typeof terminalId !== 'string' || !terminalId) {
      fail('invalid_params', 'send.image needs a terminalId')
    }
    const file = await writeUpload(input, () => `send-${Date.now()}`)
    const { accepted } = await host.call('terminal.sendText', {
      terminalId,
      text: `${quotePath(file)} `,
      enter: false
    })
    if (!accepted) {
      fail('conflict', "the terminal didn't accept the input")
    }
    if (remember === true && typeof workspaceId === 'string') {
      await orca.storage.set(savedTargetKey(workspaceId), terminalId).catch(() => undefined)
    }
    if (host.has('terminal.focus')) {
      await host.call('terminal.focus', { terminalId }).catch(() => undefined)
    }
    return { path: file }
  })
}
