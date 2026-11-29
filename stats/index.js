// RQ Stats inside RQ Tools (installed app only): an overlay over the game with DPS, gold, exp, kills and loot.
// Data comes from the game's chat only: the screen (Windows OCR reads the «Stats» chat tab several times a second)
// and the chat history files (chatlogs\Stats (YYYY.MM).htm, written by the game later but exactly).
// It never touches the game. main.js turns it on / off from the «Статистика» tool page (app/stats-tool.js).
'use strict';
const { app, BrowserWindow, ipcMain, globalShortcut, screen, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const readline = require('readline');
const { ScreenTracker } = require('./src/screen-tracker');
const { LogWatcher, findChatlogsDir } = require('./src/log-watcher');
const { mergeSources, exactUntil } = require('./src/merge');
const { computeStats } = require('./src/stats');
const { parseChatLog } = require('./src/parser');
const { mobIcon, mobHp, itemIcon, fixScreenEvent, snapMob } = require('./icons');
const { parseTargetFrame, parseHp, hpRect, agrees } = require('./src/target-frame');
const { lev } = require('../card-match');
// a fight's mob: its picture and full HP, so the overlay shows the share of the HP you took off
// The wiki gives a mob's base HP; in group content it can have more (Мега Ирекс: 8.4 M on the wiki, 33.3 M in the game),
// so the player can type the game's number in the overlay: config.hpOverrides { normalized name: hp }
const hpKey = n => String(n || '').toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
const userHp = n => (config && config.hpOverrides && config.hpOverrides[hpKey(n)]) || null;
// the HP the target frame showed (config.hpSeen, the latest reading wins): a name read a little off still finds its mob
function seenHp(n) {
  const seen = (config && config.hpSeen) || {}, k = hpKey(n);
  if (seen[k]) return seen[k];
  let best = null;
  for (const key of Object.keys(seen)) {
    const score = 1 - lev(k.replace(/ /g, ''), key.replace(/ /g, '')) / Math.max(k.length, key.length);
    if (score >= 0.8 && (!best || score > best.score)) best = { score, hp: seen[key] };
  }
  return best ? best.hp : null;
}
// HP: from the game's target frame, else typed in the overlay, else the wiki's
const withMob = f => {
  const game = seenHp(f.name), own = userHp(f.name);
  return { ...f, icon: mobIcon(f.name), hp: game || own || mobHp(f.name), hpOwn: !game && !!own, hpGame: !!game };
};

const OVERLAY_W = 410;
const OVERLAY_H = 760; // the first height; then the panel tells its own (overlay:size)
let overlayH = OVERLAY_H;
const KEY_TOGGLE = 'Alt+Shift+S', KEY_CALIB = 'Alt+Shift+R';

// settings and the saved session: <RQ Tools data>\stats; the first time, taken over from the standalone RQ Stats
const dataDir = () => path.join(app.getPath('userData'), 'stats');
const configPath = () => path.join(dataDir(), 'config.json');
const sessionPath = () => path.join(dataDir(), 'session.json');
function takeOverStandalone() {
  if (fs.existsSync(configPath())) return;
  const old = path.join(app.getPath('appData'), 'rq-stats');
  try {
    fs.mkdirSync(dataDir(), { recursive: true });
    for (const f of ['config.json', 'session.json']) if (fs.existsSync(path.join(old, f))) fs.copyFileSync(path.join(old, f), path.join(dataDir(), f));
  } catch { /* nothing to take over */ }
}

let config = {};
function loadConfig() {
  try { config = JSON.parse(fs.readFileSync(configPath(), 'utf8')); } catch { config = {}; }
  config.tab = config.tab || 'Stats';
}
function saveConfig() {
  try { fs.mkdirSync(dataDir(), { recursive: true }); fs.writeFileSync(configPath(), JSON.stringify(config, null, 2)); } catch (err) { console.error('[stats] config save failed', err); }
}

// ---------- session: survives closing the overlay and the app; time while it was off is not counted ----------
// pauses: [{ from, to }] (to = null while paused): their time is not counted and nothing that happened then counts
let sessionStart = Date.now(), closedMs = 0, screenEvents = [], pauses = [], paused = false;
const pausedMs = now => pauses.reduce((sum, p) => sum + Math.max(0, Math.min(p.to ?? now, now) - p.from), 0);
const inPause = t => pauses.some(p => t >= p.from && t < (p.to ?? Infinity));
function loadSession() {
  try {
    const s = JSON.parse(fs.readFileSync(sessionPath(), 'utf8'));
    if (typeof s.start !== 'number' || !Array.isArray(s.screenEvents)) return;
    sessionStart = s.start;
    closedMs = (s.closedMs || 0) + Math.max(0, Date.now() - (s.lastSeen || Date.now()));
    screenEvents = s.screenEvents.filter(e => e && typeof e.time === 'number' && e.time >= sessionStart);
    pauses = Array.isArray(s.pauses) ? s.pauses.filter(p => p && typeof p.from === 'number') : [];
    paused = !!s.paused;
    // paused when closed: the closed time is already left out (closedMs), so the open pause restarts now
    const open = pauses.find(p => p.to == null);
    if (open) { open.to = Math.max(open.from, s.lastSeen || open.from); if (paused) pauses.push({ from: Date.now(), to: null }); }
  } catch { /* no saved session: a new one */ }
}
function saveSession() {
  const data = JSON.stringify({ version: 1, start: sessionStart, closedMs, lastSeen: Date.now(), screenEvents, pauses, paused });
  try {
    fs.mkdirSync(dataDir(), { recursive: true });
    fs.writeFileSync(sessionPath() + '.tmp', data);
    fs.renameSync(sessionPath() + '.tmp', sessionPath());
  } catch (err) { console.error('[stats] session save failed', err); }
}
function newSession() { sessionStart = Date.now(); closedMs = 0; screenEvents = []; pauses = []; paused = false; saveSession(); }
function setPaused(v) {
  if (v === paused) return;
  const now = Date.now();
  if (v) pauses.push({ from: now, to: null });
  else { const open = pauses.find(p => p.to == null); if (open) open.to = now; }
  paused = v;
  saveSession();
}

// ---------- saved sessions: the player names a session and keeps its results (stats\sessions.json) ----------
const savedPath = () => path.join(dataDir(), 'sessions.json');
function listSaved() { try { const a = JSON.parse(fs.readFileSync(savedPath(), 'utf8')); return Array.isArray(a) ? a : []; } catch { return []; } }
function writeSaved(list) {
  try { fs.mkdirSync(dataDir(), { recursive: true }); fs.writeFileSync(savedPath() + '.tmp', JSON.stringify(list)); fs.renameSync(savedPath() + '.tmp', savedPath()); }
  catch (err) { console.error('[stats] sessions save failed', err); }
}
function saveCurrent(name) {
  const entry = sessionEntry(current(), name);
  writeSaved([entry, ...listSaved()].slice(0, 300));
  return entry;
}
// what a saved session keeps (the overlay's numbers + the whole-session DPS chart)
function sessionEntry(s, name) {
  return {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: String(name || '').trim().slice(0, 80) || new Date().toLocaleString(), savedAt: Date.now(),
    start: s.start, durationMs: s.durationMs, gold: s.gold, exp: s.exp, totalKills: s.totalKills, totalItems: s.totalItems, cards: s.cards,
    dealt: s.dealt, recv: s.recv, heal: s.heal, hits: s.hits, misses: s.misses, avgDps: s.avgDps, peakDps: s.peakDps, maxHit: s.maxHit,
    level: s.level, levelsGained: s.levelsGained,
    timeline: { stepMs: s.timeline.stepMs, values: s.timeline.values.map(v => Math.round(v)) },
    mobs: s.mobs.map(m => ({ name: m.name, count: m.count, exp: m.exp, icon: m.icon })),
    items: s.items.map(i => ({ name: i.name, qty: i.qty, rarity: i.rarity, card: i.card, icon: i.icon })),
    // damage per mob and the share of its HP per fight; the most damage first
    targets: (s.targets || []).slice().sort((a, b) => b.dmg - a.dmg).slice(0, 30)
      .map(f => ({ name: f.name, fights: f.fights, kills: f.kills, dmg: f.dmg, lastDmg: f.lastDmg, hp: f.hp, icon: f.icon })),
  };
}
function deleteSaved(id) { writeSaved(listSaved().filter(e => e.id !== id)); }

// ---------- import: a chat history file from the game (exported or the monthly one) becomes saved sessions ----------
// Works with the overlay off. A long log is split where the chat was quiet for 30 min, so a monthly file gives one session per play.
const IMPORT_GAP_MS = 30 * 60_000;
const IMPORT_T = {
  uk: { title: 'Імпорт логу чату', file: 'Історія чату гри', name: 'Лог чату' },
  ru: { title: 'Импорт лога чата', file: 'История чата игры', name: 'Лог чата' },
  en: { title: 'Import a chat log', file: 'Game chat history', name: 'Chat log' },
};
function importFile(file) {
  const t = IMPORT_T[lang] || IMPORT_T.ru;
  const events = parseChatLog(fs.readFileSync(file, 'utf8'), path.basename(file))
    .filter(e => e.type !== 'other').sort((a, b) => a.time - b.time);
  const parts = [];
  for (const e of events) {
    const last = parts.length && parts[parts.length - 1];
    if (last && e.time - last[last.length - 1].time < IMPORT_GAP_MS) last.push(e); else parts.push([e]);
  }
  const p2 = n => String(n).padStart(2, '0');
  const hm = d => p2(d.getHours()) + ':' + p2(d.getMinutes());
  const entries = [];
  for (const part of parts) {
    // a few stray lines are not a play session
    if (part.length < 5 || !part.some(e => e.type === 'dmg' || e.type === 'kill' || e.type === 'item' || e.type === 'gold')) continue;
    const start = part[0].time, end = part[part.length - 1].time + 1000;
    const s = computeStats(part, start, end, end - start);
    for (const m of s.mobs) m.icon = mobIcon(m.name);
    for (const i of s.items) i.icon = itemIcon(i.name);
    s.fights = s.fights.map(withMob); s.targets = s.targets.map(withMob);
    const a = new Date(start), b = new Date(end);
    const name = `${t.name} ${p2(a.getDate())}.${p2(a.getMonth() + 1)} ${hm(a)}–${a.toDateString() === b.toDateString() ? '' : p2(b.getDate()) + '.' + p2(b.getMonth() + 1) + ' '}${hm(b)}`;
    entries.push({ ...sessionEntry(s, name), source: 'chat', file: path.basename(file), importKey: `${start}-${end}` });
  }
  return entries;
}
/** asks for chat history files (the game's chatlogs folder first) → { added, skipped, empty } */
async function importChat(parentWin) {
  state();
  const t = IMPORT_T[lang] || IMPORT_T.ru;
  const r = await dialog.showOpenDialog(parentWin, {
    title: t.title, defaultPath: findChatlogsDir() || undefined,
    filters: [{ name: t.file, extensions: ['htm', 'html'] }], properties: ['openFile', 'multiSelections'],
  });
  if (r.canceled || !r.filePaths.length) return { canceled: true };
  const list = listSaved();
  const have = new Set(list.map(e => e.importKey).filter(Boolean));
  let added = [], skipped = 0, empty = 0;
  for (const f of r.filePaths) {
    let entries = [];
    try { entries = importFile(f); } catch (err) { console.error('[stats] import failed', f, err); }
    if (!entries.length) { empty++; continue; }
    for (const e of entries) { if (have.has(e.importKey)) skipped++; else { have.add(e.importKey); added.push(e); } }
  }
  added.sort((a, b) => b.start - a.start);
  writeSaved([...added, ...list].slice(0, 300));
  return { added: added.length, skipped, empty, ids: added.map(e => e.id) };
}

let tracker = new ScreenTracker();
let files = { monthly: null, exported: null };
const status = { screen: 'starting', error: '', lastFrameAt: 0, lastEventAt: 0, chatlogsDir: '' };
let on = false, lang = 'ru', onChange = () => {};
let overlay = null, calib = null, ocr = null, ocrStopping = false, watcher = null, dragFrom = null, timers = [];
let tocr = {}, tocrStopping = false, calibKind = 'chat', lastFrames = {}, lastFrame = null, frameAt = 0;
let lastHit = null; // the latest target hit, from the chat on the screen: { name, at }

// ---------- screen reading ----------
function stopOcr() {
  if (!ocr) return;
  ocrStopping = true;
  try { ocr.kill(); } catch { /* already gone */ }
  ocr = null;
}
function startOcr() {
  stopOcr();
  const r = config.region;
  if (!r || r.w < 20 || r.h < 20) { status.screen = 'no-region'; return; }
  ocrStopping = false;
  status.screen = 'starting'; status.error = '';
  // inside the installed app the script is unpacked next to app.asar (package.json → build.asarUnpack)
  const script = path.join(__dirname, 'ocr', 'ocr-helper.ps1').replace('app.asar' + path.sep, 'app.asar.unpacked' + path.sep);
  const proc = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script,
    '-X', String(r.x), '-Y', String(r.y), '-W', String(r.w), '-H', String(r.h), '-IntervalMs', '250', '-ParentPid', String(process.pid)], { windowsHide: true });
  ocr = proc;
  readline.createInterface({ input: proc.stdout }).on('line', line => {
    let msg;
    try { msg = JSON.parse(line.replace(/^﻿/, '')); } catch { return; }
    if (msg.type === 'ready') status.screen = 'ok';
    if (msg.type === 'error') { status.screen = 'error'; status.error = msg.code || msg.message || ''; }
    if (msg.type === 'frame') {
      status.screen = 'ok'; status.lastFrameAt = Date.now();
      const evs = tracker.push(msg).map(fixScreenEvent).filter(Boolean); // OCR-garbled names fixed or left out
      for (const e of evs) if (e.type === 'dmg' && e.target) lastHit = { name: e.target, at: Date.now() };
      if (evs.length) { status.lastEventAt = Date.now(); screenEvents.push(...evs); pushSnapshot(); }
    }
  });
  proc.stderr.on('data', d => console.error('[stats ocr]', d.toString()));
  proc.on('exit', () => {
    if (ocr === proc) ocr = null;
    if (!ocrStopping && on) { status.screen = 'error'; setTimeout(() => { if (on && !ocr && !ocrStopping) startOcr(); }, 3000); }
  });
}

