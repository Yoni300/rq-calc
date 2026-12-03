// Performance check of the desktop app: starts the real main.js with a fresh profile and prints
//   • start: time to ready-to-show / DOMContentLoaded / load, CPU time of each script during the start;
//   • switching: how long each tool takes to open (render + layout), cold and warm;
//   • memory: working set of every Electron process, JS heap, DOM nodes;
//   • idle: CPU used by the app while nobody touches it.
// Run: npx electron test/perf.js [idle-seconds=15]   (RQC_PERF_OUT=<file.json> also saves the numbers)
const { app, BrowserWindow } = require('electron');
const path = require('path'), fs = require('fs'), os = require('os');

const IDLE_S = +process.argv.find(a => /^\d+$/.test(a)) || 15;
process.env.RQC_USERDATA = process.env.RQC_USERDATA || fs.mkdtempSync(path.join(os.tmpdir(), 'rqc-perf-'));
const T0 = Date.now();
const out = { startup: {}, scripts: [], functions: [], tools: {}, memory: {}, idle: {} };
const ms = v => Math.round(v);
const sleep = t => new Promise(r => setTimeout(r, t));

let main = null;
app.on('browser-window-created', (_e, w) => {
  if (main) return; // only the main window (alert / boss overlay windows come later)
  main = w;
  const dbg = w.webContents.debugger;
  dbg.attach('1.3');
  dbg.sendCommand('Profiler.enable');
  dbg.sendCommand('Profiler.setSamplingInterval', { interval: 200 });
  dbg.sendCommand('Profiler.start');
  w.once('ready-to-show', () => { out.startup.readyToShow = Date.now() - T0; });
  w.webContents.once('did-finish-load', () => run(w).catch(e => { console.error(e); app.exit(1); }));
});

