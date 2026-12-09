/** Selection geometry: hit testing, handles, move and resize. Pure, so it tests in Node.
 *  All coordinates are image pixels; `tol` is the grab distance in image pixels. */
import {
  LINE_HEIGHT,
  constrain,
  normalizeRect,
  type ImageShape,
  type Point,
  type Shape,
  type TextShape
} from './shapes'

export type HandleId = 'from' | 'to' | 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w'
export type Handle = { id: HandleId; p: Point }
export type Box = { x: number; y: number; w: number; h: number }

/** Text extent. The editor installs a real canvas measure; this estimate serves tests. */
let measureText = (s: TextShape): { w: number; h: number } => {
  const lines = s.text.split('\n')
  return {
    w: Math.max(...lines.map((l) => l.length)) * s.fontSize * 0.55,
    h: lines.length * s.fontSize * LINE_HEIGHT
  }
}
export function setTextMeasure(fn: typeof measureText) {
  measureText = fn
}

/** Lines and arrows resize by their ends, rectangles, ellipses and images by 8 handles; strokes
 *  and text only move (text changes size with S / M / L). */
export function handles(s: Shape): Handle[] {
  if (s.kind === 'line' || s.kind === 'arrow') {
    return [
      { id: 'from', p: s.from },
      { id: 'to', p: s.to }
    ]
  }
  if (s.kind === 'rect' || s.kind === 'ellipse' || s.kind === 'image') {
    const { x, y, w, h } = normalizeRect(s.from, s.to)
    const cx = x + w / 2
    const cy = y + h / 2
    return [
      { id: 'nw', p: { x, y } },
      { id: 'n', p: { x: cx, y } },
      { id: 'ne', p: { x: x + w, y } },
      { id: 'e', p: { x: x + w, y: cy } },
      { id: 'se', p: { x: x + w, y: y + h } },
      { id: 's', p: { x: cx, y: y + h } },
      { id: 'sw', p: { x, y: y + h } },
      { id: 'w', p: { x, y: cy } }
    ]
  }
  return []
}

/** The shape's outline box (without stroke width). */
export function bounds(s: Shape): Box {
  if (s.kind === 'text') {
    const m = measureText(s)
    return { x: s.at.x, y: s.at.y, w: m.w, h: m.h }
  }
  if (s.kind === 'pen' || s.kind === 'pencil') {
    const xs = s.points.map((p) => p.x)
    const ys = s.points.map((p) => p.y)
    const x = Math.min(...xs)
    const y = Math.min(...ys)
    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }
  }
  return normalizeRect(s.from, s.to)
}

function distToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len2 = dx * dx + dy * dy
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2))
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}

/** Is `p` on the shape? `inside` also counts the inside of an outlined rectangle/ellipse (the
 *  select tool); drawing tools pass false so you can still draw inside an outlined shape. */
export function hitShape(s: Shape, p: Point, tol: number, inside = true): boolean {
  const pad = tol + s.width / 2
  switch (s.kind) {
    case 'text':
    case 'image': {
      // Both are opaque boxes: grabbed anywhere inside, by any tool.
      const b = bounds(s)
      return p.x >= b.x - tol && p.x <= b.x + b.w + tol && p.y >= b.y - tol && p.y <= b.y + b.h + tol
    }
    case 'pen':
    case 'pencil': {
      const pts = s.points
      if (pts.length === 1) {
        return Math.hypot(p.x - pts[0].x, p.y - pts[0].y) <= pad
      }
      for (let i = 1; i < pts.length; i++) {
        if (distToSegment(p, pts[i - 1], pts[i]) <= pad) {
          return true
        }
      }
      return false
    }
    case 'line':
    case 'arrow':
      return distToSegment(p, s.from, s.to) <= pad + (s.kind === 'arrow' ? s.width : 0)
    case 'rect': {
      const r = normalizeRect(s.from, s.to)
      const inOuter = p.x >= r.x - pad && p.x <= r.x + r.w + pad && p.y >= r.y - pad && p.y <= r.y + r.h + pad
      if (!inOuter) {
        return false
      }
      if (inside || s.filled) {
        return true
      }
      const inInner =
        p.x > r.x + pad && p.x < r.x + r.w - pad && p.y > r.y + pad && p.y < r.y + r.h - pad
      return !inInner
    }
    case 'ellipse': {
      const r = normalizeRect(s.from, s.to)
      const cx = r.x + r.w / 2
      const cy = r.y + r.h / 2
      const f = (rx: number, ry: number) =>
        rx <= 0 || ry <= 0 ? Infinity : ((p.x - cx) / rx) ** 2 + ((p.y - cy) / ry) ** 2
      if (f(r.w / 2 + pad, r.h / 2 + pad) > 1) {
        return false
      }
      if (inside || s.filled) {
        return true
      }
      return f(r.w / 2 - pad, r.h / 2 - pad) >= 1
    }
  }
}

