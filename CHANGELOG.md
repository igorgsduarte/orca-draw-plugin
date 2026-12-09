# Changelog

One feature per version. The plan is in [docs/development-plan.md](docs/development-plan.md).

## 0.4.0

- **Paste or drop an image** (`Ctrl+V`): it becomes an image shape, scaled to fit 60% of the
  canvas and centered in the view (or where it was dropped). Move, delete and resize it like any
  shape; resizing keeps its proportions unless `Shift` is held. Saved flattened into the file.

## 0.3.0

- **Send to terminal** (`Ctrl+Enter`): a split button next to Copy types the image's path into an
  agent terminal, without Enter, and focuses that terminal. **▾** picks the terminal, and the
  pick is remembered per workspace. Workspaces on another host get a warning.
- New access: `terminal:send`, `workspace:read`, `agent:read`, `storage:own`.

## 0.2.0

- **Copy works:** a Node worker (`trusted-worker`) writes the PNG to a temp file and sets the OS
  clipboard. The editor frame can't do this itself.
- **Arrow tool** (`A`).
- **Text tool** (`T`) with Small, Medium and Large sizes (`1 2 3`) and a contrasting halo.
- **Colors in a popup** (`C`).

## 0.1.1

- **Select, move and resize** shapes (`V`), with handles, nudging and Delete.
- **Floating, translucent toolbar** at the bottom.

## 0.1.0

- Image editor for `.png .jpg .jpeg .webp`: pen, pencil, line, rectangle and ellipse
  (outlined or filled), a 10-color palette, stroke width, undo and redo, zoom, saving into the
  same file.
