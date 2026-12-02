'use strict';
/* Boss timer: respawn countdowns for world bosses and elites (data/bosses.js, made from royalquest.info).
   Personal timers stay on this device; a group (8-character code) shares them through Supabase
   (server/006-boss-timer.sql). Uses globals from app.js / builds.js at call time (h, T, store, sb, …). */

// one entry per boss and location: Дуан Безжалостный lives in four places, each with its own timer
const BOSSES = (window.RQ_BOSSES || []).flatMap(b => b.spots.map(s => ({
  key: b.name + ' | ' + s.loc, name: b.name, level: b.level, elite: b.type !== 'Босс' && b.type !== 'НПС', npc: b.type === 'НПС', after: b.after, hold: !!b.hold,
  loc: s.loc, resp: s.resp, approx: !!s.approx, img: b.img,
})));
// this file loads before app.js (which may draw the boss tab right away), so it reads its settings itself
const bget = (k, def) => { try { const v = localStorage.getItem('rqc.' + k); return v == null ? def : JSON.parse(v); } catch { return def; } };
const BT = {
  room: bget('bossRoom', null), nick: bget('bossNick', ''), filter: bget('bossFilter', 'all'), q: '',
  show: bget('bossShow', 'left'),           // the big number: left (countdown) / resp (respawn time) / death (kill time)
  view: bget('bossView', 'grid'),           // a wide window: grid (cards side by side) / list (one column)
  local: bget('bossKills', {}),             // personal timers: key -> { t }
  remote: {}, loaded: false, error: null, busy: false,
  fav: new Set(bget('bossFav', [])),
  notify: bget('bossNotify', true),
  resp: bget('bossResp', {}),               // key -> minutes, the player's own respawn time
  overlay: bget('bossOverlay', false),      // the app: the nearest respawns in a small panel over the game (app/boss-overlay.html)
  warned: {},                               // key -> { t: kill time, kind: 'soon' | 'up' } already announced
  rows: new Map(),                          // key -> elements updated every second
};
const STALE = 24 * 3600e3;                  // a timer nobody renewed this long after its first respawn says nothing any more
const UP_FRESH = 2 * 60e3;                  // a respawn older than this is not announced

const kills = () => (BT.room ? BT.remote : BT.local);
// the monster that brings Занка back, as the chosen language calls it (app/game-names.js: «Пружинка» alone is the spring item)
const afterName = b => { const m = 'Монстр ' + b.after, t = gameName(m); return t !== m ? t : b.after; };
const respOf = b => BT.resp[b.key] || b.resp;   // minutes; a player's own time can have seconds (95.5 = 1:35:30)
const respMs = b => Math.round(respOf(b) * 60) * 1000;
const secShort = () => ({ en: 's' }[lang] || 'с');
const locale = () => ({ uk: 'uk-UA', ru: 'ru-RU', en: 'en-GB' }[lang] || 'ru-RU');
const clock = t => new Date(t).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit', second: '2-digit' });
// the time, with the date when it is not today («29.11 03:10:00»): long respawns end tomorrow
const clockDay = (t, now = Date.now()) => (new Date(t).toDateString() === new Date(now).toDateString() ? ''
  : new Date(t).toLocaleDateString(locale(), { day: '2-digit', month: '2-digit' }) + ' ') + clock(t);
function fmtResp(min) {
  const all = Math.round(min * 60), hh = Math.floor(all / 3600), mm = Math.floor(all / 60) % 60, ss = all % 60;
  return [hh ? `${hh} ${T.hShort}` : '', mm || (!hh && !ss) ? `${mm} ${T.mShort}` : '', ss ? `${ss} ${secShort()}` : ''].filter(Boolean).join(' ');
}
function fmtLeft(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000)), hh = Math.floor(s / 3600), mm = Math.floor(s / 60) % 60, ss = s % 60;
  return (hh ? hh + ':' + String(mm).padStart(2, '0') : String(mm)) + ':' + String(ss).padStart(2, '0');
}
// "12 хв тому", or "щойно" for the first minute (without "тому")
const fmtAgo = ms => (ms < 60e3 ? T.bossNow.toLowerCase() : fmtT(T.bossAgoD, { d: fmtResp(Math.floor(ms / 60e3)) }));

