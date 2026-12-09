import type { SendTarget, SendTargets } from '../worker/send'
import { copyViaWorker, sendTargets, sendViaWorker } from './clip'
import { commit, createHistory, redo, undo, type History } from './history'
import { drawScene, drawSelection, drawShape, images } from './render'
import {
  cursorFor,
  hitHandle,
  hitShape,
  hitTest,
  moveShape,
  resizeShape,
  setTextMeasure,
  type HandleId
} from './select'
import {
  LINE_HEIGHT,
  PALETTE,
  constrain,
  font,
  fontPx,
  isVisible,
  placeImage,
  type Point,
  type Shape,
  type TextShape,
  type TextSize,
  type Tool
} from './shapes'
import { start } from './sync'

// ---------- styles ----------
const glass = `background: color-mix(in srgb, var(--orca-background) 62%, transparent);
    backdrop-filter: blur(14px) saturate(1.4); -webkit-backdrop-filter: blur(14px) saturate(1.4);
    border: 1px solid color-mix(in srgb, var(--orca-foreground) 14%, transparent);
    box-shadow: 0 8px 28px rgba(0,0,0,.28), 0 1px 3px rgba(0,0,0,.18);`
const style = document.createElement('style')
style.textContent = `
  :root { color-scheme: light dark; }
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; overflow: hidden;
    font: 12px system-ui, sans-serif; color: var(--orca-foreground); background: var(--orca-background); }
  #app { position: relative; height: 100vh; }
  #viewport { position: absolute; inset: 0; overflow: auto; display: grid; place-items: center;
    padding: 16px 16px 88px; /* room for the floating bar */
    background-color: color-mix(in srgb, var(--orca-foreground) 4%, var(--orca-background)); }
  #stage { position: relative; box-shadow: 0 1px 6px rgba(0,0,0,.25);
    background: repeating-conic-gradient(#ccc 0 25%, #fff 0 50%) 0 0 / 16px 16px; }
  #stage canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
  #overlay { cursor: crosshair; touch-action: none; }
  #text-edit { position: absolute; z-index: 2; margin: 0; padding: 0; border: 0; resize: none;
    overflow: hidden; white-space: pre; background: transparent; line-height: ${LINE_HEIGHT};
    outline: 1.5px dashed #1e88e5; outline-offset: 3px; min-width: 1ch; caret-color: currentColor; }

  /* Floating translucent toolbar */
  #bar { position: absolute; left: 12px; right: 12px; bottom: 16px; margin-inline: auto;
    width: fit-content; z-index: 10; display: flex; flex-wrap: wrap; justify-content: center;
    align-items: center; gap: 4px; padding: 6px 8px; border-radius: 14px; ${glass}
    transition: opacity .15s; }
  #bar.busy { opacity: .35; pointer-events: none; } /* fades while you draw under it */
  .group { display: flex; align-items: center; gap: 2px; }
  .sep { width: 1px; height: 20px; margin: 0 4px;
    background: color-mix(in srgb, var(--orca-foreground) 15%, transparent); }
  [hidden] { display: none !important; }
  button { display: inline-flex; align-items: center; justify-content: center; gap: 4px;
    min-width: 28px; height: 28px; padding: 0 6px; border: 1px solid transparent; border-radius: 8px;
    background: transparent; color: inherit; font: inherit; cursor: pointer; }
  button:hover { background: color-mix(in srgb, var(--orca-foreground) 12%, transparent); }
  button[aria-pressed="true"], button[aria-expanded="true"] {
    background: color-mix(in srgb, var(--orca-foreground) 20%, transparent);
    border-color: color-mix(in srgb, var(--orca-foreground) 28%, transparent); }
  button:disabled { opacity: .4; cursor: default; background: transparent; }
  svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.8;
    stroke-linecap: round; stroke-linejoin: round; }
  svg.chev { width: 10px; height: 10px; opacity: .7; }
  .size-btn { font-weight: 600; min-width: 26px; }
  input[type=range] { width: 80px; }
  #width-label { min-width: 30px; text-align: right; font-variant-numeric: tabular-nums; opacity: .8; }

  /* Color button + popup */
  .pop-wrap { position: relative; }
  #color-dot { width: 18px; height: 18px; border-radius: 50%;
    border: 1px solid color-mix(in srgb, var(--orca-foreground) 40%, transparent);
    box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--orca-background) 60%, transparent); }
  #color-pop { position: absolute; bottom: calc(100% + 14px); left: 50%; transform: translateX(-50%);
    display: grid; gap: 10px; padding: 12px; border-radius: 12px; ${glass}
    background: color-mix(in srgb, var(--orca-background) 88%, transparent); }
  .swatches { display: grid; grid-template-columns: repeat(5, 24px); gap: 8px; }
  .swatch { min-width: 0; width: 24px; height: 24px; padding: 0; border-radius: 50%;
    border: 1px solid color-mix(in srgb, var(--orca-foreground) 35%, transparent); }
  .swatch:hover { transform: scale(1.12); }
  .swatch[aria-pressed="true"] { outline: 2px solid var(--orca-foreground); outline-offset: 2px; }
  .custom { display: flex; align-items: center; justify-content: space-between; gap: 8px;
    padding-top: 8px; border-top: 1px solid color-mix(in srgb, var(--orca-foreground) 14%, transparent); }
  .custom input { width: 28px; height: 24px; padding: 0; border: 0; background: none; cursor: pointer; }

  /* Send split button + terminal picker */
  .send-wrap { position: relative; display: flex; align-items: center; }
  #send, #send-pick { background: color-mix(in srgb, var(--orca-foreground) 10%, transparent); }
  #send { border-radius: 8px 0 0 8px; padding-right: 8px; }
  #send-pick { min-width: 20px; padding: 0 4px; border-radius: 0 8px 8px 0;
    border-left: 1px solid color-mix(in srgb, var(--orca-foreground) 16%, transparent); }
  #send-label { max-width: 190px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  #send-pop { position: absolute; bottom: calc(100% + 14px); right: 0; width: max-content;
    min-width: 240px; max-width: 360px; max-height: 50vh; overflow: auto; display: grid; gap: 2px;
    padding: 6px; border-radius: 12px; ${glass}
    background: color-mix(in srgb, var(--orca-background) 88%, transparent); }
  #send-pop h4 { margin: 6px 8px 2px; font-size: 11px; font-weight: 600; text-transform: uppercase;
    letter-spacing: .04em; opacity: .6; }
  #send-pop .note { margin: 4px 8px; font-size: 12px; opacity: .8; }
  #send-pop .note.warn { color: #f9a825; opacity: 1; }
  .target { justify-content: flex-start; gap: 8px; height: auto; min-height: 30px; padding: 4px 8px;
    text-align: left; }
  .target .who { font-weight: 600; }
  .target .title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    opacity: .85; }
  .target .state { font-size: 11px; opacity: .65; }
  .target .state.waiting, .target .state.blocked { color: #f9a825; opacity: 1; }
  .target[aria-checked="true"] { background: color-mix(in srgb, var(--orca-foreground) 16%, transparent); }

  #status { position: absolute; top: 10px; right: 12px; z-index: 10; padding: 3px 8px; border-radius: 8px;
    font-variant-numeric: tabular-nums; opacity: .9; max-width: 70%;
    background: color-mix(in srgb, var(--orca-background) 62%, transparent);
    backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); }
  #status:empty { display: none; }
  #viewport.drop { outline: 2px dashed #1e88e5; outline-offset: -6px; }
  #error { padding: 24px; }
  @media (max-width: 820px) {
    #bar { gap: 2px; padding: 5px 6px; }
    .sep { margin: 0 2px; }
    button { min-width: 26px; padding: 0 4px; }
    input[type=range] { width: 56px; }
    #copy span, #send-label { display: none; }
  }
`
document.head.append(style)