// ---------- the target frames: more readers over the game's target frames («Манекен 95066/1000000») ----------
// A mob's frame stands at the top center, a boss's / an elite's is the big one with the portrait: each has its own
// area (config.targetRegions { mob, boss }; config.targetRegion from before is the mob's) and its own reader.
const TARGET_KINDS = ['mob', 'boss'];
function targetRegions() {
  const r = { ...(config.targetRegions || {}) };
  if (!r.mob && config.targetRegion) r.mob = config.targetRegion;
  return r;
}
function stopTargetOcr() {
  tocrStopping = true;
  for (const k of Object.keys(tocr)) { try { tocr[k].kill(); } catch { /* already gone */ } }
  tocr = {};
}
function startTargetOcr() {
  stopTargetOcr();
  tocrStopping = false;
  const regs = targetRegions();
  for (const kind of TARGET_KINDS) if (regs[kind]) startTargetReader(kind, regs[kind]);
}
function startTargetReader(kind, r) {
  if (!r || r.w < 20 || r.h < 10) return;
  const script = path.join(__dirname, 'ocr', 'ocr-helper.ps1').replace('app.asar' + path.sep, 'app.asar.unpacked' + path.sep);
  const proc = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script,
    '-X', String(r.x), '-Y', String(r.y), '-W', String(r.w), '-H', String(r.h), '-IntervalMs', '400', '-Scale', '3', '-EmitImage', '-ParentPid', String(process.pid)], { windowsHide: true });
  tocr[kind] = proc;
  readline.createInterface({ input: proc.stdout }).on('line', line => {
    let msg;
    try { msg = JSON.parse(line.replace(/^\uFEFF/, '')); } catch { return; }
    if (msg.type === 'frame') readTargetFrame(kind, msg);
  });
  proc.stderr.on('data', d => console.error('[stats target ocr]', d.toString()));
  proc.on('exit', () => {
    if (tocr[kind] === proc) delete tocr[kind];
    if (!tocrStopping && on) setTimeout(() => { if (on && !tocr[kind] && !tocrStopping) startTargetReader(kind, targetRegions()[kind]); }, 3000);
  });
}
// The numbers: Tesseract with only digits and «/» (Windows OCR takes the thin «/» for «1»); the trade tool's language
// files (trade/assets/tessdata, unpacked next to app.asar in the installed app). One frame at a time: frames that come
// while one is read are skipped, the next one will do.
const unpacked = p => p.replace(/app\.asar([\\/])/, 'app.asar.unpacked$1');
let tess = null, tessBusy = false;
function hpReader() {
  if (!tess) {
    const T = require('tesseract.js');
    tess = T.createWorker('eng', 1, {
      langPath: unpacked(path.join(__dirname, '..', 'trade', 'assets', 'tessdata')), gzip: false, cacheMethod: 'none',
      workerPath: unpacked(require.resolve('tesseract.js/src/worker-script/node/index.js')),
    }).then(async w => { await w.setParameters({ tessedit_char_whitelist: '0123456789/', tessedit_pageseg_mode: '6' }); return w; });
    tess.catch(err => { console.error('[stats target ocr] tesseract', err); tess = null; });
  }
  return tess;
}
function stopHpReader() {
  const t = tess; tess = null;
  if (t) t.then(w => w.terminate()).catch(() => {});
}
async function readTargetFrame(kind, msg) {
  const t = parseTargetFrame(msg.lines);
  if (!t || tessBusy) return;
  let hp = null;
  // the helper's copies with dark text on light (for white numbers, then for dark ones): the first that reads as «n/n»
  // and agrees with Windows OCR's digits wins
  const imgs = [].concat(msg.img || []);
  if (imgs.length) {
    tessBusy = true;
    try {
      const w = await hpReader(), rect = hpRect(msg);
      for (const img of imgs) {
        const v = parseHp((await w.recognize(Buffer.from(img, 'base64'), rect ? { rectangle: rect } : {})).data.text);
        if (v && agrees(msg, v)) { hp = v; break; }
      }
    } catch { /* Windows OCR's numbers then */ }
    tessBusy = false;
  }
  if (!hp && t.max != null) hp = { cur: t.cur, max: t.max };
  if (hp) onTargetFrame(kind, { name: t.name, cur: hp.cur, max: hp.max });
}
// a max HP counts when the same one is read twice in a row (one misread digit would give another mob's HP)
function onTargetFrame(kind, t) {
  if (!t) return;
  // the frame shows the mob you are hitting: a name read a little off («Манекеус») takes the chat's («Манекен»)
  let name = snapMob(t.name);
  if (lastHit && Date.now() - lastHit.at < 15000) {
    const a = hpKey(name).replace(/ /g, ''), b = hpKey(lastHit.name).replace(/ /g, '');
    if (a && b && 1 - lev(a, b) / Math.max(a.length, b.length) >= 0.6) name = lastHit.name;
  }
  const prev = lastFrames[kind];
  const same = prev && prev.max === t.max && hpKey(prev.name) === hpKey(name);
  lastFrames[kind] = lastFrame = { name, cur: t.cur, max: t.max }; frameAt = Date.now();
  if (!same) return;
  config.hpSeen = config.hpSeen || {};
  const k = hpKey(name);
  if (config.hpSeen[k] === t.max) return;
  config.hpSeen[k] = t.max;
  const keys = Object.keys(config.hpSeen);
  if (keys.length > 400) delete config.hpSeen[keys[0]]; // the oldest go
  saveConfig(); pushSnapshot();
}

