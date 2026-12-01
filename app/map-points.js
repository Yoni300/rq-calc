'use strict';
/* Chest points placed by trusted players («редактори карт», server/013-chest-points.sql): everybody sees them on the Base's
   maps with the nick of who placed them; a personal code (given by the author) turns on the editor under the map.
   The points of the program itself (data/base-spawns.js) are not touched here. Until the server has the functions
   nothing of this is shown; without a connection the points seen last time stay. */

const MP_T = {
  uk: { key: '🔑 Для редакторів карт', start: '✎ Ставити скрині', done: '✓ Готово', undo: '↶ Відмінити', out: 'Вийти', you: 'Ви редагуєте як {n}',
    any: 'Скриня', may: 'Вид обирати не треба — на одному місці може стояти: {n}', hint: 'Клік по карті — нова точка · клік по точці редактора — хто поставив і «Прибрати». Точки з програми тут не змінюються.',
    title: 'Редактор карт', what: 'Точки скринь ставлять гравці, яким дали доступ. Введіть свій особистий код — він потрібен один раз на цьому пристрої.', codePh: 'XXXX-XXXX-XXXX-XXXX', ask: 'Немає коду? Напишіть ondirty у Discord.', enter: 'Увійти', cancel: 'Скасувати',
    bad: 'Код не підходить або доступ закрито', net: 'Немає зв’язку із сервером — спробуйте ще раз', close: 'Тут уже є така точка', limit: 'Забагато точок за 10 хвилин — трохи зачекайте', fail: 'Не вдалося зберегти',
    by: 'Автор точки', remove: 'Прибрати точку', builtin: 'Ця точка — з програми, її змінює автор RQ Tools', added: 'Точку додано', removed: 'Точку прибрано', back: 'Точку повернуто', credit: 'Скрині додали гравці: {n}', welcome: 'Вітаємо, {n}!', off: 'Сервер редактора ще не налаштовано',
    tab: '✎ Редактор', head: 'Точки скринь на картах', done2: 'Готових локацій: {a} з {b}', going: ' · заповнюються: {n}', none: 'Не готові', have: 'Готові', all: 'Усі', next: 'Наступна без скринь →', nothing: 'Усі локації заповнені — дякуємо!', pts: 'точок: {n}', help: 'Знаєте, де стоять скрині? Увійдіть з кодом або надішліть скриншот карти: Discord ondirty.', as: 'Ви увійшли як {n}' },
  ru: { key: '🔑 Для редакторов карт', start: '✎ Ставить сундуки', done: '✓ Готово', undo: '↶ Отменить', out: 'Выйти', you: 'Вы редактируете как {n}',
    any: 'Сундук', may: 'Вид выбирать не нужно — на одном месте может стоять: {n}', hint: 'Клик по карте — новая точка · клик по точке редактора — кто поставил и «Убрать». Точки из программы здесь не меняются.',
    title: 'Редактор карт', what: 'Точки сундуков ставят игроки, которым дали доступ. Введите свой личный код — он нужен один раз на этом устройстве.', codePh: 'XXXX-XXXX-XXXX-XXXX', ask: 'Нет кода? Напишите ondirty в Discord.', enter: 'Войти', cancel: 'Отмена',
    bad: 'Код не подходит или доступ закрыт', net: 'Нет связи с сервером — попробуйте ещё раз', close: 'Здесь уже есть такая точка', limit: 'Слишком много точек за 10 минут — немного подождите', fail: 'Не удалось сохранить',
    by: 'Автор точки', remove: 'Убрать точку', builtin: 'Эта точка — из программы, её меняет автор RQ Tools', added: 'Точка добавлена', removed: 'Точка убрана', back: 'Точка возвращена', credit: 'Сундуки добавили игроки: {n}', welcome: 'Добро пожаловать, {n}!', off: 'Сервер редактора ещё не настроен',
    tab: '✎ Редактор', head: 'Точки сундуков на картах', done2: 'Готовых локаций: {a} из {b}', going: ' · заполняются: {n}', none: 'Не готовые', have: 'Готовые', all: 'Все', next: 'Следующая без сундуков →', nothing: 'Все локации заполнены — спасибо!', pts: 'точек: {n}', help: 'Знаете, где стоят сундуки? Войдите с кодом или пришлите скриншот карты: Discord ondirty.', as: 'Вы вошли как {n}' },
  en: { key: '🔑 For map editors', start: '✎ Place chests', done: '✓ Done', undo: '↶ Undo', out: 'Sign out', you: 'You are editing as {n}',
    any: 'Chest', may: 'No need to pick a kind — one place can have: {n}', hint: 'Click the map — a new point · click an editor’s point — who placed it and “Remove”. The program’s own points don’t change here.',
    title: 'Map editor', what: 'Chest points are placed by players who were given access. Enter your personal code — once on this device.', codePh: 'XXXX-XXXX-XXXX-XXXX', ask: 'No code? Write to ondirty on Discord.', enter: 'Sign in', cancel: 'Cancel',
    bad: 'The code is wrong or the access was taken away', net: 'No connection to the server — try again', close: 'There is such a point here already', limit: 'Too many points in 10 minutes — wait a little', fail: 'Could not save',
    by: 'Placed by', remove: 'Remove the point', builtin: 'This point comes with the program, its author changes it', added: 'Point added', removed: 'Point removed', back: 'Point brought back', credit: 'Chests added by players: {n}', welcome: 'Welcome, {n}!', off: 'The editor’s server is not set up yet',
    tab: '✎ Editor', head: 'Chest points on the maps', done2: 'Locations done: {a} of {b}', going: ' · in progress: {n}', none: 'Not done', have: 'Done', all: 'All', next: 'Next without chests →', nothing: 'Every location is done — thank you!', pts: 'points: {n}', help: 'Do you know where the chests are? Sign in with a code or send a screenshot of the map: Discord ondirty.', as: 'You are signed in as {n}' },
};
const MPT = () => MP_T[lang] || MP_T.ru;
const MP_KIND = { iron: 'Железный сундук', gold: 'Золотой сундук', crystal: 'Кристальный сундук' };

