# Line styles and curved arrows

Version **0.16.0** · Status 📝 spec

A **style popup**, like the color popup, appears while a line, arrow, rectangle, ellipse or pen
tool is active or such a shape is selected.

- **Dash:** solid, dashed or dotted. The dash length scales with the width.
- **Arrowheads:** at the end, at the start, at both ends, or none.
- **Curve:** a selected line or arrow shows a **midpoint handle**. Dragging it bends the line
  into a quadratic curve, and double-clicking the handle makes it straight again.
- **Model additions:** `dash?: 'solid' | 'dashed' | 'dotted'`,
  `heads?: 'end' | 'start' | 'both' | 'none'`, `bend?: Point`.

**Acceptance:** the head of a curved arrow follows the curve's direction at its tip, and hit tests
follow the curve.