// state of one timer: none (unknown) / wait (counting down). When the respawn time comes the countdown starts over by
// itself: cd = which cooldown runs since the kill (1, then 2, 3, 4…). It comes from the kill time alone, so everyone
// in a group sees the same number and the server stores nothing new.
function bossState(b, now = Date.now()) {
  const k = kills()[b.key];
  if (!k) return { s: 'none' };
  const resp = respMs(b), first = k.t + resp;
  if (now - first >= STALE) return { s: 'none' };
  if (b.hold && now >= first) return { s: 'up', k, cd: 2, spawn: first, last: first }; // Занка stays until the springs are collected: no new round
  const cd = now < first ? 1 : Math.floor((now - k.t) / resp) + 1;
  const spawn = k.t + cd * resp;
  return { s: 'wait', k, cd, spawn, last: cd > 1 ? spawn - resp : null, left: spawn - now, part: 1 - (spawn - now) / resp };
}

// ---------- server ----------
async function loadRoom() {
  if (!BT.room || !sbConfigured() || BT.busy) return;
  BT.busy = true;
  try {
    const rows = await sb('rpc/boss_room', { method: 'POST', body: JSON.stringify({ p_room: BT.room }) });
    const m = {};
    for (const r of rows || []) m[r.boss] = { t: Date.parse(r.killed_at), by: r.by_name, at: Date.parse(r.updated_at) };
    BT.remote = m; BT.loaded = true; BT.error = null;
  } catch (e) { BT.error = /boss_room|PGRST202|404/.test(e.message) ? T.bossNeedSql : T.pbError + ' ' + e.message; }
  BT.busy = false;
  if (tab === 'bosses') drawBossList();
}
async function setKill(b, t) {
  if (!BT.room) {
    if (t == null) delete BT.local[b.key]; else BT.local[b.key] = { t };
    store.set('bossKills', BT.local); drawBossList();
    return;
  }
  const prev = BT.remote[b.key];
  if (t == null) delete BT.remote[b.key]; else BT.remote[b.key] = { t, by: BT.nick || null, at: Date.now() };
  drawBossList();
  try {
    await sb('rpc/boss_set_kill', { method: 'POST', body: JSON.stringify({
      p_room: BT.room, p_boss: b.key, p_killed_at: t == null ? null : new Date(t).toISOString(), p_by: BT.nick || null }) });
  } catch (e) {
    if (prev) BT.remote[b.key] = prev; else delete BT.remote[b.key];
    drawBossList();
    toast(/PGRST202|404/.test(e.message) ? T.bossNeedSql : T.bossSaveErr);
  }
}

// ---------- groups ----------
const CODE_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => [...crypto.getRandomValues(new Uint8Array(8))].map(x => CODE_ABC[x % 32]).join('');
function setRoom(code) {
  BT.room = code; BT.remote = {}; BT.loaded = false; BT.error = null; BT.warned = {};
  store.set('bossRoom', code);
  renderCenter();
  loadRoom();
}
function copyCode() { navigator.clipboard?.writeText(BT.room).then(() => toast(T.bossCopied), () => {}); }
async function createRoom() {
  const code = newCode();
  // personal timers that still count go into the new group
  const carry = Object.entries(BT.local).filter(([, k]) => Date.now() - k.t < 2 * 86400e3);
  setRoom(code);
  navigator.clipboard?.writeText(code).catch(() => {});
  toast(fmtT(T.bossCreated, { c: code }));
  for (const [key, k] of carry) {
    const b = BOSSES.find(x => x.key === key);
    if (b) await setKill(b, k.t);
  }
}
async function leaveRoom() {
  if (!await confirmBox(fmtT(T.bossLeaveAsk, { c: BT.room }), { ok: T.bossLeave })) return;
  setRoom(null);
}

