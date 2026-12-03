// Lossless PNG optimizer (no external tools): every pixel stays exactly the same, only the way the file is packed
// changes. For each PNG it tries smaller exact forms (palette when ≤ 256 colors, RGB when nothing is transparent,
// gray when R = G = B), every PNG row filter and two zlib strategies, and keeps the smallest. A file is replaced only
// when the result is smaller AND decodes to the very same RGBA pixels. Text / time / pHYs chunks are dropped;
// colour chunks (gAMA, sRGB, cHRM, iCCP) are kept as they are. Files this script does not understand are left alone.
// Run: node tools/optimize-images.mjs [--dry] [--alpha] [--backup=<dir>] [dir ...]   (default dirs: data app)
// NOT for trade/assets: trade/engine/reader.js has its own small PNG reader (8-bit RGB / RGBA only), and NOT for
// build/icon.png (electron-builder makes the .ico from it)
// Check afterwards with Chromium's own decoder: npx electron tools/verify-images.cjs <backup-dir>
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const args = process.argv.slice(2);
const DRY = args.includes('--dry');
// --alpha: fully transparent pixels get colour 0,0,0 (Chromium premultiplies alpha, so it never shows or reads
// that colour: canvas and nativeImage give 0,0,0,0 for them either way); the visible pixels stay exact
const ALPHA = args.includes('--alpha');
const BACKUP = (args.find(a => a.startsWith('--backup=')) || '').slice(9);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const dirs = args.filter(a => !a.startsWith('--'));
const DIRS = (dirs.length ? dirs : ['data', 'app']).map(d => path.resolve(ROOT, d));

const SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const CRC_TABLE = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc32 = buf => { let c = -1; for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const DROP = new Set(['tEXt', 'zTXt', 'iTXt', 'tIME', 'pHYs', 'bKGD']);   // no effect on the picture
const KEEP = new Set(['gAMA', 'sRGB', 'cHRM', 'iCCP']);                  // colour handling: copied as is
const CHANNELS = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };

function readChunks(buf) {
  if (buf.length < 8 || !buf.subarray(0, 8).equals(SIG)) return null;
  const chunks = [];
  for (let p = 8; p + 12 <= buf.length;) {
    const len = buf.readUInt32BE(p), type = buf.toString('latin1', p + 4, p + 8);
    if (p + 12 + len > buf.length) return null;
    chunks.push({ type, data: buf.subarray(p + 8, p + 8 + len) });
    p += 12 + len;
    if (type === 'IEND') break;
  }
  return chunks;
}

// → { w, h, rgba: Uint8Array } or null for kinds this script leaves alone
function decode(buf) {
  const chunks = readChunks(buf);
  if (!chunks || chunks[0]?.type !== 'IHDR') return null;
  const ih = chunks[0].data;
  const w = ih.readUInt32BE(0), h = ih.readUInt32BE(4), depth = ih[8], ct = ih[9], interlace = ih[12];
  if (interlace !== 0 || !(ct in CHANNELS) || !w || !h) return null;
  if (depth !== 8 && !(ct === 3 && [1, 2, 4].includes(depth)) && !(ct === 0 && [1, 2, 4].includes(depth))) return null;
  let plte = null, trns = null;
  const idat = [];
  for (const c of chunks.slice(1)) {
    if (c.type === 'PLTE') plte = c.data;
    else if (c.type === 'tRNS') trns = c.data;
    else if (c.type === 'IDAT') idat.push(c.data);
    else if (c.type === 'IEND' || DROP.has(c.type) || KEEP.has(c.type)) continue;
    else return null; // unknown chunk (eXIf, acTL …): leave the file alone
  }
  if (ct === 3 && !plte) return null;
  if (trns && ct !== 3) return null; // colour-key transparency: rare, left alone
  let raw;
  try { raw = zlib.inflateSync(Buffer.concat(idat)); } catch { return null; }
  const bpp = Math.max(1, (CHANNELS[ct] * depth) >> 3), stride = Math.ceil(w * CHANNELS[ct] * depth / 8);
  if (raw.length < h * (stride + 1)) return null;
  const px = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], src = y * (stride + 1) + 1, o = y * stride, up = o - stride;
    if (f > 4) return null;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? px[o + x - bpp] : 0, b = y ? px[up + x] : 0, c = y && x >= bpp ? px[up + x - bpp] : 0;
      let v = raw[src + x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      px[o + x] = v & 255;
    }
  }
  const rgba = new Uint8Array(w * h * 4);
  const sample = (row, x) => depth === 8 ? px[row + x] : (px[row + ((x * depth) >> 3)] >> (8 - depth - ((x * depth) & 7))) & ((1 << depth) - 1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 4, row = y * stride;
    if (ct === 3) {
      const i = sample(row, x);
      if (i * 3 + 2 >= plte.length) return null;
      rgba[o] = plte[i * 3]; rgba[o + 1] = plte[i * 3 + 1]; rgba[o + 2] = plte[i * 3 + 2]; rgba[o + 3] = trns && i < trns.length ? trns[i] : 255;
    } else if (ct === 0) { const g = depth === 8 ? px[row + x] : Math.round(sample(row, x) * 255 / ((1 << depth) - 1)); rgba[o] = rgba[o + 1] = rgba[o + 2] = g; rgba[o + 3] = 255; }
    else if (ct === 4) { const s = row + x * 2; rgba[o] = rgba[o + 1] = rgba[o + 2] = px[s]; rgba[o + 3] = px[s + 1]; }
    else if (ct === 2) { const s = row + x * 3; rgba[o] = px[s]; rgba[o + 1] = px[s + 1]; rgba[o + 2] = px[s + 2]; rgba[o + 3] = 255; }
    else { const s = row + x * 4; rgba[o] = px[s]; rgba[o + 1] = px[s + 1]; rgba[o + 2] = px[s + 2]; rgba[o + 3] = px[s + 3]; }
  }
  return { w, h, rgba, keep: chunks.filter(c => KEEP.has(c.type)) };
}

