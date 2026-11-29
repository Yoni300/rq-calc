// Reads the game's target frame at the top of the screen (the second screen reader, stats/index.js):
// a name line («Манекен») and an HP line («95066/1000000»).
// The name comes from Windows OCR (Russian); the numbers from Tesseract with only «0-9» and «/» allowed, because
// Windows OCR often takes the thin «/» for «1» or «“» («9506611000000», «95066“ 000000»).
'use strict';

// digits Windows OCR mixes up with letters (as in the chat reader)
const LOOK = { 'З': '3', 'з': '3', 'О': '0', 'о': '0', 'O': '0', 'o': '0', 'Б': '6', 'б': '6' };
const fixDigits = (s) => s.replace(/[ЗзОоOoБб]/g, (c) => LOOK[c]);
const HP_RE = /(\d[\d\s.,]*)\s*[/\\|]\s*(\d[\d\s.,]*)/;
const num = (s) => Number(String(s).replace(/\D/g, ''));

// «95066/1000000» (any text around it) → { cur, max } or null
function parseHp(text) {
  const m = HP_RE.exec(fixDigits(String(text || '')));
  if (!m) return null;
  const cur = num(m[1]), max = num(m[2]);
  return max >= 10 && cur <= max && max < 1e13 ? { cur, max } : null;
}

// Windows OCR lines → { name, cur, max } (cur / max null when the numbers were not read), or null without a name
function parseTargetFrame(lines) {
  const texts = (lines || []).map((l) => String(l.text || '').trim()).filter(Boolean);
  let hp = null, name = null;
  for (const t of texts) {
    if (!hp) { const v = parseHp(t); if (v) { hp = v; continue; } }
    // the name: the first line that is mostly letters («Lv 3» and the numbers are not names)
    if (!name) {
      const clean = t.replace(/^[^А-Яа-яЁёA-Za-z]+|[^А-Яа-яЁёA-Za-z)]+$/g, '').replace(/\s+/g, ' ');
      const letters = (clean.match(/[А-Яа-яЁёA-Za-z]/g) || []).length;
      if (letters >= 3 && letters >= clean.replace(/\s/g, '').length * 0.7 && !/^lv\b/i.test(clean)) name = clean;
    }
  }
  return name ? { name, cur: hp ? hp.cur : null, max: hp ? hp.max : null } : null;
}

// the line Windows OCR read with the most digits (the HP line), if it has a few
function digitLine(msg) {
  const best = (msg.lines || []).map((l) => ({ l, d: (String(l.text).match(/\d/g) || []).length })).sort((a, b) => b.d - a.d)[0];
  return best && best.d >= 3 && best.l.b > best.l.y ? best.l : null;
}
// Only the HP line goes to Tesseract: beside it, the portrait, icons and «Lv 3» would be read as digits too.
// The line Windows OCR found with digits; when it found none (white numbers on a full green bar), the strip under the
// name, about twice its width, centered on it (the numbers stand centered under the name).
function hpRect(msg) {
  const k = msg.scale || 1, W = (msg.w || 0) * k, H = (msg.h || 0) * k;
  const box = (x, y, r, b) => {
    const left = Math.max(0, Math.round(x * k)), top = Math.max(0, Math.round(y * k));
    const width = Math.min(W - left, Math.round((r - x) * k)), height = Math.min(H - top, Math.round((b - y) * k));
    return width > 8 && height > 8 ? { left, top, width, height } : undefined;
  };
  const d = digitLine(msg);
  if (d) return box(d.x - 6, d.y - 4, d.r + 6, d.b + 4);
  const name = (msg.lines || []).map((l) => ({ l, n: (String(l.text).match(/[А-Яа-яЁё]/g) || []).length })).sort((a, b) => b.n - a.n)[0];
  if (!name || name.n < 3 || !(name.l.b > name.l.y)) return undefined;
  const l = name.l, lh = l.b - l.y, mid = (l.x + l.r) / 2, half = Math.max((l.r - l.x) * 1.3, lh * 5);
  return box(mid - half, l.b, mid + half, l.b + lh * 2);
}
// Tesseract's numbers must agree with what Windows OCR saw on that line (it reads the digits well, only not the «/»):
// the max read by Tesseract is in the Windows OCR digits («9506611000000» holds «1000000»). No digits there: taken as read.
function agrees(msg, hp) {
  const d = digitLine(msg);
  if (!d) return true;
  const digits = String(d.text).replace(/[ЗзОоOoБб]/g, (c) => LOOK[c]).replace(/\D/g, '');
  return digits.includes(String(hp.max)) && digits.includes(String(hp.cur));
}

module.exports = { parseTargetFrame, parseHp, hpRect, agrees };