// small dialog in the app's style; body gets the elements, ok() returns false to keep it open
function bossDialog(title, body, ok) {
  const wrap = h('div', { class: 'modal confirm-wrap' });
  const close = () => { wrap.remove(); document.removeEventListener('keydown', onKey, true); };
  const submit = () => { if (ok() !== false) close(); };
  const onKey = e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); }
    else if (e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); submit(); }
  };
  document.addEventListener('keydown', onKey, true);
  wrap.addEventListener('mousedown', e => { if (e.target === wrap) close(); });
  wrap.append(h('div', { class: 'dialog confirm bt-dlg' },
    h('h3', null, title), body,
    h('div', { class: 'confirm-foot' }, h('button', { class: 'btn', onclick: close }, T.cancel), h('button', { class: 'btn primary', onclick: submit }, T.bossOk))));
  document.body.append(wrap);
  return close;
}
function joinRoom() {
  const inp = h('input', { class: 'inp bt-code-inp', maxLength: 12, spellcheck: false, placeholder: 'ABCD2345' });
  const err = h('div', { class: 'warn', hidden: true }, T.bossBadCode);
  bossDialog(T.bossJoinTitle, h('div', { class: 'bt-dlg-body' }, h('div', { class: 'hint' }, T.bossJoinHint), inp, err), () => {
    const code = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!/^[A-Z0-9]{8}$/.test(code)) { err.hidden = false; inp.focus(); return false; }
    setRoom(code);
  });
  inp.focus();
}
// «✎»: «N min ago» in one click, or the exact death time or the exact respawn time, each with its date
function editKill(b) {
  const k = kills()[b.key], st = bossState(b), now = Date.now(), resp = respMs(b);
  const pad = x => String(x).padStart(2, '0');
  const dVal = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const tVal = t => { const d = new Date(t); return [d.getHours(), d.getMinutes(), d.getSeconds()].map(pad).join(':'); };
  const field = (label, t, on) => {
    const radio = h('input', { type: 'radio', name: 'btWhen', checked: on });
    const date = h('input', { type: 'date', class: 'inp', value: dVal(t) });
    const time = h('input', { type: 'time', step: 1, class: 'inp', value: tVal(t) });
    for (const el of [date, time]) el.addEventListener('focus', () => { radio.checked = true; }); // typing in a field picks it
    const read = () => {
      const [y, mo, d] = date.value.split('-').map(Number), [hh, mm, ss = 0] = time.value.split(':').map(Number); // the browser drops «:00» seconds
      return [y, mo, d, hh, mm, ss].every(isFinite) ? new Date(y, mo - 1, d, hh, mm, ss).getTime() : NaN;
    };
    return { radio, read, today: () => date.value === dVal(Date.now()),
      el: h('div', { class: 'bt-when' }, h('label', { class: 'bt-when-l' }, radio, label), h('div', { class: 'bt-when-f' }, date, time)) };
  };
  const death = field('☠ ' + T.bossExactDeath, k ? k.t : now, true);
  const spawn = field('⟳ ' + T.bossExactResp, st.s === 'wait' ? st.spawn : (k ? k.t : now) + resp, false);
  const err = h('div', { class: 'warn', hidden: true });
  const fail = msg => { err.textContent = msg; err.hidden = false; return false; };
  let close;
  const ago = m => { close(); setKill(b, Date.now() - m * 60e3); };
  close = bossDialog(fmtT(T.bossKillTitle, { n: b.after ? afterName(b) : b.name }), h('div', { class: 'bt-dlg-body' },
    h('div', { class: 'bt-quick' }, [0, 5, 10, 15, 30, 60, 90, 120].map(m =>
      h('button', { class: 'btn small', onclick: () => ago(m) }, m ? fmtT(T.bossAgo, { m }) : T.bossNow))),
    death.el, spawn.el, err), () => {
    const now = Date.now();
    let t;
    if (spawn.radio.checked) {
      t = spawn.read() - resp; // the timer counts from the death: the respawn minus one cooldown
      if (!isFinite(t)) return false;
      if (t > now + 60e3) return fail(fmtT(T.bossRespTooLate, { d: fmtResp(respOf(b)) }));
    } else {
      t = death.read();
      if (!isFinite(t)) return false;
      if (t > now + 60e3 && death.today()) t -= 86400e3; // only the time typed, later than now: it was yesterday
      if (t > now + 60e3) return fail(T.bossDeathFuture);
    }
    if (t < now - 3 * 86400e3) return fail(T.bossTooOld); // the group server keeps three days
    setKill(b, Math.min(t, now));
  });
}
function editResp(b) {
  const total = Math.round(respOf(b) * 60);
  const inp = h('input', { type: 'number', class: 'inp', min: 0, max: 2880, value: Math.floor(total / 60) });
  const sec = h('input', { type: 'number', class: 'inp', min: 0, max: 59, value: total % 60 });
  let close;
  const save = v => { if (v && v !== b.resp) BT.resp[b.key] = v; else delete BT.resp[b.key]; store.set('bossResp', BT.resp); drawBossList(); };
  close = bossDialog(fmtT(T.bossRespTitle, { n: b.name }), h('div', { class: 'bt-dlg-body' },
    h('div', { class: 'hint' }, fmtT(T.bossRespHint, { d: fmtResp(b.resp) }).replace(/^[^.]+\.\s*/, '')), // without «Minutes from…»: the fields are labelled
    h('div', { class: 'bt-resp-row' }, inp, h('span', null, T.mShort), sec, h('span', null, secShort()),
      h('button', { class: 'btn small', onclick: () => { close(); save(null); } }, T.bossRespReset))), () => {
    const m = Math.floor(+inp.value), s = Math.floor(+sec.value);
    if (!(m >= 0 && s >= 0 && s <= 59)) return false;
    const v = m + s / 60;
    if (!(v >= 1 && v <= 2880)) return false;
    save(v);
  });
  inp.select();
}