// ---------- chat history files ----------
function startWatcher() {
  const dir = config.chatlogsDir || findChatlogsDir();
  status.chatlogsDir = dir || '';
  if (!dir) return;
  watcher = new LogWatcher({ dir, tab: config.tab, since: sessionStart - 60_000 });
  watcher.on('update', s => { files = s; pushSnapshot(); });
  watcher.on('error', err => console.error('[stats logs]', err.message));
  watcher.start();
}

function current() {
  const now = Date.now();
  screenEvents = screenEvents.filter(e => e.time >= sessionStart);
  const events = mergeSources({ ...files, screen: screenEvents, start: sessionStart }).filter(e => !inPause(e.time));
  const s = computeStats(events, sessionStart, now, Math.max(0, now - sessionStart - closedMs - pausedMs(now)));
  // pictures (paths inside data/) for the lists
  for (const m of s.mobs) m.icon = mobIcon(m.name);
  for (const i of s.items) i.icon = itemIcon(i.name);
  s.fights = s.fights.map(withMob); s.targets = s.targets.map(withMob);
  return s;
}
function pushSnapshot() {
  if (!overlay || overlay.isDestroyed()) return;
  const now = Date.now();
  const snap = current();
  snap.paused = paused;
  const exact = exactUntil(files);
  snap.status = {
    screen: status.screen, error: status.error, reading: now - status.lastFrameAt < 5000, lastEventAt: status.lastEventAt,
    exactUntil: exact && exact >= sessionStart ? exact : null, chatlogsFound: !!status.chatlogsDir, tab: config.tab,
    targetRegion: Object.keys(targetRegions()).length > 0,
  };
  snap.frame = lastFrame && now - frameAt < 3000 ? lastFrame : null;
  overlay.webContents.send('snapshot', snap);
}