// ---------- icons ----------
const ICON: Record<string, string> = {
  select: '<path d="M5 3l14 8-6 1.5L10 19 5 3z"/>',
  pen: '<path d="M4 20l4-1 11-11-3-3L5 16l-1 4z"/><path d="M14 6l3 3"/>',
  pencil: '<path d="M4 20l1-4L16 5l3 3L8 19l-4 1z"/><path d="M5 16l3 3" /><path d="M14 7l3 3"/>',
  line: '<path d="M5 19L19 5"/>',
  arrow: '<path d="M5 19L19 5"/><path d="M10 5h9v9"/>',
  rect: '<rect x="4" y="6" width="16" height="12" rx="1"/>',
  ellipse: '<ellipse cx="12" cy="12" rx="8" ry="7"/>',
  text: '<path d="M5 6V4h14v2"/><path d="M12 4v16"/><path d="M9 20h6"/>',
  fill: '<rect x="4" y="6" width="16" height="12" rx="1" fill="currentColor"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/>',
  redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 000 12h3"/>',
  del: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 00-1-1H5a1 1 0 00-1 1v10a1 1 0 001 1h3"/>',
  send: '<path d="M4 12l16-8-6 16-2.5-6.5L4 12z"/><path d="M11.5 13.5L20 4"/>',
  chev: '<path d="M6 15l6-6 6 6"/>'
}
const icon = (name: string, cls = '') =>
  `<svg viewBox="0 0 24 24"${cls ? ` class="${cls}"` : ''}>${ICON[name]}</svg>`

// ---------- DOM ----------
const TOOLS: { id: Tool; label: string; key: string }[] = [
  { id: 'select', label: 'Select, move, resize', key: 'v' },
  { id: 'pen', label: 'Pen', key: 'p' },
  { id: 'pencil', label: 'Pencil', key: 'n' },
  { id: 'line', label: 'Line', key: 'l' },
  { id: 'arrow', label: 'Arrow', key: 'a' },
  { id: 'rect', label: 'Rectangle', key: 'r' },
  { id: 'ellipse', label: 'Ellipse / circle', key: 'e' },
  { id: 'text', label: 'Text', key: 't' }
]
const SIZES: { id: TextSize; label: string; key: string }[] = [
  { id: 'S', label: 'Small text', key: '1' },
  { id: 'M', label: 'Medium text', key: '2' },
  { id: 'L', label: 'Large text', key: '3' }
]

