# Copy to clipboard

Version **0.2.0** · Status ✅ shipped · Key `Ctrl/Cmd+Shift+C`

**Goal:** put the image, drawings included, on the OS clipboard as a PNG, so it can be pasted
into a terminal agent (Claude Code, Codex) with `Ctrl+V`. It works without saving first.

## Why a worker

The isolated editor frame can't write the system clipboard, and Orca's host API has no clipboard
method. So the manifest uses `execution: "trusted-worker"`, which runs a Node process with the
user's access. This needed a one-time approval.

## Flow

1. The editor flattens the image to PNG (`flatten()` draws onto an offscreen canvas).
2. The PNG goes to the worker as base64 in **48,000-character chunks** (`clip.chunk`), because
   each plugin request is capped at 64 KiB. Then `clip.copy {id, count}` is sent, with a 30 s
   timeout.
3. The worker checks the input:
   - the id matches `^[a-z0-9-]{1,64}$`, so it can't leave the temp folder;
   - the bytes start with the PNG signature;
   - the PNG is under 64 MiB;
   - at most 4 uploads are kept in memory.
4. It writes `%TEMP%/orca-image-canvas/<id>.png` and keeps only the last 5.
5. It sets the clipboard. The file path goes in an env var or argument, never into script text.
   - **Windows:** `powershell -STA` builds a `DataObject` with `SetImage` and a `PNG` stream,
     then `Clipboard.SetDataObject($data, $true)`.
   - **macOS:** `osascript`, reading the file as `«class PNGf»`.
   - **Linux:** `wl-copy --type image/png`, falling back to `xclip`.
6. If the worker fails, the editor tries `navigator.clipboard.write`, then shows the result.

**Code:** `editor/clip.ts`, `worker/worker.ts`, `worker/clipboard.ts` (tested in
`worker/clipboard.test.ts`).