// the exact forms the picture can take: [{ ct, depth, rows: Buffer[] (unfiltered), plte?, trns? }]
function forms({ w, h, rgba, keep }) {
  let opaque = true, gray = true;
  const colors = new Map();
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] !== 255) opaque = false;
    if (rgba[i] !== rgba[i + 1] || rgba[i] !== rgba[i + 2]) gray = false;
    if (colors.size <= 256) { const k = ((rgba[i] << 24) | (rgba[i + 1] << 16) | (rgba[i + 2] << 8) | rgba[i + 3]) >>> 0; if (!colors.has(k)) colors.set(k, colors.size); }
  }
  const icc = keep.some(c => c.type === 'iCCP'); // an ICC profile is for colour or for gray: don't switch between them
  const out = [];
  const make = (ct, ch, put) => { const rows = []; for (let y = 0; y < h; y++) { const r = Buffer.alloc(w * ch); for (let x = 0; x < w; x++) put(r, x * ch, (y * w + x) * 4); rows.push(r); } out.push({ ct, depth: 8, bpp: ch, rows }); };
  if (opaque) make(2, 3, (r, d, s) => { r[d] = rgba[s]; r[d + 1] = rgba[s + 1]; r[d + 2] = rgba[s + 2]; });
  else make(6, 4, (r, d, s) => { r[d] = rgba[s]; r[d + 1] = rgba[s + 1]; r[d + 2] = rgba[s + 2]; r[d + 3] = rgba[s + 3]; });
  if (gray && !icc) {
    if (opaque) make(0, 1, (r, d, s) => { r[d] = rgba[s]; });
    else make(4, 2, (r, d, s) => { r[d] = rgba[s]; r[d + 1] = rgba[s + 3]; });
  }
  if (colors.size <= 256) {
    // palette: the transparent entries first, so tRNS can stop early
    const list = [...colors.keys()].sort((a, b) => ((a & 255) === 255) - ((b & 255) === 255) || (a & 255) - (b & 255));
    const index = new Map(list.map((k, i) => [k, i]));
    const n = list.length, depth = n <= 2 ? 1 : n <= 4 ? 2 : n <= 16 ? 4 : 8;
    const plte = Buffer.alloc(n * 3), alphas = list.map(k => k & 255), lastT = alphas.findLastIndex(a => a !== 255);
    list.forEach((k, i) => { plte[i * 3] = k >>> 24; plte[i * 3 + 1] = (k >>> 16) & 255; plte[i * 3 + 2] = (k >>> 8) & 255; });
    const trns = lastT >= 0 ? Buffer.from(alphas.slice(0, lastT + 1)) : null;
    const stride = Math.ceil(w * depth / 8), rows = [];
    for (let y = 0; y < h; y++) {
      const r = Buffer.alloc(stride);
      for (let x = 0; x < w; x++) {
        const s = (y * w + x) * 4, k = ((rgba[s] << 24) | (rgba[s + 1] << 16) | (rgba[s + 2] << 8) | rgba[s + 3]) >>> 0, i = index.get(k);
        if (depth === 8) r[x] = i; else r[(x * depth) >> 3] |= i << (8 - depth - ((x * depth) & 7));
      }
      rows.push(r);
    }
    out.push({ ct: 3, depth, bpp: 1, rows, plte, trns, palette: true });
  }
  return out;
}