const app = document.createElement('div')
app.id = 'app'
app.innerHTML = `
  <div id="viewport"><div id="stage"><canvas id="scene"></canvas><canvas id="overlay"></canvas></div></div>
  <span id="status"></span>
  <div id="bar">
    <div class="group" id="tools">${TOOLS.map(
      (t) =>
        `<button data-tool="${t.id}" title="${t.label} (${t.key.toUpperCase()})" aria-pressed="false">${icon(t.id)}</button>`
    ).join('')}</div>
    <div class="sep"></div>
    <div class="pop-wrap">
      <button id="color-btn" title="Color (C)" aria-haspopup="dialog" aria-expanded="false">
        <span id="color-dot"></span>${icon('chev', 'chev')}</button>
      <div id="color-pop" role="dialog" aria-label="Colors" hidden>
        <div class="swatches">${PALETTE.map(
          (c) =>
            `<button class="swatch" data-color="${c}" title="${c}" style="background:${c}" aria-pressed="false"></button>`
        ).join('')}</div>
        <label class="custom"><span>Custom</span><input type="color" id="custom" value="#e53935"/></label>
      </div>
    </div>
    <button id="fill" title="Fill rectangle / ellipse (F)" aria-pressed="false">${icon('fill')}</button>
    <div class="group" id="stroke" title="Stroke width">
      <input type="range" id="width" min="1" max="40" value="4"/><span id="width-label">4px</span>
    </div>
    <div class="group" id="sizes" hidden>${SIZES.map(
      (s) =>
        `<button class="size-btn" data-size="${s.id}" title="${s.label} (${s.key})" aria-pressed="false">${s.id}</button>`
    ).join('')}</div>
    <div class="sep"></div>
    <div class="group">
      <button id="undo" title="Undo (Ctrl/Cmd+Z)">${icon('undo')}</button>
      <button id="redo" title="Redo (Ctrl/Cmd+Shift+Z)">${icon('redo')}</button>
      <button id="delete" title="Delete selected (Del); with nothing selected, remove all drawings">${icon('del')}</button>
    </div>
    <div class="sep"></div>
    <div class="group">
      <button id="fit" title="Fit to view">${icon('fit')}</button>
      <button id="actual" title="Actual size">100%</button>
    </div>
    <div class="sep"></div>
    <button id="copy" title="Copy image with drawings (Ctrl/Cmd+Shift+C), then paste in a terminal with Ctrl+V">${icon('copy')}<span>Copy</span></button>
    <div class="send-wrap">
      <button id="send" title="Send to terminal (Ctrl/Cmd+Enter): types the image's path into the prompt, without pressing Enter">${icon('send')}<span id="send-label">Send</span></button>
      <button id="send-pick" title="Choose the terminal to send to" aria-haspopup="menu" aria-expanded="false">${icon('chev', 'chev')}</button>
      <div id="send-pop" role="menu" aria-label="Send to" hidden></div>
    </div>
  </div>
`
document.body.append(app)

const $ = <T extends HTMLElement>(sel: string) => app.querySelector(sel) as T
const bar = $<HTMLDivElement>('#bar')
const viewport = $<HTMLDivElement>('#viewport')
const stage = $<HTMLDivElement>('#stage')
const scene = $<HTMLCanvasElement>('#scene')
const overlay = $<HTMLCanvasElement>('#overlay')
const sceneCtx = scene.getContext('2d')!
const overlayCtx = overlay.getContext('2d')!
const statusEl = $<HTMLSpanElement>('#status')
const widthInput = $<HTMLInputElement>('#width')
const customInput = $<HTMLInputElement>('#custom')
const colorBtn = $<HTMLButtonElement>('#color-btn')
const colorPop = $<HTMLDivElement>('#color-pop')
const sendPop = $<HTMLDivElement>('#send-pop')

const measureCtx = document.createElement('canvas').getContext('2d')!
setTextMeasure((s) => {
  measureCtx.font = font(s.fontSize)
  const lines = s.text.split('\n')
  return {
    w: Math.max(1, ...lines.map((l) => measureCtx.measureText(l).width)),
    h: lines.length * s.fontSize * LINE_HEIGHT
  }
})

// ---------- state ----------
type Interaction =
  | { type: 'draw'; shape: Shape; anchor: Point }
  | { type: 'move'; original: Shape; start: Point; moved: boolean }
  | { type: 'resize'; original: Shape; handle: HandleId }

let tool: Tool = 'pen'
let color = '#e53935'
let width = 4
let filled = false
let textSize: TextSize = 'M'
let base: ImageBitmap | null = null
let originalBytes: ArrayBuffer | null = null
let history: History<readonly Shape[]> = createHistory([])
/** The shapes while a move/resize drag is under way; committed on pointer up. */
let live: readonly Shape[] | null = null
let selectedId: number | null = null
let interaction: Interaction | null = null
let textEdit: { el: HTMLTextAreaElement; shape: TextShape; isNew: boolean } | null = null
let nextId = 1
let zoom = 1
let fitMode = true
let readOnly = false

const shapesNow = () => live ?? history.present
const selected = () => shapesNow().find((s) => s.id === selectedId)
/** Image pixels per CSS pixel: keeps grab distances and handles the same size at any zoom. */
const px = () => 1 / zoom

// ---------- toolbar ----------
function syncToolbar() {
  app.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.tool === tool))
  })
  $('#fill').setAttribute('aria-pressed', String(filled))
  app.querySelectorAll<HTMLButtonElement>('[data-color]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.color === color))
  })
  $('#color-dot').style.background = color
  app.querySelectorAll<HTMLButtonElement>('[data-size]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.size === textSize))
  })
  // Text shows S / M / L in place of fill and stroke width.
  const textMode = tool === 'text' || selected()?.kind === 'text' || textEdit !== null
  $('#sizes').hidden = !textMode
  $('#stroke').hidden = textMode
  $('#fill').hidden = textMode
  for (const sel of ['#tools button', '#fill', '#color-btn', '#width', '[data-size]']) {
    app.querySelectorAll<HTMLButtonElement | HTMLInputElement>(sel).forEach((el) => {
      el.disabled = readOnly
    })
  }
  $<HTMLButtonElement>('#undo').disabled = readOnly || history.past.length === 0
  $<HTMLButtonElement>('#redo').disabled = readOnly || history.future.length === 0
  $<HTMLButtonElement>('#delete').disabled = readOnly || history.present.length === 0
  widthInput.value = String(width)
  $('#width-label').textContent = `${width}px`
  showStatus()
}

let flashText = ''
let flashTimer: ReturnType<typeof setTimeout> | undefined
function showStatus() {
  const size = base ? `${base.width}×${base.height}` : ''
  statusEl.textContent =
    flashText ||
    [readOnly ? 'Read-only' : '', size, `${Math.round(zoom * 100)}%`].filter(Boolean).join(' · ')
}
function flash(message: string, ms = 2500) {
  clearTimeout(flashTimer)
  flashText = message
  showStatus()
  flashTimer = setTimeout(() => {
    flashText = ''
    showStatus()
  }, ms)
}

