# Frame: crop and extend

Version **0.18.0** · Status 📝 spec · Key `K`

One idea covers both cases: a **frame** rectangle in image coordinates.

- A frame **inside** the image crops it.
- A frame **past the edges** adds a margin, filled with the **frame background**: transparent
  for PNG and WebP, and the current color or white for JPEG.
- **UI:** the frame tool shows the current frame with 8 handles. Enter applies it and Esc
  cancels. A "W × H" readout is shown, and Shift keeps the aspect ratio.
- **Model:** the document state grows from `Shape[]` to `{ shapes, frame?: Box, frameBg?: string }`.
  Shapes keep the original image's coordinates, and only rendering and output use the frame.
  So a crop can be undone, and nothing is lost until the file is saved.

## Acceptance

- Unit tests for the frame math: crop, extend, aspect lock, and mapping pointer to image.
- Crop, undo and redo give back the same pixels.
