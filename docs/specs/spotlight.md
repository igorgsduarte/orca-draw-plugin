# Spotlight

Version **0.10.0** · Status 📝 spec · Key `S`

- Drag a rectangle, or hold Shift for a circle. Everything **outside every spotlight** is dimmed
  by 55%. Several spotlights share one dim layer.
- It can be moved and resized like a rectangle, and deleted.
- It's drawn after every other shape, so the dimming sits on top.
- **Model:** `{ kind: 'spotlight', from, to, shape: 'rect' | 'ellipse' }`.