/** A style change applies to the selected shape too, as one undoable step. */
function restyleSelected(patch: Partial<{ color: string; width: number; filled: boolean; size: TextSize }>) {
  if (textEdit) {
    if (patch.color) textEdit.shape.color = patch.color
    if (patch.size && base) {
      textEdit.shape.size = patch.size
      textEdit.shape.fontSize = fontPx(patch.size, base.width, base.height)
    }
    styleTextEditor()
    return
  }
  const s = selected()
  if (!s || readOnly) {
    return
  }
  let next: Shape
  if (s.kind === 'text') {
    if (patch.width !== undefined || patch.filled !== undefined) return
    next = { ...s, color: patch.color ?? s.color }
    if (patch.size && base) {
      next = { ...next, size: patch.size, fontSize: fontPx(patch.size, base.width, base.height) } as Shape
    }
  } else {
    if (patch.size || s.kind === 'image') return
    next = { ...s, ...('color' in patch ? { color: patch.color! } : {}), ...('width' in patch ? { width: patch.width! } : {}) }
    if ('filled' in patch && (next.kind === 'rect' || next.kind === 'ellipse')) {
      next = { ...next, filled: patch.filled! }
    }
  }
  applyHistory(commit(history, history.present.map((x) => (x.id === s.id ? next : x))))
}

function setTool(t: Tool) {
  commitText()
  tool = t
  overlay.style.cursor = t === 'select' ? 'default' : t === 'text' ? 'text' : 'crosshair'
  syncToolbar()
}

function setColorPop(open: boolean) {
  colorPop.hidden = !open
  colorBtn.setAttribute('aria-expanded', String(open))
}

app.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach((b) =>
  b.addEventListener('click', () => setTool(b.dataset.tool as Tool))
)
colorBtn.addEventListener('click', () => setColorPop(colorPop.hidden))
// Keep the text being typed focused while picking a color for it.
colorPop.addEventListener('pointerdown', (e) => {
  if (textEdit && e.target !== customInput) e.preventDefault()
})
app.querySelectorAll<HTMLButtonElement>('[data-color]').forEach((b) =>
  b.addEventListener('click', () => {
    color = b.dataset.color!
    customInput.value = color
    setColorPop(false)
    syncToolbar()
    restyleSelected({ color })
  })
)
customInput.addEventListener('input', () => {
  color = customInput.value
  syncToolbar()
})
customInput.addEventListener('change', () => {
  restyleSelected({ color })
  setColorPop(false)
})
document.addEventListener('pointerdown', (e) => {
  if (!colorPop.hidden && !(e.target as Element).closest('.pop-wrap')) setColorPop(false)
  if (!sendPop.hidden && !(e.target as Element).closest('.send-wrap')) void setSendPop(false)
})
widthInput.addEventListener('input', () => {
  width = Number(widthInput.value)
  syncToolbar()
})
widthInput.addEventListener('change', () => restyleSelected({ width }))
$('#fill').addEventListener('click', () => {
  filled = !filled
  syncToolbar()
  restyleSelected({ filled })
})
app.querySelectorAll<HTMLButtonElement>('[data-size]').forEach((b) => {
  b.addEventListener('pointerdown', (e) => textEdit && e.preventDefault()) // keep typing focus
  b.addEventListener('click', () => setTextSize(b.dataset.size as TextSize))
})
function setTextSize(size: TextSize) {
  textSize = size
  syncToolbar()
  restyleSelected({ size })
}
$('#undo').addEventListener('click', () => applyHistory(undo(history)))
$('#redo').addEventListener('click', () => applyHistory(redo(history)))
$('#delete').addEventListener('click', () => deleteSelectedOrAll())
$('#fit').addEventListener('click', () => {
  fitMode = true
  layout()
})
$('#actual').addEventListener('click', () => setZoom(1))
$('#copy').addEventListener('click', () => void copyImage())
$('#send').addEventListener('click', () => void sendImage())
$('#send-pick').addEventListener('click', () => void setSendPop(sendPop.hidden))

function deleteSelectedOrAll() {
  if (readOnly || history.present.length === 0) {
    return
  }
  const id = selectedId
  selectedId = null
  applyHistory(commit(history, id === null ? [] : history.present.filter((s) => s.id !== id)))
}

// ---------- zoom / layout ----------
function setZoom(z: number) {
  fitMode = false
  zoom = Math.min(16, Math.max(0.05, z))
  layout()
}

function layout() {
  if (!base) {
    return
  }
  if (fitMode) {
    const cs = getComputedStyle(viewport)
    const availW = viewport.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
    const availH = viewport.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)
    zoom = Math.min(1, Math.max(1, availW) / base.width, Math.max(1, availH) / base.height)
  }
  stage.style.width = `${Math.round(base.width * zoom)}px`
  stage.style.height = `${Math.round(base.height * zoom)}px`
  const rendering = zoom > 1 ? 'pixelated' : 'auto'
  scene.style.imageRendering = rendering
  overlay.style.imageRendering = rendering
  styleTextEditor()
  redrawOverlay() // handles keep their on-screen size
  syncToolbar()
}

new ResizeObserver(() => fitMode && layout()).observe(viewport)
viewport.addEventListener(
  'wheel',
  (e) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault()
      setZoom(zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1))
    }
  },
  { passive: false }
)

