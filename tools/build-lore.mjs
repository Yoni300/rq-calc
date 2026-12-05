// «Лор Royal Quest» on rqcalc.com: /lore/ (Russian) and /lore/uk/ (Ukrainian), from web/lore/lore.<lang>.md.
// Called by tools/build-landing.mjs. The texts are our own retelling of the game's quests and item descriptions
// (collected from royalquest.info), with short quotes only.
import fs from 'node:fs';
import path from 'node:path';

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const inline = s => esc(s)
  .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  .replace(/\*(.+?)\*/g, '<em>$1</em>');

const IDS = ['myth', 'ancient', 'desert', 'dark', 'alchemists', 'liberation', 'elenia', 'hero', 'mysteries'];

// a small Markdown reader for our own file: ## sections, ### headings, paragraphs, nested - / 1. lists, ** and *
function parse(md) {
  const sections = [];
  let lede = '', sources = '', cur = null, para = [], list = null;
  const flushPara = () => {
    if (!para.length) return;
    const t = para.join(' ');
    para = [];
    if (!cur) lede = inline(t.replace(/^\*|\*$/g, ''));
    else if (/^\*(Источники|Джерела)/.test(t)) sources = inline(t.replace(/^\*|\*$/g, ''));
    else cur.html += `<p>${inline(t)}</p>\n`;
  };
  const renderList = l => `<${l.type}>${l.items.map(i => `<li>${inline(i.text)}${i.kids.map(renderList).join('')}</li>`).join('')}</${l.type}>`;
  const flushList = () => { if (list) { cur.html += renderList(list.root) + '\n'; list = null; } };
  for (const line of md.replace(/\r/g, '').split('\n')) {
    const m = line.match(/^(\s*)(-|\d+\.)\s+(.*)$/);
    if (m && cur) {
      flushPara();
      const ind = m[1].length, type = m[2] === '-' ? 'ul' : 'ol', item = { text: m[3], kids: [] };
      if (!list) { const root = { type, items: [], indent: ind }; list = { root, stack: [root] }; }
      const st = list.stack;
      while (st.length > 1 && st[st.length - 1].indent > ind) st.pop();
      let top = st[st.length - 1];
      if (ind > top.indent) {
        const nl = { type, items: [], indent: ind };
        top.items[top.items.length - 1].kids.push(nl);
        st.push(nl);
        top = nl;
      }
      top.items.push(item);
      continue;
    }
    if (!line.trim() || line.trim() === '---') { flushPara(); flushList(); continue; }
    if (line.startsWith('# ')) continue;
    if (line.startsWith('## ')) {
      flushPara(); flushList();
      cur = { id: IDS[sections.length] || 's' + sections.length, title: line.slice(3).replace(/^\d+\.\s*/, ''), html: '' };
      sections.push(cur);
      continue;
    }
    if (line.startsWith('### ')) {
      flushPara(); flushList();
      cur.html += `<h3>${inline(line.slice(4).replace(/^\d+\.\d+\.\s*/, ''))}</h3>\n`;
      continue;
    }
    flushList();
    para.push(line.trim());
  }
  flushPara(); flushList();
  return { lede, sources, sections };
}

