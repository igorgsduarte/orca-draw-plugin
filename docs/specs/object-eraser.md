# Object eraser

Version **0.12.0** · Status 📝 spec · Key `X`

- Drag across shapes. Every **shape you touch** is removed when you release. While you drag,
  those shapes are shown faded. The whole drag is one undo step.
- It erases shapes only, never the image's own pixels. [Redact](redact.md) covers that case.
- Erasing part of a stroke is **out of scope**.

**Acceptance:** unit tests for the eraser path's hits (strokes, lines, filled and outlined
shapes, text).
