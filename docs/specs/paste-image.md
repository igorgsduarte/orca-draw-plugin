# Paste or drop an image

Version **0.4.0** · Status ✅ done · Decision D7

- `Ctrl/Cmd+V` with an image on the clipboard (read from the paste event's `clipboardData`,
  which works in the frame), or **dropping an image file**, inserts an **image shape**.
- It's centered in the view and scaled down to at most 60% of the canvas (never scaled up), and
  kept inside the canvas. A **dropped** image is centered where it lands, if that's on the image.
  Several images at once cascade, and are one undo step. The last one comes out selected.
- Pressing `Ctrl+V` with no image on the clipboard says so. Pasting while typing text pastes text.
- It has 8 resize handles. The aspect ratio is kept by default, and Shift frees it. It can be
  moved, layered and deleted like any shape.
- A corner scales it from the opposite corner; an edge scales it from the opposite edge, centered
  across. It can't flip, or shrink below 4 px. Color, width and fill don't apply to it.
- **Model:** `{ kind: 'image', from, to, src: <bitmap id> }`. The bitmap is kept in a session store
  (`images` in `render.ts`) until the file is closed or replaced, so undo and redo bring it back.
- **Saving:** until [editable shapes](editable-shapes.md) (0.20.0), the pasted image is flattened
  into the file like every other shape. From 0.20.0 its PNG bytes go into the payload too, so it
  stays editable after reopening.