// the picture: islands lifted by violet elenium under Aura's golden sun, Morra's crimson moon beside it
function scene(alt) {
  let rays = '';
  for (let i = 0; i < 36; i++) {
    const a = i * Math.PI / 18, r1 = 112, r2 = i % 2 ? 190 : 250;
    rays += `<line x1="${(880 + r1 * Math.cos(a)).toFixed(1)}" y1="${(150 + r1 * Math.sin(a)).toFixed(1)}" x2="${(880 + r2 * Math.cos(a)).toFixed(1)}" y2="${(150 + r2 * Math.sin(a)).toFixed(1)}"/>`;
  }
  let seed = 7;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const ridge = (y, amp, step) => {
    let d = `M0 420 L0 ${y}`;
    for (let x = 0; x <= 1200; x += step) d += ` L${x} ${(y - rnd() * amp).toFixed(0)}`;
    return d + ' L1200 420 Z';
  };
  return `<svg viewBox="0 0 1200 420" preserveAspectRatio="xMidYMax slice" role="img" aria-label="${esc(alt)}">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b0a08"/><stop offset=".55" stop-color="#2a1d09"/><stop offset="1" stop-color="#5a3c10"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#a274ff" stop-opacity=".75"/><stop offset="1" stop-color="#a274ff" stop-opacity="0"/></radialGradient>
<radialGradient id="halo"><stop offset=".45" stop-color="#e6b85c" stop-opacity=".35"/><stop offset="1" stop-color="#e6b85c" stop-opacity="0"/></radialGradient>
<symbol id="isl" viewBox="0 0 240 230" overflow="visible">
<circle cx="120" cy="196" r="58" fill="url(#glow)"/>
<path d="M8 40 Q120 18 232 40 L196 92 L150 160 L120 196 L98 150 L52 96 Z" fill="#3b2a14"/>
<path d="M120 40 L232 40 L196 92 L150 160 L120 196 Z" fill="#1f160a"/>
<path d="M8 40 Q120 18 232 40 Q120 56 8 40 Z" fill="#55601c"/>
<path d="M8 40 Q120 56 232 40" fill="none" stroke="#ffe2a0" stroke-width="2.5" opacity=".8"/>
<path d="M112 178 L120 150 L130 178 L120 214 Z" fill="#a274ff"/>
<path d="M120 150 L130 178 L120 214 Z" fill="#6b3fd0"/>
</symbol>
</defs>
<rect width="1200" height="420" fill="url(#sky)"/>
<circle cx="880" cy="150" r="260" fill="url(#halo)"/>
<g stroke="#e6b85c" stroke-width="3" opacity=".5">${rays}</g>
<circle cx="880" cy="150" r="96" fill="#f2c771"/>
<circle cx="880" cy="150" r="96" fill="none" stroke="#ffe2a0" stroke-width="2"/>
<circle cx="1040" cy="78" r="24" fill="#c0283f"/>
<circle cx="1050" cy="72" r="21" fill="#0b0a08" opacity=".55"/>
<path d="${ridge(330, 70, 60)}" fill="#3a2a10"/>
<path d="${ridge(360, 50, 40)}" fill="#24190b"/>
<path d="${ridge(392, 26, 30)}" fill="#0b0a08"/>
<g transform="translate(0 60)"><g class="float"><use href="#isl" x="160" y="70" width="240" height="230"/>
<g fill="#1f160a"><rect x="232" y="44" width="26" height="54"/><rect x="266" y="28" width="34" height="70"/><rect x="308" y="52" width="22" height="46"/></g>
<g fill="#c0283f"><path d="M228 46 L245 18 L262 46Z"/><path d="M262 30 L283 -6 L304 30Z"/><path d="M304 54 L319 30 L334 54Z"/></g>
<path d="M283 -6 L283 -28 L300 -22 L283 -16" fill="#f2c771" stroke="#1f160a" stroke-width="2"/>
<rect x="276" y="70" width="12" height="28" rx="6" fill="#f2c771"/></g></g>
<g class="float f2"><use href="#isl" x="560" y="170" width="150" height="144"/></g>
<g class="float f3"><use href="#isl" x="1010" y="200" width="110" height="105"/></g>
<g class="float f2"><use href="#isl" x="40" y="250" width="80" height="76"/></g>
<g fill="#e6b85c" opacity=".12"><ellipse cx="470" cy="120" rx="80" ry="16"/><ellipse cx="510" cy="108" rx="44" ry="14"/><ellipse cx="760" cy="300" rx="110" ry="14"/><ellipse cx="1130" cy="190" rx="60" ry="10"/></g>
</svg>`;
}

