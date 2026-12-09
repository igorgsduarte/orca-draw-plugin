# Image Canvas Editor (Orca plugin)

Open a `.png`, `.jpg`/`.jpeg` or `.webp` file in Orca and draw on it, or paste other images into it:

| Tool | Key | Notes |
|---|---|---|
| Select | `V` | Click a shape to select it, drag to move, drag a handle to resize, `Del` to delete, arrow keys to nudge |
| Pen | `P` | Smooth strokes |
| Pencil | `N` | Thin, hand-drawn strokes |
| Line | `L` | `Shift` snaps to 45° |
| Arrow | `A` | `Shift` snaps to 45°. Drag either end to adjust it. |
| Rectangle | `R` | `Shift` draws a square |
| Ellipse / circle | `E` | `Shift` draws a circle |
| Text | `T` | Click to type. `Enter` finishes, `Shift+Enter` adds a line, `Esc` cancels. Double-click a text, or press `Enter` on a selected one, to edit it. |
| Text size | `1` `2` `3` | Small, Medium, Large. They scale with the image. |
| Paste image | `Ctrl+V` | Or drop an image file. It's scaled to fit 60% of the canvas. Corners and edges keep its proportions; hold `Shift` to stretch. |
| Colors | `C` | Opens a popup with the palette and a custom picker |
| Fill on/off | `F` | Applies to rectangle and ellipse |
| Undo / Redo | `Ctrl+Z` / `Ctrl+Shift+Z` | |
| Copy image | `Ctrl+Shift+C` | Paste into a terminal agent with `Ctrl+V` |
| Send to terminal | `Ctrl+Enter` | Types the image's path into an agent's prompt. **▾** picks the terminal. |
| Zoom | `Ctrl+wheel` | **Fit** and **100%** buttons |

A shape is selected as soon as you draw it. A color, width, fill or text size you pick while a
shape is selected applies to that shape. Every change can be undone.

**Copy** puts the image with your drawings on the OS clipboard as a PNG. Orca's sandboxed editor
frame can't reach the system clipboard, so the plugin's small Node worker (`worker/worker.ts`)
does it. It writes the PNG to `%TEMP%/orca-image-canvas` (keeping the last 5), then sets the
clipboard with PowerShell, `osascript`, `wl-copy` or `xclip`, depending on the system.

**Send** saves the image as `send-<time>.png` in the same folder and types its path, plus a
space, into a terminal of the focused workspace. It never presses Enter, so you can add a
message first. The button names its target: the terminal you last picked in this workspace,
otherwise the agent with the most recent activity. **▾** lists the agent terminals first, then
the other terminals. Send files are kept for 24 hours, at most 50.

Save with Orca's normal save. The drawings are flattened into the file in its own format.

See [docs/](docs/README.md) for the decisions and one spec per feature,
[docs/development-plan.md](docs/development-plan.md) for the plan (one feature per version),
[docs/architecture.md](docs/architecture.md) for the code structure, and
[CHANGELOG.md](CHANGELOG.md) for what each version changed.

## Install

In a terminal inside Orca:

```sh
orca plugin install igorgsduarte/orca-draw-plugin
```

Orca shows the access the plugin asks for (a Node worker to set the clipboard and to type into
terminals) and the command to approve it. It's also listed in the
[Orca plugin directory](https://www.onorca.dev/plugins/igorgsduarte/orca-draw-plugin).

## Develop

```sh
orca plugin validate .
orca plugin test .         # geometry, history, bytes sync and clipboard-command tests
orca plugin check .        # loads every file the editor imports
orca plugin dev watch .    # loads into Orca, reloads on save; Ctrl-C unloads
```
