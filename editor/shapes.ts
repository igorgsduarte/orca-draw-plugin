/** The drawing model: plain data, no DOM, so it tests in Node. Coordinates are image pixels. */

export type Point = { x: number; y: number }

export type Tool = 'select' | 'pen' | 'pencil' | 'line' | 'arrow' | 'rect' | 'ellipse' | 'text'

export type TextSize = 'S' | 'M' | 'L'

/** `id` is unique within an editing session, so a selection survives undo/redo. */
type Style = { id: number; color: string; width: number }

export type Shape =
  | ({ kind: 'pen' | 'pencil'; points: Point[] } & Style)
  | ({ kind: 'line' | 'arrow'; from: Point; to: Point } & Style)
  | ({ kind: 'rect' | 'ellipse'; from: Point; to: Point; filled: boolean } & Style)
  | ({ kind: 'text'; at: Point; text: string; size: TextSize; fontSize: number } & Style)
  /** A pasted or dropped picture. `src` keys a bitmap in the editor's session store; color and
   *  width are unused (width is 0). */
  | ({ kind: 'image'; from: Point; to: Point; src: number } & Style)

export type TextShape = Extract<Shape, { kind: 'text' }>
export type ImageShape = Extract<Shape, { kind: 'image' }>

export const PALETTE = [
  '#000000',
  '#ffffff',
  '#e53935', // red
  '#fb8c00', // orange
  '#fdd835', // yellow
  '#43a047', // green
  '#1e88e5', // blue
  '#8e24aa', // purple
  '#ec407a', // pink
  '#9e9e9e' // gray
] as const

export const LINE_HEIGHT = 1.25
export const font = (px: number) => `600 ${px}px system-ui, -apple-system, "Segoe UI", sans-serif`

/** Text sizes scale with the image, so "Medium" reads the same on a thumbnail and a 4K shot. */
export function fontPx(size: TextSize, imageW: number, imageH: number): number {
  const base = Math.max(12, Math.round(Math.min(imageW, imageH) / 40))
  return Math.round(base * { S: 1, M: 1.6, L: 2.6 }[size])
}

/** Top-left origin and positive size, whichever way the drag went. */
export function normalizeRect(a: Point, b: Point): { x: number; y: number; w: number; h: number } {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.abs(b.x - a.x),
    h: Math.abs(b.y - a.y)
  }
}

/** Shift held: rect/ellipse become square/circle; a line or arrow snaps to the nearest 45°. */
export function constrain(tool: Tool, from: Point, to: Point): Point {
  const dx = to.x - from.x
  const dy = to.y - from.y
  if (tool === 'rect' || tool === 'ellipse') {
    const side = Math.max(Math.abs(dx), Math.abs(dy))
    return { x: from.x + Math.sign(dx || 1) * side, y: from.y + Math.sign(dy || 1) * side }
  }
  if (tool === 'line' || tool === 'arrow') {
    const step = Math.PI / 4
    const angle = Math.round(Math.atan2(dy, dx) / step) * step
    const len = Math.hypot(dx, dy)
    return {
      x: from.x + Math.round(Math.cos(angle) * len * 1e6) / 1e6,
      y: from.y + Math.round(Math.sin(angle) * len * 1e6) / 1e6
    }
  }
  return to
}

/** The pencil is the thin, hand-drawn sibling of the pen. */
export function pencilWidth(width: number): number {
  return Math.max(1, Math.round(width / 2))
}

/** Arrow head: its length, and the triangle's three corners (tip first). */
export function arrowHead(from: Point, to: Point, width: number): { len: number; tri: Point[] } {
  const len = Math.max(10, width * 3.5)
  const a = Math.atan2(to.y - from.y, to.x - from.x)
  const spread = 0.45
  return {
    len,
    tri: [
      to,
      { x: to.x - len * Math.cos(a - spread), y: to.y - len * Math.sin(a - spread) },
      { x: to.x - len * Math.cos(a + spread), y: to.y - len * Math.sin(a + spread) }
    ]
  }
}

/** A shape too small to see (a click without a drag) is dropped, except a dot from pen/pencil. */
export function isVisible(shape: Shape): boolean {
  if (shape.kind === 'text') {
    return shape.text.trim().length > 0
  }
  if (shape.kind === 'pen' || shape.kind === 'pencil') {
    return shape.points.length > 0
  }
  const r = normalizeRect(shape.from, shape.to)
  return r.w >= 1 || r.h >= 1
}

/** Where a pasted image goes: centered on `center`, scaled down (never up) to fit within `maxFrac`
 *  of the canvas, and pushed inside the canvas. Returns its top-left and bottom-right corners. */
export function placeImage(
  imgW: number,
  imgH: number,
  canvasW: number,
  canvasH: number,
  center: Point,
  maxFrac = 0.6
): { from: Point; to: Point } {
  const scale = Math.min(1, (canvasW * maxFrac) / imgW, (canvasH * maxFrac) / imgH)
  const w = Math.max(1, Math.round(imgW * scale))
  const h = Math.max(1, Math.round(imgH * scale))
  const x = Math.round(Math.min(Math.max(center.x - w / 2, 0), canvasW - w))
  const y = Math.round(Math.min(Math.max(center.y - h / 2, 0), canvasH - h))
  return { from: { x, y }, to: { x: x + w, y: y + h } }
}