const T = {
  ru: {
    path: '/lore/', html: 'ru', locale: 'ru_RU', other: 'uk', otherLabel: 'Українською',
    title: 'Лор Royal Quest — история мира Ауры',
    desc: 'Лор Royal Quest по хронологии: боги Аура и Морра, эльфы, Трёхсторонняя война и Великий Исход, Золотая Империя и Геометры, Чёрные Алхимики и гомункулы, народы Элении и все большие сюжетные истории — по текстам самой игры.',
    h1: 'Лор Royal Quest', tag: 'Неофициальный фанатский пересказ мира Ауры',
    alt: 'Летающие острова, поднятые элениумом, под солнцем Ауры',
    chron: 'Хроника эпох', note: 'Порядок относительный: точных дат игра не даёт. Что было раньше — эльфы или Золотая Империя — и место Тёмных веков в этом ряду — наше предположение. Приключения героя выстроены по уровням заданий.',
    now: 'Каким королевство встречает героя — в разделе <a href="#elenia">«Эления сегодня»</a>.',
    eras: [
      ['Боги', 'Аура создаёт мир и избирает людей своими любимцами. Её сестру Морру заточают в Мире Иллюзий.', 'myth'],
      ['Эльфы', 'Ларф и шахты с орками-рабами. Восстание Хабула, Трёхсторонняя война и Исход в Город Снов.', 'ancient'],
      ['Золотая Империя', 'Фараоны пустыни, жрецы Анубиса. Ашкалоты на грани истребления.', 'desert'],
      ['Геометры', 'Прилетают со звезды и возводят Пирамиду. Война с ними губит Империю.', 'desert'],
      ['Тёмные века', 'Лорд Пустоты шлёт личей Н\'Галу, на востоке встаёт Периметр, на Алатику падает звезда.', 'dark'],
      ['Чёрные Алхимики', 'Несколько лет назад: «друзья» с Терры, их Чёрные Башни и правда, открытая Акве во сне.', 'alchemists'],
      ['Освобождение', 'Техномаги ломают ход войны. Гомункулы уходят, забрав элениум и похищенные души.', 'liberation'],
      ['Путь героя', 'Наше время: от лагеря новобранцев до Плато вечных льдов, по уровням заданий.', 'hero'],
    ],
    nav: 'Разделы', foot: 'RQ Tools — бесплатный фанатский проект для игроков Royal Quest. Не связан с разработчиками игры. Связь: Discord <b>ondirty</b>.',
    base: 'Задания, НПС, монстры и предметы из этого текста — в <a href="/#base">Базе RQ Tools</a>.',
  },
  uk: {
    path: '/lore/uk/', html: 'uk', locale: 'uk_UA', other: 'ru', otherLabel: 'По-русски',
    title: 'Лор Royal Quest — історія світу Аури',
    desc: 'Лор Royal Quest за хронологією: богині Аура й Морра, ельфи, Трибічна війна й Великий Вихід, Золота Імперія й Геометри, Чорні Алхіміки й гомункули, народи Еленії та всі великі сюжетні історії — за текстами самої гри.',
    h1: 'Лор Royal Quest', tag: 'Неофіційний фанатський переказ світу Аури',
    alt: 'Летючі острови, підняті елениумом, під сонцем Аури',
    chron: 'Хроніка епох', note: 'Порядок відносний: точних дат гра не дає. Що було раніше — ельфи чи Золота Імперія — і місце Темних століть у цьому ряду — наше припущення. Пригоди героя впорядковано за рівнями завдань.',
    now: 'Яким королівство зустрічає героя — у розділі <a href="#elenia">«Еленія сьогодні»</a>.',
    eras: [
      ['Боги', 'Аура створює світ і обирає людей своїми улюбленцями. Її сестру Морру ув\'язнюють у Світі Ілюзій.', 'myth'],
      ['Ельфи', 'Ларф і шахти з орками-рабами. Повстання Хабула, Трибічна війна й Вихід до Міста Снів.', 'ancient'],
      ['Золота Імперія', 'Фараони пустелі, жерці Анубіса. Ашкалоти на межі винищення.', 'desert'],
      ['Геометри', 'Прилітають із зірки й зводять Піраміду. Війна з ними губить Імперію.', 'desert'],
      ['Темні століття', 'Лорд Порожнечі шле личів Н\'Галу, на сході постає Периметр, на Алатику падає зірка.', 'dark'],
      ['Чорні Алхіміки', 'Кілька років тому: «друзі» з Терри, їхні Чорні Башти й правда, відкрита Акві уві сні.', 'alchemists'],
      ['Звільнення', 'Техномаги ламають хід війни. Гомункули йдуть, забравши елениум і викрадені душі.', 'liberation'],
      ['Шлях героя', 'Наш час: від табору новобранців до Плато вічних льодів, за рівнями завдань.', 'hero'],
    ],
    nav: 'Розділи', foot: 'RQ Tools — безкоштовний фанатський проєкт для гравців Royal Quest. Не пов\'язаний із розробниками гри. Зв\'язок: Discord <b>ondirty</b>.',
    base: 'Завдання, НПС, монстри й предмети з цього тексту — у <a href="/#base">Базі RQ Tools</a>.',
  },
};