// ---------- windows ----------
function createOverlay() {
  const wa = screen.getPrimaryDisplay().workArea;
  const pos = config.overlayPos || { x: wa.x + wa.width - OVERLAY_W - 20, y: wa.y + 80 };
  overlay = new BrowserWindow({
    x: pos.x, y: pos.y, width: OVERLAY_W, height: overlayH,
    frame: false, transparent: true, resizable: false, maximizable: false, fullscreenable: false,
    skipTaskbar: true, alwaysOnTop: true, hasShadow: false, focusable: true, show: false, title: 'RQ Stats',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false },
  });
  overlay.setAlwaysOnTop(true, 'screen-saver');
  overlay.setIgnoreMouseEvents(true, { forward: true });
  overlay.loadFile(path.join(__dirname, 'overlay', 'index.html'), { query: { lang } });
  overlay.once('ready-to-show', () => { overlay.showInactive(); pushSnapshot(); });
  overlay.on('closed', () => { overlay = null; });
}
function openCalibration(kind) {
  if (!on) return;
  if (calib) { calib.focus(); return; }
  calibKind = TARGET_KINDS.includes(kind) ? kind : kind === 'target' ? 'mob' : 'chat';
  const d = screen.getPrimaryDisplay();
  calib = new BrowserWindow({
    x: d.bounds.x, y: d.bounds.y, width: d.bounds.width, height: d.bounds.height,
    frame: false, transparent: true, resizable: false, movable: false, skipTaskbar: true,
    alwaysOnTop: true, fullscreenable: false, hasShadow: false, show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false },
  });
  calib.setAlwaysOnTop(true, 'screen-saver');
  calib.loadFile(path.join(__dirname, 'overlay', 'calibrate.html'), { query: { lang } });
  calib.once('ready-to-show', () => {
    let current = null;
    const reg = calibKind === 'chat' ? config.region : targetRegions()[calibKind];
    if (reg) {
      const r = screen.screenToDipRect(null, { x: reg.x, y: reg.y, width: reg.w, height: reg.h });
      current = { x: r.x - d.bounds.x, y: r.y - d.bounds.y, w: r.width, h: r.height };
    }
    calib.webContents.send('calib:init', { current, kind: calibKind });
    calib.show(); calib.focus();
  });
  calib.on('closed', () => { calib = null; });
}
function toggleVisible() {
  if (!overlay) return;
  if (overlay.isVisible()) overlay.hide(); else overlay.showInactive();
}

