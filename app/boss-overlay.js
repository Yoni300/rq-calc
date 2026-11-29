'use strict';
/* The nearest boss respawns over the game. app/bosses.js sends the running timers (absolute respawn times) through
   main.js; this page only counts down, keeps its own choices (rows, favourites only) and copies a line for the chat. */
const $ = id => document.getElementById(id);
const api = window.rqcBossOv;
const get = (k, def) => { try { const v = localStorage.getItem('rqc.' + k); return v == null ? def : JSON.parse(v); } catch { return def; } };
const set = (k, v) => { try { localStorage.setItem('rqc.' + k, JSON.stringify(v)); } catch { /* ignore */ } };
const fmt = (s, o) => String(s || '').replace(/\{(\w+)\}/g, (_m, k) => (o[k] ?? ''));

let D = { list: [], t: {} };
let rows = Math.min(10, Math.max(1, get('bossOvRows', 5)));
let favOnly = get('bossOvFav', true);
let drawn = []; // { it, el: { row, left, at, bar } }

function fmtLeft(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000)), hh = Math.floor(s / 3600), mm = Math.floor(s / 60) % 60, ss = s % 60;
  return (hh ? hh + ':' + String(mm).padStart(2, '0') : String(mm)) + ':' + String(ss).padStart(2, '0');
}
const clock = t => {
  const d = new Date(t), today = d.toDateString() === new Date().toDateString();
  return (today ? '' : d.toLocaleDateString(D.locale, { day: '2-digit', month: '2-digit' }) + ' ')
    + d.toLocaleTimeString(D.locale, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
};
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

function shown() {
  const all = D.list || [];
  return favOnly && D.hasFav ? all.filter(x => x.fav) : all;
}

function draw() {
  const T = D.t || {};
  $('title').textContent = T.title || '';
  $('title').title = T.openTip || '';
  const fav = $('bFav');
  fav.hidden = !D.hasFav;
  fav.textContent = favOnly ? '★' : '☆';
  fav.classList.toggle('on', favOnly);
  fav.title = favOnly ? T.favTip : T.allTip;
  $('bLess').title = T.lessTip || ''; $('bMore').title = T.moreTip || ''; $('bOff').title = T.offTip || '';
  $('bLess').disabled = rows <= 1; $('bMore').disabled = rows >= 10;

  const items = shown(), list = $('list');
  list.textContent = ''; drawn = [];
  for (const it of items.slice(0, rows)) {
    const row = el('div', 'row' + (it.elite ? ' elite' : '') + (it.up ? ' up' : ''));
    row.title = T.copyTip || '';
    const pic = el('div', 'pic');
    if (it.img) { const img = el('img'); img.src = '../data/bosses/' + it.img; img.alt = ''; img.draggable = false; pic.append(img); }
    const info = el('div', 'info'), name = el('div', 'name', it.name), loc = el('div', 'loc');
    if (it.cd > 1) loc.append(el('span', 'cd', fmt(T.cd, { n: it.cd })), ' · ');
    loc.append(it.loc || '');
    loc.title = it.loc || '';
    info.append(name, loc);
    const time = el('div', 'time'), left = el('div', 'left'), at = el('div', 'at');
    time.append(left, at);
    const bar = el('i', 'bar');
    row.append(pic, info, time, bar);
    row.addEventListener('click', () => copyLine(it, row));
    list.append(row);
    drawn.push({ it, el: { row, left, at, bar } });
  }
  const rest = items.length - Math.min(rows, items.length);
  $('more').hidden = rest <= 0;
  $('more').textContent = fmt(T.more, { n: rest });
  $('empty').hidden = items.length > 0;
  $('empty').textContent = D.hasFav && favOnly && (D.list || []).length ? T.emptyFav : T.empty;
  tick();
  requestAnimationFrame(() => api.size(Math.ceil($('ov').getBoundingClientRect().height) + 8));
}

function tick() {
  const now = Date.now(), T = D.t || {};
  for (const { it, el: e } of drawn) {
    if (it.up) {
      e.left.textContent = T.up; e.at.textContent = '⟳ ' + clock(it.spawn); e.bar.style.width = '100%';
      continue;
    }
    const left = it.spawn - now;
    const big = D.show === 'resp' ? clock(it.spawn) : fmtLeft(left);
    const small = D.show === 'resp' ? fmt(T.in, { t: fmtLeft(left) }) : '⟳ ' + clock(it.spawn);
    if (e.left.textContent !== big) e.left.textContent = big;
    if (e.at.textContent !== small) e.at.textContent = small;
    e.row.classList.toggle('now', left <= 60e3);
    e.row.classList.toggle('soon', left > 60e3 && left <= (D.warnMs || 5 * 60e3));
    e.bar.style.width = (Math.min(1, Math.max(0, 1 - left / it.resp)) * 100).toFixed(2) + '%';
  }
}

// «БУ: Катакомбы контрабандистов - 1:56:13», as a click on the boss in the timer copies it
function copyLine(it, row) {
  const T = D.t || {}, head = `${it.short}: ${it.loc}`;
  const line = it.up ? `${head} - ${String(T.up).toLowerCase()}` : `${head} - ${D.show === 'resp' ? clock(it.spawn) : fmtLeft(it.spawn - Date.now())}`;
  api.copy(line);
  const note = el('div', 'copied', T.copied || '✓');
  row.append(note);
  setTimeout(() => note.remove(), 1200);
}

api.onData(d => { D = d || { list: [], t: {} }; draw(); });
setInterval(tick, 250);

$('bFav').addEventListener('click', () => { favOnly = !favOnly; set('bossOvFav', favOnly); draw(); });
$('bLess').addEventListener('click', () => { rows = Math.max(1, rows - 1); set('bossOvRows', rows); draw(); });
$('bMore').addEventListener('click', () => { rows = Math.min(10, rows + 1); set('bossOvRows', rows); draw(); });
$('bOff').addEventListener('click', () => api.off());
$('title').addEventListener('click', () => api.open());

// the mouse goes through to the game except over the panel
const ov = $('ov');
let dragging = false;
ov.addEventListener('mouseenter', () => api.mouse(true));
ov.addEventListener('mouseleave', () => { if (!dragging) api.mouse(false); });
$('head').addEventListener('mousedown', e => {
  if (e.button !== 0 || e.target.closest('button, .title span')) return;
  e.preventDefault();
  dragging = true;
  const sx = e.screenX, sy = e.screenY;
  api.drag('start');
  const move = ev => api.drag('move', ev.screenX - sx, ev.screenY - sy);
  const up = () => {
    dragging = false;
    window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up);
    api.drag('end');
  };
  window.addEventListener('mousemove', move); window.addEventListener('mouseup', up);
});
