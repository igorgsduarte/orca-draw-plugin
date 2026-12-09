# Send to terminal

Version **0.3.0** · Status ✅ done · Key `Ctrl/Cmd+Enter` · Decisions D2, D3

**Goal:** get the annotated image into an agent's prompt with one click.

**New access:** `terminal:send`, `workspace:read`, `agent:read`, `storage:own`. This needs a new
approval.

## UI

A split button next to Copy: `[ ➤ Send to Claude · main ▾ ]`.

- **Click (or `Ctrl/Cmd+Enter`)** sends to the **default target**.
- **▾** opens a picker with the focused workspace's terminals:
  - Agent terminals (from `agents.list`) come first. Each shows its agent type (Claude, Codex),
    its title and its state (working, waiting, done).
  - Plain terminals follow, under "Other terminals".
  - Picking one sends to it and makes it the new default.

The button label always names the target, so you never send blind.

## Default target

1. The terminal you last picked, if it still exists. It's remembered per workspace in
   `orca.storage`.
2. Otherwise, the agent terminal with the most recent activity: the newest `stateStartedAt` in
   `agents.list`, kept up to date by `agent.status.changed`.
3. Otherwise, the picker opens.

## What gets typed

The PNG's path and a trailing space. **Enter is not pressed** (D3). A path with spaces is wrapped
in double quotes. Claude Code treats an image path in its prompt as an attachment.

## Flow

1. The editor flattens the image to PNG and uploads it to the worker in chunks, reusing the
   [Copy](copy-to-clipboard.md) upload.
2. The worker writes `%TEMP%/orca-image-canvas/send-<timestamp>.png`, then calls
   `terminal.sendText({ terminalId, text, enter: false })` and `terminal.focus`.
3. The status badge shows "Sent to Claude · main".

**Temp files:** Send files are kept for **24 hours, at most 50**, because the agent may read them
minutes later. Copy files keep their own limit (the last 5).

**Metadata** (arrives in [0.6.0](png-metadata.md)): the sent PNG carries an `orca-marks` text chunk, which lists the shapes in image
pixels. The [Blender skill](blender-snapshot-skill.md) reads it.

## Errors

| Situation | What you see |
|---|---|
| No workspace is focused | "Open a workspace to send to its terminal" |
| The picked terminal has closed | The picker opens |
| `accepted: false` | "The terminal didn't accept the input", with a retry |
| The workspace runs on a remote or SSH host (`hostId` is set) | A warning that the path is on this machine. Send is still offered. |

## Acceptance

- One click types a quoted path into the default agent terminal and focuses that terminal.
- Enter is never pressed.
- The picker lists agent terminals first, and a pick is remembered for its workspace.
- Unit tests cover target selection (picked, then most recent, then none) and path quoting.
