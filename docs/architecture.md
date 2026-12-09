# Architecture

The code structure, and the steps the first version (0.1.0) was built in. The plan for the next
versions is [development-plan.md](development-plan.md).

## Files

| File | Role |
|---|---|
| `orca-plugin.json` | Custom editor `image-canvas`: bytes, `.png .jpg .jpeg .webp`, isolated frame, `trusted-worker` (since 0.2.0), capabilities `terminal:send workspace:read agent:read storage:own` (since 0.3.0) |
| `editor/shapes.ts` | Pure geometry and model: `Shape` types, `normalizeRect`, `constrain` (Shift), `pencilWidth`, `arrowHead`, `fontPx`, `placeImage` (since 0.4.0). No DOM, so it can be tested in Node. |
| `editor/select.ts` | Hit tests, handles, move and resize, aspect-locked for images (pure) |
| `editor/render.ts` | `drawShape`, `drawSelection` and `drawScene` (Canvas2D), and `images`, the session store of pasted bitmaps |
| `editor/history.ts` | Snapshot undo/redo (pure) |
| `editor/sync.ts` | `orca.document.session<ArrayBuffer>` with bytes decode and encode, plus `mimeFor(fileType)` |
| `editor/clip.ts` | Chunked upload of the PNG to the worker, then Copy or Send |
| `worker/send.ts` | Send targets (agents first), the default pick, path quoting, temp-file pruning (pure) |
| `editor/main.ts` | DOM: toolbar, canvases, pointer handling, zoom, keys, paste and drop, encode and change |
| `worker/worker.ts`, `worker/clipboard.ts` | Writes the PNG to a temp file, sets the OS clipboard, or types the path into a terminal (`send.targets`, `send.image`) |
| `*.test.ts` | Geometry, selection, bytes sync with `mockEditorHost`, clipboard commands |

## Steps

1. Manifest: rename the id and title, set `contentKind: "bytes"`, set the image extensions, and
   keep `frame: "isolated"`.
2. `shapes.ts` and `history.ts`, with tests.
3. `sync.ts`: a bytes session with no merge (outside wins), plus `mimeFor`, with a test that an
   edit round-trips the bytes.
4. `render.ts`: the pen uses midpoint quadratics, the pencil uses raw polylines, and rectangle
   and ellipse are filled or stroked.
5. `main.ts`:
   - Decode the bytes with `createImageBitmap(new Blob([bytes]))`. No blob URL is needed, so
     there's no CSP issue.
   - Use two stacked canvases. `scene` holds the base and committed shapes. `overlay` holds the
     shape being drawn, so a drag doesn't redraw everything.
   - On pointer up, commit the shape to history, redraw, and run `save()`. `save()` does
     `toBlob(mime)`, then `arrayBuffer()`, then `doc.change(buf)`.
   - On `editor.flush`, await the pending encode, then `doc.flush()`.
   - On `onReplace`, load the new base and reset the history.
6. Run `orca plugin validate .`, `orca plugin test .` and `orca plugin check .`.
7. Run `orca plugin dev load .` and try it on a real image.