async function run(w) {
  const wc = w.webContents, dbg = wc.debugger;
  out.startup.didFinishLoad = Date.now() - T0;
  const nav = await wc.executeJavaScript(`(() => { const n = performance.getEntriesByType('navigation')[0];
    return { domContentLoaded: n.domContentLoadedEventEnd, load: n.loadEventEnd, fcp: (performance.getEntriesByName('first-contentful-paint')[0] || {}).startTime || null }; })()`);
  Object.assign(out.startup, Object.fromEntries(Object.entries(nav).map(([k, v]) => [k, v == null ? v : ms(v)])));
  await sleep(1500); // what the page starts right after load (timers, first fetches)
  const { profile } = await dbg.sendCommand('Profiler.stop');
  summarizeProfile(profile);

  // tool switching: every tool twice (cold = first open, warm = second)
  const memNow = () => app.getAppMetrics().reduce((o, p) => { o[p.type] = (o[p.type] || 0) + Math.round(p.memory.workingSetSize / 1024); return o; }, {});
  out.memory.atStart = memNow();
  const tools = await wc.executeJavaScript(`TOOLS.filter(t => !(t.hidden && t.hidden())).map(t => t.id)`);
  for (const round of ['cold', 'warm']) {
    for (const id of [...tools.filter(t => t !== 'home'), 'home']) {
      const prof = process.env.RQC_PERF_TOOLS && round === 'cold';
      if (prof) { await dbg.sendCommand('Profiler.start'); }
      const t = await wc.executeJavaScript(`new Promise(res => { const t0 = performance.now();
        try { switchTool(${JSON.stringify(id)}); } catch (e) { return res({ err: String(e) }); }
        void document.body.offsetHeight; const t1 = performance.now();
        requestAnimationFrame(() => setTimeout(() => res({ sync: t1 - t0, frame: performance.now() - t0 }), 0)); })`);
      (out.tools[id] = out.tools[id] || {})[round] = t.err ? t.err : ms(t.frame);
      if (prof) { const { profile: tp } = await dbg.sendCommand('Profiler.stop'); console.log(`
--- ${id} (${t.frame | 0} ms) ---`); for (const [f, v] of topFunctions(tp, 8)) console.log(String(v).padStart(6), f); }
      await sleep(150);
      if (round === 'cold') { await sleep(600); out.tools[id].mem = memNow(); }
    }
  }

  // typical actions inside the tools: each is run 5 times, the median counts (render + layout + next frame)
  const typeIn = (sel, text) => `{ const i = document.querySelector(${JSON.stringify(sel)}); i.value = ${JSON.stringify(text)}; i.dispatchEvent(new Event('input')); }`;
  const ACTIONS = {
    'calc: change level': [`switchTool('calc'); tab = 'gear'; renderCenter();`, `changed(c => { c.level = c.level === 65 ? 64 : 65; });`],
    'calc: talents tab': [`switchTool('calc');`, `tab = tab === 'talents' ? 'gear' : 'talents'; renderCenter(); renderTop();`],
    'base: type search': [`switchTool('base');`, typeIn('.db-search', 'ар') + typeIn('.db-search', 'арк') + typeIn('.db-search', '')],
    'home: type search': [`switchTool('home');`, typeIn('#hmQ', 'во') + typeIn('#hmQ', 'вол') + typeIn('#hmQ', '')],
    'market: type search': [`switchTool('market');`, typeIn('.mk-search, input.inp', 'ко') + typeIn('.mk-search, input.inp', '')],
  };
  out.actions = {};
  for (const [name, [setup, act]] of Object.entries(ACTIONS)) {
    try { await wc.executeJavaScript(setup); } catch (e) { out.actions[name] = 'setup: ' + e.message; continue; }
    await sleep(300);
    const runs = [];
    for (let i = 0; i < 5; i++) {
      const t = await wc.executeJavaScript(`new Promise(res => { const t0 = performance.now();
        try { ${act} } catch (e) { return res({ err: String(e) }); }
        void document.body.offsetHeight;
        requestAnimationFrame(() => setTimeout(() => res({ frame: performance.now() - t0 }), 0)); })`);
      if (t.err) { runs.length = 0; out.actions[name] = t.err; break; }
      runs.push(t.frame); await sleep(100);
    }
    if (runs.length) out.actions[name] = ms(runs.sort((a, b) => a - b)[2]);
  }

  // memory after visiting everything, then idle CPU
  await wc.executeJavaScript(`switchTool('home')`);
  await sleep(1000);
  await dbg.sendCommand('Performance.enable');
  const pm = Object.fromEntries((await dbg.sendCommand('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
  out.memory.jsHeapMB = +(pm.JSHeapUsedSize / 1048576).toFixed(1);
  out.memory.domNodes = pm.Nodes;
  out.memory.processes = app.getAppMetrics().map(p => ({ type: p.type, MB: Math.round(p.memory.workingSetSize / 1024) }));
  out.memory.totalMB = out.memory.processes.reduce((s, p) => s + p.MB, 0);

  app.getAppMetrics(); // starts the CPU counters
  const before = await dbg.sendCommand('Performance.getMetrics');
  const cpuSamples = [];
  for (let i = 0; i < IDLE_S; i++) { await sleep(1000); cpuSamples.push(app.getAppMetrics().reduce((s, p) => s + p.cpu.percentCPUUsage, 0)); }
  const after = await dbg.sendCommand('Performance.getMetrics');
  const val = (m, n) => (m.metrics.find(x => x.name === n) || {}).value || 0;
  out.idle.seconds = IDLE_S;
  out.idle.avgCpuPercent = +(cpuSamples.reduce((a, b) => a + b, 0) / cpuSamples.length).toFixed(2);
  out.idle.pageTaskMsPerSec = +((val(after, 'TaskDuration') - val(before, 'TaskDuration')) * 1000 / IDLE_S).toFixed(1);
  out.idle.layoutsPerSec = +((val(after, 'LayoutCount') - val(before, 'LayoutCount')) / IDLE_S).toFixed(2);
  out.idle.styleRecalcsPerSec = +((val(after, 'RecalcStyleCount') - val(before, 'RecalcStyleCount')) / IDLE_S).toFixed(2);

  report();
  if (process.env.RQC_PERF_OUT) fs.writeFileSync(process.env.RQC_PERF_OUT, JSON.stringify(out, null, 2));
  app.exit(0);
}

// RQC_PERF_TOOLS=1: the hottest functions while each tool opens
function topFunctions(p, n) {
  const byId = new Map(p.nodes.map(x => [x.id, x])), self = new Map();
  for (let i = 0; i < p.samples.length; i++) self.set(p.samples[i], (self.get(p.samples[i]) || 0) + (p.timeDeltas[i + 1] || 0) / 1000);
  const fns = new Map();
  for (const [id, t] of self) {
    const cf = byId.get(id).callFrame;
    const k = cf.url ? `${cf.functionName || '(top level)'}  ${cf.url.replace(/^.*\/(app|data|src)\//, '$1/')}:${cf.lineNumber + 1}` : `(${cf.functionName || 'native'})`;
    if (k !== '((idle))') fns.set(k, (fns.get(k) || 0) + t);
  }
  return [...fns].sort((a, b) => b[1] - a[1]).slice(0, n).map(([f, t]) => [f, ms(t)]);
}

// self CPU time per script file and per function, from the start-up CPU profile
function summarizeProfile(p) {
  const byId = new Map(p.nodes.map(n => [n.id, n]));
  const self = new Map();
  for (let i = 0; i < p.samples.length; i++) self.set(p.samples[i], (self.get(p.samples[i]) || 0) + (p.timeDeltas[i + 1] || 0) / 1000);
  const files = new Map(), fns = new Map();
  for (const [id, t] of self) {
    const n = byId.get(id), cf = n.callFrame;
    const file = cf.url ? cf.url.replace(/^.*\/(app|data|src)\//, '$1/') : `(${cf.functionName || 'native'})`;
    files.set(file, (files.get(file) || 0) + t);
    if (cf.url) { const k = `${cf.functionName || '(top level)'}  ${file}:${cf.lineNumber + 1}`; fns.set(k, (fns.get(k) || 0) + t); }
  }
  out.scripts = [...files].sort((a, b) => b[1] - a[1]).slice(0, 20).map(([f, t]) => [f, ms(t)]);
  out.functions = [...fns].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([f, t]) => [f, ms(t)]);
  out.startup.profiledCpuMs = ms([...self.values()].reduce((a, b) => a + b, 0));
}

function report() {
  const s = out.startup;
  console.log('\n=== START ===');
  console.log(`ready-to-show ${s.readyToShow} ms, did-finish-load ${s.didFinishLoad} ms (from process start)`);
  console.log(`page: DOMContentLoaded ${s.domContentLoaded} ms, load ${s.load} ms, first paint ${s.fcp} ms; CPU in the first ${s.profiledCpuMs} ms profiled`);
  console.log('\n--- CPU by script (self ms) ---');
  for (const [f, t] of out.scripts) console.log(String(t).padStart(6), f);
  console.log('\n--- hottest functions (self ms) ---');
  for (const [f, t] of out.functions) console.log(String(t).padStart(6), f);
  console.log('\n=== TOOL SWITCH (ms, cold / warm) ===');
  const memStr = m => Object.entries(m).map(([k, v]) => k + ' ' + v).join(', ');
  for (const [id, t] of Object.entries(out.tools)) console.log(id.padEnd(10), String(t.cold).padStart(6), String(t.warm).padStart(6), '   MB after:', memStr(t.mem));
  console.log('\n=== ACTIONS (ms, median of 5) ===');
  for (const [n, t] of Object.entries(out.actions)) console.log(n.padEnd(22), String(t).padStart(6));
  console.log('\n=== MEMORY ===');
  console.log('at start:', memStr(out.memory.atStart));
  console.log(`total ${out.memory.totalMB} MB, JS heap ${out.memory.jsHeapMB} MB, DOM nodes ${out.memory.domNodes}`);
  for (const p of out.memory.processes) console.log('  ', p.type.padEnd(10), p.MB, 'MB');
  console.log('\n=== IDLE ===');
  console.log(`${out.idle.seconds} s: CPU ${out.idle.avgCpuPercent}% avg, page work ${out.idle.pageTaskMsPerSec} ms/s, layouts ${out.idle.layoutsPerSec}/s, style recalcs ${out.idle.styleRecalcsPerSec}/s`);
}

require(path.join(__dirname, '..', 'main.js'));
