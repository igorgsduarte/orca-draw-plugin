import { assert, test } from 'orca/testing'
import { clipboardCommands, isPng, isSafeId } from './clipboard'

test('Windows passes the path in an env var, never inside the script', () => {
  const [c] = clipboardCommands('win32', 'C:\\t\\a"; rm -rf.png')
  assert.equal(c.cmd, 'powershell.exe')
  assert.equal(c.env?.ORCA_CLIP_FILE, 'C:\\t\\a"; rm -rf.png')
  assert.ok(!c.args.join(' ').includes('rm -rf'))
})

test('macOS and Linux pass the path as an argument', () => {
  assert.equal(clipboardCommands('darwin', '/t/a.png')[0].args.at(-1), '/t/a.png')
  const linux = clipboardCommands('linux', '/t/a.png')
  assert.deepEqual(linux.map((c) => c.cmd), ['sh', 'xclip'])
  assert.equal(linux[0].args.at(-1), '/t/a.png')
})

test('only PNG bytes and safe ids get through', () => {
  assert.equal(isPng(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0])), true)
  assert.equal(isPng(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9])), false)
  assert.equal(isSafeId('3f2a-9b'), true)
  assert.equal(isSafeId('../../etc'), false)
  assert.equal(isSafeId(42), false)
})
