/** Editor side of Copy and Send: the PNG goes to the plugin's worker, which owns the OS
 *  clipboard and the temp files. A plugin request carries at most 64 KiB, so the image goes as
 *  base64 chunks. */
import type { SendTargets } from '../worker/send'

export const CHUNK_CHARS = 48_000

export function toBase64(bytes: Uint8Array): string {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  return btoa(s)
}

export function chunks(text: string, size = CHUNK_CHARS): string[] {
  const out: string[] = []
  for (let i = 0; i < text.length; i += size) {
    out.push(text.slice(i, i + size))
  }
  return out.length ? out : ['']
}

async function upload(png: Blob): Promise<{ id: string; count: number }> {
  const id = crypto.randomUUID()
  const parts = chunks(toBase64(new Uint8Array(await png.arrayBuffer())))
  for (let index = 0; index < parts.length; index++) {
    await orca.plugin.request('clip.chunk', { id, index, data: parts[index] })
  }
  return { id, count: parts.length }
}

export async function copyViaWorker(png: Blob): Promise<{ path: string }> {
  const up = await upload(png)
  return (await orca.plugin.request('clip.copy', up, { timeoutMs: 30_000 })) as { path: string }
}

export async function sendTargets(): Promise<SendTargets> {
  return (await orca.plugin.request('send.targets', undefined, { timeoutMs: 10_000 })) as SendTargets
}

/** Types the image's path into the terminal. `remember` makes it the workspace's default. */
export async function sendViaWorker(
  png: Blob,
  target: { terminalId: string; workspaceId: string; remember: boolean }
): Promise<{ path: string }> {
  const up = await upload(png)
  return (await orca.plugin.request('send.image', { ...up, ...target }, { timeoutMs: 30_000 })) as {
    path: string
  }
}
