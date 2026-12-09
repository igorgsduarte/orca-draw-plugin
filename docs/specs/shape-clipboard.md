# Duplicate, copy and paste shapes

Version **0.13.0** · Status 📝 spec

| Key | Action |
|---|---|
| `Ctrl/Cmd+D` | Duplicate the selection, offset by 12 px on screen |
| `Ctrl/Cmd+C` | With a shape selected: copy the shape. With nothing selected: **copy the image**, like the Copy button. |
| `Ctrl/Cmd+V` | Paste shapes if the plugin's shape clipboard is newer than the system clipboard. Otherwise paste an image ([paste-image.md](paste-image.md), 0.20.0). |

- The shape clipboard lives in `orca.storage`, so you can **copy shapes from one image and paste
  them into another**.
- Pasted shapes get new ids and keep their coordinates, moved if needed so they stay inside the
  image.

**Risk:** "newest wins" between the two clipboards may surprise users. The fallback is that
`Ctrl+Shift+V` always pastes an image.
