# Development plan

**Rule: one feature = one task = one plugin version.** Each task ends with a released version
(`orca-plugin.json` → `version`), so every version can be tried and rolled back on its own.

- New features bump the **minor** (`0.3.0`, `0.4.0` …). Fixes for a released version bump the
  **patch** (`0.3.1`).
- `1.0.0` is cut once the list below is done and has been used for a while. It isn't a feature
  task.
- The order follows D8 (agent sharing, then editing, then workflow), adjusted for dependencies.
  The Blender skill comes early because it only needs markers and PNG metadata.
- Size: **S** ≈ half a day, **M** ≈ 1–2 days, **L** ≈ 3+ days.

## Overview

| Version | Task | Spec | Depends on | New access | Size |
|---|---|---|---|---|---|
| 0.1.0 | ✅ Core editor | [core-editor](specs/core-editor.md) | | | |
| 0.1.1 | ✅ Select, move, resize · floating toolbar | [select](specs/select-move-resize.md) · [toolbar](specs/toolbar.md) | | | |
| 0.2.0 | ✅ Copy via worker · arrow · text · color popup | [copy](specs/copy-to-clipboard.md) · [arrow](specs/arrow.md) · [text](specs/text.md) | | `trusted-worker` | |
| 0.3.0 | ✅ T1 Send to terminal | [send-to-terminal](specs/send-to-terminal.md) | 0.2.0 worker upload | `terminal:send` `workspace:read` `agent:read` `storage:own` | M |
| **0.4.0** | T18 Paste or drop an image | [paste-image](specs/paste-image.md) | | | M |
| **0.5.0** | T2 Numbered markers | [markers](specs/markers.md) | | | M |
| **0.6.0** | T3 PNG metadata (marks and snap info) | [png-metadata](specs/png-metadata.md) | T2 (markers in the list) | | M |
| **0.7.0** | T4 Blender snapshot skill v1 | [blender-snapshot-skill](specs/blender-snapshot-skill.md) | T3 | none for the plugin | L |
| **0.8.0** | T5 Flyout toolbar | [toolbar](specs/toolbar.md#flyout-groups) | | | M |
| **0.9.0** | T6 Redact | [redact](specs/redact.md) | T5 | | M |
| **0.10.0** | T7 Highlighter | [highlighter](specs/highlighter.md) | T5 | | S |
| **0.11.0** | T8 Spotlight | [spotlight](specs/spotlight.md) | T5 | | S |
| **0.12.0** | T9 Remember tool and style | [preferences](specs/preferences.md#remember-tool-and-style) | T1 (`storage:own`) | | S |
| **0.13.0** | T10 Object eraser | [object-eraser](specs/object-eraser.md) | T5 | | S |
| **0.14.0** | T11 Duplicate, copy and paste shapes | [shape-clipboard](specs/shape-clipboard.md) | T1 (`storage:own`) | | M |
| **0.15.0** | T12 Layer order | [layer-order](specs/layer-order.md) | | | S |
| **0.16.0** | T13 Line styles and curved arrows | [line-styles](specs/line-styles.md) | | | M |
| **0.17.0** | T14 Callout | [callout](specs/callout.md) | T5 | | M |
| **0.18.0** | T15 Frame: crop and extend | [frame](specs/frame.md) | | | L |
| **0.19.0** | T16 Plugin settings | [preferences](specs/preferences.md#plugin-settings) | | `settings:own` | S |
| **0.20.0** | T17 Editable shapes stored in the file | [editable-shapes](specs/editable-shapes.md) | T3, T6, T15, T16, T18 | | L |
| **0.21.0** | T19 Save as copy | [save-as-copy](specs/save-as-copy.md) | | | S |

The next task is the first one not marked ✅. Tasks with no dependency between them can swap
places, as long as each still gets its own version.

## Checklist for every version

Each task is done only when every item is checked:

1. Code and tests for the feature. Pure logic (geometry, model, formats) goes in modules with
   Node tests.
2. `orca-plugin.json`: `version` bumped. Any new `permissions` are added in this version only.
3. `orca plugin validate .` · `orca plugin test .` · `orca plugin check .` all pass.
4. `orca plugin dev load .` (reload). If the access changed, **ask the user** before approving
   the new fingerprint.
5. Try it in Orca on a real PNG and a real JPEG. Take a screenshot with `orca plugin shot`
   (`--act` needs Orca minimized).
6. Docs: the root `README.md` (tool table and keys), the spec status set to ✅ in the
   [index](README.md), and an entry in [CHANGELOG.md](../CHANGELOG.md).
7. Undo works: the new action is exactly one step in the history.

## Tasks

### T1 · 0.3.0 · Send to terminal

- **Worker:** a `send.target` handler returns the terminals (`terminal.list` and `agents.list`,
  agents first). A `send.image` handler takes an upload id and a terminal id, writes
  `send-<ts>.png`, then calls `terminal.sendText` (`enter: false`) and `terminal.focus`.
  Temp-file pruning: 24 h, at most 50.
- **Pure module** `worker/send.ts`: `pickTarget(saved, agents, terminals)` and `quotePath(path)`,
  with tests.
- **Editor:** the split button and its picker, `Ctrl+Enter`, the badge, the error messages.
  The last pick is saved per workspace in `orca.storage`.
- **Manifest:** `terminal:send`, `workspace:read`, `agent:read`, `storage:own`.
- **Done when:** one click types a quoted path into the default agent terminal, without Enter.

### T18 · 0.4.0 · Paste or drop an image

- Moved up from 0.20.0. Its only tie to T17 was keeping the pasted bytes in the file, so a
  pasted image is flattened on save like every other shape until T17 (0.20.0).
- `shapes.ts`: the `image` kind `{ kind: 'image', from, to, src }`. `src` points to an `ImageBitmap`
  in a session store, keyed by id. Undo and redo keep the store entry.
- `select.ts`: 8 resize handles, with the aspect ratio kept unless Shift is held. Pure, with tests.
- `main.ts`: the `paste` event (`clipboardData` image items) and `drop` of image files. The image
  is centered in the view and scaled to at most 60% of the canvas. One undo step.
- Tests: aspect-locked resize, fitting inside 60%, the hit test.

### T2 · 0.5.0 · Numbered markers

- `shapes.ts`: a `marker` kind and `nextMarkerNumber`. `select.ts`: hit tests on the circle and
  the tail. `render.ts`: the filled circle and the label in a contrasting color.
- Click places, drag adds a tail, double-click edits the label, `Shift+M` renumbers.
- Tests: the next number, renumbering, hit tests on the tail.

### T3 · 0.6.0 · PNG metadata

- `editor/pngmeta.ts`: parse chunks, read and write `tEXt`, compute the CRC. Tests use a
  known-good PNG.
- `main.ts`: keep the original's `tEXt` chunks on save, and write `orca-marks` on PNG save,
  Copy and Send. Show the snap badge when `orca-snap` is there.
- Done when: reopening a saved PNG gives the same `orca-marks`, and other chunks survive.

### T4 · 0.7.0 · Blender snapshot skill v1

1. **Spike** (throwaway): answer R1 (`orca file open` outside the workspace), R2 (a viewport
   render from the MCP) and R3 (render timing).
2. `skills/blender-canvas/`: `SKILL.md`, `scripts/pngmeta.py`, `scripts/snap.py`,
   `scripts/resolve.py`.
3. Python tests for `pngmeta.py` (they run without Blender). The other scripts are tested end
   to end in Blender.
4. An install note in the README: copy the folder to `~/.claude/skills/`.
5. **End to end:** snap the default cube, put ① on it, save, resolve. Expect `Cube`, with the
   point within 1 cm. Repeat with `viewport` and `top`.
- The plugin version bumps even though the plugin code barely changes: the release is the repo.

### T5 · 0.8.0 · Flyout toolbar

- Groups: Select · Draw · Lines · Shapes · Annotate. Press and hold, or click ▾. Each group
  button shows the last tool used from it.
- First, a **screenshot review** of the new bar with the user (risk 4).
- Keyboard shortcuts still pick tools directly.

### T6 · 0.9.0 · Redact

- The `redact` kind with `solid` and `pixelate` modes. The mode toggle shows only while the
  tool is active. A one-time note appears on the first pixelate.
- Pixelation reads the base pixels under the box, and is cached until the box changes.
- Tests: the block size, and that no original pixel is left under a solid box.

### T7 · 0.10.0 · Highlighter

- The `highlight` kind: drawn on an offscreen layer, then composited with `multiply` at 35%.
  Shift draws a straight horizontal or vertical line.

### T8 · 0.11.0 · Spotlight

- The `spotlight` kind, with a rectangle or ellipse shape. One shared dim layer, drawn last.

### T9 · 0.12.0 · Remember tool and style

- Save the tool, color, width, fill, text size and redact mode to `orca.storage`, debounced
  500 ms. Restore them when the editor opens.

### T10 · 0.13.0 · Object eraser

- Drag over shapes: hit test against the drag path, fade the shapes while dragging, remove them
  when you release. One undo step.

### T11 · 0.14.0 · Duplicate, copy and paste shapes

- `Ctrl+D` duplicates. `Ctrl+C` copies the shape, or the image when nothing is selected.
  `Ctrl+V` pastes shapes, and `Ctrl+Shift+V` pastes an image.
- The shape clipboard lives in `orca.storage` (works across images). New ids, clamped inside
  the image.

### T12 · 0.15.0 · Layer order

- `Ctrl+[ ]` and `Ctrl+Shift+[ ]`, plus a "⋯" menu on the selection. Pure reorder functions
  with tests.

### T13 · 0.16.0 · Line styles and curved arrows

- A style popup: dash, arrowheads, curve. A midpoint `bend` handle. The arrowhead follows the
  curve's direction at its tip, and hit tests follow the curve.

### T14 · 0.17.0 · Callout

- The `callout` kind: a filled rounded box, wrapped text, a tail handle. Typed in the same
  textarea as the text tool.

### T15 · 0.18.0 · Frame: crop and extend

- The document state grows from `Shape[]` to `{ shapes, frame?, frameBg? }`. The history and
  every reader of it need updating, which is why this task is L.
- Frame math in a pure module, with tests (crop, extend, aspect lock, pointer mapping).

### T16 · 0.19.0 · Plugin settings

- `settings:own`: `keepEditable`, `jpegQuality`, `sendFocusesTerminal`, `markerStyle`.

### T17 · 0.20.0 · Editable shapes stored in the file

- The payload `{ v, base, shapes, frame, renderHash }` in PNG (`orCA`), WebP (`ORCA`) and JPEG
  (`APP11`). Load it when the hash matches. The stored base is scrubbed under redact boxes.
- Pasted images (T18) store their PNG bytes in the payload, so they stay editable too.
- Tests: round trip in all three formats, an outside edit dropping the payload, the redact
  scrubbing.

### T19 · 0.21.0 · Save as copy

- `orca.files.saveAs` with the name `annotated.<ext>`. `Ctrl+Shift+S`.

## Backlog (no version yet)

- Blender **Re-render** button (P3): needs T1 and T4.
- Blender **object name on hover** (P4): needs T4.
- Lat/lon for georeferenced Blender scenes (R4): waiting on the user's answer.
- From the [index](README.md#later-not-specified): multi-select, partial erase, blur redact,
  stamps, OCR redact, rotate and flip, SVG export.
