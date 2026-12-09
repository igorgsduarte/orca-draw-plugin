# Blender snapshot skill

Version **0.7.0** · Status 📝 spec · Decision D9

**Goal:** annotate a 3D scene the way you annotate a screenshot. A Claude Code skill asks the
**running Blender** to render a view, then opens the render as a tab in Orca. You draw markers,
arrows and notes on it in the Image Canvas editor. The skill turns each mark into a **3D object
and point** and acts on your request in Blender. Then it renders again so you can check the
result.

**Why a skill and not 3D inside the plugin:** Blender already renders the scene and knows what
is under every pixel. The plugin stays a 2D editor: no three.js, no `.blend` parsing, no file
path, no 64 MiB limit. The source is the **live scene**, unsaved changes included, so the
`.blend` file is never read.

## The loop

```
you ── "/blender-canvas snap"  (or "render the camera view so I can mark it")
         │
         ▼
SKILL (Claude Code + Blender MCP)
  1. Render the view in Blender            → PNG in memory (Render Result)
  2. Save it with an orca-snap chunk       → snap-<id>.png: camera, matrices, scene
  3. orca file open <png> --focus          → the tab opens in Image Canvas
         │
         ▼
YOU draw ① ② arrows, boxes and notes, then Save (Ctrl+S) or Send (0.3.0)
         │   the plugin writes an orca-marks chunk: every shape in image pixels
         ▼
SKILL  "/blender-canvas resolve"
  4. Read orca-snap and orca-marks from the PNG
  5. Cast a ray through each mark's pixel   → ① Chair.001 @ (1.20, 0.40, 0.45) m
  6. Act on your request in Blender (move, recolor, delete…)
  7. Snap again with the same view          → a new tab, to compare
```

The only file is a temporary PNG, because Orca tabs are always files.

## Skill

**Where it lives:** the source is in this repo, `skills/blender-canvas/`. It's installed by
copying that folder to `~/.claude/skills/blender-canvas/`, so it works in any workspace.

```
skills/blender-canvas/
  SKILL.md           instructions for the agent: when to use it, the commands, the safety rules
  scripts/snap.py    runs inside Blender: renders, writes the PNG and its chunk, prints JSON
  scripts/resolve.py runs inside Blender: reads the chunks, casts rays, prints JSON
  scripts/pngmeta.py reads and writes PNG tEXt chunks (pure Python: struct + zlib)
```

**How scripts run:** the agent reads a script, puts an `ARGS = {...}` line in front of it, and
sends the result to `mcp__blender__execute_blender_code`. The script prints one JSON line as its
answer. Opening the tab is a shell command run by the agent, not by Blender.

### Command: `snap`

`/blender-canvas snap [view] [--res <long side>] [--quality fast|final] [--like <snapId>] [--replace]`

| View | What it renders |
|---|---|
| `camera` (the default when the scene has a camera) | The active scene camera |
| `viewport` | The 3D view you're looking at in Blender, with its exact angle |
| `front` `back` `left` `right` `top` `bottom` `iso` | A **temporary camera** that frames the selection, or the whole scene if nothing is selected |
| `turntable <n>` | `n` views around the subject (4 by default). Each opens as its own tab. |
| `--like <snapId>` | The same view and matrices as an earlier snap, for before/after |

| Quality | How | Speed |
|---|---|---|
| `fast` (default) | `bpy.ops.render.opengl`: the viewport render with Workbench or Solid shading | under 1 s |
| `final` | `bpy.ops.render.render` with the scene's engine and its samples | can take minutes, so the agent says so first |

- **Resolution:** the long side is 1600 px by default, and the aspect ratio follows the scene's.
- **Hands off the scene:** each setting the snap changes (resolution, file path, active camera,
  shading) is put back in a `try/finally`. A temporary camera is deleted afterwards. A snap
  never saves the `.blend`.
- **File:** `%TEMP%/orca-image-canvas/blender/snap-<yyyymmdd-hhmmss>-<4 hex>.png`. The files
  are kept for 7 days, at most 50. If Orca won't open a path outside the workspace (risk R1),
  the fallback is `<workspace>/.orca/snaps/`, and the skill makes sure `.gitignore` covers it.
