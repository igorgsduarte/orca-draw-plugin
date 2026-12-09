# Highlighter

Version **0.10.0** · Status 📝 spec · Key `H`

- A freehand stroke with a **square cap**, **3× the stroke width** and **35% opacity**, blended
  with `multiply`, so the text underneath stays readable.
- Where one stroke crosses itself it doesn't get darker: the stroke is drawn to an offscreen
  layer, then composited once.
- **Shift** draws a straight horizontal or vertical highlight, the usual "mark this line" case.
- **Model:** `{ kind: 'highlight', points }`. The width and color are stored as for any shape.
