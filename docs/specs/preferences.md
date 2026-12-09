# Preferences and settings

## Remember tool and style

Version **0.11.0** · Status 📝 spec · Access `storage:own`

- The last **tool, color, width, fill, text size and redact mode**, and the **Send target** for
  each workspace, are saved in `orca.storage` and restored when the editor opens.
- Writes are debounced (500 ms) and never block drawing.

## Plugin settings

Version **0.18.0** · Status 📝 spec · Access `settings:own`

| Key | Type | Default | Purpose |
|---|---|---|---|
| `keepEditable` | boolean | `true` | Store shapes inside the file ([editable-shapes.md](editable-shapes.md)) |
| `jpegQuality` | number, 0.5–1 | `0.92` | Encode quality for JPEG |
| `sendFocusesTerminal` | boolean | `true` | Focus the terminal after Send |
| `markerStyle` | `circle` or `square` | `circle` | The shape of numbered markers |