// ---------- alerts ----------
let audio = null;
// melodies (settings → sound): wave, notes for "soon" and "up", note length and gap in seconds
const MELODIES = {
  bell: { wave: 'triangle', soon: [660, 880], up: [660, 880, 1175], len: 0.16, gap: 0.17 },
  soft: { wave: 'sine', soon: [523, 659], up: [523, 659, 784], len: 0.32, gap: 0.26 },
  chime: { wave: 'sine', soon: [1319, 1047], up: [1047, 1319, 1568, 2093], len: 0.55, gap: 0.14 },
  horn: { wave: 'sawtooth', soon: [392, 523], up: [392, 523, 659], len: 0.3, gap: 0.24, filter: 1400 },
};
// the browser starts sound only after a click and resuming takes a moment: wait for it, then play
async function beep(kind) {
  const set = SETTINGS; // app/settings.js
  const peak = 0.4 * (set.volume ?? 70) / 100;
  if (peak <= 0) return;
  const m = MELODIES[set.sound] || MELODIES.bell;
  try {
    audio = audio || new AudioContext();
    if (audio.state !== 'running') await audio.resume();
    const start = audio.currentTime + 0.05;
    (kind === 'up' ? m.up : m.soon).forEach((f, i) => {
      const o = audio.createOscillator(), g = audio.createGain(), t0 = start + i * m.gap;
      o.type = m.wave; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + m.len);
      let out = o.connect(g);
      if (m.filter) { const lp = audio.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = m.filter; out = out.connect(lp); }
      out.connect(audio.destination); o.start(t0); o.stop(t0 + m.len + 0.02);
    });
  } catch { /* no sound */ }
}
function askNotify() {
  try { if (window.Notification && Notification.permission === 'default') Notification.requestPermission(); } catch { /* ignore */ }
  try { audio = audio || new AudioContext(); audio.resume(); } catch { /* ignore */ }
}
// The site may be open in several tabs: the first tab to announce a respawn takes it, the others stay quiet
function claimAlert(id) {
  try {
    const now = Date.now(), seen = JSON.parse(localStorage.getItem('rqc.bossAlerted') || '{}');
    if (seen[id]) return false;
    for (const k in seen) if (now - seen[k] > 86400e3) delete seen[k];
    seen[id] = now;
    localStorage.setItem('rqc.bossAlerted', JSON.stringify(seen));
  } catch { /* no storage: just announce */ }
  return true;
}
// one message per alert: the system notification, or (when it is not allowed) a message inside the page
function alertBoss(b, kind, left, test = false, cd = 1) {
  // the corner message is another window: the names go there already in the chosen language (app/game-names.js)
  const n = gameName(b.name);
  const title = kind === 'up' ? fmtT(T.bossUpN, { n }) : fmtT(T.bossSoonN, { n, m: Math.max(1, Math.ceil(left / 60e3)) });
  const sub = [cd > 1 ? fmtT(T.bossCd, { n: cd }) : '', gameName(b.loc || '')].filter(Boolean).join(' · '); // the number first: a long location gets cut
  beep(kind);
  // the app: its own message in the screen corner, above the game (main.js, app/alert.html)
  if (window.rqcApp && window.rqcApp.bossAlert && SETTINGS.popup) {
    window.rqcApp.bossAlert({ key: test ? 'test' : b.key, kind, title, sub, img: b.img ? `../data/bosses/${b.img}` : '',
      corner: SETTINGS.corner, ms: (POPUP_MS[SETTINGS.popupTime] || POPUP_MS.normal)[kind] });
    return;
  }
  let shown = false;
  try {
    if (window.Notification && Notification.permission === 'granted') {
      // the same tag replaces an older message about the same boss instead of adding another one
      const n = new Notification(title, { body: sub, tag: test ? 'rqc-test' : `rqc-${b.key}`, renotify: true, silent: true,
        icon: b.img ? `../data/bosses/${b.img}` : undefined });
      n.onclick = () => { window.focus(); if (tab !== 'bosses') openBosses(); n.close(); };
      shown = true;
    }
  } catch { /* ignore */ }
  if (!shown) toast(title);
}
// "listen": both sounds and both messages. Example: the boss that comes next, else a favourite, else no name.
let testing = false;
async function testAlert(e) {
  if (testing) return; // a second click while it plays would mix the sounds
  testing = true;
  const btn = e && e.currentTarget; if (btn) btn.disabled = true;
  try { if (window.Notification && Notification.permission === 'default') await Notification.requestPermission(); } catch { /* ignore */ }
  const now = Date.now();
  const next = BOSSES.map(b => ({ b, st: bossState(b, now) })).filter(x => x.st.s === 'wait').sort((x, y) => x.st.spawn - y.st.spawn)[0];
  const b = next ? next.b : BOSSES.find(x => BT.fav.has(x.name)) || { name: T.bossTestName, loc: '' };
  alertBoss(b, 'soon', (warnList().slice(-1)[0] || 5) * 60e3, true);
  setTimeout(() => alertBoss(b, 'up', 0, true), 2200);
  setTimeout(() => { testing = false; if (btn) btn.disabled = false; }, 3200);
}
// with favourites, only they make noise
function checkAlerts(now) {
  if (!BT.notify) return;
  const onlyFav = BT.fav.size > 0;
  const warns = warnList().map(m => m * 60e3).reverse(); // early warnings, the longest first; none = off
  for (const b of BOSSES) {
    if (onlyFav && !BT.fav.has(b.name)) continue;
    const st = bossState(b, now);
    if (st.s === 'none') continue;
    let w = BT.warned[b.key];
    if (!w || w.t !== st.k.t) w = BT.warned[b.key] = { t: st.k.t, soon: {}, up: 1 }; // a new kill starts over
    if (typeof w.soon !== 'object') w.soon = {}; // soon: warning ms → the countdown it already rang for
    if (st.cd > w.up) { // the countdown has just moved on: the cooldown before it ended with a respawn
      w.up = st.cd;
      if (now - st.last < UP_FRESH && SETTINGS.alertUp && claimAlert(`${b.key}|${st.k.t}|${st.cd - 1}|up`)) alertBoss(b, 'up', 0, false, st.cd - 1);
    } else {
      // a warning longer than the cooldown would ring all the time; several passed at once (the app was closed) ring once
      const due = warns.filter(ms => st.left <= ms && (w.soon[ms] || 0) < st.cd && (st.cd === 1 || ms < respMs(b)));
      if (due.length) {
        for (const ms of due) w.soon[ms] = st.cd;
        const ms = due[due.length - 1];
        if (claimAlert(`${b.key}|${st.k.t}|${st.cd}|soon${ms}`)) alertBoss(b, 'soon', st.left, false, st.cd);
      }
    }
  }
}
// opening the app must not announce respawns that happened long ago
function primeAlerts() {
  const now = Date.now();
  for (const b of BOSSES) {
    const st = bossState(b, now);
    if (st.s === 'none' || st.cd === 1 || now - st.last < UP_FRESH) continue;
    const w = BT.warned[b.key];
    BT.warned[b.key] = { t: st.k.t, soon: w && w.t === st.k.t && typeof w.soon === 'object' ? w.soon : {}, up: st.cd };
  }
}