// ---------- text editing ----------
function openTextEditor(shape: TextShape, isNew: boolean) {
  commitText()
  selectedId = null
  const el = document.createElement('textarea')
  el.id = 'text-edit'
  el.spellcheck = false
  el.value = shape.text
  textEdit = { el, shape: { ...shape }, isNew }
  stage.append(el)
  styleTextEditor()
  redrawScene() // hides the text being edited: the textarea shows it
  redrawOverlay()
  syncToolbar()
  el.addEventListener('input', () => {
    if (textEdit) textEdit.shape.text = el.value
    styleTextEditor()
  })
  el.addEventListener('keydown', (e) => {
    e.stopPropagation()
    if (e.key === 'Escape') {
      e.preventDefault()
      cancelText()
    } else if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      commitText()
    }
  })
  el.addEventListener('blur', () => commitText())
  requestAnimationFrame(() => {
    el.focus()
    el.select()
  })
}

function styleTextEditor() {
  if (!textEdit) return
  const { el, shape } = textEdit
  el.style.left = `${shape.at.x * zoom}px`
  el.style.top = `${shape.at.y * zoom}px`
  el.style.font = font(shape.fontSize * zoom)
  el.style.lineHeight = String(LINE_HEIGHT)
  el.style.color = shape.color
  el.style.width = '0'
  el.style.height = '0'
  el.style.width = `${el.scrollWidth + 2}px`
  el.style.height = `${el.scrollHeight}px`
}

function closeTextEditor() {
  const t = textEdit
  textEdit = null
  t?.el.remove()
  return t
}

function commitText() {
  const t = closeTextEditor()
  if (!t) return
  const shape: TextShape = { ...t.shape, text: t.el.value.replace(/\s+$/, '') }
  if (t.isNew) {
    if (isVisible(shape)) {
      selectedId = shape.id
      applyHistory(commit(history, [...history.present, shape]))
      return
    }
  } else {
    const before = history.present.find((s) => s.id === shape.id)
    const next = isVisible(shape)
      ? history.present.map((s) => (s.id === shape.id ? shape : s))
      : history.present.filter((s) => s.id !== shape.id)
    if (before && JSON.stringify(before) !== JSON.stringify(shape)) {
      selectedId = isVisible(shape) ? shape.id : null
      applyHistory(commit(history, next))
      return
    }
    selectedId = shape.id
  }
  redrawScene()
  redrawOverlay()
  syncToolbar()
}

function cancelText() {
  const t = closeTextEditor()
  if (t && !t.isNew) selectedId = t.shape.id
  redrawScene()
  redrawOverlay()
  syncToolbar()
}

// ---------- drawing & selection ----------
function toImage(e: { clientX: number; clientY: number }): Point {
  const r = overlay.getBoundingClientRect()
  return {
    x: ((e.clientX - r.left) * overlay.width) / r.width,
    y: ((e.clientY - r.top) * overlay.height) / r.height
  }
}

function redrawScene() {
  const editing = textEdit && !textEdit.isNew ? textEdit.shape.id : null
  drawScene(sceneCtx, base, editing === null ? shapesNow() : shapesNow().filter((s) => s.id !== editing))
}

function redrawOverlay() {
  overlayCtx.clearRect(0, 0, overlay.width, overlay.height)
  if (interaction?.type === 'draw') {
    drawShape(overlayCtx, interaction.shape)
    return
  }
  const s = selected()
  if (s && !textEdit) {
    drawSelection(overlayCtx, s, px())
  }
}

/** What a press at `p` would grab: a handle of the selection, or a shape body. */
function grabAt(p: Point): { shape: Shape; handle?: HandleId } | undefined {
  const tol = 6 * px()
  const sel = selected()
  if (sel) {
    const handle = hitHandle(sel, p, tol * 1.3)
    if (handle) {
      return { shape: sel, handle }
    }
  }
  if (tool === 'select') {
    const hit = hitTest(shapesNow(), p, tol, true)
    return hit && { shape: hit }
  }
  if (tool === 'text') {
    return undefined
  }
  // Drawing tools: only the selected shape can be dragged, and only by its stroke or fill,
  // so you can still start a new shape inside an outlined one.
  return sel && hitShape(sel, p, tol, false) ? { shape: sel } : undefined
}

overlay.addEventListener('pointerdown', (e) => {
  if (readOnly || !base || e.button !== 0) {
    return
  }
  const wasEditing = textEdit !== null
  commitText()
  const p = toImage(e)

  if (tool === 'text') {
    e.preventDefault() // keep the new textarea focused
    const hit = hitTest(shapesNow(), p, 4 * px(), true)
    if (hit?.kind === 'text') {
      openTextEditor(hit, false)
    } else if (!wasEditing) {
      // A click while typing only finishes that text; the next click starts a new one.
      const fontSize = fontPx(textSize, base.width, base.height)
      openTextEditor(
        { id: nextId++, kind: 'text', at: { x: p.x, y: p.y - (fontSize * LINE_HEIGHT) / 2 }, text: '', size: textSize, fontSize, color, width },
        true
      )
    }
    return
  }

  overlay.setPointerCapture(e.pointerId)
  bar.classList.add('busy')
  const grab = grabAt(p)
  if (grab) {
    selectedId = grab.shape.id
    interaction = grab.handle
      ? { type: 'resize', original: grab.shape, handle: grab.handle }
      : { type: 'move', original: grab.shape, start: p, moved: false }
    if (!grab.handle) {
      overlay.style.cursor = 'grabbing'
    }
    syncToolbar()
    redrawOverlay()
    return
  }
  selectedId = null
  if (tool === 'select') {
    interaction = null
    syncToolbar()
    redrawOverlay()
    return
  }
  const id = nextId++
  let shape: Shape
  if (tool === 'pen' || tool === 'pencil') {
    shape = { id, kind: tool, points: [p], color, width }
  } else if (tool === 'line' || tool === 'arrow') {
    shape = { id, kind: tool, from: p, to: p, color, width }
  } else {
    shape = { id, kind: tool, from: p, to: p, filled, color, width }
  }
  interaction = { type: 'draw', shape, anchor: p }
  redrawOverlay()
})

