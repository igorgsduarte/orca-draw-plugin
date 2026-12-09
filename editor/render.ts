import { bounds, handles } from './select'
import {
  LINE_HEIGHT,
  arrowHead,
  font,
  normalizeRect,
  pencilWidth,
  type Point,
  type Shape
} from './shapes'

type Ctx = CanvasRenderingContext2D

/** Pasted bitmaps for this editing session, keyed by an image shape's `src`. Entries stay while
 *  the file is open, so undo and redo can bring an image back. */
export const images = new Map<number, ImageBitmap>()

function strokeSmooth(ctx: Ctx, pts: Point[]) {
  ctx.beginPath()
  ctx.moveTo(pts[0].x, pts[0].y)
  if (pts.length === 1) {
    ctx.lineTo(pts[0].x + 0.01, pts[0].y) // a dot
  } else {
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i].x + pts[i + 1].x) / 2
      const my = (pts[i].y + pts[i + 1].y) / 2
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my)
    }
    const last = pts[pts.length - 1]
    ctx.lineTo(last.x, last.y)
  }
  ctx.stroke()
}

function strokeRaw(ctx: Ctx, pts: Point[]) {
  ctx.beginPath()
  ctx.moveTo(pts[0].x, pts[0].y)
  if (pts.length === 1) {
    ctx.lineTo(pts[0].x + 0.01, pts[0].y)
  }
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y)
  }
  ctx.stroke()
}

/** A light or dark halo, whichever contrasts with the text color, so text reads on any photo. */
function haloFor(color: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(color)
  if (!m) {
    return 'rgba(0,0,0,.5)'
  }
  const n = parseInt(m[1], 16)
  const lum = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255
  return lum > 0.6 ? 'rgba(0,0,0,.55)' : 'rgba(255,255,255,.8)'
}

export function drawShape(ctx: Ctx, s: Shape) {
  ctx.save()
  ctx.strokeStyle = s.color
  ctx.fillStyle = s.color
  ctx.lineWidth = s.width
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  switch (s.kind) {
    case 'pen':
      strokeSmooth(ctx, s.points)
      break
    case 'pencil':
      ctx.globalAlpha = 0.85
      ctx.lineWidth = pencilWidth(s.width)
      ctx.lineCap = 'square'
      ctx.lineJoin = 'miter'
      strokeRaw(ctx, s.points)
      break
    case 'line':
      ctx.beginPath()
      ctx.moveTo(s.from.x, s.from.y)
      ctx.lineTo(s.to.x, s.to.y)
      ctx.stroke()
      break
    case 'arrow': {
      const len = Math.hypot(s.to.x - s.from.x, s.to.y - s.from.y)
      if (len < 0.5) {
        break
      }
      const head = arrowHead(s.from, s.to, s.width)
      // Stop the shaft inside the head, so its round cap doesn't poke out of the tip.
      const back = Math.min(len, head.len * 0.8)
      ctx.beginPath()
      ctx.moveTo(s.from.x, s.from.y)
      ctx.lineTo(s.to.x - ((s.to.x - s.from.x) / len) * back, s.to.y - ((s.to.y - s.from.y) / len) * back)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(head.tri[0].x, head.tri[0].y)
      ctx.lineTo(head.tri[1].x, head.tri[1].y)
      ctx.lineTo(head.tri[2].x, head.tri[2].y)
      ctx.closePath()
      ctx.lineWidth = Math.max(1, s.width / 3)
      ctx.fill()
      ctx.stroke()
      break
    }
    case 'rect': {
      const r = normalizeRect(s.from, s.to)
      ctx.lineJoin = 'miter'
      if (s.filled) {
        ctx.fillRect(r.x, r.y, r.w, r.h)
      } else {
        ctx.strokeRect(r.x, r.y, r.w, r.h)
      }
      break
    }
    case 'ellipse': {
      const r = normalizeRect(s.from, s.to)
      ctx.beginPath()
      ctx.ellipse(r.x + r.w / 2, r.y + r.h / 2, r.w / 2, r.h / 2, 0, 0, Math.PI * 2)
      if (s.filled) {
        ctx.fill()
      } else {
        ctx.stroke()
      }
      break
    }
    case 'text': {
      ctx.font = font(s.fontSize)
      ctx.textBaseline = 'top'
      ctx.lineWidth = Math.max(2, s.fontSize * 0.14)
      ctx.strokeStyle = haloFor(s.color)
      s.text.split('\n').forEach((line, i) => {
        const y = s.at.y + i * s.fontSize * LINE_HEIGHT + s.fontSize * (LINE_HEIGHT - 1) / 2
        ctx.strokeText(line, s.at.x, y)
        ctx.fillText(line, s.at.x, y)
      })
      break
    }
    case 'image': {
      const bmp = images.get(s.src)
      const r = normalizeRect(s.from, s.to)
      if (bmp && r.w > 0 && r.h > 0) {
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(bmp, r.x, r.y, r.w, r.h)
      }
      break
    }
  }
  ctx.restore()
}

/** Selection chrome: a dashed box and the handles, kept the same on-screen size at any zoom.
 *  `px` is image pixels per CSS pixel. */
export function drawSelection(ctx: Ctx, s: Shape, px: number) {
  const accent = '#1e88e5'
  const endpoints = s.kind === 'line' || s.kind === 'arrow'
  ctx.save()
  ctx.lineWidth = 1.5 * px
  if (!endpoints) {
    const b = bounds(s)
    const pad = (s.kind === 'text' ? 0 : s.width / 2) + 4 * px
    ctx.setLineDash([5 * px, 4 * px])
    ctx.strokeStyle = accent
    ctx.strokeRect(b.x - pad, b.y - pad, b.w + pad * 2, b.h + pad * 2)
    ctx.setLineDash([])
  }
  const size = 9 * px
  for (const h of handles(s)) {
    ctx.fillStyle = '#ffffff'
    ctx.strokeStyle = accent
    ctx.beginPath()
    if (endpoints) {
      ctx.arc(h.p.x, h.p.y, size / 2, 0, Math.PI * 2)
    } else {
      ctx.rect(h.p.x - size / 2, h.p.y - size / 2, size, size)
    }
    ctx.fill()
    ctx.stroke()
  }
  ctx.restore()
}

export function drawScene(ctx: Ctx, base: CanvasImageSource | null, shapes: readonly Shape[]) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  if (base) {
    ctx.drawImage(base, 0, 0)
  }
  for (const s of shapes) {
    drawShape(ctx, s)
  }
}
