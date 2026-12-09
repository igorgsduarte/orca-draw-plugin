# Arrow

Version **0.2.0** · Status ✅ shipped · Key `A`

- A line with a filled triangular head at its end.
- The head scales with the stroke width: length = `max(10, width × 3.5)`, spread 0.45 rad.
- The shaft stops 0.8 × the head's length before the tip, so a round cap can't poke through
  the point.
- Like the line: 2 endpoint handles, and Shift snaps to 45°.
- **Model:** `{ kind: 'arrow', from, to }` and a style.

Curved arrows and heads at the start or at both ends are in [line-styles.md](line-styles.md)
(0.16.0).