// ---------- view ----------
function openBosses() { switchTool('timer'); }

function renderBosses(el) {
  const seg = (items, cur, on) => h('div', { class: 'seg' }, items.map(([v, label]) => h('button', { class: v === cur ? 'on' : '', onclick: () => on(v) }, label)));
  const search = h('input', { class: 'inp', placeholder: T.search, value: BT.q, spellcheck: false });
  search.addEventListener('input', () => { BT.q = search.value; drawBossList(); });
  const nick = h('input', { class: 'inp bt-nick', placeholder: T.bossNick, title: T.bossNickTip, value: BT.nick, maxLength: 24, spellcheck: false });
  nick.addEventListener('input', () => { BT.nick = nick.value.trim(); store.set('bossNick', BT.nick); });

  el.append(h('div', { class: 'bt-room' + (BT.room ? ' on' : '') },
    BT.room
      ? [h('span', { class: 'bt-room-l' }, iconEl('group'), T.bossGroup),
        h('button', { class: 'bt-code', title: T.bossCopy, onclick: copyCode }, BT.room, h('span', { class: 'bt-copy' }, '⧉')),
        nick, h('div', { class: 'spacer' }),
        h('button', { class: 'btn small', title: T.pbRefresh, onclick: () => loadRoom() }, '⟳'),
        h('button', { class: 'btn small ghost', onclick: leaveRoom }, T.bossLeave)]
      : [h('span', { class: 'bt-room-l' }, iconEl('lock'), T.bossPersonal), h('div', { class: 'spacer' }),
        sbConfigured() ? [h('button', { class: 'btn small primary', onclick: createRoom }, T.bossCreate),
          h('button', { class: 'btn small', onclick: joinRoom }, T.bossJoin)] : null]));

  el.append(h('div', { class: 'pb-bar' },
    seg([['fav', '★ ' + T.bossFav], ['boss', T.bossBosses], ['elite', T.bossElites], ['all', T.bossAll]], BT.filter,
      v => { BT.filter = v; store.set('bossFilter', v); renderCenter(); }),
    search,
    h('button', { class: 'btn bt-bell' + (BT.notify ? ' on' : ''), title: T.bossNotify,
      onclick: () => { BT.notify = !BT.notify; store.set('bossNotify', BT.notify); if (BT.notify) askNotify(); renderCenter(); } }, BT.notify ? '🔔' : '🔕'),
    h('button', { class: 'btn', title: T.bossTestTip, onclick: testAlert }, '▶ ' + T.bossTest),
    window.rqcApp && window.rqcApp.bossOverlay ? h('button', { class: 'btn bt-ov' + (BT.overlay ? ' on' : ''), title: T.bossOvTip, onclick: () => setOverlay(!BT.overlay) }, '◩ ' + T.bossOv) : null));
  // what the big numbers show, as other timers offer it: the countdown, the respawn time or the death time
  // and how the list is laid out in a wide window: cards side by side or one under another
  el.append(h('div', { class: 'bt-show' },
    h('div', { class: 'bt-view', title: T.bossViewTip },
      seg([['grid', '▦ ' + T.bossViewGrid], ['list', '☰ ' + T.bossViewList]], BT.view,
        v => { BT.view = v; store.set('bossView', v); renderCenter(); })),
    h('div', { title: T.bossShowTip },
      seg([['left', '⏱ ' + T.bossShowLeft], ['resp', '⟳ ' + T.bossShowResp], ['death', '☠ ' + T.bossShowDeath]], BT.show,
        v => { BT.show = v; store.set('bossShow', v); renderCenter(); }))));
  el.append(h('div', { class: 'bt-list ' + (BT.view === 'list' ? 'one' : 'grid'), id: 'bossList' }));
  el.append(h('div', { class: 'note bt-src' }, T.bossSource));
  drawBossList();
  if (BT.room && !BT.loaded) loadRoom();
}

