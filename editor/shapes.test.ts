import { assert, test } from 'orca/testing'
import { commit, createHistory, redo, undo } from './history'
import { arrowHead, constrain, fontPx, isVisible, normalizeRect, pencilWidth, placeImage } from './shapes'

test('normalizeRect handles a drag up and to the left', () => {
  assert.deepEqual(normalizeRect({ x: 10, y: 20 }, { x: 4, y: 5 }), { x: 4, y: 5, w: 6, h: 15 })
})

test('shift makes a square / circle in the drag direction', () => {
  assert.deepEqual(constrain('rect', { x: 0, y: 0 }, { x: 10, y: -4 }), { x: 10, y: -10 })
  assert.deepEqual(constrain('ellipse', { x: 5, y: 5 }, { x: 2, y: 9 }), { x: 1, y: 9 })
})

test('shift snaps a line to 45 degrees', () => {
  const h = constrain('line', { x: 0, y: 0 }, { x: 10, y: 1 })
  assert.ok(Math.abs(h.x - Math.hypot(10, 1)) < 1e-5 && h.y === 0)
  const d = constrain('arrow', { x: 0, y: 0 }, { x: 10, y: 9 })
  assert.ok(Math.abs(d.x - d.y) < 1e-6)
})

test('text sizes grow S < M < L and scale with the image', () => {
  const [s, m, l] = (['S', 'M', 'L'] as const).map((k) => fontPx(k, 1920, 1080))
  assert.ok(s < m && m < l)
  assert.ok(fontPx('M', 3840, 2160) > m)
  assert.ok(fontPx('S', 100, 100) >= 12) // never unreadably small
})

test('empty text is not kept; the arrow head ends at the tip', () => {
  const t = { id: 1, kind: 'text' as const, at: { x: 0, y: 0 }, text: '  ', size: 'M' as const, fontSize: 20, color: '#000', width: 2 }
  assert.equal(isVisible(t), false)
  assert.equal(isVisible({ ...t, text: 'hi' }), true)
  const head = arrowHead({ x: 0, y: 0 }, { x: 100, y: 0 }, 4)
  assert.deepEqual(head.tri[0], { x: 100, y: 0 })
  assert.ok(head.tri[1].x < 100 && head.tri[2].x < 100)
})

test('pencil is thinner than the pen but never below 1px', () => {
  assert.equal(pencilWidth(1), 1)
  assert.equal(pencilWidth(8), 4)
})

test('a click without a drag draws nothing for shapes, a dot for pens', () => {
  const p = { x: 3, y: 3 }
  const style = { id: 1, color: '#000', width: 2 }
  assert.equal(isVisible({ kind: 'rect', from: p, to: p, filled: true, ...style }), false)
  assert.equal(isVisible({ kind: 'pen', points: [p], ...style }), true)
})

test('snapshot undo / redo, and a new commit drops the redo stack', () => {
  let h = commit(commit(createHistory<string[]>([]), ['a']), ['a', 'b'])
  h = undo(h)
  assert.deepEqual(h.present, ['a'])
  h = redo(h)
  assert.deepEqual(h.present, ['a', 'b'])
  h = commit(undo(h), ['a', 'moved'])
  assert.deepEqual(h.present, ['a', 'moved'])
  assert.equal(h.future.length, 0)
  const empty = createHistory<string[]>([])
  assert.equal(undo(empty), empty)
})

test('placeImage keeps a small image at its size, centered', () => {
  assert.deepEqual(placeImage(100, 50, 1000, 800, { x: 500, y: 400 }), {
    from: { x: 450, y: 375 },
    to: { x: 550, y: 425 }
  })
})

test('placeImage scales a large image to 60% of the canvas, keeping its ratio', () => {
  const { from, to } = placeImage(4000, 1000, 1000, 800, { x: 500, y: 400 })
  assert.deepEqual([to.x - from.x, to.y - from.y], [600, 150])
  const tall = placeImage(500, 2000, 1000, 800, { x: 500, y: 400 })
  assert.deepEqual([tall.to.x - tall.from.x, tall.to.y - tall.from.y], [120, 480])
})

test('placeImage keeps the image inside the canvas', () => {
  const { from, to } = placeImage(200, 100, 1000, 800, { x: 10, y: 790 })
  assert.deepEqual(from, { x: 0, y: 700 })
  assert.deepEqual(to, { x: 200, y: 800 })
})
