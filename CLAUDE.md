# Image Converter — Project Memory

A 100% client-side image converter. Drop images, pick an output format, download.
Nothing is uploaded — all conversion happens in the browser via the Canvas API.

## How to run

Just open **`index.html`** in a browser. No server, no build step — works from a
`file://` path. Deploy by hosting the static files anywhere.

## Layout

| File | Role |
|---|---|
| `index.html` | Dropzone, format buttons, quality slider, file list |
| `styles.css` | Dark theme |
| `app.js` | File intake, canvas conversion, dependency-free ZIP writer |
| `README.md` | What it does + deploy notes |

## How it works

- Decode with `createImageBitmap` (fallback to `<img>`), draw to `<canvas>`,
  export with `canvas.toBlob(mime, quality)`.
- **Input:** any image the browser decodes (JPG, PNG, WEBP, BMP, GIF).
- **Output:** PNG, JPEG, WEBP — chosen via the `.fmt-btn` button group.
- Quality slider (`qualityWrap`) shows only for lossy formats (JPEG/WEBP).
- Batch list, per-file download, "Download all" → in-browser ZIP.

## Gotchas (add a line whenever I get something wrong)

- **Canvas can DECODE many formats but only ENCODE png/jpeg/webp.** GIF/BMP output
  is not possible client-side — don't offer them as outputs.
- **JPEG has no transparency** → fill the canvas white *before* drawing, or
  transparent areas turn black. PNG/WEBP keep alpha.
- **The ZIP writer is hand-rolled** (store method + CRC-32, no libraries). It's the
  riskiest code — if you touch it, re-validate (see testing).
- **HTML element IDs must match the `getElementById` calls in `app.js`** — verify
  after editing markup.

## Testing approach

- `node --check app.js` for syntax. The canvas conversion itself can't run headless
  (no browser here) — reason about it; it's standard API.
- **Validate the ZIP writer cross-tool:** extract the real `crc32`/`buildZip` from
  `app.js`, build a zip in Node, then open it with Python's `zipfile` (`testzip()` +
  compare contents). Test with **binary** payloads, not just text.