overlay.addEventListener('dblclick', (e) => {
  if (readOnly) return
  const hit = hitTest(shapesNow(), toImage(e), 4 * px(), true)
  if (hit?.kind === 'text') {
    openTextEditor(hit, false)
  }
})

overlay.addEventListener('pointermove', (e) => {
  const p = toImage(e)
  if (!interaction) {
    updateHoverCursor(p)
    return
  }
  if (interaction.type === 'draw') {
    const s = interaction.shape
    if (s.kind === 'pen' || s.kind === 'pencil') {
      const events = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : []
      for (const ev of events.length ? events : [e]) {
        s.points.push(toImage(ev))
      }
    } else if (s.kind !== 'text') {
      s.to = e.shiftKey ? constrain(s.kind, interaction.anchor, p) : p
    }
    redrawOverlay()
    return
  }
  const it = interaction
  let changed: Shape
  if (it.type === 'move') {
    const dx = p.x - it.start.x
    const dy = p.y - it.start.y
    if (!it.moved && Math.hypot(dx, dy) < 2 * px()) return // a click, not a drag
    it.moved = true
    changed = moveShape(it.original, dx, dy)
  } else {
    changed = resizeShape(it.original, it.handle, p, e.shiftKey)
  }
  live = history.present.map((s) => (s.id === it.original.id ? changed : s))
  redrawScene()
  redrawOverlay()
})

function updateHoverCursor(p: Point) {
  if (readOnly) {
    overlay.style.cursor = 'default'
    return
  }
  if (tool === 'text') {
    overlay.style.cursor = 'text'
    return
  }
  const grab = base ? grabAt(p) : undefined
  overlay.style.cursor = grab
    ? grab.handle
      ? cursorFor(grab.handle)
      : 'move'
    : tool === 'select'
      ? 'default'
      : 'crosshair'
}

function finish(e: PointerEvent) {
  bar.classList.remove('busy')
  const it = interaction
  interaction = null
  if (!it) {
    return
  }
  if (it.type === 'draw') {
    const shape = it.shape
    if (isVisible(shape)) {
      // Lines, arrows, rectangles and ellipses come out selected, ready to move or resize.
      selectedId = shape.kind === 'pen' || shape.kind === 'pencil' ? null : shape.id
      applyHistory(commit(history, [...history.present, shape]))
    } else {
      redrawOverlay()
    }
  } else if (live) {
    const next = live
    live = null
    applyHistory(commit(history, next))
  } else {
    redrawOverlay() // a click that only selected
  }
  updateHoverCursor(toImage(e))
}
overlay.addEventListener('pointerup', finish)
overlay.addEventListener('pointercancel', () => {
  bar.classList.remove('busy')
  interaction = null
  live = null
  redrawScene()
  redrawOverlay()
})

// ---------- paste / drop an image ----------
/** The middle of the part of the image you can see, in image pixels. */
function viewCenter(): Point {
  const v = viewport.getBoundingClientRect()
  const o = overlay.getBoundingClientRect()
  const left = Math.max(v.left, o.left)
  const right = Math.min(v.right, o.right)
  const top = Math.max(v.top, o.top)
  const bottom = Math.min(v.bottom, o.bottom)
  return toImage({ clientX: (left + right) / 2, clientY: (top + bottom) / 2 })
}

const isImageFile = (f: File) => f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(f.name)

/** Adds the images as shapes, centered on `at` (default: the view), each scaled to fit 60% of
 *  the canvas. Several images cascade. One undo step; the last one comes out selected. */
async function insertImages(files: Blob[], at?: Point) {
  if (readOnly || !base || files.length === 0) {
    return
  }
  commitText()
  const results = await Promise.allSettled(files.map((f) => createImageBitmap(f)))
  const bitmaps = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []))
  if (!base || bitmaps.length === 0) {
    flash("Couldn't read that image", 5000)
    return
  }
  const center = at ?? viewCenter()
  const step = 24 * px()
  const added: Shape[] = bitmaps.map((bmp, i) => {
    const src = nextId++
    images.set(src, bmp)
    const { from, to } = placeImage(bmp.width, bmp.height, base!.width, base!.height, {
      x: center.x + i * step,
      y: center.y + i * step
    })
    return { id: nextId++, kind: 'image', from, to, src, color, width: 0 }
  })
  selectedId = added[added.length - 1].id
  applyHistory(commit(history, [...history.present, ...added]))
  if (bitmaps.length < files.length) {
    flash(`${files.length - bitmaps.length} of ${files.length} images couldn't be read`, 5000)
  }
}

document.addEventListener('paste', (e) => {
  const tag = (e.target as HTMLElement | null)?.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || readOnly || !base) {
    return
  }
  const files = [...(e.clipboardData?.items ?? [])]
    .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
    .map((item) => item.getAsFile())
    .filter((f): f is File => f !== null)
  e.preventDefault()
  if (files.length === 0) {
    flash('No image on the clipboard')
    return
  }
  void insertImages(files)
})