const MP = { list: [], at: 0, ready: false, loading: null, code: bget2('mapCode', ''), nick: bget2('mapNick', ''), on: false, undo: [], busy: false, show: bget2('mapShow', 'none'), known: bget2('mapReady', false) };
// only what the map can show: a broken answer or an old cache never breaks a page
const mpClean = a => (Array.isArray(a) ? a : []).filter(p => p && Number.isInteger(p.id) && typeof p.loc === 'string' && (p.kind === 'any' || MP_KIND[p.kind]) && p.x >= 0 && p.x <= 800 && p.y >= 0 && p.y <= 640)
  .map(p => ({ id: p.id, loc: p.loc, kind: p.kind, x: p.x, y: p.y, nick: String(p.nick || '').slice(0, 24), created_at: p.created_at }));
MP.list = mpClean(bget2('mapPts', []));
// a point is a place for a chest: any kind the location has can stand there, also where an editor once named only one
// (points of 1.0.53); a kind the location does not have by the wiki is still shown: the editor saw the chest there
const mpKinds = p => { const all = chestsOf(p.loc), own = MP_KIND[p.kind]; return own && !all.includes(own) ? [...all, own] : all; };
const mpAt = loc => MP.list.filter(p => p.loc === loc && mpKinds(p).length);
const mpRpc = (fn, body) => sb('rpc/' + fn, { method: 'POST', body: JSON.stringify(body || {}) });
const mpSave = () => store.set('mapPts', MP.list);
/** The points from the server, at most once in 5 minutes; → true when the list changed. */
function mpLoad(force) {
  if (!sbConfigured() || (!force && Date.now() - MP.at < 5 * 60e3)) return Promise.resolve(false);
  return MP.loading || (MP.loading = mpRpc('map_points_all').then(a => {
    const list = mpClean(a), diff = JSON.stringify(list) !== JSON.stringify(MP.list) || !MP.ready;
    MP.list = list; MP.ready = true; MP.at = Date.now();
    if (!MP.known) { MP.known = true; store.set('mapReady', true); }
    if (diff) mpSave();
    return diff;
  }).catch(() => { MP.at = Date.now() - 4 * 60e3; return false; }).finally(() => { MP.loading = null; }));
}
const mpDate = p => { const d = new Date(p.created_at); return isNaN(d) ? '' : d.toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' }); };
const mpByHtml = p => `<div class="bs-ct-by">${esc(MPT().by)}: <b>${esc(p.nick)}</b> <i>✓</i><span>${esc(mpDate(p))}</span></div>`;
const mpCredit = loc => { const n = [...new Set(mpAt(loc).map(p => p.nick))]; return n.length ? h('span', { class: 'bs-by' }, fmtT(MPT().credit, { n: n.join(', ') })) : null; };
function mpForget() { MP.code = MP.nick = ''; MP.on = false; MP.undo = []; store.set('mapCode', ''); store.set('mapNick', ''); }
// what went wrong, in words; a code that stopped working signs the editor out
function mpError(err, draw) {
  const t = MPT(), m = String((err && err.message) || err);
  if (/bad code/.test(m)) { mpForget(); toast(t.bad); draw(); } else toast(/too close/.test(m) ? t.close : /map: limit/.test(m) ? t.limit : /^\d{3}:/.test(m) ? t.fail : t.net);
}
async function mpDo(draw, fn) {
  if (MP.busy) return;
  MP.busy = true;
  try { await fn(); mpSave(); } catch (err) { mpError(err, draw); } finally { MP.busy = false; draw(); mpTabRefresh(); }
}
const mpAdd = (loc, x, y, draw) => mpDo(draw, async () => {
  if ([...mpAt(loc).map(p => [p.x, p.y]), ...spawnPts(CHEST_ANY, loc)].some(([a, b]) => (a - x) ** 2 + (b - y) ** 2 < 64)) throw new Error('map: too close');
  const [p] = mpClean([await mpRpc('map_add', { p_code: MP.code, p_loc: loc, p_kind: 'any', p_x: x, p_y: y })]);
  if (!p) throw new Error('500: empty');
  MP.list.push(p); MP.undo.push({ add: p }); toast(MPT().added);
});
const mpRemove = (p, draw) => mpDo(draw, async () => {
  await mpRpc('map_remove', { p_code: MP.code, p_id: p.id });
  MP.list = MP.list.filter(q => q.id !== p.id); MP.undo.push({ del: p }); toast(MPT().removed);
});
const mpUndo = draw => mpDo(draw, async () => {
  const u = MP.undo[MP.undo.length - 1];
  if (!u) return;
  if (u.add) { await mpRpc('map_remove', { p_code: MP.code, p_id: u.add.id }); MP.list = MP.list.filter(q => q.id !== u.add.id); toast(MPT().removed); }
  else if (await mpRpc('map_restore', { p_code: MP.code, p_id: u.del.id })) { MP.list.push(u.del); toast(MPT().back); }
  else toast(MPT().fail);
  MP.undo.pop();
});
// a click on an editor's point while editing: who placed it, and «Remove»
function mpMenu(anchor, p, draw) {
  const t = MPT();
  mapPopover(anchor, [h('div', { class: 'pop-group' }, `${t.by}: ${p.nick} ✓ · ${mpDate(p)}`), h('button', { class: 'pop-opt bs-cm-del', onclick: () => { closePopover(); mpRemove(p, draw); } }, h('span', null, '✕ ' + t.remove))]);
}
function mpLogin(draw) {
  const t = MPT(), err = h('div', { class: 'warn', style: 'margin-top:6px;min-height:18px' });
  const inp = h('input', { class: 'inp', placeholder: t.codePh, maxLength: 40, spellcheck: false, autocomplete: 'off', style: 'text-transform:uppercase' });
  const go = h('button', { class: 'btn primary', onclick: async () => {
    const code = inp.value.trim();
    if (!code) { inp.focus(); return; }
    go.disabled = true; err.textContent = '';
    try {
      MP.nick = String(await mpRpc('map_me', { p_code: code })); MP.code = code; MP.on = true; MP.undo = [];
      store.set('mapCode', code); store.set('mapNick', MP.nick);
      closeModal(); toast(fmtT(t.welcome, { n: MP.nick })); draw(); mpTabRefresh();
    } catch (e) { go.disabled = false; err.textContent = /bad code/.test(e.message) ? t.bad : /^404:/.test(e.message) ? t.off : t.net; inp.focus(); }
  } }, t.enter);
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') go.click(); });
  openModal(h('div', { class: 'dialog narrow' },
    h('div', { class: 'dialog-head' }, h('h3', null, t.title), h('button', { class: 'btn small ghost', onclick: closeModal }, '✕')),
    h('div', { class: 'dialog-body' }, h('div', { class: 'hint', style: 'margin:0 0 8px' }, t.what), inp, err, h('div', { class: 'hint', style: 'margin:4px 0 0' }, t.ask),
      h('div', { class: 'dialog-btns' }, h('button', { class: 'btn ghost', onclick: closeModal }, t.cancel), go))));
  setTimeout(() => inp.focus(), 50);
}
/** Above the map while editing: what a click places, undo, done. */
function mpBar(x, draw) {
  const t = MPT(), kinds = chestsOf(x.name), face = h('span', { class: 'bs-layer pick bs-mp-one' }, h('i'), t.any);
  face.firstChild.innerHTML = chestSvg(kinds.length === 1 ? CHEST[kinds[0]] : 'any');
  return h('div', { class: 'bs-mp' },
    h('div', { class: 'bs-mp-row' }, h('span', { class: 'bs-mp-you' }, fmtT(t.you, { n: MP.nick }), h('i', null, ' ✓')), h('span', { class: 'bs-mp-sp' }),
      mpNext(x.name) ? h('button', { class: 'btn small ghost', onclick: () => openBase('loc', mpNext(x.name)) }, t.next) : null,
      h('button', { class: 'btn small ghost', disabled: !MP.undo.length, onclick: () => mpUndo(draw) }, t.undo),
      h('button', { class: 'btn small ghost', onclick: () => { mpForget(); draw(); mpTabRefresh(); } }, t.out), h('button', { class: 'btn small', onclick: () => { MP.on = false; draw(); } }, t.done)),
    h('div', { class: 'bs-layers bs-mp-kind' }, face, kinds.length > 1 ? h('small', null, fmtT(t.may, { n: kinds.join(', ') })) : h('small', null, kinds[0])),
    h('div', { class: 'bs-spawned-hint' }, t.hint));
}
/** Under the map: the way in. */
const mpDoor = (x, draw) => !MP.ready || !chestsOf(x.name).length ? null
  : h('button', { class: 'bs-mp-door', onclick: () => { if (!MP.code) { mpLogin(draw); return; } MP.on = true; draw(); } }, MP.code ? `${MPT().start} (${MP.nick})` : MPT().key);

// ---------- the Base's «Редактор» tab: every location that has chests, those without points first ----------
// there once the server has answered (remembered from then on); the TEST client always shows it
const mpTabOn = () => MP.ready || MP.known || IS_TEST;
let MP_LOCS = null;
/** [{ name, kinds }] — the most valuable chests first. */
function mpLocs() {
  if (!MP_LOCS) {
    const rank = k => ['111', '011', '110', '100'].indexOf(['Железный сундук', 'Золотой сундук', 'Кристальный сундук'].map(n => (k.includes(n) ? 1 : 0)).join(''));
    chestsOf('');
    MP_LOCS = [...CHEST_AT.entries()].filter(([n]) => baseIndex().locBy.has(n)).map(([name, kinds]) => ({ name, kinds, r: rank(kinds) })).sort((a, b) => a.r - b.r);
  }
  return MP_LOCS;
}
const mpOwn = loc => [CHEST_ANY, ...Object.keys(CHEST)].reduce((n, k) => n + spawnPts(k, loc).length, 0);
const mpCount = loc => mpOwn(loc) + mpAt(loc).length;
// done = the program itself has the location's points; players' points alone don't make it done (they may be only half of them)
const mpDone = loc => mpOwn(loc) > 0;
// the next location without points after this one (round the list)
function mpNext(loc) {
  const all = mpLocs(), i = all.findIndex(l => l.name === loc);
  return ([...all.slice(i + 1), ...all.slice(0, Math.max(0, i))].find(l => !mpCount(l.name)) || {}).name || null;
}
function mpTabHead() {
  const t = MPT(), all = mpLocs(), have = all.filter(l => mpDone(l.name)).length, going = all.filter(l => !mpDone(l.name) && mpCount(l.name)).length;
  const box = h('div', { class: 'bs-mptab', id: 'mpTabHead' },
    h('b', null, t.head), h('div', { class: 'bs-mpbar' }, h('i', { style: `width:${all.length ? (have / all.length) * 100 : 0}%` })), h('small', null, fmtT(t.done2, { a: have, b: all.length }) + (going ? fmtT(t.going, { n: going }) : '')),
    MP.code ? h('div', { class: 'bs-mp-row' }, h('span', { class: 'bs-mp-you' }, fmtT(t.as, { n: MP.nick }), h('i', null, ' ✓')), h('span', { class: 'bs-mp-sp' }), h('button', { class: 'btn small ghost', onclick: () => { mpForget(); renderCenter(); } }, t.out))
      : h('div', { class: 'bs-mp-row' }, h('small', { class: 'bs-mp-help' }, t.help), h('button', { class: 'btn small', onclick: () => mpLogin(() => renderCenter()) }, t.enter)),
    h('div', { class: 'bs-subs' }, [['none', t.none, all.length - have], ['have', t.have, have], ['all', t.all, all.length]].map(([k, label, n]) => h('button', { class: 'bs-sub' + (MP.show === k ? ' on' : ''), onclick: () => { MP.show = k; store.set('mapShow', k); mpTabRefresh(); } }, label, h('small', null, ' ' + n)))));
  return box;
}
function mpTabList(el) {
  const t = MPT(), X = baseIndex(), list = mpLocs().filter(l => MP.show === 'all' || (MP.show === 'have') === mpDone(l.name));
  if (!list.length) { el.append(h('div', { class: 'bs-empty' }, t.nothing)); return; }
  for (const l of list) {
    const n = mpCount(l.name), e = entryOf('loc', X.locBy.get(l.name));
    if (n) e.tail = fmtT(t.pts, { n });
    // signed in: the map opens ready for placing points
    const row = baseRow(e, false, () => { if (MP.code && MP.ready) MP.on = true; openBase('loc', l.name, { push: false }); });
    row.classList.add('bs-mprow');
    row.append(h('span', { class: 'bs-mpk' }, l.kinds.map(k => { const i = h('i', { title: k }); i.innerHTML = chestSvg(CHEST[k]); return i; })));
    el.append(row);
  }
}
// new numbers without rebuilding the page: the list stays where it was scrolled to
function mpTabRefresh() {
  const head = document.getElementById('mpTabHead'), el = document.getElementById('baseList');
  if (!head || !el || BS.cat !== 'maped') return;
  const y = el.scrollTop;
  head.replaceWith(mpTabHead());
  drawBaseList();
  el.scrollTop = y;
}