const CSS = `
.lore-top{padding-top:40px;padding-bottom:22px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.05fr);gap:16px 48px;align-items:end}
.lore-top h1{font-size:clamp(40px,6.4vw,68px);line-height:1.04;margin:0}
.lore-top .lead{font-size:16px;margin:0 0 12px;max-width:62ch}
.lore-top .meta{display:flex;flex-wrap:wrap;gap:8px 18px;align-items:center;font-size:14px;color:var(--muted)}
.lore-top .meta a{white-space:nowrap}
.scene{position:relative;height:clamp(220px,32vw,400px);border-top:1px solid var(--line);border-bottom:1px solid var(--line-2);background:#2a1d09}
.scene svg{position:absolute;inset:0;width:100%;height:100%;display:block}
.float{animation:bob 7s ease-in-out infinite}
.f2{animation-duration:9s;animation-delay:-3s}
.f3{animation-duration:11s;animation-delay:-5s}
@keyframes bob{50%{transform:translateY(-8px)}}
@media (prefers-reduced-motion:reduce){.float{animation:none}}
.secnav{display:flex;gap:4px 22px;overflow-x:auto;white-space:nowrap;padding:12px 16px;max-width:1080px;margin:0 auto;font-size:15px;scrollbar-width:thin}
.secnav a{flex:none;color:var(--muted);text-decoration:none;padding:8px 0;border-bottom:2px solid transparent}
.secnav a:hover,.secnav a:focus-visible{color:var(--gold-hi);border-color:var(--gold);outline:none}
.chron h2{margin-top:28px;margin-bottom:6px}
.chron .note{margin:0 0 22px;color:var(--muted);font-size:14px}
.eras{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));row-gap:28px}
.eras li{padding-right:16px}
.eras a{display:block;text-decoration:none;color:inherit}
.eras i{display:block;height:12px;margin-bottom:14px;border-radius:2px}
.eras b{display:block;font:400 21px/1.15 var(--f-display);color:var(--gold-hi);margin-bottom:6px}
.eras span{display:block;font-size:14px;line-height:1.5;color:var(--muted)}
.eras a:hover b,.eras a:focus-visible b{color:var(--gold)}
.eras li:nth-child(1) i{background:#d8c8a0}.eras li:nth-child(2) i{background:#9a6cf0}.eras li:nth-child(3) i{background:#e6b85c}.eras li:nth-child(4) i{background:#4d93b5}.eras li:nth-child(5) i{background:#77726a}.eras li:nth-child(6) i{background:#c0283f}.eras li:nth-child(7) i{background:#8f9a5c}.eras li:nth-child(8) i{background:#f2c771}
.chron .now{margin:22px 0 0;font-size:15px}
.read{max-width:740px;margin:0 auto}
.read section{padding-top:8px}
.read h2{font-size:clamp(28px,4vw,38px);margin:48px 0 16px;padding-bottom:10px;border-bottom:1px solid var(--line-2)}
.read h3{font-size:22px;margin:32px 0 10px}
.read p,.read li{font-size:17px;line-height:1.7}
.read p{margin:0 0 14px}
.read ul,.read ol{margin:0 0 16px;padding-left:1.3em}
.read li{margin:4px 0}
.read li>ul,.read li>ol{margin:4px 0 6px}
.read ol>li::marker{font-family:var(--f-display);color:var(--gold)}
.read ul>li::marker{color:var(--gold-2)}
.read strong{color:var(--gold-hi);font-weight:600}
.myst{margin-top:56px;background:#3a0b14;border-top:1px solid #7d1a2b;border-bottom:1px solid #7d1a2b;padding:8px 0 36px}
.myst h2{color:#ffd0d8;border-color:rgba(255,208,216,.25)}
.myst ul{list-style:none;padding:0;display:grid;gap:12px}
.myst li{position:relative;padding-left:30px;color:#f6e3e6}
.myst li::before{content:"?";position:absolute;left:0;top:-3px;font:400 24px var(--f-display);color:#ff9fb0}
.lore-foot{max-width:740px;margin:0 auto;color:var(--muted);font-size:14px}
@media (max-width:1000px){.eras{grid-template-columns:repeat(2,minmax(0,1fr));row-gap:24px}}
@media (max-width:760px){.lore-top{grid-template-columns:minmax(0,1fr);padding-top:28px}}
@media (max-width:600px){.eras{grid-template-columns:minmax(0,1fr);row-gap:16px}.eras a{display:grid;grid-template-columns:8px minmax(0,1fr);gap:14px}.eras i{height:auto;margin:0}.read p,.read li{font-size:16px}}
`;

