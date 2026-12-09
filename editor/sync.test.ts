import { assert, mockEditorHost, test } from 'orca/testing'
import { mimeFor, start } from './sync'

test('mimeFor maps the matched suffix to a canvas encoder', () => {
  assert.equal(mimeFor('png'), 'image/png')
  assert.equal(mimeFor('.JPG'), 'image/jpeg')
  assert.equal(mimeFor('jpeg'), 'image/jpeg')
  assert.equal(mimeFor('webp'), 'image/webp')
  assert.equal(mimeFor(undefined), 'image/png')
})

test('an edit reaches Orca as bytes, and an outside write replaces the image', async () => {
  const host = mockEditorHost({ bytes: new Uint8Array([1, 2, 3]) }, { fileType: 'jpg' })
  const { session, mime } = await start()
  assert.equal(mime, 'image/jpeg')
  assert.deepEqual([...new Uint8Array(session.value)], [1, 2, 3])

  session.change(new Uint8Array([9, 9]).buffer)
  await host.flush()
  assert.deepEqual([...(host.bytes ?? [])], [9, 9])

  let replaced: number[] = []
  session.onReplace((v) => {
    replaced = [...new Uint8Array(v)]
  })
  host.replace(new Uint8Array([7]))
  await Promise.resolve()
  assert.deepEqual(replaced, [7])

  session.dispose()
  host.dispose()
})