function filterRows(rows, bpp, mode) {
  const parts = [];
  let prev = null;
  for (const r of rows) {
    const cands = mode === 'adaptive' ? [0, 1, 2, 3, 4] : [mode];
    let best = null, bestScore = Infinity;
    for (const f of cands) {
      const o = Buffer.alloc(r.length + 1); o[0] = f;
      let score = 0;
      for (let x = 0; x < r.length; x++) {
        const a = x >= bpp ? r[x - bpp] : 0, b = prev ? prev[x] : 0, c = prev && x >= bpp ? prev[x - bpp] : 0;
        let p = 0;
        if (f === 1) p = a; else if (f === 2) p = b; else if (f === 3) p = (a + b) >> 1;
        else if (f === 4) { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); p = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
        const v = (r[x] - p) & 255; o[x + 1] = v; score += v < 128 ? v : 256 - v;
      }
      if (score < bestScore) { bestScore = score; best = o; }
    }
    parts.push(best); prev = r;
  }
  return Buffer.concat(parts);
}

function chunk(type, data) {
  const head = Buffer.alloc(8); head.writeUInt32BE(data.length, 0); head.write(type, 4, 'latin1');
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, crc]);
}

function encode(img) {
  let best = null;
  for (const f of forms(img)) {
    const modes = f.palette || f.depth < 8 ? [0, 'adaptive'] : [0, 1, 2, 4, 'adaptive'];
    for (const m of modes) {
      const filtered = filterRows(f.rows, f.bpp, m);
      for (const strategy of [zlib.constants.Z_DEFAULT_STRATEGY, zlib.constants.Z_FILTERED]) {
        const z = zlib.deflateSync(filtered, { level: 9, memLevel: 9, strategy });
        if (best && z.length >= best.z.length) continue;
        best = { z, f };
      }
    }
  }
  const { z, f } = best;
  const ih = Buffer.alloc(13); ih.writeUInt32BE(img.w, 0); ih.writeUInt32BE(img.h, 4); ih[8] = f.depth; ih[9] = f.ct;
  return Buffer.concat([SIG, chunk('IHDR', ih), ...img.keep.map(c => chunk(c.type, c.data)),
    ...(f.plte ? [chunk('PLTE', f.plte)] : []), ...(f.trns ? [chunk('tRNS', f.trns)] : []), chunk('IDAT', z), chunk('IEND', Buffer.alloc(0))]);
}

const walk = d => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : /\.png$/i.test(e.name) ? [path.join(d, e.name)] : []) : [];
const files = DIRS.flatMap(walk);
let before = 0, after = 0, changed = 0, skipped = 0, failed = 0;
const t0 = Date.now();
files.forEach((file, i) => {
  const buf = fs.readFileSync(file);
  before += buf.length;
  const img = decode(buf);
  if (!img) { skipped++; after += buf.length; return; }
  const want = img.rgba;
  if (ALPHA) { const r = img.rgba.slice(); for (let p = 0; p < r.length; p += 4) if (r[p + 3] === 0) r[p] = r[p + 1] = r[p + 2] = 0; img.rgba = r; }
  let out;
  try { out = encode(img); } catch (e) { failed++; after += buf.length; console.error('encode', file, e.message); return; }
  const back = decode(out);
  // exact, except the colour of fully transparent pixels with --alpha
  let same = back && back.w === img.w && back.h === img.h && back.rgba.length === want.length;
  for (let p = 0; same && p < want.length; p += 4) same = back.rgba[p + 3] === want[p + 3] && (want[p + 3] === 0 || (back.rgba[p] === want[p] && back.rgba[p + 1] === want[p + 1] && back.rgba[p + 2] === want[p + 2]));
  if (!same) { failed++; after += buf.length; console.error('MISMATCH, left alone:', file); return; }
  if (out.length >= buf.length) { after += buf.length; return; }
  after += out.length; changed++;
  if (!DRY) {
    if (BACKUP) { const b = path.join(BACKUP, path.relative(ROOT, file)); fs.mkdirSync(path.dirname(b), { recursive: true }); fs.writeFileSync(b, buf); }
    fs.writeFileSync(file, out);
  }
  if ((i + 1) % 500 === 0) console.log(`${i + 1}/${files.length}  ${((before - after) / 1048576).toFixed(1)} MB saved so far`);
});
const mb = n => (n / 1048576).toFixed(1) + ' MB';
console.log(`${DRY ? '[dry] ' : ''}${files.length} PNG: ${mb(before)} → ${mb(after)} (−${((1 - after / before) * 100).toFixed(1)}%), ${changed} smaller, ${skipped} left alone (unsupported), ${failed} failed; ${((Date.now() - t0) / 1000).toFixed(0)} s`);