// ---------- messages from the overlay pages ----------
ipcMain.on('overlay:interactive', (_e, v) => { if (overlay && !dragFrom) overlay.setIgnoreMouseEvents(!v, { forward: true }); });
ipcMain.on('overlay:drag-start', () => { if (!overlay) return; const [x, y] = overlay.getPosition(); dragFrom = { x, y }; });
ipcMain.on('overlay:drag', (_e, dx, dy) => {
  if (overlay && dragFrom) overlay.setBounds({ x: Math.round(dragFrom.x + dx), y: Math.round(dragFrom.y + dy), width: OVERLAY_W, height: overlayH });
});
// the panel's height changes with its blocks (the layout can be changed in the overlay)
ipcMain.on('overlay:size', (_e, h) => {
  if (!overlay || dragFrom) return;
  const max = screen.getDisplayMatching(overlay.getBounds()).workArea.height;
  const v = Math.max(120, Math.min(max, Math.round(Number(h) || OVERLAY_H)));
  if (v === overlayH) return;
  overlayH = v; overlay.setSize(OVERLAY_W, overlayH);
});
ipcMain.on('overlay:drag-end', () => {
  if (!overlay) return;
  dragFrom = null;
  const [x, y] = overlay.getPosition();
  config.overlayPos = { x, y }; saveConfig();
});
ipcMain.on('overlay:action', (_e, name) => {
  if (name === 'reset') { newSession(); pushSnapshot(); }
  else if (name === 'calibrate') openCalibration();
  else if (name === 'calibrate-target') openCalibration('mob');
  else if (name === 'calibrate-target-boss') openCalibration('boss');
  else if (name === 'pause') { setPaused(!paused); pushSnapshot(); onChange(); }
  else if (name === 'quit') { stop(); onChange(); } // the overlay's ✕: off, the tool page shows it
});
// the overlay's «save» with the name typed there
ipcMain.on('overlay:save', (_e, name) => { saveCurrent(name); onChange(); });
// the HP typed for a mob in the overlay; 0 / empty = back to the wiki's
ipcMain.on('overlay:hp', (_e, mob, hp) => {
  const k = hpKey(mob), v = Math.round(Number(hp) || 0);
  if (!k) return;
  config.hpOverrides = config.hpOverrides || {};
  if (v > 0 && v < 1e13) config.hpOverrides[k] = v; else delete config.hpOverrides[k];
  saveConfig(); pushSnapshot();
});
ipcMain.on('calib:done', (_e, r) => {
  const d = screen.getPrimaryDisplay();
  const phys = screen.dipToScreenRect(null, { x: d.bounds.x + r.x, y: d.bounds.y + r.y, width: r.w, height: r.h });
  const area = { x: phys.x, y: phys.y, w: phys.width, h: phys.height };
  if (TARGET_KINDS.includes(calibKind)) {
    config.targetRegions = { ...targetRegions(), [calibKind]: area }; delete config.targetRegion; saveConfig();
    if (calib) calib.close();
    startTargetOcr(); pushSnapshot();
    return;
  }
  config.region = area;
  tracker = new ScreenTracker();
  saveConfig();
  if (calib) calib.close();
  startOcr(); pushSnapshot();
});
ipcMain.on('calib:cancel', () => { if (calib) calib.close(); });

