# Image Canvas Editor: docs

An Orca custom editor that opens images (`.png .jpg .jpeg .webp`) and lets you draw on them,
then hand the result to a terminal agent.

| Doc | What's in it |
|---|---|
| [development-plan.md](development-plan.md) | **The plan:** one feature = one task = one plugin version, in order, with dependencies and a checklist for each version |
| [specs/](specs/) | One spec per feature (the table below) |
| [architecture.md](architecture.md) | The code structure |
| [../CHANGELOG.md](../CHANGELOG.md) | What each version changed |

## Features by version

| Version | Feature | Status | Key |
|---|---|---|---|
| 0.1.0 | [Core editor: canvas, drawing tools, save, zoom](specs/core-editor.md) | ✅ | `P N L R E F` |
| 0.1.1 | [Select, move and resize](specs/select-move-resize.md) · [floating toolbar](specs/toolbar.md#floating-translucent-bar) | ✅ | `V` |
| 0.2.0 | [Copy to clipboard](specs/copy-to-clipboard.md) · [arrow](specs/arrow.md) · [text S/M/L](specs/text.md) · [color popup](specs/toolbar.md#color-popup) | ✅ | `Ctrl+Shift+C` `A` `T` `C` |
| 0.3.0 | [Send to terminal](specs/send-to-terminal.md) | ✅ | `Ctrl+Enter` |
| 0.4.0 | [Paste or drop an image](specs/paste-image.md) | ✅ | `Ctrl+V` |
| 0.5.0 | [Numbered markers](specs/markers.md) | 📝 | `M` |
| 0.6.0 | [PNG metadata: marks and snapshot info](specs/png-metadata.md) | 📝 | |
| 0.7.0 | [Blender snapshot skill](specs/blender-snapshot-skill.md) | 📝 | `/blender-canvas` |
| 0.8.0 | [Flyout toolbar](specs/toolbar.md#flyout-groups) | 📝 | |
| 0.9.0 | [Redact](specs/redact.md) | 📝 | `B` |
| 0.10.0 | [Highlighter](specs/highlighter.md) | 📝 | `H` |
| 0.11.0 | [Spotlight](specs/spotlight.md) | 📝 | `S` |
| 0.12.0 | [Remember tool and style](specs/preferences.md#remember-tool-and-style) | 📝 | |
| 0.13.0 | [Object eraser](specs/object-eraser.md) | 📝 | `X` |
| 0.14.0 | [Duplicate, copy and paste shapes](specs/shape-clipboard.md) | 📝 | `Ctrl+D` `Ctrl+C` `Ctrl+V` |
| 0.15.0 | [Layer order](specs/layer-order.md) | 📝 | `Ctrl+[ ]` |
| 0.16.0 | [Line styles and curved arrows](specs/line-styles.md) | 📝 | |
| 0.17.0 | [Callout](specs/callout.md) | 📝 | `Q` |
| 0.18.0 | [Frame: crop and extend](specs/frame.md) | 📝 | `K` |
| 0.19.0 | [Plugin settings](specs/preferences.md#plugin-settings) | 📝 | |
| 0.20.0 | [Editable shapes stored in the file](specs/editable-shapes.md) | 📝 | |
| 0.21.0 | [Save as copy](specs/save-as-copy.md) | 📝 | `Ctrl+Shift+S` |

✅ shipped · 📝 spec ready. Earlier docs called the first versions "v1" and "v1.1"; they are
0.1.0 and 0.1.1.

## Decisions

| # | Question | Decision |
|---|---|---|
| D1 | Scope | All three groups: sharing with agents, editing, workflow |
| D2 | Which terminal Send targets | **Both**: a split button. A click sends to the default agent terminal, **▾** opens a picker. |
| D3 | What Send types | **The image path only, with no Enter.** You finish the prompt yourself. |
| D4 | Save mode | Drawings are flattened into the pixels **and stay editable** |
| D5 | Where editable shapes live | **Inside the image file**, as hidden metadata. Editors don't learn the file path, so a file beside the image isn't possible. |
| D6 | Hiding secrets | **A solid box by default**, and **pixelate** as an option that comes with a warning |
| D7 | Pasting an image | It becomes a **movable, resizable image shape** |
| D8 | Order | Sharing with agents first, then editing, then workflow, with **one feature per version** ([plan](development-plan.md)) |
| D9 | 3D / Blender | **No 3D inside the plugin.** A Claude Code skill asks the running Blender for a render and opens it in Orca, and Blender resolves the marks to 3D. This replaces the idea of a three.js viewer. |

The decisions behind the first versions are in [core-editor.md](specs/core-editor.md#decisions).

## Cross-cutting rules

- **Undo:** every action is one step in the snapshot history (limit 200).
- **Readability:** text, markers and callouts keep the contrast or halo rule on any background.
- **Performance:** while dragging, only the shape being drawn is redrawn, on the overlay canvas.
  Redrawing all shapes must take under 16 ms for 300 shapes on a 4K image. Pixelate and
  highlight layers are cached per shape until the shape changes.
- **Tests:** geometry and the model stay pure, with Node tests. The UI is checked with
  `orca plugin shot --act` while Orca is minimized.
- **OS access goes through the worker.** The isolated frame has no clipboard and no file paths.
- **New access is asked for only in the version that needs it**, and the user approves it.

## Risks and open questions

1. **Remote workspaces:** Send writes the file on *this* machine, so an agent in an SSH or remote
   terminal can't open the path. 0.3.0 only warns.
2. **Agents and image paths:** Claude Code attaches an image path written in its prompt. Codex
   and others may not, so this needs checking.
3. **File size:** editable shapes make a PNG about 2× larger. The `keepEditable` setting turns
   them off, and the README must say so.
4. **Flyout toolbar:** a UX change. Review screenshots before building 0.8.0.
5. **Shape vs image clipboard:** "newest wins" may surprise users. The fallback is that
   `Ctrl+Shift+V` always pastes an image.
6. **Blender skill:** can `orca file open` open a file outside the workspace? Does a viewport
   render work from the MCP's context? "Geo loc": scene coordinates or lat/lon? See the
   [skill spec](specs/blender-snapshot-skill.md#risks-and-open-questions).

## Later (not specified)

Multi-select and grouping · erasing part of a stroke · blur as a redact mode · emoji and stamp
library · OCR to "redact all emails" · rotate and flip · export shapes as SVG · Blender
Re-render button and object names on hover.
