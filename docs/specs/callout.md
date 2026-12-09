# Callout

Version **0.16.0** · Status 📝 spec · Key `Q`

- Drag to make a box, then type its text straight away.
- The box is a rounded rectangle **filled with the current color**. Its text is white or black,
  whichever contrasts.
- Its **tail** has a handle: drag it to point at something.
- The box grows to fit its text, with padding of 0.6 × the font size. The width handles **wrap**
  the text. The size follows S/M/L.
- **Model:** `{ kind: 'callout', at, maxWidth, text, size, fontSize, tail: Point }`.