// ---------- on / off ----------
let loaded = false;
/** opts: { lang, onChange: called when the overlay changed something (✕, pause, save) } → state + { keys: whether the hotkeys could be taken } */
function start(opts = {}) {
  if (opts.lang) lang = opts.lang;
  if (opts.onChange) onChange = opts.onChange;
  if (on) { if (overlay) overlay.showInactive(); return state(); }
  on = true;
  if (!loaded) { takeOverStandalone(); loadConfig(); loadSession(); loaded = true; }
  else { loadSession(); } // counts the time it was off as «closed»
  tracker = new ScreenTracker(); files = { monthly: null, exported: null };
  createOverlay(); startWatcher(); startOcr(); startTargetOcr();
  timers = [setInterval(pushSnapshot, 1000), setInterval(saveSession, 5000)];
  let keys = true;
  try { keys = globalShortcut.register(KEY_TOGGLE, toggleVisible) && keys; } catch { keys = false; }
  try { keys = globalShortcut.register(KEY_CALIB, () => openCalibration()) && keys; } catch { keys = false; }
  if (!config.region) setTimeout(openCalibration, 800);
  return { ...state(), keys };
}
function stop() {
  if (!on) return;
  on = false;
  saveSession();
  for (const t of timers) clearInterval(t);
  timers = [];
  try { globalShortcut.unregister(KEY_TOGGLE); globalShortcut.unregister(KEY_CALIB); } catch { /* not ours */ }
  stopOcr(); stopTargetOcr(); stopHpReader();
  if (watcher) { watcher.stop(); watcher = null; }
  if (calib) calib.close();
  if (overlay) overlay.close();
}
function state() {
  if (!loaded) { takeOverStandalone(); loadConfig(); loadSession(); loaded = true; } // the page asks before it was ever on
  // sessions saved before the pictures were added get them now
  const sessions = listSaved();
  for (const e of sessions) {
    for (const m of e.mobs || []) if (!m.icon) m.icon = mobIcon(m.name);
    for (const i of e.items || []) if (!i.icon) i.icon = itemIcon(i.name);
  }
  return { on, paused, hasRegion: !!(config.region), chatlogs: status.chatlogsDir || '', sessions };
}
function setLang(l) { lang = l; }

module.exports = {
  start, stop, state, setLang, calibrate: () => openCalibration(), calibrateTarget: kind => openCalibration(kind === 'boss' ? 'boss' : 'mob'), show: () => overlay && overlay.showInactive(),
  newSession: () => { state(); newSession(); pushSnapshot(); },
  pause: v => { state(); setPaused(v); pushSnapshot(); },
  save: name => { state(); return saveCurrent(name); },
  remove: id => deleteSaved(id),
  importChat,
};
