// Class skills for «База» (Категория:Умения) → data/base-skills.js + icons in data/skills/.
// Facts of the {{Умение}} template (classes, level, cost, distance, cast, cooldown, weapon, ultimate). What a skill does is
// our own text from tools/skill-notes.mjs; the wiki's {{ОписанияУмений}} / {{ОписанияТалантов}} are only read to find
// which shared effects (TERMS) and other skills it names — none of the wiki's wording goes into the data.
// Usage: node tools/update-skills-wiki.mjs [--refresh] [--images]   (else source/wiki-skills.json)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { api, categoryPages, templateFields, clean, imageUrls, download } from './wiki-fetch.mjs';
import { TERMS, SKILLS } from './skill-notes.mjs';
import { TERMS_EN, SKILLS_EN } from './skill-notes-en.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cache = path.join(root, 'source', 'wiki-skills.json');
const IMG_DIR = path.join(root, 'data', 'skills');
const refresh = process.argv.includes('--refresh') || !fs.existsSync(cache);

// the effect text: «…<br/><span style="color:#f68d3a;">Щитоносец: </span> …» → lines of segments: "text" | ["fx"|"sk", "text"]
// (fx = a named effect, sk = another skill's name — the same marks the talent tooltips use)
const SK_COLORS = /^#(f4ed05|ffff00|ffd700)$/i;
function segments(wt) {
  const lines = [];
  for (const raw of String(wt).replace(/\r/g, '').split(/<br\s*\/?>|\n\n+/i)) {
    const line = [];
    let rest = raw.replace(/\n/g, ' ');
    const re = /<span[^>]*color:\s*([#\w]+)[^>]*>([\s\S]*?)<\/span>/i;
    for (let m; (m = rest.match(re));) {
      const before = clean(rest.slice(0, m.index));
      if (before) line.push(before);
      const txt = clean(m[2]).replace(/\s+/g, ' ').trim();
      if (txt) line.push([SK_COLORS.test(m[1]) ? 'sk' : 'fx', txt]);
      rest = rest.slice(m.index + m[0].length);
    }
    const tail = clean(rest);
    if (tail) line.push(tail);
    // spaces between the pieces: «Щитоносец:» + «Если …»
    const out = [];
    for (const s of line) {
      const v = typeof s === 'string' ? s.replace(/\s+/g, ' ') : s;
      if (out.length) { const prev = out[out.length - 1], pt = typeof prev === 'string' ? prev : prev[1], nt = typeof v === 'string' ? v : v[1];
        if (!/\s$/.test(pt) && !/^[\s,.;:!?)]/.test(nt)) out.push(' '); }
      out.push(typeof v === 'string' ? v : [v[0], v[1]]);
    }
    if (out.some(s => (typeof s === 'string' ? s.trim() : s[1]))) lines.push(out.map(s => (typeof s === 'string' ? s : s)).filter(s => s !== ''));
  }
  return lines;
}

async function expandMany(calls) {
  // one request for many template calls: the answers come back between separators
  const SEP = '\n@@@RQC@@@\n';
  const out = [];
  for (let i = 0; i < calls.length; i += 25) {
    const part = calls.slice(i, i + 25);
    const j = await api({ action: 'expandtemplates', prop: 'wikitext', text: part.join(SEP) });
    const got = String(j.expandtemplates?.wikitext ?? j.expandtemplates?.['*'] ?? '').split(SEP.trim());
    for (let k = 0; k < part.length; k++) out.push((got[k] || '').trim());
  }
  return out;
}

let raw;
if (refresh) {
  const pages = await categoryPages('Умения');
  const list = pages.map(p => ({ title: p.title, f: templateFields(p.text, 'Умение') })).filter(p => p.f);
  const cls = p => p.f['Класс'] || '';
  const fx = await expandMany(list.map(p => `{{ОписанияУмений|${p.title}|${cls(p)}}}`));
  const pas = await expandMany(list.map(p => (p.f['Ульта'] ? `{{ОписанияТалантов|${p.title}|${cls(p)}}}` : '')));
  raw = list.map((p, i) => ({ ...p, fx: fx[i], pas: pas[i] }));
  fs.writeFileSync(cache, JSON.stringify(raw));
} else raw = JSON.parse(fs.readFileSync(cache, 'utf8'));

const num = v => { const x = parseFloat(String(v || '').replace(',', '.')); return Number.isFinite(x) ? x : null; };
const ok = s => s && !/^(error|ошибка)$/i.test(s.trim()) && !/^\{\{/.test(s.trim());
const names = new Set(raw.map(p => p.title));
const termOf = t => t.replace(/["«»]/g, '').replace(/:\s*$/, '').replace(/\s*\([хx]\d+\)$/i, '').trim();
const quoted = lines => lines.flat().flatMap(t => [...t.matchAll(/«([^»]+)»/g)].map(m => m[1]));
const usedTerms = new Set(), noNotes = [];
// English lines (tools/skill-notes-en.mjs): only when every line of the Russian has one, else the page reads the Russian
function enOf(name, k, ru) {
  const en = (SKILLS_EN[name] || {})[k] || [];
  if (en.length === ru.length && en.every(Boolean)) return { en };
  console.warn(`skill-notes-en.mjs: «${name}» ${k} has ${en.length} English lines for ${ru.length} Russian`);
  return {};
}
const skills = raw.map(p => {
  const f = p.f, note = SKILLS[p.title] || {};
  const wiki = [...(ok(p.fx) ? segments(p.fx) : []), ...(ok(p.pas) ? segments(p.pas) : [])].flat().filter(Array.isArray);
  if (ok(p.fx) && !note.t) noNotes.push(p.title);
  const t = note.t || [], pp = note.p || [];
  const mine = quoted([...t, ...pp]);
  // shared effects the skill uses: the wiki's marks plus the ones our text names in «»
  const terms = [...new Set([...wiki.filter(sg => sg[0] === 'fx').map(sg => termOf(sg[1])), ...mine])]
    .filter(n => TERMS[n] && !(note.skip || []).includes(n) && !(n === p.title && !wiki.some(sg => sg[0] === 'fx' && termOf(sg[1]) === n)));
  terms.forEach(n => usedTerms.add(n));
  const refs = [...new Set([...wiki.filter(sg => sg[0] === 'sk').map(sg => sg[1].replace(/["«»]/g, '').trim()), ...mine])].filter(n => n !== p.title && names.has(n));
  const s = { name: p.title, cls: ['Класс', 'Класс2', 'Класс3'].map(k => f[k]).filter(c => c && c !== 'Все'), level: num(f['Уровень']), num: num(f['Номер']),
    cost: f['Расходует'] || null, cost2: f['Расходует2'] || null, dist: num(f['Дистанция']), cast: num(f['Время применения']), cd: num(f['Перезарядка']),
    weapon: [f['Оружие'], f['Оружие2']].filter(Boolean), ult: !!f['Ульта'], quest: f['Задание'] || null,
    notes: t.length ? { ru: t.map(l => l[0]), uk: t.map(l => l[1]), ...enOf(p.title, 't', t) } : null,
    pas: pp.length ? { ru: pp.map(l => l[0]), uk: pp.map(l => l[1]), ...enOf(p.title, 'p', pp) } : null,
    terms, refs };
  for (const k of Object.keys(s)) if (s[k] == null || s[k] === false || (Array.isArray(s[k]) && !s[k].length)) delete s[k];
  return s;
}).sort((a, b) => (a.cls?.[0] || '').localeCompare(b.cls?.[0] || '', 'ru') || (a.level ?? 0) - (b.level ?? 0) || a.name.localeCompare(b.name, 'ru'));
for (const n of Object.keys(SKILLS_EN)) if (!SKILLS[n]) console.warn('skill-notes-en.mjs names a skill skill-notes.mjs does not have:', n);
if (noNotes.length) console.warn('no notes in tools/skill-notes.mjs for:', noNotes.join(', '));
for (const n of Object.keys(SKILLS)) if (!names.has(n)) console.warn('skill-notes.mjs names a skill the wiki does not have:', n);

// icons: «Умение_<name>.png» («Печать: X» → «Умение_Печать_X.png»), numbered files in data/skills
const iconFile = n => 'Файл:Умение_' + (n.startsWith('Печать:') ? 'Печать_' + n.slice(8) : n) + '.png';
fs.mkdirSync(IMG_DIR, { recursive: true });
const known = fs.existsSync(path.join(root, 'source', 'wiki-skill-icons.json')) ? JSON.parse(fs.readFileSync(path.join(root, 'source', 'wiki-skill-icons.json'), 'utf8')) : {};
if (process.argv.includes('--images') || refresh) {
  const todo = skills.filter(s => !known[s.name]);
  const urls = todo.length ? await imageUrls(todo.map(s => iconFile(s.name))) : {};
  let n = Math.max(-1, ...Object.values(known).map(f => parseInt(f, 10))) + 1;
  for (const s of todo) {
    const url = urls[iconFile(s.name)] || urls[iconFile(s.name).replace(/_/g, ' ')];
    if (!url) continue;
    const file = n++ + '.png';
    fs.writeFileSync(path.join(IMG_DIR, file), await download(url));
    known[s.name] = file;
  }
  fs.writeFileSync(path.join(root, 'source', 'wiki-skill-icons.json'), JSON.stringify(known, null, 1));
}
for (const s of skills) if (known[s.name]) s.img = known[s.name];

const OUT = path.join(root, 'data', 'base-skills.js');
fs.writeFileSync(OUT, '// Generated by tools/update-skills-wiki.mjs — class skills: template facts and our own notes (tools/skill-notes.mjs), don\'t edit.\n'
  + '(function (d) { if (typeof module === \'object\' && module.exports) module.exports = d; else window.RQ_BASE_SKILLS = d; })('
  + JSON.stringify({ skills, terms: Object.fromEntries([...usedTerms].sort((a, b) => a.localeCompare(b, 'ru')).map(n => [n, TERMS_EN[n] ? { ...TERMS[n], en: TERMS_EN[n] } : TERMS[n]])) }) + ');\n');
console.log(`${skills.length} skills → data/base-skills.js (${(fs.statSync(OUT).size / 1024).toFixed(0)} KB); with notes: ${skills.filter(s => s.notes).length}; terms: ${usedTerms.size}; icons: ${skills.filter(s => s.img).length}`);
