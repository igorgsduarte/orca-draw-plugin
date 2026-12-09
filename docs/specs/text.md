# Text

Version **0.2.0** · Status ✅ shipped · Keys `T`, sizes `1 2 3`

- Click to type in place, in a textarea. `Enter` finishes, `Shift+Enter` adds a line, `Esc`
  cancels, and clicking elsewhere finishes too.
- Double-click a text, or press `Enter` on a selected text, to edit it.
- **Sizes:** Small, Medium and Large are a share of the image's smaller side:
  `base = max(12, round(min(w, h) / 40))`, times 1, 1.6 or 2.6. Text reads the same at any
  resolution.
- **Halo:** a contrasting outline (dark for light colors, light for dark ones), so text stays
  readable on photos.
- Font: `600 <px> system-ui`, with line height 1.25.
- Can be moved, recolored and changed between sizes. An empty text is dropped.
- **Model:** `{ kind: 'text', at, text, size: 'S' | 'M' | 'L', fontSize }`.
