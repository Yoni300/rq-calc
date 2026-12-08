// Turns a list of chat events into the numbers the overlay shows.

const DPS_WINDOW_MS = 10_000;
const CHART_BUCKETS = 60;  // 60 bars x 2 s = last 2 minutes
const CHART_STEP_MS = 2_000;
// a fight with one target (by name) ends when it dies, or after this long without a hit on it
const FIGHT_GAP_MS = 60_000;
const FIGHTS_KEPT = 30;
// the stats are counted again for every snapshot over the whole session (tens of thousands of hits on a few names):
// the key of a name is made once
const keyCache = new Map();
const nameKey = (s) => {
  let k = keyCache.get(s);
  if (k === undefined) {
    k = String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
    if (keyCache.size > 5000) keyCache.clear(); // OCR can make many garbled names: keep the cache small
    keyCache.set(s, k);
  }
  return k;
};

// activeMs: session time without the time the app was closed (defaults to now - start).
function computeStats(events, start, now, activeMs) {
  const durationMs = Math.max(0, activeMs ?? now - start);
  const hours = Math.max(durationMs, 60_000) / 3_600_000; // at least 1 min, so the first numbers are not huge
  const perHour = (n) => n / hours;

  let dealt = 0, recv = 0, heal = 0, hits = 0, misses = 0, exp = 0, gold = 0;
  let level = null, levelsGained = 0;
  let maxHit = { amount: 0, target: '' };
  const kills = new Map();
  const items = new Map();
  const dmg = [];
  const feed = [];
  // damage per target: what share of its HP you took off (the HP comes later, from the mob list: stats/index.js)
  const open = new Map(), fights = [];
  const closeFight = (f) => { fights.push(f); };

  for (const e of events) {
    switch (e.type) {
      case 'dmg': {
        dealt += e.amount; hits++; dmg.push(e);
        if (e.amount > maxHit.amount) maxHit = { amount: e.amount, target: e.target };
        const k = nameKey(e.target);
        let f = open.get(k);
        if (f && e.time - f.end > FIGHT_GAP_MS) { closeFight(f); f = null; }
        if (!f) open.set(k, f = { name: e.target, start: e.time, end: e.time, dmg: 0, hits: 0, max: 0, killed: false });
        f.dmg += e.amount; f.hits++; f.max = Math.max(f.max, e.amount); f.end = e.time;
        break;
      }
      case 'miss': misses++; break;
      case 'recv': recv += e.amount; break;
      case 'heal': heal += e.amount; break;
      case 'gold': gold += e.amount; break;
      case 'level': level = e.level; levelsGained++; break;
      case 'kill': {
        const k = kills.get(e.mob) || { count: 0, exp: 0 };
        k.count++; k.exp += e.exp;
        kills.set(e.mob, k);
        exp += e.exp;
        const f = open.get(nameKey(e.mob));
        if (f) { f.killed = true; f.end = Math.max(f.end, e.time); open.delete(nameKey(e.mob)); closeFight(f); }
        break;
      }
      case 'item': {
        const it = items.get(e.name) || { qty: 0, rarity: null, last: 0 };
        it.qty += e.qty;
        it.last = Math.max(it.last, e.time);
        if (e.rarity && e.rarity !== '#FFFFFF') it.rarity = e.rarity;
        items.set(e.name, it);
        break;
      }
    }
    if (e.type !== 'dmg' && e.type !== 'miss' && e.type !== 'other') feed.push(e);
  }

  for (const f of open.values()) closeFight(f);
  // newest first; «active»: no kill yet and hit within the last minute
  const fightList = fights.sort((a, b) => b.end - a.end).slice(0, FIGHTS_KEPT)
    .map((f) => ({ ...f, active: !f.killed && now - f.end <= FIGHT_GAP_MS }));
  // the same per mob: how many fights, all the damage, the last fight (the share of HP per fight comes with the HP)
  const byMob = new Map();
  for (const f of fights) {
    const k = nameKey(f.name);
    const t = byMob.get(k) || { name: f.name, fights: 0, kills: 0, dmg: 0, last: 0, lastDmg: 0, hits: 0, maxHit: 0 };
    t.fights++; t.dmg += f.dmg; t.hits += f.hits; t.maxHit = Math.max(t.maxHit, f.max); if (f.killed) t.kills++;
    if (f.end >= t.last) { t.last = f.end; t.lastDmg = f.dmg; }
    byMob.set(k, t);
  }
  const targets = [...byMob.values()].sort((a, b) => b.last - a.last);

  let dpsSum = 0;
  for (const d of dmg) if (d.time > now - DPS_WINDOW_MS && d.time <= now) dpsSum += d.amount;

  let peak = 0;
  for (let i = 0, j = 0, sum = 0; i < dmg.length; i++) {
    sum += dmg[i].amount;
    while (dmg[i].time - dmg[j].time >= DPS_WINDOW_MS) sum -= dmg[j++].amount;
    peak = Math.max(peak, sum);
  }

  const chart = new Array(CHART_BUCKETS).fill(0);
  for (const d of dmg) {
    const age = now - d.time;
    if (age >= 0 && age < CHART_BUCKETS * CHART_STEP_MS) {
      chart[CHART_BUCKETS - 1 - Math.floor(age / CHART_STEP_MS)] += d.amount / (CHART_STEP_MS / 1000);
    }
  }

  // DPS over the whole session (for saved sessions): 60 bars from the start to now; paused / closed time shows as empty bars
  const span = Math.max(now - start, 1000);
  const tlStep = Math.max(1000, Math.ceil(span / CHART_BUCKETS));
  const timeline = new Array(Math.min(CHART_BUCKETS, Math.ceil(span / tlStep))).fill(0);
  for (const d of dmg) {
    const i = Math.floor((d.time - start) / tlStep);
    if (i >= 0 && i < timeline.length) timeline[i] += d.amount / (tlStep / 1000);
  }

  const itemList = [...items].map(([name, it]) => ({
    name, qty: it.qty, rarity: it.rarity, last: it.last, perHour: perHour(it.qty), card: /^карта/i.test(name),
  })).sort((a, b) => b.qty - a.qty || a.name.localeCompare(b.name, 'ru'));

  return {
    start, now, durationMs,
    dps: dpsSum / (DPS_WINDOW_MS / 1000),
    avgDps: dealt / Math.max(durationMs / 1000, DPS_WINDOW_MS / 1000),
    peakDps: peak / (DPS_WINDOW_MS / 1000),
    gold, goldPerHour: perHour(gold),
    exp, expPerHour: perHour(exp),
    level, levelsGained,
    dealt, recv, heal, hits, misses, maxHit,
    totalKills: [...kills.values()].reduce((s, k) => s + k.count, 0),
    mobs: [...kills].map(([name, k]) => ({ name, count: k.count, exp: k.exp, perHour: perHour(k.count) }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ru')),
    items: itemList,
    totalItems: itemList.reduce((s, it) => s + it.qty, 0),
    cards: itemList.filter((it) => it.card).reduce((s, it) => s + it.qty, 0),
    chart,
    timeline: { stepMs: tlStep, values: timeline },
    fights: fightList,
    targets,
    feed: feed.slice(-6).map((e) => ({ type: e.type, text: e.text, time: e.time })),
  };
}

// The damage chart of one mob's fight (the overlay's «Графік урону»): the mob's fights, split as computeStats does
// (a kill or 60 s without a hit ends one), and the hits and misses of the chosen one.
// sel: { name, start } — start null / missing: the newest fight (the chart follows the fight going on).
// → null when that mob has no fight. Times in hits / misses are ms from the fight's start.
const DETAIL_FIGHTS = 100;
const DETAIL_HITS = 20_000;
function fightDetail(events, sel, now) {
  if (!sel || !sel.name) return null;
  const key = nameKey(sel.name);
  const fights = [];
  let f = null;
  for (const e of events) {
    if (e.type === 'dmg') {
      if (nameKey(e.target) !== key) continue;
      if (f && e.time - f.end > FIGHT_GAP_MS) { fights.push(f); f = null; }
      if (!f) f = { name: e.target, start: e.time, end: e.time, dmg: 0, hits: [], misses: [], killed: false };
      f.dmg += e.amount; f.hits.push([e.time, e.amount]); f.end = e.time;
    } else if (e.type === 'miss') {
      if (f && nameKey(e.target) === key && e.time - f.end <= FIGHT_GAP_MS) f.misses.push(e.time);
    } else if (e.type === 'kill') {
      if (f && nameKey(e.mob) === key) { f.killed = true; f.end = Math.max(f.end, e.time); fights.push(f); f = null; }
    }
  }
  if (f) fights.push(f);
  if (!fights.length) return null;
  const n = fights.length;
  let idx = n - 1;
  if (sel.start != null) {
    idx = fights.findIndex((x) => x.start === sel.start);
    // the start moved a little (the exact file lines came after the screen ones): the fight it falls in, else the nearest
    if (idx < 0) idx = fights.findIndex((x) => sel.start >= x.start - 5000 && sel.start <= x.end);
    if (idx < 0) {
      idx = 0;
      for (let i = 1; i < n; i++) if (Math.abs(fights[i].start - sel.start) < Math.abs(fights[idx].start - sel.start)) idx = i;
    }
  }
  const lo = Math.max(0, Math.min(idx - DETAIL_FIGHTS / 2, n - DETAIL_FIGHTS));
  const hi = Math.min(n, lo + DETAIL_FIGHTS);
  const c = fights[idx];
  return {
    name: c.name, follow: sel.start == null, index: idx - lo, first: lo, total: n,
    fights: fights.slice(lo, hi).map((x) => ({ start: x.start, end: x.end, dmg: x.dmg, hits: x.hits.length, killed: x.killed })),
    start: c.start, end: c.end, dmg: c.dmg, killed: c.killed, active: !c.killed && now - c.end <= FIGHT_GAP_MS,
    hits: c.hits.slice(-DETAIL_HITS).map(([t, a]) => [t - c.start, a]),
    misses: c.misses.slice(-DETAIL_HITS).map((t) => t - c.start),
  };
}

module.exports = { computeStats, fightDetail };
