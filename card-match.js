// Finds a card name in OCR lines (card scanner). OCR mixes up look-alike letters (Latin «o» / Cyrillic «о», «3» / «з»)
// and sometimes splits a long name over two lines, so names are compared loosely and neighbouring lines are joined.
'use strict';

const LOOKALIKE = { a: 'а', b: 'в', c: 'с', e: 'е', h: 'н', k: 'к', m: 'м', o: 'о', p: 'р', t: 'т', x: 'х', y: 'у', 3: 'з', 0: 'о', 6: 'б' };
const norm = s => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[a-z0-9]/g, ch => LOOKALIKE[ch] || ch).replace(/[^a-zа-я]/g, '');

// letters the game's small tooltip font gets mixed up by OCR («Карга Отородното Путала» = «Карта Огородного Пугала»):
// swapping them costs half a mistake
const CONFUSED = new Set(['гт', 'тг', 'ин', 'ни', 'пл', 'лп', 'пн', 'нп', 'шщ', 'щш', 'ьъ', 'ъь', 'цщ', 'щц']);
function lev(a, b) {
  if (a === b) return 0;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      const x = a[i - 1], y = b[j - 1], sub = x === y ? 0 : CONFUSED.has(x + y) ? 0.5 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + sub);
    }
    prev = cur;
  }
  return prev[b.length];
}

/** signs: { "Карта Воко": 190, «a card without signs»: null, … } → match(lines, cursor) → { name, signs, score, text, tip } | { miss: <tooltip name as read> } | null */
function makeMatcher(signs) {
  const cards = Object.entries(signs).map(([name, n]) => ({ name, signs: n, key: norm(name) }));
  function best(text) {
    const t = norm(text);
    // every card name has «карта» in it; a part of it still passes when OCR got a letter wrong («Карга», «Норта»)
    if (t.length < 6 || !/арт|кар|арг|орт/.test(t)) return null;
    let top = null;
    for (const c of cards) {
      // the whole name inside the line («Карта Воко (3 шт.)») wins; a longer name beats a shorter one it contains
      let score = t.includes(c.key) ? 1 + c.key.length / 1000 : 1 - lev(t, c.key) / Math.max(t.length, c.key.length);
      if (!top || score > top.score) top = { ...c, score };
    }
    return top;
  }
  // The card's tooltip: under the name come «Карта монстра» / «Вставляется в …» / «Вставить: …».
  // Lists around it (auction, warehouse) show other card names, often read cleaner than the tooltip's,
  // so a name with those lines under it always wins over any other name on the screen.
  // 2 = right under the name («Карта монстра», «Вставляется в …»), 1 = only «Вставить: …» (the tooltip's end), 0 = none.
  const HEAD = /^(картамонстр|картабосс|картачемпион|вставл)/, TIP = /^(картамонстр|картабосс|картачемпион|вставл|вставит)/;
  const height = l => Math.max(10, (l.b || l.y + 16) - l.y);
  function tipRank(lines, i) {
    const l = lines[i], lh = height(l);
    let rank = 0;
    for (let j = i + 1; j < lines.length && j <= i + 4; j++) {
      const n = lines[j];
      if (!(Math.abs(n.x - l.x) < 3 * lh && n.y > l.y && n.y - l.y < 8 * lh)) continue;
      const t = norm(n.text);
      if (HEAD.test(t)) return 2;
      if (TIP.test(t)) rank = 1;
    }
    return rank;
  }
  // A bonus can name ANOTHER card: «+4 к Выносливости (если экипирована | карта Свирепого люпуса)». Such a line stands
  // under the tooltip's head (no «Вставить: …» between them) or goes on from «… экипирована»: never the card's own name.
  const WORN = /экипиров/;
  function inBody(lines, i) {
    const l = lines[i], lh = height(l);
    if (WORN.test(norm(l.text))) return true;
    let near = null;
    for (const n of lines) {
      if (!(Math.abs(n.x - l.x) < 3 * lh && n.y < l.y && l.y - n.y < 25 * lh)) continue;
      const t = norm(n.text);
      if (l.y - n.y < 2.2 * lh && WORN.test(t)) return true;
      if (TIP.test(t) && (!near || n.y > near.y)) near = { y: n.y, head: HEAD.test(t) };
    }
    return !!near && near.head;
  }
  return function match(lines, cursor) {
    const cand = [];
    lines.forEach((l, i) => {
      const tip = tipRank(lines, i);
      if (tip < 2 && inBody(lines, i)) return;
      cand.push({ ...l, tip });
      // a name wrapped onto the next line: the line right below, starting about the same place
      const n = lines[i + 1];
      if (n && Math.abs(n.x - l.x) < 40 && n.y - l.y > 0 && n.y - l.y < 2.2 * Math.max(10, (l.b || l.y + 16) - l.y)) cand.push({ ...l, text: l.text + ' ' + n.text, r: Math.max(l.r, n.r), b: n.b, tip: Math.max(tip, tipRank(lines, i + 1)) });
    });
    let found = null, tipMiss = null;
    for (const l of cand) {
      if (TIP.test(norm(l.text))) continue; // «Карта монстра» itself is not a name
      const m = best(l.text);
      // a tooltip's name is surely a card: a few misread letters are fine there
      if (!m || m.score < (l.tip ? 0.7 : 0.8)) { if (l.tip && !tipMiss) tipMiss = l.text; continue; }
      const cx = (l.x + l.r) / 2, cy = l.y;
      const dist = cursor ? Math.hypot(cx - cursor.x, cy - cursor.y) : 0;
      // the tooltip first; then a clearly better match; between equally good ones, the one nearer to the mouse
      const better = !found || l.tip > found.tip || (l.tip === found.tip &&
        (m.score > found.score + 0.05 || (Math.abs(m.score - found.score) <= 0.05 && dist < found.dist)));
      if (better) found = { name: m.name, signs: m.signs, score: Math.round(m.score * 1000) / 1000, text: l.text, dist, tip: l.tip };
    }
    // nothing matched, but the tooltip is there: tell what was read, so a report shows why
    if (found) found.tip = found.tip > 0;
    return found || (tipMiss ? { miss: tipMiss } : null);
  };
}

module.exports = { makeMatcher, norm, lev };
