'use strict';
/* «Популярне» in the Base (server/014-popular.sql): a page a player opens counts once a day (the server keeps no
   address, only a daily fingerprint for two days), and the Base's tree gets «🔥 Популярне» — the most opened pages of
   today, yesterday, 7 and 30 days, with how far each moved. Until the server has the functions nothing of this is
   shown; the TEST client always shows the page. */

const POP_T = {
  uk: { tab: 'Популярне', head: 'Популярне в Базі', day: 'Сьогодні', yday: 'Вчора', week: 'Останні 7 днів', month: 'Останні 30 днів',
    note: 'Число біля запису — скільки людей відкривали його сторінку в Базі (програма й сайт) за цей час. Що більше число, то популярніше.', empty: 'Ще мало даних — зазирніть пізніше.', dayEmpty: 'Новий день (за московським часом, як у грі) щойно почався, сьогодні ще нічого не відкривали — нижче вчорашні.',
    off: 'Сервер ще не налаштовано (server/014-popular.sql)', net: 'Немає зв’язку із сервером', loading: 'Завантаження…' },
  ru: { tab: 'Популярное', head: 'Популярное в Базе', day: 'Сегодня', yday: 'Вчера', week: 'Последние 7 дней', month: 'Последние 30 дней',
    note: 'Число рядом с записью — сколько людей открывали её страницу в Базе (программа и сайт) за это время. Чем больше число, тем популярнее.', empty: 'Пока мало данных — загляните позже.', dayEmpty: 'Новый день (по московскому времени, как в игре) только начался, сегодня ещё ничего не открывали — ниже вчерашние.',
    off: 'Сервер ещё не настроен (server/014-popular.sql)', net: 'Нет связи с сервером', loading: 'Загрузка…' },
  en: { tab: 'Popular', head: 'Popular in the Base', day: 'Today', yday: 'Yesterday', week: 'Last 7 days', month: 'Last 30 days',
    note: 'The number next to an entry is how many people opened its page in the Base (the program and the site) in that time. The higher the number, the more popular.', empty: 'Not much data yet — look again later.', dayEmpty: 'A new day (Moscow time, like the game) has just begun and nothing has been opened yet — yesterday’s below.',
    off: 'The server is not set up yet (server/014-popular.sql)', net: 'No connection to the server', loading: 'Loading…' },
};
const POPT = () => POP_T[lang] || POP_T.ru;
const POP = { known: bget2('popReady', false), ready: false, cache: new Map(), period: bget2('popPeriod', 'day'), probing: null };
// days ago: [from, to]
const POP_RANGE = { day: [0, 0], yday: [1, 1], week: [6, 0], month: [29, 0] };
// the colour of a tile, like nwdb's rarities: gold — chests, keys, upgrades; purple — pets, mounts, cards; red — gear and
// bosses; blue — gems and stamps; green — potions and food; grey — the rest
const POP_TONE = { gold: /Сундук|Особенн|Улучшен|Валют|Бочк|Подарк/, purple: /Питом|Ездов|Боевой|Преобраз|Формы|Помощ/, blue: /Драгоцен/, green: /Зель|Эликсир|Еда|Напит|Расход|Аптеч/ };
function popTone(f) {
  const { e, x } = f;
  if (e.kind === 'monster') return { boss: 'red', elite: 'purple' }[monT(x)] || 'grey';
  if (e.kind === 'item') return 'red';
  if (e.kind === 'card') return 'purple';
  if (e.kind === 'stamp') return 'blue';
  if (e.kind === 'loc' || e.kind === 'event') return 'teal';
  const cat = e.kind === 'good' ? x.cat : e.kind === 'loot' ? x.type : '';
  return Object.keys(POP_TONE).find(k => POP_TONE[k].test(cat || '')) || 'grey';
}
const popOn = () => POP.ready || POP.known || IS_TEST;

