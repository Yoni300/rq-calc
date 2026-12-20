'use strict';
/* global ctx, ch, T, buildName, IMG, DOLL_POS, MODEL_BGS, modelBg, allowedSets, slotLockedByTwoHander, recalc, lastResult,
   fmtNum, fmtStat, descNote, h, openModal, closeModal, toast, buildLink, copyText, SLOT_ORDER, validTalents */

// Build card: a picture of the current build (character window, key numbers, the gear list with upgrades, stamps and
// cards) to post in Discord or on the forum. Drawn on a canvas at 2x, so the PNG stays sharp after Discord shrinks it.
// The top part is 1200×675; the gear list below makes the picture taller.
const CARD_W = 1200, CARD_TOP = 675, CARD_SCALE = 2;
const GEAR_ROW = 58, GEAR_HEAD = 50, GEAR_FOOT = 64;
// cuts the text with «…» to fit the width (font must be set)
function cardEllipsis(g, text, maxW) {
  if (g.measureText(text).width <= maxW) return text;
  let lo = 0, hi = text.length;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (g.measureText(text.slice(0, m) + '…').width <= maxW) lo = m; else hi = m - 1; }
  return text.slice(0, lo).trimEnd() + '…';
}
const CARD_FONT = { display: '"Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif', body: '"Segoe UI", system-ui, sans-serif' };
const CARD_C = {
  bg: '#0b0a08', fg: '#eee4cf', muted: '#a89a80', dim: '#6f6553',
  gold: '#e6b85c', gold2: '#c9963f', gold3: '#8a6428', goldHi: '#ffe2a0', onGold: '#1d1407', card: '#c3a0ff',
};

