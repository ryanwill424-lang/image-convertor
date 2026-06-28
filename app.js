"use strict";

// ── Config ────────────────────────────────────────────────────────────────
const MAX_BYTES = 25 * 1024 * 1024; // 25 MB per file

const FORMATS = {
  png:  { mime: "image/png",  ext: "png",  lossy: false },
  jpeg: { mime: "image/jpeg", ext: "jpg",  lossy: true  },
  webp: { mime: "image/webp", ext: "webp", lossy: true  },
};

// ── State ─────────────────────────────────────────────────────────────────
let items = []; // { id, file, base, original, outBlob, outName, error, thumbUrl, converting }
let nextId = 1;
let outFmt = "png";
let quality = 0.92;

// ── Elements ──────────────────────────────────────────────────────────────
const dropzone = document.getElementById("dropzone");
const fileInput = document.getElementById("fileInput");
const listEl = document.getElementById("list");
const toolbar = document.getElementById("toolbar");
const noteEl = document.getElementById("note");
const downloadAllBtn = document.getElementById("downloadAll");
const clearAllBtn = document.getElementById("clearAll");
const fmtButtons = Array.from(document.querySelectorAll(".fmt-btn"));
const qualityWrap = document.getElementById("qualityWrap");
const qualityInput = document.getElementById("quality");
const qualityVal = document.getElementById("qualityVal");

// ── Helpers ───────────────────────────────────────────────────────────────
function fmtSize(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(2) + " MB";
}

function outName(base) {
  return base + "." + FORMATS[outFmt].ext;
}

function decode(file) {
  if ("createImageBitmap" in window) {
    return createImageBitmap(file).catch(() => decodeViaImg(file));
  }
  return decodeViaImg(file);
}

function decodeViaImg(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Could not decode image")); };
    img.src = url;
  });
}

async function convertFile(file) {
  const fmt = FORMATS[outFmt];
  const drawable = await decode(file);
  const w = drawable.width;
  const h = drawable.height;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  // JPEG has no alpha — fill white so transparent areas don't go black.
  if (outFmt === "jpeg") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(drawable, 0, 0, w, h);
  if (drawable.close) drawable.close();

  const blob = await new Promise((res, rej) => {
    canvas.toBlob(
      (b) => (b ? res(b) : rej(new Error(outFmt.toUpperCase() + " not supported by this browser"))),
      fmt.mime,
      fmt.lossy ? quality : undefined
    );
  });
  return blob;
}

// ── Conversion of a single item ───────────────────────────────────────────
async function convertItem(item) {
  if (item.error && item.error.startsWith("Not an image")) return;
  if (item.error && item.error.startsWith("Too large")) return;
  item.converting = true;
  item.outBlob = null;
  item.error = null;
  item.outName = outName(item.base);
  render();
  try {
    item.outBlob = await convertFile(item.file);
  } catch (e) {
    item.error = e.message || "Conversion failed";
  }
  item.converting = false;
  render();
}

async function reconvertAll() {
  for (const it of items) {
    it.outName = outName(it.base);
    if (!it.error || (!it.error.startsWith("Not an image") && !it.error.startsWith("Too large"))) {
      await convertItem(it);
    }
  }
  render();
}

// ── File intake ───────────────────────────────────────────────────────────
async function addFiles(fileList) {
  for (const file of Array.from(fileList)) {
    const base = file.name.replace(/\.[^.]+$/, "");
    const item = {
      id: nextId++,
      file,
      base,
      original: file.size,
      outBlob: null,
      outName: outName(base),
      error: null,
      thumbUrl: null,
      converting: false,
    };

    if (!file.type.startsWith("image/")) {
      item.error = "Not an image file";
    } else if (file.size > MAX_BYTES) {
      item.error = `Too large (max ${fmtSize(MAX_BYTES)})`;
    } else {
      item.thumbUrl = URL.createObjectURL(file);
    }

    items.push(item);
    render();
    if (!item.error) await convertItem(item);
  }
}

// ── Render ────────────────────────────────────────────────────────────────
function render() {
  listEl.innerHTML = "";
  for (const it of items) {
    const li = document.createElement("li");
    li.className = "item";

    const thumb = document.createElement("img");
    thumb.className = "thumb";
    thumb.alt = it.base;
    if (it.thumbUrl) thumb.src = it.thumbUrl;
    li.appendChild(thumb);

    const meta = document.createElement("div");
    meta.className = "meta";
    const name = document.createElement("div");
    name.className = "name";
    name.textContent = it.outName;
    meta.appendChild(name);

    const status = document.createElement("div");
    if (it.error) {
      status.className = "err";
      status.textContent = "⚠ " + it.error;
    } else if (it.converting) {
      status.className = "pending";
      status.innerHTML = `<span class="spinner"></span>converting…`;
    } else if (it.outBlob) {
      status.className = "sizes";
      status.innerHTML =
        `${fmtSize(it.original)} <span class="arrow">→</span> ${fmtSize(it.outBlob.size)}`;
    }
    meta.appendChild(status);
    li.appendChild(meta);

    if (it.outBlob && !it.converting) {
      const a = document.createElement("a");
      a.className = "dl";
      a.textContent = "Download";
      a.href = URL.createObjectURL(it.outBlob);
      a.download = it.outName;
      li.appendChild(a);
    } else {
      const span = document.createElement("span");
      span.className = "dl disabled";
      span.textContent = "Download";
      li.appendChild(span);
    }

    listEl.appendChild(li);
  }

  const ready = items.filter((i) => i.outBlob && !i.converting);
  const hasAny = items.length > 0;
  toolbar.hidden = !hasAny;
  noteEl.hidden = !hasAny;
  downloadAllBtn.disabled = ready.length < 1;
  downloadAllBtn.textContent = ready.length > 1 ? "Download all (.zip)" : "Download (.zip)";
}

