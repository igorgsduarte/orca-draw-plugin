# Editable shapes stored in the file

Version **0.19.0** · Status 📝 spec · Decisions D4, D5

**Goal:** when you reopen a saved image, its shapes can still be selected and edited.

## What the file holds

1. The usual image pixels, flattened, so any viewer shows the drawing.
2. A hidden payload: `{ v: 1, base, shapes, frame, renderHash }`.
   - `base` is the **clean original image** as PNG bytes, **with the redacted areas destroyed**
     ([redact.md](redact.md)).
   - `renderHash` is a hash of the flattened pixels as they were written.

## Where the payload goes

| Format | Container |
|---|---|
| PNG | A private chunk `orCA`. Its 4th letter is uppercase, which marks it **unsafe to copy**: a tool that edits the pixels must drop it, so a stale base never survives an outside edit. |
| WebP | A RIFF chunk `ORCA` in an extended (VP8X) file |
| JPEG | `APP11` segments tagged `ORCA`, split into pieces of at most 64 KB |

## When the file opens

- If the payload is there and the pixels hash to `renderHash`, the editor loads `base` and the
  shapes, which are editable again.
- Otherwise (no payload, or the pixels changed elsewhere), it opens as a plain image.

**Other text chunks are kept.** On save, PNG `tEXt` chunks from the original file are copied into
the new file. The Blender snapshot's `orca-snap` chunk must survive a save
([blender-snapshot-skill.md](blender-snapshot-skill.md)).

**Cost:** the file holds the image about twice, once flattened and once as the clean base. The
`keepEditable` setting turns this off.

**Undo to empty:** if every shape is removed, the original file bytes are written back, with no
payload, as in 0.2.0.

## Acceptance

- Draw, save, close and reopen: the shapes can be edited.
- An outside tool saves the image again: it opens as a plain image.
- After a redact, the clean base in the file has no pixels from under the redact box. A test
  decodes the base to check it.
- Unit tests encode and decode the payload in all three formats.
