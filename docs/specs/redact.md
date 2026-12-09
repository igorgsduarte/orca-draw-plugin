# Redact

Version **0.9.0** · Status 📝 spec · Key `B` · Decision D6

Hide secrets (tokens, emails, names) before sharing a screenshot.

- Drag a rectangle. While redact is active, a **mode** toggle on the toolbar switches between:
  - **Solid** (default): a box filled with the current color, which is black by default for this
    tool. It can't be reversed.
  - **Pixelate:** blocks of `max(8, min(w, h) / 6)` image pixels. The first use shows a one-time
    note: *"Pixelation can be partly reversed on short text. Use Solid for secrets."*
- Pixelation is computed from the **base pixels under the box**, so moving the box pixelates
  its new area.
- **Security rule:** once shapes are stored in the file ([editable-shapes.md](editable-shapes.md)),
  saving **destroys the pixels under every redact box in the stored clean copy too**. Copy and
  Send always use the flattened image.
- **Model:** `{ kind: 'redact', from, to, mode: 'solid' | 'pixelate' }`.

## Acceptance

- The flattened output has no original pixels left under a solid box.
- A test decodes the stored base after a save and checks the redacted area (from 0.20.0).