const draggingFiles = (e: DragEvent) => !readOnly && !!base && !!e.dataTransfer?.types.includes('Files')
let dragDepth = 0
window.addEventListener('dragenter', (e) => {
  if (!draggingFiles(e)) return
  dragDepth++
  viewport.classList.add('drop')
})
window.addEventListener('dragleave', () => {
  if (dragDepth > 0 && --dragDepth === 0) viewport.classList.remove('drop')
})
window.addEventListener('dragover', (e) => {
  if (!draggingFiles(e)) return
  e.preventDefault()
  e.dataTransfer!.dropEffect = 'copy'
})
window.addEventListener('drop', (e) => {
  dragDepth = 0
  viewport.classList.remove('drop')
  if (!draggingFiles(e)) return
  e.preventDefault()
  const files = [...e.dataTransfer!.files].filter(isImageFile)
  if (files.length === 0) {
    flash('Only image files can be dropped here')
    return
  }
  // Dropped on the image: centered where it landed. Elsewhere: centered in the view.
  const r = overlay.getBoundingClientRect()
  const onImage = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
  void insertImages(files, onImage ? toImage(e) : undefined)
})

// ---------- keyboard ----------
window.addEventListener('keydown', (e) => {
  const tag = (e.target as HTMLElement).tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA') {
    return
  }
  const mod = e.ctrlKey || e.metaKey
  const k = e.key.toLowerCase()
  if (mod && e.shiftKey && k === 'c') {
    e.preventDefault()
    void copyImage()
    return
  }
  if (mod && k === 'enter') {
    e.preventDefault()
    void sendImage()
    return
  }
  if (k === 'escape' && !sendPop.hidden) {
    void setSendPop(false)
    return
  }
  if (k === 'escape' && !colorPop.hidden) {
    setColorPop(false)
    return
  }
  if (readOnly) {
    return
  }
  const sel = selected()
  if (mod && k === 'z') {
    e.preventDefault()
    applyHistory(e.shiftKey ? redo(history) : undo(history))
  } else if (mod && k === 'y') {
    e.preventDefault()
    applyHistory(redo(history))
  } else if ((k === 'delete' || k === 'backspace') && selectedId !== null) {
    e.preventDefault()
    deleteSelectedOrAll()
  } else if (k === 'enter' && sel?.kind === 'text') {
    e.preventDefault()
    openTextEditor(sel, false)
  } else if (k.startsWith('arrow') && sel && !interaction) {
    e.preventDefault()
    const step = e.shiftKey ? 10 : 1
    const dx = k === 'arrowleft' ? -step : k === 'arrowright' ? step : 0
    const dy = k === 'arrowup' ? -step : k === 'arrowdown' ? step : 0
    applyHistory(commit(history, history.present.map((x) => (x.id === sel.id ? moveShape(x, dx, dy) : x))))
  } else if (k === 'escape') {
    if (interaction?.type === 'draw') {
      interaction = null
    } else {
      selectedId = null
      syncToolbar()
    }
    redrawOverlay()
  } else if (!mod && !e.altKey) {
    const t = TOOLS.find((x) => x.key === k)
    const size = SIZES.find((x) => x.key === k)
    if (t) {
      setTool(t.id)
    } else if (size) {
      setTextSize(size.id)
    } else if (k === 'c') {
      setColorPop(colorPop.hidden)
    } else if (k === 'f') {
      filled = !filled
      syncToolbar()
      restyleSelected({ filled })
    }
  }
})

// ---------- Orca sync ----------
let session: Awaited<ReturnType<typeof start>>['session']
let mime = 'image/png'
let pending: Promise<void> = Promise.resolve()

function applyHistory(next: History<readonly Shape[]>) {
  if (next === history) {
    return
  }
  history = next
  live = null
  if (selectedId !== null && !history.present.some((s) => s.id === selectedId)) {
    selectedId = null
  }
  redrawScene()
  redrawOverlay()
  syncToolbar()
  save()
}

/** The image with these shapes, on its own canvas, so an encode never catches a drag midway. */
function flatten(shapes: readonly Shape[]): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = scene.width
  c.height = scene.height
  drawScene(c.getContext('2d')!, base, shapes)
  return c
}

function toBlob(c: HTMLCanvasElement, type: string): Promise<Blob> {
  return new Promise((resolve, reject) =>
    c.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('encode failed'))),
      type,
      type === 'image/png' ? undefined : 0.92
    )
  )
}

/** Flattens the image and its shapes into the file's own format and hands it to Orca. */
function save() {
  const shapes = history.present
  pending = pending
    .then(async () => {
      if (shapes.length === 0 && originalBytes) {
        session.change(originalBytes) // back to the untouched file, byte for byte
        return
      }
      const blob = await toBlob(flatten(shapes), mime)
      session.change(await blob.arrayBuffer())
    })
    .catch((err) => flash(`Could not encode image: ${String(err)}`))
}

const errorText = (err: unknown) =>
  err && typeof err === 'object' && 'message' in err ? String((err as Error).message) : String(err)

/** Puts the flattened image (no selection chrome) on the OS clipboard as PNG, ready to paste
 *  into a terminal agent with Ctrl+V. The editor frame can't reach the system clipboard, so
 *  the plugin's worker sets it; the browser clipboard is a fallback. */
async function copyImage() {
  if (!base) {
    return
  }
  commitText()
  flash('Copying…', 10_000)
  try {
    const blob = await toBlob(flatten(history.present), 'image/png')
    try {
      await copyViaWorker(blob)
    } catch (workerErr) {
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
      } catch {
        throw workerErr
      }
    }
    flash('Copied. Paste into the terminal with Ctrl+V')
  } catch (err) {
    flash(`Copy failed: ${errorText(err)}`, 8000)
  }
}

// ---------- send to terminal ----------
let targets: SendTargets | null = null
let refreshing: Promise<SendTargets | null> | null = null
let sending = false

