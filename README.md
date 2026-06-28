# Image Converter

A tiny, fully client-side web app that converts images between formats.
Everything runs in the browser — **no uploads, no server, no accounts.**

![Image Converter](assets/screenshot.png)

## What it does

- Drag & drop (or browse) one or many images.
- **Input:** any image the browser can decode — JPG/JPEG, PNG, WEBP, BMP, GIF.
- **Output:** pick **PNG**, **JPEG**, or **WEBP** with a button. (These are the
  formats a browser canvas can encode; GIF/BMP output isn't possible client-side.)
- Switch the output format at any time — all loaded images re-convert instantly.
- For lossy formats (JPEG, WEBP), a **quality slider** (0.5–1.0) controls the
  size/quality tradeoff.
- Shows a thumbnail, the original → converted file size, and a Download button.
- "Download all" bundles every result into a `.zip` (built in-browser, no libraries).
- Rejects non-image files and files over 25 MB with a clear message.

> Note: JPEG has no transparency, so transparent areas are filled with white.
> PNG and WEBP preserve transparency.

## How to run

It's static — no build step, no dependencies.

- **Locally:** double-click `index.html` (or open it in any browser).
- That's it. The drag-and-drop and conversion all work from the local file.

## How to deploy

Host the three files (`index.html`, `styles.css`, `app.js`) on any static host:

- **GitHub Pages:** push the folder to a repo, enable Pages on the branch.
- **Netlify / Vercel / Cloudflare Pages:** drag the folder into their dashboard,
  or point them at the repo. No build command, publish directory is the folder.
- **Any web server:** just copy the files into the served directory.

## Files

| File | Purpose |
|------|---------|
| `index.html` | Markup and layout |
| `styles.css` | Styling (dark theme) |
| `app.js` | File handling, canvas conversion, and a dependency-free ZIP writer |

## Scope

Conversion only — no cropping, resizing, or editing.

## How it works (quick)

1. A dropped/selected file is decoded with `createImageBitmap` (falling back to
   an `<img>` element on older browsers).
2. It's drawn onto a `<canvas>` at full resolution. For JPEG output the canvas
   is filled white first (JPEG can't store transparency).
3. `canvas.toBlob(blob, mimeType, quality)` produces the output blob in the
   selected format (`image/png`, `image/jpeg`, or `image/webp`).
4. Single files download directly; multiple files are packed into a ZIP using a
   small built-in "store" (no-compression) ZIP encoder with CRC-32 — the images
   are already compressed, so storing them is fine.
