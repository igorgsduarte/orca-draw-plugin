# PNG metadata: marks and snapshot info

Version **0.5.0** · Status 📝 spec · Change P1 of the [Blender skill](blender-snapshot-skill.md)

**Goal:** an agent can read *what* was drawn, not just see the pixels. Every PNG the plugin writes
carries a list of the drawn shapes in image pixels, and the metadata the file already had
survives a save.

## Behavior

- **`editor/pngmeta.ts`** (pure, with tests): parse PNG chunks, read and write `tEXt` chunks, and
  compute the CRC. It is only used for PNG files.
- **On load:** read every `tEXt` chunk. If `orca-snap` is there, a badge shows
  *Blender · <view> · <scene>* (see the [Blender skill](blender-snapshot-skill.md#the-orca-snap-chunk)).
- **On save of a PNG:** after `toBlob`, copy the original file's `tEXt` chunks into the new
  file, then write or replace an **`orca-marks`** chunk. `toBlob` drops every chunk, which is
  why they have to be put back.
- **Copy and Send files** carry the same chunks.
- **Undo to empty:** the original bytes are written back untouched, as before, with no
  `orca-marks`.

## The `orca-marks` chunk

```json
{ "v": 1, "snap": "20261209-153012-a1b2 or null", "size": [1600, 900], "marks": [
  { "id": 3, "kind": "marker", "n": 1, "at": [412, 288] },
  { "id": 4, "kind": "arrow", "from": [600, 120], "to": [455, 270] },
  { "id": 5, "kind": "rect", "box": [700, 300, 180, 140], "filled": false },
  { "id": 6, "kind": "text", "at": [610, 100], "text": "make this red" },
  { "id": 7, "kind": "pen", "points": "at most 32 points, resampled" }
] }
```

Coordinates are image pixels, with the origin at the top left. Colors are left out on purpose:
the list is about positions and meaning.

## Acceptance

- Round trip: write chunks, read them back, and get the same values. The CRCs are valid
  (checked against a known-good PNG).
- Save a file that has a `tEXt` chunk: the chunk is still there, and `orca-marks` was added.
- A second save replaces `orca-marks` instead of adding a second one.
- The output still opens in other viewers (the chunks are ancillary).