const targetById = (id: string | null) => targets?.targets.find((t) => t.terminalId === id)
const targetName = (t: SendTarget) => `${t.name} · ${t.title}`
const escapeHtml = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/** Asks the worker for the focused workspace's terminals; the button label follows. */
function refreshTargets(): Promise<SendTargets | null> {
  refreshing ??= sendTargets()
    .then((t) => (targets = t))
    .catch(() => targets)
    .finally(() => {
      refreshing = null
      syncSendButton()
      if (!sendPop.hidden) renderSendPop()
    })
  return refreshing
}

/** The label always names where Send goes, so you never send blind. */
function syncSendButton() {
  const t = targetById(targets?.defaultId ?? null)
  $('#send-label').textContent = t ? `Send to ${targetName(t)}` : 'Send to…'
  $('#send').title = `${t ? `Send to ${targetName(t)}` : 'Send to a terminal'} (Ctrl/Cmd+Enter): types the image's path into the prompt, without pressing Enter`
}

function renderSendPop() {
  const t = targets
  if (!t?.workspace) {
    sendPop.innerHTML = `<p class="note">Open a workspace to send to its terminal</p>`
    return
  }
  const row = (x: SendTarget) =>
    `<button class="target" role="menuitemradio" data-terminal="${escapeHtml(x.terminalId)}" aria-checked="${x.terminalId === t.defaultId}">` +
    `<span class="who">${escapeHtml(x.name)}</span><span class="title">${escapeHtml(x.title)}</span>` +
    (x.state ? `<span class="state ${x.state}">${x.state}</span>` : '') +
    `</button>`
  const agents = t.targets.filter((x) => x.kind === 'agent')
  const others = t.targets.filter((x) => x.kind === 'terminal')
  sendPop.innerHTML = [
    t.remote
      ? `<p class="note warn">This workspace runs on another host. The image path is on this machine, so the agent there may not find it.</p>`
      : '',
    agents.length ? `<h4>Agents</h4>${agents.map(row).join('')}` : '',
    others.length ? `<h4>Other terminals</h4>${others.map(row).join('')}` : '',
    t.targets.length ? '' : `<p class="note">No terminals in ${escapeHtml(t.workspace.name)}</p>`
  ].join('')
  sendPop.querySelectorAll<HTMLButtonElement>('[data-terminal]').forEach((b) =>
    b.addEventListener('click', () => {
      void setSendPop(false)
      void sendImage(b.dataset.terminal!, true)
    })
  )
}

async function setSendPop(open: boolean) {
  sendPop.hidden = !open
  $('#send-pick').setAttribute('aria-expanded', String(open))
  if (open) {
    setColorPop(false)
    renderSendPop()
    await refreshTargets()
  }
}

/** Flattens the image and types its path into a terminal: the picked one (which becomes the
 *  default), else the default. Enter is never pressed. */
async function sendImage(terminalId?: string, remember = false) {
  if (!base || sending) {
    return
  }
  commitText()
  const t = terminalId ? targets : await refreshTargets()
  if (!t?.workspace) {
    flash('Open a workspace to send to its terminal', 5000)
    return
  }
  const id = terminalId ?? t.defaultId
  const target = targetById(id ?? null)
  if (!id || !target) {
    void setSendPop(true)
    return
  }
  sending = true
  flash(`Sending to ${targetName(target)}…`, 10_000)
  try {
    const blob = await toBlob(flatten(history.present), 'image/png')
    await sendViaWorker(blob, { terminalId: id, workspaceId: t.workspace.id, remember })
    if (remember) {
      t.defaultId = id
      syncSendButton()
    }
    flash(
      t.remote
        ? `Sent to ${targetName(target)}. The path is on this machine.`
        : `Sent to ${targetName(target)}`,
      t.remote ? 6000 : 3000
    )
  } catch (err) {
    const code = (err as { code?: string })?.code
    const fresh = await refreshTargets()
    if (!targetById(id) && fresh?.workspace) {
      flash('That terminal has closed. Pick another one.', 6000)
      void setSendPop(true)
    } else if (code === 'conflict') {
      flash("The terminal didn't accept the input. Press Ctrl/Cmd+Enter to retry.", 8000)
    } else {
      flash(`Send failed: ${errorText(err)}`, 8000)
    }
  } finally {
    sending = false
  }
}

async function loadBase(bytes: ArrayBuffer) {
  const bitmap = await createImageBitmap(new Blob([bytes]))
  base?.close()
  base = bitmap
  originalBytes = bytes
  closeTextEditor()
  for (const bmp of images.values()) bmp.close()
  images.clear()
  history = createHistory([])
  live = null
  selectedId = null
  interaction = null
  scene.width = overlay.width = bitmap.width
  scene.height = overlay.height = bitmap.height
  redrawScene()
  redrawOverlay()
  fitMode = true
  layout()
}

try {
  const started = await start()
  session = started.session
  mime = started.mime
  readOnly = session.readOnly
  await loadBase(session.value)
  setTool(readOnly ? 'select' : 'pen')
  session.onReplace((bytes) => {
    // An outside write (an agent, git checkout) wins: pixels can't be merged.
    loadBase(bytes).catch((err) => flash(`Could not reload image: ${String(err)}`))
  })
  void refreshTargets()
  // Keep the button's target current as terminals open and close and agents change state.
  let refreshTimer: ReturnType<typeof setTimeout> | undefined
  const refreshSoon = () => {
    clearTimeout(refreshTimer)
    refreshTimer = setTimeout(() => void refreshTargets(), 300)
  }
  for (const event of ['workspace.changed', 'agent.status.changed'] as const) {
    try {
      orca.on(event, refreshSoon)
    } catch {
      // Without the read access the label refreshes on each send instead.
    }
  }
  orca.on('editor.flush', () => {
    commitText()
    return pending.then(() => session.flush())
  })
} catch (err) {
  app.innerHTML = `<div id="error">Could not open this image: ${errorText(err).replace(/</g, '&lt;')}</div>`
}