// ── Format / quality controls ─────────────────────────────────────────────
function setFormat(fmt) {
  outFmt = fmt;
  fmtButtons.forEach((b) => b.classList.toggle("active", b.dataset.fmt === fmt));
  qualityWrap.hidden = !FORMATS[fmt].lossy;
  reconvertAll();
}

fmtButtons.forEach((b) =>
  b.addEventListener("click", () => setFormat(b.dataset.fmt))
);

qualityInput.addEventListener("input", () => {
  quality = parseFloat(qualityInput.value);
  qualityVal.textContent = quality.toFixed(2);
});
qualityInput.addEventListener("change", () => {
  if (FORMATS[outFmt].lossy) reconvertAll();
});

// ── Download all as ZIP (store method, no dependencies) ────────────────────
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function buildZip(entries) {
  const enc = new TextEncoder();
  const u16 = (n) => [n & 0xff, (n >>> 8) & 0xff];
  const u32 = (n) => [n & 0xff, (n >>> 8) & 0xff, (n >>> 16) & 0xff, (n >>> 24) & 0xff];

  const chunks = [];
  const central = [];
  let offset = 0;

  for (const e of entries) {
    const nameBytes = enc.encode(e.name);
    const crc = crc32(e.bytes);
    const size = e.bytes.length;

    const local = [].concat(
      u32(0x04034b50), u16(20), u16(0), u16(0), u16(0), u16(0),
      u32(crc), u32(size), u32(size), u16(nameBytes.length), u16(0)
    );
    chunks.push(new Uint8Array(local), nameBytes, e.bytes);

    const cd = [].concat(
      u32(0x02014b50), u16(20), u16(20), u16(0), u16(0), u16(0), u16(0),
      u32(crc), u32(size), u32(size),
      u16(nameBytes.length), u16(0), u16(0), u16(0), u16(0),
      u32(0), u32(offset)
    );
    central.push(new Uint8Array(cd), nameBytes);
    offset += local.length + nameBytes.length + size;
  }

  const cdStart = offset;
  let cdSize = 0;
  for (const c of central) { chunks.push(c); cdSize += c.length; }

  const eocd = [].concat(
    u32(0x06054b50), u16(0), u16(0),
    u16(entries.length), u16(entries.length),
    u32(cdSize), u32(cdStart), u16(0)
  );
  chunks.push(new Uint8Array(eocd));

  const total = chunks.reduce((a, c) => a + c.length, 0);
  const out = new Uint8Array(total);
  let p = 0;
  for (const c of chunks) { out.set(c, p); p += c.length; }
  return out;
}

async function downloadAll() {
  const ready = items.filter((i) => i.outBlob && !i.converting);
  if (ready.length === 0) return;

  const seen = new Map();
  const entries = [];
  for (const it of ready) {
    let name = it.outName;
    const ext = "." + FORMATS[outFmt].ext;
    if (seen.has(name)) {
      const n = seen.get(name) + 1;
      seen.set(name, n);
      name = name.replace(new RegExp(ext.replace(".", "\\.") + "$"), `_${n}${ext}`);
    } else {
      seen.set(name, 1);
    }
    const bytes = new Uint8Array(await it.outBlob.arrayBuffer());
    entries.push({ name, bytes });
  }

  const zipBytes = buildZip(entries);
  const blob = new Blob([zipBytes], { type: "application/zip" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `converted-${outFmt}.zip`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function clearAll() {
  for (const it of items) if (it.thumbUrl) URL.revokeObjectURL(it.thumbUrl);
  items = [];
  fileInput.value = "";
  render();
}

// ── Events ────────────────────────────────────────────────────────────────
dropzone.addEventListener("click", () => fileInput.click());
dropzone.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileInput.click(); }
});
fileInput.addEventListener("change", (e) => addFiles(e.target.files));

["dragenter", "dragover"].forEach((ev) =>
  dropzone.addEventListener(ev, (e) => { e.preventDefault(); dropzone.classList.add("drag"); })
);
["dragleave", "drop"].forEach((ev) =>
  dropzone.addEventListener(ev, (e) => { e.preventDefault(); dropzone.classList.remove("drag"); })
);
dropzone.addEventListener("drop", (e) => {
  if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files);
});

downloadAllBtn.addEventListener("click", downloadAll);
clearAllBtn.addEventListener("click", clearAll);

// ── Init ──────────────────────────────────────────────────────────────────
setFormat("png");
render();
