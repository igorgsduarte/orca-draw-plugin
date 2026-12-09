# Numbered markers

Version **0.5.0** · Status 📝 spec · Keys `M`, renumber `Shift+M`

- **A click** places the next number: ①, then ②, and so on.
- **A drag** places the marker where you pressed, with a **tail** pointing to where you release,
  like a pin.
- **Look:** a filled circle in the current color, with the number in white or black, whichever
  contrasts. Its size follows S/M/L, using the text sizes.
- **Numbering:** each new marker takes the highest number + 1, and deleting one leaves a gap.
  **Renumber** (in the ▾ menu, or `Shift+M`) renumbers them in the order they were made, as one
  undo step.
- Select, move, delete and recolor work as for any shape. Double-click a marker to give it a
  custom label of up to 3 characters (`A`, `2b`).
- The setting `markerStyle` (circle or square) is in [preferences.md](preferences.md).
- **Model:** `{ kind: 'marker', at, n, label?, tail?, size, fontSize }`.

## Acceptance

- Unit tests cover the next number, renumbering and hit-testing a tail.
- Markers are listed in the `orca-marks` metadata of Send ([send-to-terminal.md](send-to-terminal.md)),
  so an agent can refer to "②".
