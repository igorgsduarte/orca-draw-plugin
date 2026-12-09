# Select, move and resize

Version **0.1.1** · Status ✅ shipped

- **Select (`V`)** grabs any shape, including the inside of an outlined shape.
- **Handles:** lines and arrows get 2 endpoint handles. Rectangles and ellipses get 8 handles.
  Pen and pencil strokes and text can be moved but not resized.
- A just-drawn line, arrow, rectangle or ellipse is **selected automatically**.
- With a drawing tool active, you can grab only the **selected** shape's handles or stroke. So
  you can still draw inside an outlined shape. The text tool grabs nothing.
- `Del` deletes the selection. The arrow keys nudge it (`Shift` moves 10 px). `Esc` deselects.
- Shift on a corner handle keeps a square or circle, anchored at the opposite corner.
- A color, width, fill or text size picked while a shape is selected **applies to that shape**,
  as one undo step.
- History is made of snapshots, so every edit is one undo step.

**Code:** `editor/select.ts` (`hitTest`, `hitHandle`, `moveShape`, `resizeShape`, `cursorFor`),
tested in `editor/select.test.ts`.