- **Open:** `orca file open "<png>" --focus`. The plugin is the default editor for `.png`, so
  the file opens in Image Canvas.
- **`--replace`** rewrites the previous snap's file instead of making a new one. The open tab
  reloads by itself, because outside changes win, and it clears the shapes you drew.
- **Answer to the agent:** `{ snapId, path, view, resolution, camera }`.

### The `orca-snap` chunk

A PNG `tEXt` chunk, keyword `orca-snap`, holding JSON. It's written right after `IHDR`.

```json
{
  "v": 1,
  "id": "20261209-153012-a1b2",
  "source": "blender",
  "blender": "4.2.1",
  "blend": "house.blend",
  "scene": "Scene",
  "frame": 1,
  "view": "camera",
  "camera": { "name": "Camera", "type": "PERSP", "lens": 50 },
  "resolution": [1600, 900],
  "viewMatrix": [16 numbers, world → view],
  "projectionMatrix": [16 numbers, view → clip],
  "units": { "system": "METRIC", "scaleLength": 1.0 },
  "sceneDigest": "sha1 of visible object names and their rounded matrix_world",
  "createdAt": "2026-12-09T15:30:12Z"
}
```

- `blend` is `null` for a file that was never saved.
- **The matrices are stored, not the camera's name.** So a mark can be resolved even after the
  camera or the viewport has moved. For `camera` views, the projection comes from
  `camera.calc_matrix_camera(depsgraph, x, y)`. For `viewport`, it comes from the region's
  `perspective_matrix`.

### Command: `resolve`

`/blender-canvas resolve [<png>]` (the default is the newest snap, or the newest Send file that
carries an `orca-snap` chunk)

1. Read `orca-snap` and `orca-marks`. With no `orca-marks` (the plugin has no P1 yet), the
   agent falls back to looking at the image and says that the precision is lower.
2. Turn each mark into sample pixels:

   | Mark | Pixels sampled |
   |---|---|
   | marker | its point (`at`) |
   | arrow | its **tip** (`to`). Its tail is the "from" hint. |
   | line | both ends |
   | rectangle or ellipse | the center and a 5 × 5 grid inside it, so you get the **set of objects** in the box |
   | pen or pencil | up to 16 points spread along the stroke |
   | text | no ray. The text becomes the **instruction** of the nearest mark. |

3. Pixel to ray: `ndc = ((x + 0.5) / W · 2 − 1, 1 − (y + 0.5) / H · 2)`. Unproject the near and
   far points with `inverse(projection · view)`. Then call
   `scene.ray_cast(depsgraph, origin, direction)`.
4. For each hit: object, world location (in scene units, rounded to the millimeter), normal,
   material, collection, distance. A miss says "background".
5. If the current `sceneDigest` differs from the snap's, the answer warns *"the scene changed
   after this snap"*. The rays are still cast against the current geometry.

**Answer to the agent** (also shown to you as a table):

```json
{ "snap": "20261209-153012-a1b2", "changed": false, "marks": [
  { "ref": "①", "kind": "marker", "px": [412, 288],
    "hit": { "object": "Chair.001", "location": [1.2, 0.4, 0.45], "normal": [0, 0, 1],
             "material": "Wood", "collection": "Furniture" },
    "note": "make this red" },
  { "ref": "box 1", "kind": "rect", "objects": ["Lamp", "Table"] }
] }
```

### What the agent does next

The skill doesn't apply changes on its own. It answers your request ("move ① onto ②", "what's
this?", "delete everything in the box"), using the resolved objects. Then it runs
`snap --like <snapId>`, so the new tab shows the result from the same angle.

### Safety rules (in SKILL.md)