function drawBossList() {
  const list = document.getElementById('bossList');
  if (!list) return;
  list.innerHTML = ''; BT.rows.clear();
  if (BT.room && BT.error) list.append(h('div', { class: 'warn pb-msg' }, BT.error));
  const now = Date.now();
  const items = BOSSES.filter(b => (BT.filter === 'all' || (BT.filter === 'fav' ? BT.fav.has(b.name) : (BT.filter === 'elite') === b.elite))
    && matches(BT.q, b.name, b.loc))
    .map(b => ({ b, st: bossState(b, now) }));
  const rank = { wait: 0, up: 1, none: 2 };
  items.sort((x, y) => rank[x.st.s] - rank[y.st.s]
    || (x.st.s === 'wait' ? x.st.spawn - y.st.spawn : x.st.s === 'up' ? y.st.spawn - x.st.spawn : 0)
    || x.b.level - y.b.level || x.b.name.localeCompare(y.b.name));
  if (!items.length) { list.append(h('div', { class: 'hint pb-msg' }, BT.filter === 'fav' && !BT.fav.size ? T.bossNoFav : T.bossEmpty)); return; }
  for (const { b, st } of items) list.append(bossRow(b, st));
}

// a click on the portrait or the name copies a line for the chat: «БУ: Катакомбы контрабандистов - 01:56:13»
// (the first letters of the name; the countdown, or the respawn time when the big numbers show it: the death time says nothing in a chat)
const bossShort = b => gameName(b.name).split(/[\s-]+/).filter(Boolean).map(w => w[0].toUpperCase()).join('');
function bossLine(b) {
  const now = Date.now(), st = bossState(b, now), head = `${bossShort(b)}: ${gameName(b.loc)}`;
  if (st.s === 'up') return `${head} - ${T.bossUp.toLowerCase()}`;
  if (st.s !== 'wait') return head;
  return `${head} - ${BT.show === 'resp' ? clockDay(st.spawn, now) : fmtLeft(st.left)}`;
}
function copyBoss(b) {
  const line = bossLine(b);
  navigator.clipboard?.writeText(line).then(() => toast(fmtT(T.bossCopiedLine, { t: line })), () => {});
}