/** The topmost shape under `p`. */
export function hitTest(
  shapes: readonly Shape[],
  p: Point,
  tol: number,
  inside = true
): Shape | undefined {
  for (let i = shapes.length - 1; i >= 0; i--) {
    if (hitShape(shapes[i], p, tol, inside)) {
      return shapes[i]
    }
  }
  return undefined
}

export function hitHandle(s: Shape, p: Point, tol: number): HandleId | undefined {
  return handles(s).find((h) => Math.abs(p.x - h.p.x) <= tol && Math.abs(p.y - h.p.y) <= tol)?.id
}

export function moveShape(s: Shape, dx: number, dy: number): Shape {
  const m = (p: Point) => ({ x: p.x + dx, y: p.y + dy })
  if (s.kind === 'text') {
    return { ...s, at: m(s.at) }
  }
  if (s.kind === 'pen' || s.kind === 'pencil') {
    return { ...s, points: s.points.map(m) }
  }
  return { ...s, from: m(s.from), to: m(s.to) }
}

/** Drags handle `h` of the shape as it was when the drag began to `p`. Shift keeps a line at 45°
 *  steps and a corner-dragged rectangle/ellipse square. An image keeps its aspect ratio unless
 *  Shift is held. */
export function resizeShape(s: Shape, h: HandleId, p: Point, shift = false): Shape {
  if (s.kind === 'line' || s.kind === 'arrow') {
    if (h !== 'from' && h !== 'to') {
      return s
    }
    const other = h === 'from' ? s.to : s.from
    return { ...s, [h]: shift ? constrain(s.kind, other, p) : p }
  }
  if (s.kind === 'image') {
    return shift ? resizeBox(s, h, p) : resizeImage(s, h, p)
  }
  if (s.kind !== 'rect' && s.kind !== 'ellipse') {
    return s
  }
  if (shift && h.length === 2) {
    const r = normalizeRect(s.from, s.to)
    const anchor = { x: h.includes('w') ? r.x + r.w : r.x, y: h.includes('n') ? r.y + r.h : r.y }
    return { ...s, from: anchor, to: constrain(s.kind, anchor, p) }
  }
  return resizeBox(s, h, p)
}

/** Free resize: the dragged edges follow `p`, the others stay. */
function resizeBox<S extends Shape & { from: Point; to: Point }>(s: S, h: HandleId, p: Point): S {
  const r = normalizeRect(s.from, s.to)
  let x1 = r.x
  let y1 = r.y
  let x2 = r.x + r.w
  let y2 = r.y + r.h
  if (h.includes('w')) x1 = p.x
  if (h.includes('e')) x2 = p.x
  if (h.includes('n')) y1 = p.y
  if (h.includes('s')) y2 = p.y
  return { ...s, from: { x: x1, y: y1 }, to: { x: x2, y: y2 } }
}

/** An image keeps its aspect ratio: a corner scales it from the opposite corner, an edge scales
 *  it from the opposite edge, centered across. It can't flip or shrink below 4 px. */
function resizeImage(s: ImageShape, h: HandleId, p: Point): ImageShape {
  if (h === 'from' || h === 'to') {
    return s
  }
  const r = normalizeRect(s.from, s.to)
  if (r.w === 0 || r.h === 0) {
    return s
  }
  const ratio = r.w / r.h
  const left = h.includes('w')
  const top = h.includes('n')
  // How far the dragged side(s) reach from the fixed side(s), never past them.
  const reachX = Math.max(0, left ? r.x + r.w - p.x : p.x - r.x)
  const reachY = Math.max(0, top ? r.y + r.h - p.y : p.y - r.y)
  let w: number
  if (h === 'e' || h === 'w') w = reachX
  else if (h === 'n' || h === 's') w = reachY * ratio
  else w = Math.max(reachX, reachY * ratio)
  w = Math.max(w, 4, 4 * ratio)
  const hh = w / ratio
  const x = h === 'n' || h === 's' ? r.x + (r.w - w) / 2 : left ? r.x + r.w - w : r.x
  const y = h === 'e' || h === 'w' ? r.y + (r.h - hh) / 2 : top ? r.y + r.h - hh : r.y
  return { ...s, from: { x, y }, to: { x: x + w, y: y + hh } }
}

export function cursorFor(h: HandleId): string {
  switch (h) {
    case 'nw':
    case 'se':
      return 'nwse-resize'
    case 'ne':
    case 'sw':
      return 'nesw-resize'
    case 'n':
    case 's':
      return 'ns-resize'
    case 'e':
    case 'w':
      return 'ew-resize'
    default:
      return 'grab'
  }
}
