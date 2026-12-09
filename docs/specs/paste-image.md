# Paste or drop an image

Version **0.20.0** · Status 📝 spec · Decision D7

- `Ctrl/Cmd+V` with an image on the clipboard (read from the paste event's `clipboardData`,
  which works in the frame), or **dropping an image file**, inserts an **image shape**.
- It's centered in the view and scaled down to at most 60% of the canvas.
- It has 8 resize handles. The aspect ratio is kept by default, and Shift frees it. It can be
  moved, layered and deleted like any shape.
- **Model:** `{ kind: 'image', from, to, src: <PNG bytes id> }`. The bytes are kept in a session
  store and written into the payload on save ([editable-shapes.md](editable-shapes.md)).
