/** Immutable snapshot undo/redo: every committed change (draw, move, resize, delete, restyle)
 *  is one step. */
export type History<S> = { past: readonly S[]; present: S; future: readonly S[] }

const LIMIT = 200

export function createHistory<S>(present: S): History<S> {
  return { past: [], present, future: [] }
}

export function commit<S>(h: History<S>, next: S): History<S> {
  return { past: [...h.past, h.present].slice(-LIMIT), present: next, future: [] }
}

export function undo<S>(h: History<S>): History<S> {
  if (h.past.length === 0) {
    return h
  }
  return {
    past: h.past.slice(0, -1),
    present: h.past[h.past.length - 1],
    future: [h.present, ...h.future]
  }
}

export function redo<S>(h: History<S>): History<S> {
  if (h.future.length === 0) {
    return h
  }
  return { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) }
}