function cardImage(src) {
  return new Promise(res => {
    if (!src) return res(null);
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => res(null);
    im.src = src;
  });
}
function cardRound(g, x, y, w, hh, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + hh, r); g.arcTo(x + w, y + hh, x, y + hh, r);
  g.arcTo(x, y + hh, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
// shrinks the font until the text fits the width
function cardFit(g, text, font, size, maxW, minSize = 12) {
  let s = size;
  for (; s > minSize; s--) { g.font = font(s); if (g.measureText(text).width <= maxW) break; }
  g.font = font(s);
  return s;
}
// background-size: auto <k>% + background-position: <px>% <py>% (as on the gear tab)
function cardCover(g, im, x, y, w, hh, size, pos) {
  const k = parseFloat(String(size).split(' ')[1]) / 100 || 1;
  const [px, py] = String(pos).split(' ').map(v => parseFloat(v) / 100);
  const dh = hh * k, dw = im.width * dh / im.height;
  g.drawImage(im, x + (w - dw) * (px || 0), y + (hh - dh) * (py || 0), dw, dh);
}

// background with a soft gold glow and the double bronze frame
function cardFrame(g, H) {
  g.fillStyle = CARD_C.bg; g.fillRect(0, 0, CARD_W, H);
  let gr = g.createRadialGradient(330, 60, 0, 330, 60, 700);
  gr.addColorStop(0, 'rgba(230,184,92,.10)'); gr.addColorStop(1, 'rgba(230,184,92,0)');
  g.fillStyle = gr; g.fillRect(0, 0, CARD_W, H);
  gr = g.createRadialGradient(950, 700, 0, 950, 700, 600);
  gr.addColorStop(0, 'rgba(230,184,92,.06)'); gr.addColorStop(1, 'rgba(230,184,92,0)');
  g.fillStyle = gr; g.fillRect(0, 0, CARD_W, H);
  cardRound(g, 10.5, 10.5, CARD_W - 21, H - 21, 14);
  g.strokeStyle = 'rgba(214,168,79,.45)'; g.lineWidth = 1; g.stroke();
  cardRound(g, 15.5, 15.5, CARD_W - 31, H - 31, 11);
  g.strokeStyle = 'rgba(214,168,79,.14)'; g.stroke();
}
// «◆ RQ TOOLS», the build name, the class line and a gold rule under it → y of the rule
function cardTitle(g, rx, rw, clsIm) {
  const cls = ctx.classes.get(ch.classId);
  const gender = ctx.genders.find(x => x.Id === ch.genderId);
  let y = 74;
  g.font = `600 13px ${CARD_FONT.body}`; g.fillStyle = CARD_C.gold3;
  g.letterSpacing = '3px';
  g.fillText('◆ RQ TOOLS', rx, y);
  g.letterSpacing = '0px';

  const title = (buildName || '').trim() || `${cls.name} ${ch.level}`;
  y += 52;
  cardFit(g, title, sz => `700 ${sz}px ${CARD_FONT.display}`, 46, rw, 24);
  let gr = g.createLinearGradient(0, y - 40, 0, y + 4);
  gr.addColorStop(0, CARD_C.goldHi); gr.addColorStop(1, CARD_C.gold2);
  g.shadowColor = 'rgba(230,184,92,.25)'; g.shadowBlur = 18;
  g.fillStyle = gr; g.fillText(title, rx, y);
  g.shadowBlur = 0;

  y += 18;
  const iconS = 34;
  if (clsIm) {
    g.save(); cardRound(g, rx, y, iconS, iconS, 7); g.clip(); g.drawImage(clsIm, rx, y, iconS, iconS); g.restore();
    cardRound(g, rx + .5, y + .5, iconS - 1, iconS - 1, 7); g.strokeStyle = 'rgba(214,168,79,.45)'; g.stroke();
  }
  const sub = [cls.name, `${T.level} ${ch.level}`, gender?.Name].filter(Boolean).join(' · ');
  g.fillStyle = CARD_C.fg; cardFit(g, sub, sz => `${sz}px ${CARD_FONT.body}`, 18, rw - iconS - 12, 12);
  g.fillText(sub, rx + iconS + 12, y + 23);
  y += iconS + 20;

  gr = g.createLinearGradient(rx, 0, rx + rw, 0);
  gr.addColorStop(0, 'rgba(201,150,63,.8)'); gr.addColorStop(1, 'rgba(201,150,63,0)');
  g.fillStyle = gr; g.fillRect(rx, y, rw, 1);
  return y;
}
// «rqcalc.com» and «made in RQ Tools» along the bottom
function cardFooter(g, H, x1, x2) {
  const fy = H - 44;
  g.font = `700 17px ${CARD_FONT.display}`; g.fillStyle = CARD_C.gold;
  g.fillText('rqcalc.com', x1, fy);
  g.font = `12px ${CARD_FONT.body}`; g.fillStyle = CARD_C.dim; g.textAlign = 'right';
  g.fillText(T.cardFoot, x2, fy);
  g.textAlign = 'left';
}

async function drawBuildCard() {
  const r = lastResult || recalc();
  const cls = ctx.classes.get(ch.classId);
  const gender = ctx.genders.find(x => x.Id === ch.genderId);
  const sets = allowedSets(ch);
  const keys = new Set(ctx.slotKeys().filter(k => ctx.classHasSlot(ch.classId, +k.split(':')[0])));
  const costumeE = ch.equipment['14:0'];
  const costume = costumeE && ctx.equipment.get(costumeE.itemId);
  const costumeImg = costume && costume.costumeImageId && (costume.genderId == null || costume.genderId === ch.genderId) ? costume.costumeImageId : null;
  const figureId = costumeImg || gender?.Image_Id;
  const bg = MODEL_BGS.find(b => b.id === modelBg) || MODEL_BGS[0];

  // every picture first, so drawing is one pass
  const slotList = Object.entries(DOLL_POS).filter(([key]) => keys.has(key)).map(([key, pos]) => {
    const slot = ctx.slots.get(+key.split(':')[0]);
    const e = ch.equipment[key];
    const item = e && ctx.equipment.get(e.itemId);
    return { key, pos, slot, e, item };
  });
  const [bgIm, figIm, artIm, clsIm, ...slotIms] = await Promise.all([
    cardImage(`bg/${bg.id}.jpg`),
    costumeImg ? cardImage(`../data/costumes/${costumeImg}.png`).then(im => im || cardImage(IMG(figureId))) : cardImage(IMG(figureId)),
    cardImage(IMG(cls.artImageId)),
    cardImage(IMG(cls.imageId)),
    ...slotList.map(s => cardImage(IMG(s.item ? s.item.imageId : s.slot.imageId))),
  ]);

  // gear list: worn items that take upgrades / stamps / cards, in the app's slot order
  const order = k => { const i = SLOT_ORDER.indexOf(k); return i < 0 ? 99 : i; };
  const gearList = slotList.map((s, i) => ({ ...s, im: slotIms[i] }))
    .filter(s => s.item && s.slot.isWeapon != null && !slotLockedByTwoHander(ch, s.key))
    .sort((a, b) => order(a.key) - order(b.key));
  const gearRows = Math.ceil(gearList.length / 2);
  const H = gearList.length ? CARD_TOP - 20 + GEAR_HEAD + gearRows * GEAR_ROW + GEAR_FOOT : CARD_TOP;

  const cv = document.createElement('canvas');
  cv.width = CARD_W * CARD_SCALE; cv.height = H * CARD_SCALE;
  const g = cv.getContext('2d');
  g.scale(CARD_SCALE, CARD_SCALE);
  g.imageSmoothingQuality = 'high';
  g.textBaseline = 'alphabetic';

  cardFrame(g, H);
  let gr;

  // ---- character window (same grid as the gear tab)
  const s = 64, gx = 10, gy = 12, mw = 236, pad = 20;
  const winW = 3 * s + mw + 3 * gx + 2 * pad, winH = 7 * s + 6 * gy + 2 * pad;
  const wx = 40, wy = (CARD_TOP - winH) / 2;
  gr = g.createLinearGradient(0, wy, 0, wy + winH);
  gr.addColorStop(0, '#221c15'); gr.addColorStop(1, '#15120d');
  cardRound(g, wx, wy, winW, winH, 12); g.fillStyle = gr; g.fill();
  g.strokeStyle = 'rgba(214,168,79,.55)'; g.stroke();
  // grid columns [s, mw, s, s] like the app; the model covers columns 2–3
  const cx = c => wx + pad + [0, s + gx, s + gx + mw + gx, 2 * s + 3 * gx + mw][c - 1];
  const cy = row => wy + pad + (row - 1) * (s + gy);

  // model area: columns 2–3, rows 1–6
  const mx = cx(2), my = cy(1), mW = cx(4) - gx - mx, mH = cy(7) - gy - my;
  g.save();
  cardRound(g, mx, my, mW, mH, 8); g.clip();
  g.fillStyle = '#0d0b08'; g.fillRect(mx, my, mW, mH);
  if (bgIm) cardCover(g, bgIm, mx, my, mW, mH, bg.size, bg.pos);
  gr = g.createLinearGradient(0, my, 0, my + mH);
  gr.addColorStop(0, 'rgba(8,6,4,.35)'); gr.addColorStop(.55, 'rgba(8,6,4,.05)'); gr.addColorStop(1, 'rgba(6,5,3,.85)');
  g.fillStyle = gr; g.fillRect(mx, my, mW, mH);
  if (figIm) {
    const fh = mH * .8, fw = figIm.width * fh / figIm.height;
    g.save();
    if (costumeImg) { g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 16; g.shadowOffsetY = 10; }
    else { g.filter = 'brightness(0) invert(.2) sepia(.9) saturate(1.5)'; g.globalAlpha = .9; }
    g.drawImage(figIm, mx + (mW - fw) / 2, my + mH - 18 - fh, fw, fh);
    g.restore();
  }
  g.restore();
  cardRound(g, mx + .5, my + .5, mW - 1, mH - 1, 8);
  g.strokeStyle = 'rgba(214,168,79,.35)'; g.stroke();

  // class emblem under the model
  if (artIm) {
    const es = s * .95;
    g.save(); g.globalAlpha = .55;
    g.drawImage(artIm, mx + (mW - es) / 2, cy(7) + (s - es) / 2, es, es);
    g.restore();
  }

  // gear slots
  slotList.forEach(({ key, pos: [c, row], slot, e, item }, i) => {
    const x = cx(c), y = cy(row);
    const locked = slotLockedByTwoHander(ch, key);
    const off = slot.stateId != null && slot.stateId !== ch.stateId;
    const bad = item && !sets.get(key).has(item.id);
    const stampV = item && e.stampVariantId && ctx.stampVariants.get(e.stampVariantId);
    const cardsN = item ? (e.cards || []).filter(Boolean).length : 0;
    g.save();
    if (locked) g.globalAlpha = .3; else if (off) g.globalAlpha = .45;
    gr = g.createRadialGradient(x + s / 2, y + s * .4, 0, x + s / 2, y + s * .4, s * .75);
    gr.addColorStop(0, '#2a241c'); gr.addColorStop(1, '#100d0a');
    cardRound(g, x, y, s, s, 6); g.fillStyle = gr; g.fill();
    const im = slotIms[i];
    if (im) {
      g.save();
      cardRound(g, x + 4, y + 4, s - 8, s - 8, 4); g.clip();
      if (!item) g.globalAlpha *= .22;
      g.drawImage(im, x + 4, y + 4, s - 8, s - 8);
      g.restore();
    }
    cardRound(g, x + .5, y + .5, s - 1, s - 1, 6);
    g.strokeStyle = bad ? '#ec6b5e' : stampV && stampV.color ? stampV.color.Argb : item ? '#7a5a2a' : '#4d3b20';
    g.lineWidth = stampV ? 1.5 : 1; g.stroke(); g.lineWidth = 1;
    if (stampV) {
      g.beginPath(); g.arc(x + 9, y + 9, 4.5, 0, Math.PI * 2);
      g.fillStyle = stampV.color?.Argb || '#999'; g.fill();
      g.strokeStyle = '#000'; g.stroke();
    }
    if (cardsN) {
      g.font = `10px ${CARD_FONT.body}`; g.fillStyle = CARD_C.card;
      g.shadowColor = '#000'; g.shadowBlur = 3;
      g.fillText('◆'.repeat(cardsN), x + 5, y + s - 5);
      g.shadowBlur = 0;
    }
    if (item && e.upgrade) {
      const t = '+' + e.upgrade;
      g.font = `800 12px ${CARD_FONT.body}`;
      const bw = g.measureText(t).width + 9, bh = 16, bx = x + s - bw + 5, by = y + s - bh + 6;
      gr = g.createLinearGradient(0, by, 0, by + bh);
      gr.addColorStop(0, '#ffd98a'); gr.addColorStop(1, '#d39c3d');
      g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 3; g.shadowOffsetY = 1;
      cardRound(g, bx, by, bw, bh, 4); g.fillStyle = gr; g.fill();
      g.shadowColor = 'transparent';
      g.strokeStyle = '#fff0c4'; g.stroke();
      g.fillStyle = CARD_C.onGold; g.textAlign = 'center';
      g.fillText(t, bx + bw / 2, by + 12.5);
      g.textAlign = 'left';
    }
    g.restore();
  });

  // ---- right side: name, class, numbers
  const rx = wx + winW + 44, rw = CARD_W - rx - 44;
  let y = cardTitle(g, rx, rw, clsIm) + 20;

  // three big numbers
  const val = id => r.stats.get(id);
  const hero = [[75, true], [ctx.ids.HP], [76]].filter(([id]) => ctx.stats.has(id) && val(id) != null);
  const tg = 12, tw = (rw - tg * (hero.length - 1)) / hero.length, th = 92;
  hero.forEach(([id, main], i) => {
    const x = rx + i * (tw + tg);
    gr = g.createLinearGradient(0, y, 0, y + th);
    if (main) { gr.addColorStop(0, 'rgba(230,184,92,.20)'); gr.addColorStop(1, 'rgba(230,184,92,.06)'); }
    else { gr.addColorStop(0, '#1f1a13'); gr.addColorStop(1, '#16130f'); }
    cardRound(g, x, y, tw, th, 10); g.fillStyle = gr; g.fill();
    g.strokeStyle = main ? 'rgba(230,184,92,.7)' : 'rgba(214,168,79,.3)'; g.stroke();
    g.fillStyle = main ? CARD_C.gold : CARD_C.muted;
    cardFit(g, ctx.stats.get(id).name.toUpperCase(), sz => `600 ${sz}px ${CARD_FONT.body}`, 12, tw - 28, 9);
    g.letterSpacing = '1px';
    g.fillText(ctx.stats.get(id).name.toUpperCase(), x + 14, y + 26);
    g.letterSpacing = '0px';
    const v = fmtNum(val(id), 0);
    g.fillStyle = main ? CARD_C.goldHi : CARD_C.fg;
    cardFit(g, v, sz => `700 ${sz}px ${CARD_FONT.body}`, 34, tw - 28, 16);
    g.fillText(v, x + 14, y + 70);
  });
  y += th + 26;

  // stats in two columns: attributes | characteristics
  const rowH = 27, colG = 26, colW = (rw - colG) / 2;
  const statRow = (id, x, yy) => {
    const st = ctx.stats.get(id);
    if (!st || !r.stats.has(id)) return false;
    const v = fmtStat(st, val(id));
    const note = descNote(st, r);
    g.font = `700 15px ${CARD_FONT.body}`;
    const vw = g.measureText(v).width;
    g.fillStyle = CARD_C.fg; g.textAlign = 'right'; g.fillText(v, x + colW, yy);
    let left = x + colW - vw - 8;
    if (note) {
      g.font = `11px ${CARD_FONT.body}`; g.fillStyle = CARD_C.dim;
      g.fillText(note, left, yy - 1);
      left -= g.measureText(note).width + 8;
    }
    g.textAlign = 'left'; g.fillStyle = CARD_C.muted;
    cardFit(g, st.name, sz => `${sz}px ${CARD_FONT.body}`, 14, left - x, 10);
    g.fillText(st.name, x, yy);
    g.fillStyle = 'rgba(214,168,79,.10)'; g.fillRect(x, yy + 8, colW, 1);
    return true;
  };
  const head = (text, x, yy) => {
    g.font = `700 15px ${CARD_FONT.display}`; g.fillStyle = CARD_C.gold;
    g.fillText(String(text).replace(/:\s*$/, ''), x, yy);
  };
  const col = (title, ids, x) => {
    head(title, x, y);
    let yy = y + 30;
    for (const id of ids) if (statRow(id, x, yy)) yy += rowH;
    return yy;
  };
  y = Math.max(
    col(T.params, [...ctx.editStatIds(ch.classId), cls.energyStatId], rx),
    col(T.chars, [ctx.ids.ATTACK, 11, ctx.ids.DEFENSE, 13, 14, 15, 16], rx + colW + colG));

  // summary chips: upgrade, cards, stamps, talents, effects
  const worn = slotList.filter(x => x.item && !slotLockedByTwoHander(ch, x.key) && x.slot.isWeapon != null);
  const ups = worn.map(x => x.e.upgrade || 0);
  const upMin = Math.min(...ups), upMax = Math.max(...ups);
  const cardsN = worn.reduce((n, x) => n + (x.e.cards || []).filter(Boolean).length, 0);
  const stampsN = worn.filter(x => x.e.stampVariantId && ctx.stampVariants.has(x.e.stampVariantId)).length;
  const effN = Object.keys(ch.buffs).length + Object.keys(ch.sharedBuffs || {}).length + (ch.auraId ? 1 : 0) + Object.keys(ch.sharedAuras || {}).length + (ch.elixirId ? 1 : 0) + ch.consumables.length;
  const chips = [
    ups.length && upMax > 0 ? [T.upgrade, upMin === upMax ? "+" + upMax : `+${upMin}…+${upMax}`] : null,
    cardsN ? [T.cards, cardsN, CARD_C.card] : null,
    stampsN ? [T.cardStamps, stampsN] : null,
    (ch.talents || []).length ? [T.tabTalents, (ch.talents || []).length] : null,
    effN ? [T.tabEffects, effN] : null,
  ].filter(Boolean);
  let chx = rx;
  const chy = y + 4, chh = 30;
  for (const [label, value, color] of chips) {
    g.font = `13px ${CARD_FONT.body}`; const lw = g.measureText(label).width;
    g.font = `700 14px ${CARD_FONT.body}`; const vw = g.measureText(String(value)).width;
    const cw = lw + vw + 30;
    if (chx + cw > rx + rw) break;
    cardRound(g, chx, chy, cw, chh, chh / 2); g.fillStyle = "rgba(230,184,92,.07)"; g.fill();
    g.strokeStyle = "rgba(214,168,79,.28)"; g.stroke();
    g.font = `13px ${CARD_FONT.body}`; g.fillStyle = CARD_C.muted; g.fillText(label, chx + 12, chy + 20);
    g.font = `700 14px ${CARD_FONT.body}`; g.fillStyle = color || CARD_C.gold; g.fillText(String(value), chx + 18 + lw, chy + 20);
    chx += cw + 8;
  }

  // ---- gear list: icon, «+11 Name», then the stamp (its colour dot) and the cards
  if (gearList.length) {
    const gx0 = 40, gw = CARD_W - 80, colG = 28, cw = (gw - colG) / 2, gy0 = CARD_TOP - 20;
    gr = g.createLinearGradient(gx0, 0, gx0 + gw, 0);
    gr.addColorStop(0, 'rgba(201,150,63,0)'); gr.addColorStop(.5, 'rgba(201,150,63,.6)'); gr.addColorStop(1, 'rgba(201,150,63,0)');
    g.fillStyle = gr; g.fillRect(gx0, gy0, gw, 1);
    g.font = `700 17px ${CARD_FONT.display}`; g.fillStyle = CARD_C.gold;
    g.fillText(T.tabGear, gx0, gy0 + 34);
    const ic = 42;
    gearList.forEach(({ e, item, im }, i) => {
      const x = gx0 + (i % 2) * (cw + colG), y = gy0 + GEAR_HEAD + Math.floor(i / 2) * GEAR_ROW;
      const stampV = e.stampVariantId && ctx.stampVariants.get(e.stampVariantId);
      const stamp = stampV && ctx.stamps.get(stampV.stampId);
      // the same card twice → «Карта Анубиса ×2»
      const cardN = new Map();
      for (const id of e.cards || []) { const n = id && ctx.cards.get(id)?.name; if (n) cardN.set(n, (cardN.get(n) || 0) + 1); }
      const cards = [...cardN].map(([n, k]) => (k > 1 ? `${n} ×${k}` : n));
      // icon
      cardRound(g, x, y, ic, ic, 6); g.fillStyle = '#15110b'; g.fill();
      if (im) { g.save(); cardRound(g, x + 3, y + 3, ic - 6, ic - 6, 4); g.clip(); g.drawImage(im, x + 3, y + 3, ic - 6, ic - 6); g.restore(); }
      cardRound(g, x + .5, y + .5, ic - 1, ic - 1, 6);
      g.strokeStyle = stampV?.color?.Argb || '#7a5a2a'; g.lineWidth = stampV ? 1.5 : 1; g.stroke(); g.lineWidth = 1;
      // line 1: upgrade + name
      const tx = x + ic + 12, tw = cw - ic - 12;
      let lx = tx;
      if (e.upgrade) {
        g.font = `800 15px ${CARD_FONT.body}`; g.fillStyle = CARD_C.gold;
        const up = '+' + e.upgrade; g.fillText(up, lx, y + 17); lx += g.measureText(up).width + 7;
      }
      g.font = `600 15px ${CARD_FONT.body}`; g.fillStyle = CARD_C.fg;
      g.fillText(cardEllipsis(g, item.name, tx + tw - lx), lx, y + 17);
      // line 2: stamp · cards
      lx = tx;
      const y2 = y + 37;
      if (stamp) {
        g.beginPath(); g.arc(lx + 4.5, y2 - 4.5, 4.5, 0, Math.PI * 2); g.fillStyle = stampV.color?.Argb || '#999'; g.fill();
        g.font = `13px ${CARD_FONT.body}`; g.fillStyle = CARD_C.muted;
        const st = cardEllipsis(g, stamp.name, cards.length ? tw * .45 : tw - 14);
        g.fillText(st, lx + 14, y2); lx += 14 + g.measureText(st).width + 10;
      }
      if (cards.length) {
        g.font = `13px ${CARD_FONT.body}`; g.fillStyle = CARD_C.card;
        g.fillText(cardEllipsis(g, '◆ ' + cards.join(', '), tx + tw - lx), lx, y2);
      }
      if (!stamp && !cards.length) { g.font = `13px ${CARD_FONT.body}`; g.fillStyle = CARD_C.dim; g.fillText('—', lx, y2); }
    });
  }

  // footer: under the gear list it is full width
  cardFooter(g, H, gearList.length ? 40 : rx, gearList.length ? CARD_W - 40 : rx + rw);
  return cv;
}

// ---- the second picture: the talent trees (chosen talents in colour, the rest grey) and the chosen talents by name
const TAL_S = 52, TAL_GAP = 10, TAL_STEP = 66, TAL_BLOCK = 2 * TAL_S + TAL_GAP + 30, TAL_LINE = 27;
async function drawTalentCard() {
  const cls = ctx.classes.get(ch.classId);
  const branches = ctx.classBranches(ch.classId);
  const valid = new Set(validTalents(ch));
  const total = ctx.talentPoints(ch);
  const gts = ch.guildTalents || {};
  const guild = ctx.guildBranches.flatMap(br => br.talents.filter(t => gts[t.id] > 0).map(t => ({ t, pts: gts[t.id], max: br.maxPoints })));
  const all = branches.flatMap(b => b.talents);
  const [clsIm, ...ims] = await Promise.all([cardImage(IMG(cls.imageId)), ...all.map(t => cardImage(IMG(t.imageId))), ...guild.map(x => cardImage(IMG(x.t.imageId)))]);
  const imOf = new Map(all.map((t, i) => [t.id, ims[i]]));
  const guildIms = ims.slice(all.length);

  const x0 = 44, w0 = CARD_W - 88;
  const headEnd = 218, GUILD_ROW = 44;
  const guildRows = guild.length ? Math.ceil(guild.length / 3) : 0;
  const H = headEnd + 16 + branches.length * TAL_BLOCK + (guild.length ? 56 + guildRows * GUILD_ROW : 0) + 80;
  const cv = document.createElement('canvas');
  cv.width = CARD_W * CARD_SCALE; cv.height = H * CARD_SCALE;
  const g = cv.getContext('2d');
  g.scale(CARD_SCALE, CARD_SCALE);
  g.imageSmoothingQuality = 'high';
  cardFrame(g, H);
  cardTitle(g, x0, w0 - 220, clsIm);

  // chosen / all talent points, top right
  g.textAlign = 'right';
  g.font = `600 12px ${CARD_FONT.body}`; g.fillStyle = CARD_C.muted; g.letterSpacing = '2px';
  g.fillText(T.tabTalents.toUpperCase(), x0 + w0, 92);
  g.letterSpacing = '0px';
  g.font = `700 44px ${CARD_FONT.body}`;
  const pts = `${valid.size} / ${total}`;
  let gr = g.createLinearGradient(0, 100, 0, 140);
  gr.addColorStop(0, CARD_C.goldHi); gr.addColorStop(1, CARD_C.gold2);
  g.fillStyle = gr; g.fillText(pts, x0 + w0, 140);
  g.textAlign = 'left';

  // a talent picture: passive = circle, active = rounded square; chosen ones in colour with a gold ring
  const hasFilter = 'filter' in g;
  const icon = (im, t, x, y, s, on) => {
    const shape = () => (t.active ? cardRound(g, x, y, s, s, 7) : (g.beginPath(), g.arc(x + s / 2, y + s / 2, s / 2, 0, Math.PI * 2)));
    g.save();
    if (on) { g.shadowColor = 'rgba(230,184,92,.65)'; g.shadowBlur = 14; }
    shape(); g.fillStyle = '#000'; g.fill();
    g.restore();
    if (im) {
      g.save(); shape(); g.clip();
      if (!on) { if (hasFilter) g.filter = 'grayscale(1) brightness(.5)'; else g.globalAlpha = .35; }
      g.drawImage(im, x, y, s, s);
      g.restore();
    }
    shape(); g.lineWidth = on ? 2.5 : 2; g.strokeStyle = on ? CARD_C.gold : '#3a3227'; g.stroke(); g.lineWidth = 1;
  };

  let y = headEnd + 16;
  const treeX = x0 + 196, listX = treeX + 7 * TAL_STEP + 34, listW = x0 + w0 - listX, listColW = (listW - 20) / 2;
  branches.forEach((br, bi) => {
    const rows = [...new Set(br.talents.map(t => t.h))].sort((a, b) => a - b);
    const chosen = br.talents.filter(t => valid.has(t.id)).sort((a, b) => a.h - b.h);
    const top = y + 15, mid = top + TAL_S + TAL_GAP / 2;
    if (bi) { g.fillStyle = 'rgba(214,168,79,.12)'; g.fillRect(x0, y, w0, 1); }
    // branch name with its colour bar and the number of chosen talents
    g.fillStyle = br.color || '#555'; cardRound(g, x0, mid - 26, 4, 52, 2); g.fill();
    g.fillStyle = CARD_C.fg; cardFit(g, br.name, sz => `700 ${sz}px ${CARD_FONT.display}`, 20, 170, 13);
    g.fillText(br.name, x0 + 16, mid - 3);
    const n = String(chosen.length);
    g.font = `700 12px ${CARD_FONT.body}`;
    const pw = g.measureText(n).width + 14;
    cardRound(g, x0 + 16, mid + 9, pw, 18, 9); g.fillStyle = chosen.length ? CARD_C.gold2 : '#3a3227'; g.fill();
    g.fillStyle = chosen.length ? CARD_C.onGold : CARD_C.muted; g.textAlign = 'center'; g.fillText(n, x0 + 16 + pw / 2, mid + 22); g.textAlign = 'left';
    // the tree: one column per row of the branch, one or two talents in it
    rows.forEach((r, ci) => {
      const ts = br.talents.filter(t => t.h === r).sort((a, b) => a.v - b.v);
      const x = treeX + ci * TAL_STEP;
      ts.forEach((t, k) => {
        const ty = ts.length === 1 ? mid - TAL_S / 2 : top + k * (TAL_S + TAL_GAP);
        icon(imOf.get(t.id), t, x, ty, TAL_S, valid.has(t.id));
      });
    });
    // the chosen talents by name, in two columns
    const per = Math.ceil(chosen.length / 2) || 1;
    const ly = mid - (per * TAL_LINE) / 2 + 4;
    if (!chosen.length) { g.font = `14px ${CARD_FONT.body}`; g.fillStyle = CARD_C.dim; g.fillText('—', listX, mid + 5); }
    chosen.forEach((t, i) => {
      const x = listX + Math.floor(i / per) * (listColW + 20), yy = ly + (i % per) * TAL_LINE;
      icon(imOf.get(t.id), t, x, yy, 20, true);
      g.font = `600 14px ${CARD_FONT.body}`; g.fillStyle = t.active ? CARD_C.goldHi : CARD_C.fg;
      g.fillText(cardEllipsis(g, t.name, listColW - 30), x + 28, yy + 15);
    });
    y += TAL_BLOCK;
  });

  // guild talents: picture, name and points
  if (guild.length) {
    gr = g.createLinearGradient(x0, 0, x0 + w0, 0);
    gr.addColorStop(0, 'rgba(201,150,63,0)'); gr.addColorStop(.5, 'rgba(201,150,63,.6)'); gr.addColorStop(1, 'rgba(201,150,63,0)');
    g.fillStyle = gr; g.fillRect(x0, y + 4, w0, 1);
    g.font = `700 17px ${CARD_FONT.display}`; g.fillStyle = CARD_C.gold;
    g.fillText(T.guildTalents, x0, y + 38);
    const gw = (w0 - 2 * 24) / 3;
    guild.forEach(({ t, pts: p, max }, i) => {
      const x = x0 + (i % 3) * (gw + 24), yy = y + 56 + Math.floor(i / 3) * GUILD_ROW;
      icon(guildIms[i], t, x, yy, 32, true);
      g.font = `600 14px ${CARD_FONT.body}`; g.fillStyle = CARD_C.fg;
      const tail = max > 1 ? ` ${p}/${max}` : '';
      g.font = `700 13px ${CARD_FONT.body}`; const tw = tail ? g.measureText(tail).width : 0;
      g.font = `600 14px ${CARD_FONT.body}`;
      const name = cardEllipsis(g, t.name, gw - 44 - tw - 6);
      g.fillText(name, x + 42, yy + 21);
      if (tail) { const nx = x + 42 + g.measureText(name).width; g.font = `700 13px ${CARD_FONT.body}`; g.fillStyle = CARD_C.gold; g.fillText(tail, nx, yy + 21); }
    });
  }

  cardFooter(g, H, x0, x0 + w0);
  return cv;
}

const cardBlob = cv => new Promise((res, rej) => cv.toBlob(b => (b ? res(b) : rej(new Error('toBlob'))), 'image/png'));
const cardFileName = () => (((buildName || '').trim() || `${ctx.classes.get(ch.classId).name} ${ch.level}`).replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'build') + '.png';

// the dialog: two pages (gear / talents); copy, save and share act on the page shown
async function openBuildCard() {
  const hasTalents = ctx.classBranches(ch.classId).length > 0;
  let pages;
  try {
    const cvs = await Promise.all([drawBuildCard(), hasTalents ? drawTalentCard() : null]);
    const base = cardFileName().replace(/\.png$/, '');
    pages = await Promise.all(cvs.map(async (cv, i) => {
      if (!cv) return null;
      const blob = await cardBlob(cv);
      const name = i ? `${base} — ${T.tabTalents}.png` : `${base}.png`;
      // the page CSP allows data: pictures, not blob:
      return { label: i ? T.tabTalents : T.tabGear, url: cv.toDataURL('image/png'), blob, file: new File([blob], name, { type: 'image/png' }) };
    }));
    pages = pages.filter(Boolean);
  } catch (e) { console.error(e); toast(T.cardFailed); return; }
  let cur = pages[0];
  const canShare = !!window.RQC_WEB && !!navigator.canShare && navigator.canShare({ files: [cur.file] });
  const copy = async () => {
    try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': cur.blob })]); toast(T.cardCopied); } catch { toast(T.copyFailed); }
  };
  const save = () => {
    const a = h('a', { href: cur.url, download: cur.file.name });
    document.body.append(a); a.click(); a.remove();
  };
  const preview = h('img', { class: 'card-preview', src: cur.url, alt: '' });
  const seg = pages.length > 1 ? h('div', { class: 'seg card-pages' }, pages.map(p => h('button', {
    type: 'button', class: p === cur ? 'on' : '',
    onclick: e => { cur = p; preview.src = p.url; for (const b of seg.children) b.classList.toggle('on', b === e.currentTarget); },
  }, p.label))) : null;
  openModal(h('div', { class: 'dialog narrow card-dlg' },
    h('div', { class: 'dialog-head' }, h('h3', null, T.cardTitle), h('button', { class: 'btn small ghost', onclick: closeModal }, '✕')),
    h('div', { class: 'dialog-body' },
      seg,
      preview,
      h('div', { class: 'hint', style: 'margin:10px 0 0' }, T.cardHint)),
    h('div', { class: 'dialog-foot' },
      h('button', { class: 'btn', title: T.linkTip, onclick: async () => copyText(await buildLink(), T.linkCopied) }, T.copyLink),
      h('div', { class: 'spacer' }),
      canShare ? h('button', { class: 'btn', onclick: () => navigator.share({ files: [cur.file] }).catch(() => {}) }, T.cardShare) : null,
      h('button', { class: 'btn', onclick: save }, T.cardSave),
      h('button', { class: 'btn primary', onclick: copy }, T.cardCopy))));
}