// a page was opened: once per page per day from this device (the server counts a person once as well)
function popView(kind, key) {
  if (!sbConfigured() || key == null) return;
  const day = new Date().toISOString().slice(0, 10), k = kind + ':' + key;
  let s = bget2('popSeen', null);
  if (!s || s.day !== day || !Array.isArray(s.keys)) s = { day, keys: [] };
  if (s.keys.includes(k)) return;
  s.keys.push(k);
  if (s.keys.length > 400) s.keys = s.keys.slice(-400);
  store.set('popSeen', s);
  sb('rpc/base_view', { method: 'POST', body: JSON.stringify({ p_kind: kind, p_key: String(key) }) }).catch(() => {});
}
/** The period's list, at most once in 2 minutes (probe: only to learn the server has it). */
async function popLoad(p, probe) {
  const hit = POP.cache.get(p);
  if (hit && Date.now() - hit.at < 2 * 60e3) return hit;
  const [a, b] = POP_RANGE[p] || POP_RANGE.day;
  const now = await sb('rpc/base_popular', { method: 'POST', body: JSON.stringify({ p_from: a, p_to: b, p_lim: 80 }) });
  const clean = l => (Array.isArray(l) ? l : []).filter(r => r && typeof r.kind === 'string' && r.key != null && Number.isFinite(+r.n));
  const v = { at: Date.now(), now: clean(now) };
  if (!probe) POP.cache.set(p, v);
  POP.ready = true;
  if (!POP.known) { POP.known = true; store.set('popReady', true); }
  return v;
}
// the Base asks once whether the server has the functions: «Популярне» appears in the tree, or goes away
function popProbe() {
  if (!sbConfigured() || POP.ready || POP.probing) return POP.probing || Promise.resolve();
  return (POP.probing = popLoad('day', true).catch(e => { if (/^404:/.test(e.message) && POP.known) { POP.known = false; store.set('popReady', false); } })
    .finally(() => { POP.probing = null; }));
}
// the keys of the calculator's things are numbers
const popEntry = r => findEntry(r.kind, ['item', 'card', 'stamp', 'loot'].includes(r.kind) && /^\d+$/.test(r.key) ? +r.key : r.key);

function popPage(box) {
  const t = POPT(), b = BTX();
  const tabs = h('div', { class: 'db-poptabs', role: 'tablist' }, ['day', 'yday', 'week', 'month'].map(k => h('button', { role: 'tab', class: POP.period === k ? 'on' : '', onclick: () => { POP.period = k; store.set('popPeriod', k); popPage(box); } }, t[k])));
  const list = h('div', { class: 'db-pop' }, h('div', { class: 'bs-empty' }, t.loading));
  box.replaceChildren(h('div', { class: 'db-crumbs' }, h('span', { class: 'db-path' }, h('a', { onclick: () => dbGo('monster', null) }, b.title), ' › ', h('b', null, t.tab))),
    h('h2', { class: 'db-poptitle' }, t.head), tabs, list, h('div', { class: 'db-popnote' }, t.note));
  const rowsOf = v => v.now.map(r => ({ r, f: popEntry(r) })).filter(x => x.f).slice(0, 32);
  // a new day (Moscow time) has just begun and nobody has opened anything yet: yesterday's list, with a word why
  popLoad(POP.period).then(async v => {
    let rows = rowsOf(v), why = null;
    if (!rows.length && POP.period === 'day') { const y = rowsOf(await popLoad('yday')); if (y.length) { rows = y; why = t.dayEmpty; } }
    if (!list.isConnected) return;
    if (!rows.length) { list.replaceChildren(h('div', { class: 'bs-empty' }, t.empty)); return; }
    // (replaceChildren writes a null as the text «null»)
    list.replaceChildren(...(why ? [h('div', { class: 'db-popwhy' }, why)] : []), ...rows.map(({ r, f }, i) => h('a', { class: 'db-pt ' + popTone(f), tip: () => dbCard(f.e.kind, f.e.key), onclick: () => openBase(f.e.kind, f.e.key) },
      dbIcon(f.e), h('b', null, f.e.name), h('span', { class: 'db-pt-n' + (i < 4 ? ' top' : '') }, fmtNum(+r.n)))));
  }).catch(e => { if (list.isConnected) list.replaceChildren(h('div', { class: 'bs-empty' }, /^404:/.test(e.message) ? t.off : t.net)); });
}
