import type { EditorContent } from 'orca/frame'

/** The mime type a canvas should encode to, from the manifest suffix that matched. */
export function mimeFor(fileType: string | undefined): string {
  switch ((fileType ?? '').replace(/^\./, '').toLowerCase()) {
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg'
    case 'webp':
      return 'image/webp'
    default:
      return 'image/png'
  }
}

function decode(content: EditorContent): ArrayBuffer {
  if (content.kind !== 'bytes') {
    throw new Error('expected an image (bytes) document')
  }
  return content.bytes
}

function encode(bytes: ArrayBuffer): EditorContent {
  return { kind: 'bytes', bytes }
}

/** The only code that talks to Orca. Pixels can't be merged, so an outside write wins. */
export async function start() {
  const document = orca.document
  if (!document) {
    throw new Error('this file runs as a custom editor')
  }
  const session = await document.session<ArrayBuffer>({ decode, encode })
  const { fileType } = await document.get()
  return { session, mime: mimeFor(fileType) }
}