function bossRow(b, st) {
  const fav = BT.fav.has(b.name);
  const big = h('span'), sub = h('div', { class: 'bt-sub' }), bar = h('i');
  const cdMark = st.s === 'wait' && st.cd > 1 ? h('span', { class: 'bt-cd', title: fmtT(T.bossCdTip, { t: clock(st.last) }) }, fmtT(T.bossCd, { n: st.cd })) : null;
  const row = h('div', { class: 'bt-row ' + st.s + (b.elite ? ' elite' : '') },
    h('div', { class: 'bt-pic bt-copy-me', title: T.bossCopyLine, onclick: () => copyBoss(b) }, b.img ? h('img', { src: `../data/bosses/${b.img}`, alt: '', draggable: 'false' }) : null),
    h('div', { class: 'bt-info' },
      h('div', { class: 'bt-name' },
        h('button', { class: 'bt-star' + (fav ? ' on' : ''), title: T.bossFavTip, onclick: () => {
          if (fav) BT.fav.delete(b.name); else BT.fav.add(b.name);
          store.set('bossFav', [...BT.fav]); drawBossList();
        } }, fav ? '★' : '☆'),
        h('span', { class: 'bt-copy-me', title: T.bossCopyLine, onclick: () => copyBoss(b) }, b.name)),
      h('div', { class: 'bt-meta', title: b.loc }, b.npc ? `${T.bossNpc} · ${b.loc}` : `${T.lvl} ${b.level} · ${b.elite ? T.bossElite : T.bossBoss} · ${b.loc}`),
      h('button', { class: 'bt-resp' + (BT.resp[b.key] ? ' custom' : ''), title: fmtT(T.bossResp, { d: fmtResp(respOf(b)) }), onclick: () => editResp(b) },
        '⟳ ', b.approx && !BT.resp[b.key] ? '≈ ' : '', fmtResp(respOf(b)), b.after ? ` · ${T.bossSpringMeta}` : '')),
    h('div', { class: 'bt-state' }, h('div', { class: 'bt-big' }, cdMark, big), sub),
    h('div', { class: 'bt-act' },
      h('button', { class: 'btn small primary bt-kill', title: b.after ? fmtT(T.bossSpringTip, { d: fmtResp(respOf(b)) }) : T.bossKilledTip,
        onclick: () => { askNotify(); setKill(b, Date.now()); } }, '☠ ' + (b.after ? afterName(b) : T.bossKilled)),
      h('button', { class: 'btn small', title: T.bossEdit, onclick: () => editKill(b) }, '✎'),
      st.k ? h('button', { class: 'btn small ghost', title: T.bossClear, onclick: () => setKill(b, null) }, '✕') : null),
    h('div', { class: 'bt-prog' }, bar));
  BT.rows.set(b.key, { b, s: st.s, cd: st.cd, big, sub, bar });
  paintRow(BT.rows.get(b.key), st, Date.now());
  return row;
}

function paintRow(r, st, now) {
  const by = st.k && BT.room && st.k.by ? ' · ' + fmtT(T.bossBy, { n: st.k.by, a: fmtAgo(now - st.k.t) }) : '';
  if (st.s === 'wait') {
    // the death time: the kill; on a later cooldown the timer counts from the last respawn (as if killed right then)
    const death = st.cd > 1 ? st.last : st.k.t;
    const parts = { left: fmtT(T.bossInT, { t: fmtLeft(st.left) }), resp: fmtT(T.bossRespT, { t: clockDay(st.spawn, now) }), death: fmtT(T.bossDeathT, { t: clockDay(death, now) }) };
    const show = BT.show in parts ? BT.show : 'left';
    r.big.textContent = show === 'left' ? fmtLeft(st.left) : show === 'resp' ? clockDay(st.spawn, now) : clockDay(death, now);
    r.big.title = show === 'resp' ? T.bossRespTip + ' · ' + clockDay(st.spawn, now) : show === 'death' ? (st.cd > 1 ? T.bossDeathAutoTip : T.bossDeathTip) + ' · ' + clockDay(death, now) : '';
    r.sub.textContent = ['death', 'resp', 'left'].filter(k => k !== show).map(k => parts[k]).join(' · ') + by;
    r.bar.style.width = (st.part * 100).toFixed(2) + '%';
  } else if (st.s === 'up') {
    r.big.textContent = T.bossUp; r.big.title = '';
    r.sub.textContent = fmtT(T.bossDeathT, { t: clockDay(st.k.t, now) }) + ' · ' + fmtT(T.bossUpSince, { t: clock(st.spawn), a: fmtAgo(now - st.spawn) }) + by;
    r.bar.style.width = '100%';
  } else {
    r.big.textContent = T.bossUnknown; r.big.title = '';
    r.sub.textContent = T.bossUnknownSub;
    r.bar.style.width = '0';
  }
}