- `snap` and `resolve` don't change the scene. Only your request does.
- Never save, overwrite or reload the `.blend` unless you ask.
- Before a long render (`final`), or `turntable` with more than 8 views, tell the user first.
- The scripts read node and enum names at run time and never hard-code them (the MCP's rules).

## Plugin changes

| # | Change | When |
|---|---|---|
| **P1** | `editor/pngmeta.ts`: read and write PNG `tEXt` chunks (pure, with tests). **On load**, read `orca-snap` and show a badge: *Blender · Camera · Scene*. **On save** of a PNG, copy the original's `tEXt` chunks (so `orca-snap` survives) and write an `orca-marks` chunk with every shape in image pixels. Copy and Send files carry the same chunks. Its spec is [png-metadata.md](png-metadata.md). | 0.6.0, before the skill |
| P2 | Send already works with it: the Send file carries both chunks, so `resolve <sent path>` works. | 0.3.0 + 0.6.0 |
| P3 | A **Re-render** button on snaps: it types `/blender-canvas snap --like <id>` into the agent terminal, without Enter (D3). It needs `terminal:send`. | Backlog |
| P4 | **Object name on hover:** `snap` also renders an object-index pass and stores it with a name table in an `orca-ids` chunk (compressed). The plugin shows the object under the pointer. | Later |

### The `orca-marks` chunk

```json
{ "v": 1, "snap": "20261209-153012-a1b2", "size": [1600, 900], "marks": [
  { "id": 3, "kind": "marker", "n": 1, "at": [412, 288] },
  { "id": 4, "kind": "arrow", "from": [600, 120], "to": [455, 270] },
  { "id": 5, "kind": "rect", "box": [700, 300, 180, 140], "filled": false },
  { "id": 6, "kind": "text", "at": [610, 100], "text": "make this red" },
  { "id": 7, "kind": "pen", "points": [[...], "at most 32 points"] }
] }
```

Coordinates are image pixels, origin at the top left. `snap` is copied from `orca-snap`, or
`null` for an image that isn't a snap: the chunk is written for every PNG, and agents can use
it on screenshots too.

## Build steps

1. **Spike** (throwaway, through the Blender MCP): render the camera view and the viewport,
   write the chunk, open the file with `orca file open` from `%TEMP%`, and cast a ray through
   one known pixel of the default cube. This answers R1, R2 and R3.
2. **P1** in the plugin: `pngmeta.ts` with tests (round-trip, CRC, chunks kept), the badge, and
   writing `orca-marks` on save.
3. **Skill:** `pngmeta.py`, `snap.py`, `resolve.py`, `SKILL.md`, and an install note in the
   README.
4. **End to end:** with the default scene, snap, put ① on the cube, save, and resolve:
   expect `Cube` and a point on its face within 1 cm. Do the same with `viewport` and `top`.

## Acceptance

- `/blender-canvas snap` opens a focused Image Canvas tab with the render in under 3 s
  (`fast`, 1600 px).
- The scene is unchanged after `snap` and `resolve`: same selection, active camera, render
  settings and objects.
- A marker on an object resolves to that object, and its point is within 1 cm of the true
  surface point in the end-to-end scene.
- A box resolves to the set of objects visible inside it.
- After drawing and saving, the file still has `orca-snap` and gains `orca-marks`.
- With the scene edited after the snap, `resolve` warns.

## Risks and open questions

| # | Item | Plan |
|---|---|---|
| R1 | Will `orca file open` open a path outside the workspace? | Check in the spike. Fallback: `.orca/snaps/`, ignored by git. |
| R2 | `render.opengl` of the **viewport** needs a 3D view's area and region. The MCP may run code outside any UI context. | Use `context.temp_override(area=…, region=…)` on the first `VIEW_3D` area. If there's none, fall back to `camera`. |
| R3 | `final` renders block Blender while they run | Default to `fast`. Warn before `final`. |
| R4 | **"Geo loc":** scene coordinates or real latitude and longitude? | v1 gives world coordinates in scene units. If the scene is georeferenced (for example BlenderGIS's `crs` / `crsx` / `crsy` scene properties), adding lat/lon is a small later step. **The user needs to confirm.** |
| R5 | Blender must be running with the MCP add-on | `snap` checks `get_addon_status` first and explains what's missing. |
| R6 | Orthographic views | Handled by the stored projection matrix: the near and far unprojection works for both. One case is in the end-to-end test (`top`). |
