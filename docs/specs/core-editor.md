# Core editor

Version **0.1.0** · Status ✅ shipped

Open an image in Orca and draw on it with pen, pencil, line, rectangle and ellipse, using a
primary color palette. Saving writes the annotated image back to the same file.

## Decisions

| Question | Options considered | Decision |
|---|---|---|
| Where it lives in Orca | panel, custom editor | **Custom editor** (`customEditors`). Orca opens it on the file itself, and save and dirty state come for free. |
| How the file arrives | text, bytes | **`contentKind: "bytes"`** |
| Formats | png, jpg, webp, gif, bmp, svg | **png, jpg, jpeg, webp**: the formats a canvas can encode. GIF would lose its animation, BMP can't be encoded in the browser, and SVG is text. |
| Default or "Open With" | `priority: default`, `option` | **`default`**. The image shows unchanged until you draw, so the editor also works as a viewer. |
| Model | paint pixels, keep a shape list | **A vector shape list over the original bitmap.** Undo is exact. Shapes become pixels only when the file is encoded. |
| When to write the file | every pointer move, each finished shape | **When a shape is finished**, and after undo, redo or clear. The session debounces the writes. |
| Outside changes (an agent rewrites the image) | merge, outside wins | **Outside wins.** Pixels can't be merged. The new image becomes the base and the history is cleared. |
| Palette | color picker only, fixed swatches | **10 primary swatches**: black, white, red, orange, yellow, green, blue, purple, pink and gray. A **custom color input** is offered too. |
| Read-only files | | Every tool is disabled and the editor is a viewer. **Copy** still works. |

## Behavior

- **Pen (`P`):** smoothed with quadratic midpoints, round caps, full opacity.
- **Pencil (`N`):** half the width (at least 1 px), raw points, square caps, 85% opacity. It
  looks hand-drawn.
- **Line (`L`), Rectangle (`R`), Ellipse (`E`).** With **Shift**, rectangles become squares,
  ellipses become circles, and lines snap to 45°.
- **Fill (`F`)** applies to rectangles and ellipses.
- **Stroke width:** 1–40 px.
- **Zoom:** the image fits the view by default. `Ctrl/Cmd+wheel` zooms, and **Fit** and **100%**
  reset it. Pointer positions map to image pixels, so drawing matches the image's resolution.
- **Undo** `Ctrl+Z`, **Redo** `Ctrl+Shift+Z` or `Ctrl+Y`.
- **Save:** Orca's normal save. The editor finishes its pending encode on `editor.flush`. With
  no shapes, the original bytes are written back untouched.
- Uses Orca's theme variables (`--orca-foreground`, `--orca-background`).

## Known trade-offs

- Saving a JPEG re-encodes it at quality 0.92, which loses some quality. PNG and WebP are
  written in their own format.
- Shapes are flattened into the file when it's saved. Keeping them editable is
  [editable-shapes.md](editable-shapes.md) (0.20.0).
