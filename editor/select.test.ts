import { assert, test } from 'orca/testing'
import { handles, hitHandle, hitShape, hitTest, moveShape, resizeShape } from './select'
import type { Shape } from './shapes'

const style = { color: '#000', width: 2 }
const rect: Shape = { id: 1, kind: 'rect', from: { x: 10, y: 10 }, to: { x: 110, y: 60 }, filled: false, ...style }
const circle: Shape = { id: 2, kind: 'ellipse', from: { x: 0, y: 0 }, to: { x: 100, y: 100 }, filled: false, ...style }
const line: Shape = { id: 3, kind: 'line', from: { x: 0, y: 0 }, to: { x: 100, y: 0 }, ...style }
const pen: Shape = { id: 4, kind: 'pen', points: [{ x: 0, y: 0 }, { x: 10, y: 10 }], ...style }

test('an outlined rectangle is grabbed inside by the select tool, only on its edge otherwise', () => {
  assert.equal(hitShape(rect, { x: 60, y: 35 }, 4, true), true)
  assert.equal(hitShape(rect, { x: 60, y: 35 }, 4, false), false)
  assert.equal(hitShape(rect, { x: 60, y: 11 }, 4, false), true)
  assert.equal(hitShape(rect, { x: 200, y: 200 }, 4, true), false)
})

test('ellipse and line hits', () => {
  assert.equal(hitShape(circle, { x: 50, y: 50 }, 4, true), true)
  assert.equal(hitShape(circle, { x: 50, y: 50 }, 4, false), false)
  assert.equal(hitShape(circle, { x: 99, y: 50 }, 4, false), true)
  assert.equal(hitShape(circle, { x: 2, y: 2 }, 4, true), false) // the corner is outside a circle
  assert.equal(hitShape(line, { x: 50, y: 3 }, 4), true)
  assert.equal(hitShape(line, { x: 50, y: 20 }, 4), false)
})

test('hitTest returns the topmost shape', () => {
  assert.equal(hitTest([circle, rect], { x: 50, y: 40 }, 4)?.id, 1)
  assert.equal(hitTest([rect, circle], { x: 50, y: 40 }, 4)?.id, 2)
})

test('handles: 2 for a line, 8 for a rectangle, none for a pen stroke', () => {
  assert.equal(handles(line).length, 2)
  assert.equal(handles(rect).length, 8)
  assert.equal(handles(pen).length, 0)
  assert.equal(hitHandle(rect, { x: 111, y: 59 }, 5), 'se')
  assert.equal(hitHandle(line, { x: 99, y: 1 }, 5), 'to')
})

test('move shifts every point', () => {
  assert.deepEqual(moveShape(rect, 5, -5), { ...rect, from: { x: 15, y: 5 }, to: { x: 115, y: 55 } })
  assert.deepEqual((moveShape(pen, 1, 1) as typeof pen & { points: unknown }).points, [
    { x: 1, y: 1 },
    { x: 11, y: 11 }
  ])
})

test('resize by an edge keeps the opposite edge; shift on a corner keeps it square', () => {
  const r = resizeShape(rect, 'e', { x: 200, y: 999 })
  assert.deepEqual([r.kind === 'rect' && r.from, r.kind === 'rect' && r.to], [
    { x: 10, y: 10 },
    { x: 200, y: 60 }
  ])
  const sq = resizeShape(rect, 'se', { x: 60, y: 30 }, true)
  if (sq.kind !== 'rect') throw new Error('kind changed')
  assert.deepEqual(sq.from, { x: 10, y: 10 })
  assert.deepEqual(sq.to, { x: 60, y: 60 })
})

const arrow: Shape = { id: 5, kind: 'arrow', from: { x: 0, y: 50 }, to: { x: 80, y: 50 }, ...style }
const text: Shape = { id: 6, kind: 'text', at: { x: 10, y: 10 }, text: 'hello', size: 'M', fontSize: 20, ...style }

test('arrows behave like lines: two end handles, hit along the shaft, shift snaps', () => {
  assert.equal(handles(arrow).length, 2)
  assert.equal(hitShape(arrow, { x: 40, y: 53 }, 4), true)
  const a = resizeShape(arrow, 'to', { x: 80, y: 58 }, true)
  if (a.kind !== 'arrow') throw new Error('kind changed')
  assert.equal(a.to.y, 50)
})

test('text is grabbed by its box, moves by its anchor and has no resize handles', () => {
  assert.equal(handles(text).length, 0)
  assert.equal(hitShape(text, { x: 30, y: 20 }, 2), true)
  assert.equal(hitShape(text, { x: 300, y: 20 }, 2), false)
  const moved = moveShape(text, 5, 5)
  if (moved.kind !== 'text') throw new Error('kind changed')
  assert.deepEqual(moved.at, { x: 15, y: 15 })
})

test('resizing a line moves only the dragged end', () => {
  const l = resizeShape(line, 'from', { x: 20, y: 30 })
  if (l.kind !== 'line') throw new Error('kind changed')
  assert.deepEqual(l.from, { x: 20, y: 30 })
  assert.deepEqual(l.to, { x: 100, y: 0 })
})

const img: Shape = { id: 7, kind: 'image', from: { x: 100, y: 100 }, to: { x: 300, y: 200 }, src: 1, ...style, width: 0 }
const box = (s: Shape) => {
  if (s.kind !== 'image') throw new Error('kind changed')
  return [s.from.x, s.from.y, s.to.x - s.from.x, s.to.y - s.from.y]
}

test('an image is grabbed anywhere inside, by any tool, and has 8 handles', () => {
  assert.equal(handles(img).length, 8)
  assert.equal(hitShape(img, { x: 200, y: 150 }, 4, false), true)
  assert.equal(hitShape(img, { x: 302, y: 150 }, 4, false), true)
  assert.equal(hitShape(img, { x: 320, y: 150 }, 4, false), false)
  assert.equal(hitTest([rect, img], { x: 200, y: 150 }, 4)?.id, 7)
  assert.equal(hitHandle(img, { x: 300, y: 200 }, 5), 'se')
})

test('a corner keeps the aspect ratio and the opposite corner', () => {
  assert.deepEqual(box(resizeShape(img, 'se', { x: 500, y: 210 })), [100, 100, 400, 200])
  assert.deepEqual(box(resizeShape(img, 'se', { x: 110, y: 300 })), [100, 100, 400, 200])
  assert.deepEqual(box(resizeShape(img, 'nw', { x: 200, y: 0 })), [-100, 0, 400, 200])
})

test('an edge keeps the ratio, scaling across from the middle', () => {
  assert.deepEqual(box(resizeShape(img, 'e', { x: 500, y: 0 })), [100, 50, 400, 200])
  assert.deepEqual(box(resizeShape(img, 's', { x: 0, y: 150 })), [150, 100, 100, 50])
})

test('an image never flips or vanishes; shift frees the ratio', () => {
  const tiny = box(resizeShape(img, 'se', { x: 0, y: 0 }))
  assert.deepEqual(tiny.slice(0, 2), [100, 100])
  assert.ok(tiny[2] >= 4 && tiny[3] >= 4 && Math.abs(tiny[2] / tiny[3] - 2) < 1e-9)
  assert.deepEqual(box(resizeShape(img, 'se', { x: 150, y: 400 }, true)), [100, 100, 50, 300])
})

test('an image moves by both corners', () => {
  assert.deepEqual(box(moveShape(img, 10, -10)), [110, 90, 200, 100])
})