function page(lang, md, ctx) {
  const t = T[lang], o = T[t.other];
  const { lede, sources, sections } = parse(md);
  const url = ctx.SITE + t.path;
  const main = sections.filter(s => s.id !== 'mysteries');
  const myst = sections.find(s => s.id === 'mysteries');
  const ld = { '@context': 'https://schema.org', '@type': 'Article', headline: t.title, description: t.desc, inLanguage: lang, url, author: { '@type': 'Organization', name: 'RQ Tools', url: ctx.SITE + '/' }, about: { '@type': 'VideoGame', name: 'Royal Quest' } };
  return `<!doctype html>
<html lang="${t.html}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(t.title)} | RQ Tools</title>
  <meta name="description" content="${esc(t.desc)}">
  <link rel="canonical" href="${url}">
  <link rel="alternate" hreflang="${lang}" href="${url}">
  <link rel="alternate" hreflang="${t.other}" href="${ctx.SITE + o.path}">
  <link rel="alternate" hreflang="x-default" href="${ctx.SITE + T.ru.path}">
  <link rel="icon" type="image/png" href="/app/favicon.png">
  <link rel="apple-touch-icon" href="/app/apple-touch-icon.png">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="RQ Tools">
  <meta property="og:locale" content="${t.locale}">
  <meta property="og:title" content="${esc(t.title)}">
  <meta property="og:description" content="${esc(t.desc)}">
  <meta property="og:url" content="${url}">
  <meta name="twitter:card" content="summary">
  <meta name="theme-color" content="#0b0a08">
  <link rel="stylesheet" href="/landing/landing.css">
  <style>${CSS}</style>
  <script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body>
  <header class="top"><div class="wrap">
    <a class="brand" href="/"><span class="logo">◆</span> RQ Tools</a>
    <nav>${ctx.nav('lore')}</nav>
  </div></header>
  <div class="wrap lore-top">
    <h1>${esc(t.h1)}</h1>
    <div>
      <p class="lead">${lede}</p>
      <div class="meta"><span>${esc(t.tag)}</span><a href="${o.path}" hreflang="${t.other}" lang="${t.other}">${esc(t.otherLabel)}</a></div>
    </div>
  </div>
  <div class="scene">${scene(t.alt)}</div>
  <nav class="secnav" aria-label="${esc(t.nav)}">${sections.map(s => `<a href="#${s.id}">${esc(s.title)}</a>`).join('')}</nav>
  <main>
    <section class="wrap chron" aria-labelledby="chron">
      <h2 id="chron">${esc(t.chron)}</h2>
      <p class="note">${esc(t.note)}</p>
      <ol class="eras">${t.eras.map(([n, d, id]) => `<li><a href="#${id}"><i></i><div><b>${esc(n)}</b><span>${esc(d)}</span></div></a></li>`).join('')}</ol>
      <p class="now">${t.now}</p>
    </section>
    <div class="wrap"><div class="read">
${main.map(s => `<section id="${s.id}"><h2>${esc(s.title)}</h2>\n${s.html}</section>`).join('\n')}
    </div></div>
    ${myst ? `<section class="myst" id="${myst.id}"><div class="wrap"><div class="read"><h2>${esc(myst.title)}</h2>${myst.html}</div></div></section>` : ''}
  </main>
  <footer class="wrap"><div class="lore-foot">
    <p>${t.base}</p>
    <p>${sources}</p>
    <p>${t.foot}</p>
  </div></footer>
  <script>if (location.protocol === 'https:') new Image().src = 'https://rqtools.goatcounter.com/count?' + new URLSearchParams({ p: location.pathname, t: document.title, r: document.referrer, s: [screen.width, screen.height, window.devicePixelRatio || 1].join(','), rnd: Math.random().toString(36).slice(2) });</script>
</body>
</html>
`;
}

// ctx: { ROOT, OUT, SITE, nav(current) } → the paths written, for the sitemap
export function buildLore(ctx) {
  const out = [];
  for (const lang of ['ru', 'uk']) {
    const md = fs.readFileSync(path.join(ctx.ROOT, 'web/lore', `lore.${lang}.md`), 'utf8');
    const dir = path.join(ctx.OUT, ...T[lang].path.split('/').filter(Boolean));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), page(lang, md, ctx));
    out.push(T[lang].path.slice(1));
  }
  return out;
}