// every second: countdowns, alerts; the group is re-read every 15 s on this tab, every minute otherwise
let bossPoll = 0;
setInterval(() => {
  // a slow site: app.js (where `tab` and the settings live) is not loaded yet — the next second will do
  if (typeof tab === 'undefined') return;
  const now = Date.now();
  checkAlerts(now);
  if (tab === 'bosses' && BT.rows.size) {
    let moved = false;
    for (const r of BT.rows.values()) {
      const st = bossState(r.b, now);
      if (st.s !== r.s || st.cd !== r.cd) { moved = true; break; } // a new cooldown: its place in the list changes too
      paintRow(r, st, now);
    }
    if (moved) drawBossList();
  }
  if (BT.room && ++bossPoll >= (tab === 'bosses' && !document.hidden ? 15 : 60)) { bossPoll = 0; loadRoom(); }
  titleTimer(now);
  pushOverlay(now);
}, 1000);
// settings: the next boss in the window / tab title ("Воко 3:12 · RQ Tools"), seen in the taskbar while playing
function titleTimer(now) {
  const base = T.title + (IS_TEST ? ' — ТЕСТ' : '');
  let next = null;
  if (SETTINGS.titleTimer) {
    for (const b of BOSSES) {
      if (BT.fav.size && !BT.fav.has(b.name)) continue;
      const st = bossState(b, now);
      if (st.s === 'wait' && (!next || st.spawn < next.st.spawn)) next = { b, st };
    }
  }
  const title = next ? `${gameName(next.b.name)} ${fmtLeft(next.st.left)} · ${base}` : base;
  if (document.title !== title) document.title = title;
}
// ---------- the overlay over the game (app only): the running timers, nearest first ----------
// The panel counts down by itself from the absolute respawn times, so this only sends again when something changes.
let ovSent = '';
function pushOverlay(now = Date.now()) {
  if (!window.rqcApp || !window.rqcApp.bossOverlay) return;
  let d = { on: false };
  if (BT.overlay) {
    const list = BOSSES.map(b => ({ b, st: bossState(b, now) })).filter(x => x.st.s !== 'none')
      .sort((x, y) => (x.st.s === 'up') - (y.st.s === 'up') || x.st.spawn - y.st.spawn)
      .slice(0, 40)
      .map(({ b, st }) => ({ key: b.key, name: gameName(b.name), loc: gameName(b.loc || ''), short: bossShort(b), img: b.img || '', elite: b.elite,
        fav: BT.fav.has(b.name), spawn: st.spawn, resp: respMs(b), cd: st.s === 'up' ? 1 : st.cd, up: st.s === 'up' }));
    d = { on: true, list, hasFav: BT.fav.size > 0, show: BT.show, locale: locale(), warnMs: Math.max(0, ...warnList()) * 60e3 || 5 * 60e3,
      t: { title: '☠ ' + T.bossOvTitle, openTip: T.bossOvOpen, up: T.bossUp, cd: T.bossCd, in: T.bossInT, empty: T.bossOvEmpty, emptyFav: T.bossOvEmptyFav,
        more: T.bossOvMore, favTip: T.bossOvFavTip, allTip: T.bossOvAllTip, lessTip: T.bossOvLess, moreTip: T.bossOvMoreTip, offTip: T.bossOvOff,
        copyTip: T.bossCopyLine, copied: T.bossOvCopied } };
  }
  const s = JSON.stringify(d);
  if (s === ovSent) return;
  ovSent = s;
  window.rqcApp.bossOverlay(d);
}
function setOverlay(on) {
  BT.overlay = on; store.set('bossOverlay', on);
  pushOverlay();
  if (tab === 'bosses') renderCenter();
}
if (window.rqcApp && window.rqcApp.onBossOverlayOff) window.rqcApp.onBossOverlayOff(() => { ovSent = ''; setOverlay(false); });

primeAlerts();
if (BT.room) loadRoom().then(primeAlerts);
// a click on a corner message brings the app forward on the timer
if (window.rqcApp && window.rqcApp.onOpenBosses) window.rqcApp.onOpenBosses(() => { if (tab !== 'bosses') openBosses(); });
