# Toolbar

## Floating translucent bar

Version **0.1.1** · Status ✅ shipped

- Floats at the bottom center over the image, with a glass background (translucent and blurred).
- Fades out and ignores the pointer **while you draw**.
- Compacts below 820 px. It sits at `left/right: 12px` with `width: fit-content`, so it never
  wraps onto several rows.
- Order: tools · color · fill · width · S/M/L sizes · undo/redo/delete · fit/100% · Copy.
  Text mode hides fill and width and shows the sizes.

## Color popup

Version **0.2.0** · Status ✅ shipped

- A color-dot button (or `C`) opens a popup above it, holding the 10 swatches and a custom picker.
- Picking a color closes the popup and recolors the selected shape.

## Flyout groups

Version **0.8.0** · Status 📝 spec

Markers, redact, highlighter and spotlight bring the tool count to 12, which is too many for one row. Tools are grouped into
**flyouts**. Press and hold a group, or click its small ▾, to pick a tool from it. The group
button shows the last tool used from that group.

| Group | Tools |
|---|---|
| Select | Select |
| Draw | Pen · Pencil · Highlighter |
| Lines | Line · Arrow |
| Shapes | Rectangle · Ellipse · Callout (0.17.0) |
| Annotate | Text · Marker · Spotlight · Redact |

Keyboard shortcuts pick tools directly and ignore the groups.

**Acceptance:** a screenshot review before this version is built (risk 4 in the [index](../README.md)).
