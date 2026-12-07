'use strict';
/* «🎁 Розыгрыш» (server/015-giveaways.sql): giveaways of the Royal Quest creator programme on the site.
   A player signs in with Discord (Supabase Auth), gives the nick and server of the character the prize goes to, and comes
   back every day for one more chance. At the end the server freezes the list; the winners are picked right here, in every
   browser, from that list and a drand random number fixed when the giveaway was made — so anyone gets the same winners,
   and «Как проверить» says how to repeat it by hand. The desktop app shows the page and sends people to the site to join.
   Nothing of it shows until the server has a giveaway. Uses globals from app.js at call time. */

const GW_T = {
  ru: {
    title: 'Розыгрыш', sub: 'Призы от программы креаторов Royal Quest',
    soon: 'Скоро начнётся · {d}', open: 'Идёт приём заявок', drawing: 'Приём закрыт · подводим итоги', done: 'Розыгрыш завершён · {d}',
    lead: '{w}. Каждый сам выбирает предметы в премиум-магазине на {p} — костюмы, маунты, питомцы.',
    reals: ['реал', 'реала', 'реалов'], winners: ['победитель', 'победителя', 'победителей'], people: ['участник', 'участника', 'участников'],
    days: ['день', 'дня', 'дней'], hours: 'часов', mins: 'минут', secs: 'секунд', d: 'дн', toStart: 'до начала', toEnd: 'до конца', toDraw: 'до выбора победителей',
    join: 'Участвовать через Discord', joinApp: 'Откроется сайт в браузере — участвовать можно только там.', joinBtn: 'Участвовать', trust: 'Сайт получает от Discord только ник, аватар и почту — без пароля и без доступа к сообщениям и серверам. Отключить в любой момент: Discord → Настройки → Авторизованные приложения.',
    youIn: 'Ты участвуешь!', entry: 'заявка №{n}', edit: 'Изменить', logout: 'Выйти', young: 'Твоему Discord-аккаунту меньше {n} дней — в этом розыгрыше участвовать нельзя.',
    chances: 'Твои шансы', perDay: '+1 шанс за каждый день, когда заходишь на сайт', perDaySub: 'Заходи до {d} и жми кнопку — чем больше дней, тем больше шансов.',
    take: 'Получить шанс за сегодня', taken: '✓ Сегодня получен',
    how: 'Как участвовать', s1: 'Войди через Discord', s1s: 'Один Discord — одна заявка. Так никто не накрутит.', s2: 'Укажи ник и сервер', s2s: 'Ник персонажа и Феникс или Гелиос — туда придёт приз.', s3: 'Жди итогов', s3s: '{d} по твоему времени. Победители появятся здесь.', msk: 'МСК',
    free: ['Бесплатно', 'Без доната и подписок', 'Открыто для всех'],
    fair: 'Честный выбор',
    fairOpen: 'Когда приём закроется, список участников замораживается и здесь появится его отпечаток. Победителей выберет публичное случайное число drand (раунд {r}) — оно появится {d}, через 2 минуты после конца, и заранее его не знает никто: ни мы, ни участники.',
    fairDone: 'Список участников заморожен в конце розыгрыша, случайное число взято из публичного источника drand. Победителей считает твой браузер — у всех получаются одни и те же.',
    hash: 'Отпечаток списка', rnd: 'Случайное число', files: 'Файлы', match: '✓ совпадает', mismatch: '✗ не совпадает', sig: '✓ подпись', list: 'список участников', howCheck: 'как проверить',
    check: ['Скачай список участников: строки «номер;ник;сервер;шансы» по порядку заявок, через перевод строки.', 'Отпечаток списка — SHA-256 этого текста (UTF-8). Он должен совпасть с тем, что выше.', 'Случайное число — randomness раунда {r} сети drand quicknet: {u}', 'Для k = 0, 1, 2… считаем SHA-256 от «randomness:k» (текст), берём его как число и остаток от деления на сумму шансов тех, кто ещё не выиграл. Идём по списку, складывая шансы: на ком сумма впервые станет больше остатка — тот победитель k+1; убираем его и повторяем.'],
    frozen: 'заморожен {d}',
    prize: 'Приз', prizeEach: '{p}', prizeSub: 'предметы из премиум-магазина', prizeNote: 'Розыгрыш при поддержке программы креаторов Royal Quest. Призы начисляет команда игры.',
    recent: 'Новые участники', past: 'Прошлые розыгрыши', pastNone: 'Это первый розыгрыш. Здесь будут итоги всех прошлых — с победителями и проверкой.', results: 'итоги →', back: '← к текущему',
    wait: 'Пока ждёшь', wTimer: 'кто скоро появится', wCalc: 'собери билд', wBase: 'монстры, дроп, карты',
    winnersH: 'Победители', you: 'это ты!', paid: 'Призы начислит команда Royal Quest в течение 7 дней. Участвовало: {n}.', copy: 'Скопировать список победителей', copied: 'Скопировано',
    noRnd: 'Случайное число drand пока не получено — попробуем ещё раз через минуту.', drawWait: 'Список заморожен. Победители появятся, когда выйдет раунд drand {r}.',
    dlgH: 'Данные персонажа', dlgSub: 'Куда отправить приз, если ты победишь.', viaDiscord: 'вход через Discord', nick: 'Ник персонажа', server: 'Сервер',
    agree: 'С условиями розыгрыша ознакомлен(а). Ник и сервер будут видны в списке участников.', save: 'Участвовать', saveEdit: 'Сохранить',
    err: { login: 'Нужно войти через Discord.', nodiscord: 'Вход должен быть через Discord.', closed: 'Приём заявок закрыт.', young: 'Discord-аккаунт слишком новый.', nick: 'Ник: 2–32 символа — буквы, цифры, пробел, _, - и скобки, например Ник(Pyros).', server: 'Выбери сервер.', taken: 'Этот ник на этом сервере уже участвует.', notin: 'Сначала прими участие.', none: 'Розыгрыш не найден.', net: 'Нет связи с сервером. Попробуй ещё раз.', auth: 'Discord не пустил: {e}' },
    loading: 'Загрузка…', nothing: 'Сейчас розыгрышей нет.', home: 'Розыгрыш {t}', homeOpen: 'ещё {t}', homeGo: 'Участвовать', homeSoon: 'начнётся через {t}', homeDone: 'итоги готовы', homeSee: 'Смотреть',
    srv: { fenix: 'Феникс', helios: 'Гелиос' },
  },
  uk: {
    title: 'Розіграш', sub: 'Призи від програми креаторів Royal Quest',
    soon: 'Скоро почнеться · {d}', open: 'Триває прийом заявок', drawing: 'Прийом закрито · підбиваємо підсумки', done: 'Розіграш завершено · {d}',
    lead: '{w}. Кожен сам обирає предмети в преміум-магазині на {p} — костюми, маунти, улюбленці.',
    reals: ['реал', 'реали', 'реалів'], winners: ['переможець', 'переможці', 'переможців'], people: ['учасник', 'учасники', 'учасників'],
    days: ['день', 'дні', 'днів'], hours: 'годин', mins: 'хвилин', secs: 'секунд', d: 'дн', toStart: 'до початку', toEnd: 'до кінця', toDraw: 'до вибору переможців',
    join: 'Взяти участь через Discord', joinApp: 'Відкриється сайт у браузері — взяти участь можна лише там.', joinBtn: 'Взяти участь', trust: 'Сайт отримує від Discord лише нік, аватар і пошту — без пароля й без доступу до повідомлень і серверів. Вимкнути будь-коли: Discord → Налаштування → Авторизовані програми.',
    youIn: 'Ти береш участь!', entry: 'заявка №{n}', edit: 'Змінити', logout: 'Вийти', young: 'Твоєму Discord-акаунту менше {n} днів — у цьому розіграші брати участь не можна.',
    chances: 'Твої шанси', perDay: '+1 шанс за кожен день, коли заходиш на сайт', perDaySub: 'Заходь до {d} і тисни кнопку — що більше днів, то більше шансів.',
    take: 'Отримати шанс за сьогодні', taken: '✓ Сьогодні отримано',
    how: 'Як узяти участь', s1: 'Увійди через Discord', s1s: 'Один Discord — одна заявка. Так ніхто не накрутить.', s2: 'Вкажи нік і сервер', s2s: 'Нік персонажа і Фенікс або Геліос — туди прийде приз.', s3: 'Чекай підсумків', s3s: '{d} за твоїм часом. Переможці з’являться тут.', msk: 'МСК',
    free: ['Безкоштовно', 'Без донату й підписок', 'Відкрито для всіх'],
    fair: 'Чесний вибір',
    fairOpen: 'Коли прийом закриється, список учасників заморожується і тут з’явиться його відбиток. Переможців обере публічне випадкове число drand (раунд {r}) — воно з’явиться {d}, за 2 хвилини після кінця, і наперед його не знає ніхто: ні ми, ні учасники.',
    fairDone: 'Список учасників заморожено в кінці розіграшу, випадкове число взято з публічного джерела drand. Переможців рахує твій браузер — у всіх виходять ті самі.',
    hash: 'Відбиток списку', rnd: 'Випадкове число', files: 'Файли', match: '✓ збігається', mismatch: '✗ не збігається', sig: '✓ підпис', list: 'список учасників', howCheck: 'як перевірити',
    check: ['Завантаж список учасників: рядки «номер;нік;сервер;шанси» за порядком заявок, через перенесення рядка.', 'Відбиток списку — SHA-256 цього тексту (UTF-8). Він має збігтися з тим, що вище.', 'Випадкове число — randomness раунду {r} мережі drand quicknet: {u}', 'Для k = 0, 1, 2… рахуємо SHA-256 від «randomness:k» (текст), беремо його як число й остачу від ділення на суму шансів тих, хто ще не виграв. Ідемо списком, складаючи шанси: на кому сума вперше стане більшою за остачу — той переможець k+1; прибираємо його й повторюємо.'],
    frozen: 'заморожено {d}',
    prize: 'Приз', prizeEach: '{p}', prizeSub: 'предмети з преміум-магазину', prizeNote: 'Розіграш за підтримки програми креаторів Royal Quest. Призи нараховує команда гри.',
    recent: 'Нові учасники', past: 'Минулі розіграші', pastNone: 'Це перший розіграш. Тут будуть підсумки всіх минулих — з переможцями й перевіркою.', results: 'підсумки →', back: '← до поточного',
    wait: 'Поки чекаєш', wTimer: 'хто скоро з’явиться', wCalc: 'збери білд', wBase: 'монстри, дроп, карти',
    winnersH: 'Переможці', you: 'це ти!', paid: 'Призи нарахує команда Royal Quest протягом 7 днів. Брали участь: {n}.', copy: 'Скопіювати список переможців', copied: 'Скопійовано',
    noRnd: 'Випадкове число drand ще не отримано — спробуємо ще раз за хвилину.', drawWait: 'Список заморожено. Переможці з’являться, коли вийде раунд drand {r}.',
    dlgH: 'Дані персонажа', dlgSub: 'Куди надіслати приз, якщо ти переможеш.', viaDiscord: 'вхід через Discord', nick: 'Нік персонажа', server: 'Сервер',
    agree: 'З умовами розіграшу ознайомлений(а). Нік і сервер буде видно в списку учасників.', save: 'Взяти участь', saveEdit: 'Зберегти',
    err: { login: 'Треба увійти через Discord.', nodiscord: 'Вхід має бути через Discord.', closed: 'Прийом заявок закрито.', young: 'Discord-акаунт занадто новий.', nick: 'Нік: 2–32 символи — літери, цифри, пробіл, _, - і дужки, наприклад Нік(Pyros).', server: 'Обери сервер.', taken: 'Цей нік на цьому сервері вже бере участь.', notin: 'Спершу візьми участь.', none: 'Розіграш не знайдено.', net: 'Немає зв’язку із сервером. Спробуй ще раз.', auth: 'Discord не пустив: {e}' },
    loading: 'Завантаження…', nothing: 'Зараз розіграшів немає.', home: 'Розіграш {t}', homeOpen: 'ще {t}', homeGo: 'Взяти участь', homeSoon: 'почнеться через {t}', homeDone: 'підсумки готові', homeSee: 'Дивитися',
    srv: { fenix: 'Фенікс', helios: 'Геліос' },
  },
  en: {
    title: 'Giveaway', sub: 'Prizes from the Royal Quest creator programme',
    soon: 'Starts soon · {d}', open: 'Entries are open', drawing: 'Entries closed · picking the winners', done: 'Giveaway over · {d}',
    lead: '{w}. Each picks items in the premium shop for {p} — costumes, mounts, pets.',
    reals: ['real', 'reals', 'reals'], winners: ['winner', 'winners', 'winners'], people: ['entrant', 'entrants', 'entrants'],
    days: ['day', 'days', 'days'], hours: 'hours', mins: 'minutes', secs: 'seconds', d: 'd', toStart: 'until the start', toEnd: 'until the end', toDraw: 'until the draw',
    join: 'Enter with Discord', joinApp: 'The site opens in your browser — entries are taken only there.', joinBtn: 'Enter', trust: 'The site gets only your Discord name, avatar and email — no password, no access to messages or servers. Turn it off any time: Discord → Settings → Authorized Apps.',
    youIn: 'You are in!', entry: 'entry #{n}', edit: 'Change', logout: 'Sign out', young: 'Your Discord account is less than {n} days old — it cannot enter this giveaway.',
    chances: 'Your chances', perDay: '+1 chance for every day you visit the site', perDaySub: 'Come back until {d} and press the button — more days, more chances.',
    take: 'Take today’s chance', taken: '✓ Taken today',
    how: 'How to enter', s1: 'Sign in with Discord', s1s: 'One Discord — one entry. Nobody can cheat.', s2: 'Give your nick and server', s2s: 'The character’s nick and Phoenix or Helios — the prize goes there.', s3: 'Wait for the results', s3s: '{d} your time. The winners appear here.', msk: 'Moscow time',
    free: ['Free', 'No donations or subscriptions', 'Open to everyone'],
    fair: 'A fair draw',
    fairOpen: 'When entries close, the list is frozen and its fingerprint appears here. The winners are picked by a public drand random number (round {r}) — it comes out {d}, 2 minutes after the end, and nobody knows it in advance: neither we nor the entrants.',
    fairDone: 'The list was frozen at the end, the random number comes from the public drand network. Your browser picks the winners — everyone gets the same.',
    hash: 'List fingerprint', rnd: 'Random number', files: 'Files', match: '✓ matches', mismatch: '✗ does not match', sig: '✓ signature', list: 'entrants list', howCheck: 'how to check',
    check: ['Download the list: lines «number;nick;server;chances» in the order of entries, separated by new lines.', 'The fingerprint is the SHA-256 of that text (UTF-8). It must match the one above.', 'The random number is the randomness of round {r} of drand quicknet: {u}', 'For k = 0, 1, 2… take the SHA-256 of the text «randomness:k» as a number and its remainder by the total chances of those who have not won yet. Walk the list adding chances up: the first entry where the sum gets above the remainder is winner k+1; take it out and repeat.'],
    frozen: 'frozen {d}',
    prize: 'Prize', prizeEach: '{p}', prizeSub: 'items from the premium shop', prizeNote: 'Supported by the Royal Quest creator programme. Prizes are given by the game team.',
    recent: 'New entrants', past: 'Past giveaways', pastNone: 'This is the first giveaway. Results of all past ones will be here — with winners and checks.', results: 'results →', back: '← to the current one',
    wait: 'While you wait', wTimer: 'who comes up soon', wCalc: 'make a build', wBase: 'monsters, loot, maps',
    winnersH: 'Winners', you: 'that’s you!', paid: 'The Royal Quest team gives the prizes within 7 days. Entrants: {n}.', copy: 'Copy the winners', copied: 'Copied',
    noRnd: 'The drand random number has not come yet — trying again in a minute.', drawWait: 'The list is frozen. The winners appear when drand round {r} is out.',
    dlgH: 'Your character', dlgSub: 'Where to send the prize if you win.', viaDiscord: 'signed in with Discord', nick: 'Character nick', server: 'Server',
    agree: 'I have read the rules. My nick and server will be shown in the list of entrants.', save: 'Enter', saveEdit: 'Save',
    err: { login: 'Sign in with Discord first.', nodiscord: 'Sign in with Discord.', closed: 'Entries are closed.', young: 'The Discord account is too new.', nick: 'Nick: 2–32 characters — letters, digits, space, _, - and brackets, e.g. Nick(Pyros).', server: 'Pick a server.', taken: 'This nick on this server has already entered.', notin: 'Enter first.', none: 'Giveaway not found.', net: 'No connection to the server. Try again.', auth: 'Discord said no: {e}' },
    loading: 'Loading…', nothing: 'No giveaways right now.', home: 'Giveaway {t}', homeOpen: '{t} left', homeGo: 'Enter', homeSoon: 'starts in {t}', homeDone: 'results are in', homeSee: 'See',
    srv: { fenix: 'Phoenix', helios: 'Helios' },
  },
};
const GWT = () => GW_T[lang] || GW_T.ru;
// the same storage as app.js's `store` (which is not there yet when this file runs)
const gwGet = (k, def) => { try { const v = localStorage.getItem('rqc.' + k); return v == null ? def : JSON.parse(v); } catch { return def; } };
const gwSet = (k, v) => { try { localStorage.setItem('rqc.' + k, JSON.stringify(v)); } catch { /* ignore */ } };

// drand quicknet: a public random number every 3 s; its randomness is the sha256 of the round's signature
const GW_DRAND = { chain: '52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971', genesis: 1692803367, period: 3,
  urls: ['https://api.drand.sh', 'https://api2.drand.sh', 'https://drand.cloudflare.com'] };
const gwRoundTime = r => (GW_DRAND.genesis + (r - 1) * GW_DRAND.period) * 1000;

const GW = { cur: null, me: null, list: null, rnd: null, picked: null, hashOk: null, sel: null, loading: null, err: null, at: 0,
  known: gwGet('gwKnown', false), skew: 0, tick: null, check: false };
const gwNow = () => Date.now() + GW.skew;
const gwShown = () => GW.known || !!GW.cur || IS_TEST;

// ---------- Discord sign-in (Supabase Auth, implicit flow: the tokens come back in the address) ----------
(function gwAuthReturn() {
  const hash = location.hash.startsWith('#') ? new URLSearchParams(location.hash.slice(1)) : null;
  const q = new URLSearchParams(location.search);
  const err = (hash && hash.get('error_description')) || q.get('error_description');
  if (!(hash && hash.get('access_token')) && !err) return;
  if (hash && hash.get('access_token')) {
    const exp = +hash.get('expires_at') || Math.floor(Date.now() / 1000) + (+hash.get('expires_in') || 3600);
    gwSet('gwAuth', { access_token: hash.get('access_token'), refresh_token: hash.get('refresh_token'), expires_at: exp });
  } else gwSet('gwAuthErr', String(err).slice(0, 200));
  q.delete('error'); q.delete('error_code'); q.delete('error_description');
  history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : ''));
  gwSet('gwOpen', true);
})();
function gwJwt(token) {
  try { return JSON.parse(decodeURIComponent(escape(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))))); } catch { return null; }
}
function gwUser() {
  const s = gwGet('gwAuth', null), p = s && gwJwt(s.access_token);
  if (!p) return null;
  const m = p.user_metadata || {};
  return { name: (m.custom_claims && m.custom_claims.global_name) || m.full_name || m.name || '', avatar: /^https:\/\/cdn\.discordapp\.com\//.test(m.avatar_url || '') ? m.avatar_url : null };
}
let gwRefreshing = null;
async function gwToken() {
  const s = gwGet('gwAuth', null);
  if (!s || !s.access_token) return null;
  if (s.expires_at * 1000 - Date.now() > 60e3) return s.access_token;
  if (!s.refresh_token) { gwSet('gwAuth', null); return null; }
  gwRefreshing = gwRefreshing || (async () => {
    const c = window.RQC_CONFIG;
    try {
      const r = await fetch(c.supabaseUrl.replace(/\/+$/, '') + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: c.supabaseKey, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: s.refresh_token }) });
      if (r.status >= 400 && r.status < 500) { gwSet('gwAuth', null); return null; }
      if (!r.ok) return null;
      const j = await r.json();
      gwSet('gwAuth', { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600) });
      return j.access_token;
    } catch { return null; } finally { setTimeout(() => { gwRefreshing = null; }, 0); }
  })();
  return gwRefreshing;
}
function gwLogin() {
  // the desktop app sends people to the site: the sign-in comes back to a web address
  if (!window.RQC_WEB) { window.open(SITE_URL + '#giveaway', '_blank', 'noopener'); return; }
  gwSet('gwOpen', true);
  const c = window.RQC_CONFIG, back = location.origin + location.pathname;
  location.href = c.supabaseUrl.replace(/\/+$/, '') + '/auth/v1/authorize?provider=discord&redirect_to=' + encodeURIComponent(back);
}
async function gwLogout() {
  const s = gwGet('gwAuth', null), c = window.RQC_CONFIG;
  gwSet('gwAuth', null); GW.me = null;
  if (s) fetch(c.supabaseUrl.replace(/\/+$/, '') + '/auth/v1/logout', { method: 'POST', headers: { apikey: c.supabaseKey, Authorization: 'Bearer ' + s.access_token } }).catch(() => {});
  gwDraw();
}
async function gwRpc(fn, body, auth) {
  const headers = {};
  if (auth) { const tk = await gwToken(); if (!tk) throw new Error('gw: login'); headers.Authorization = 'Bearer ' + tk; }
  return sb('rpc/' + fn, { method: 'POST', body: JSON.stringify(body || {}), headers });
}
const gwErr = e => { const m = /gw: (\w+)/.exec(e && e.message || ''); const t = GWT().err; return m ? (t[m[1]] || m[1]) : t.net; };

// ---------- loading ----------
async function gwLoad(force) {
  if (!sbConfigured()) return;
  if (GW.loading) return GW.loading;
  if (!force && GW.cur && Date.now() - GW.at < 60e3) return;
  GW.loading = (async () => {
    try {
      const cur = await gwRpc('giveaway_current', GW.sel ? { p_id: GW.sel } : {});
      GW.at = Date.now(); GW.err = null;
      if (cur && cur.id !== (GW.cur && GW.cur.id)) { GW.me = null; GW.list = null; GW.rnd = null; GW.picked = null; GW.hashOk = null; }
      GW.cur = cur || null;
      if (cur && cur.now) GW.skew = Date.parse(cur.now) - Date.now();
      const known = !!cur && !GW.sel;
      if (known !== GW.known && !GW.sel) { GW.known = known; gwSet('gwKnown', known); }
      if (cur && gwGet('gwAuth', null)) {
        try { GW.me = await gwRpc('giveaway_me', { p_id: cur.id }, true); } catch (e) { if (/gw: (login|nodiscord)/.test(e.message)) GW.me = null; }
      }
      if (cur && cur.list_hash) await gwResults();
    } catch (e) {
      GW.err = e; if (/^404:/.test(e.message)) { GW.known = false; gwSet('gwKnown', false); }
    } finally { GW.loading = null; }
  })();
  return GW.loading;
}
async function gwSha(str) {
  const b = await crypto.subtle.digest('SHA-256', typeof str === 'string' ? new TextEncoder().encode(str) : str);
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
const gwListText = list => list.map(l => [l.no, l.nick, l.server, l.chances].join(';')).join('\n');
async function gwDrand(round) {
  for (const base of (window.RQC_CONFIG && RQC_CONFIG.drandUrls) || GW_DRAND.urls) {
    try {
      const r = await fetch(`${base}/${GW_DRAND.chain}/public/${round}`, { cache: 'force-cache' });
      if (!r.ok) continue;
      const j = await r.json();
      if (+j.round !== +round || !/^[0-9a-f]{64}$/.test(j.randomness) || !/^[0-9a-f]+$/.test(j.signature || '')) continue;
      const sig = Uint8Array.from(j.signature.match(/../g), x => parseInt(x, 16));
      if (await gwSha(sig) !== j.randomness) continue;
      return { round: +j.round, randomness: j.randomness, url: `${base}/${GW_DRAND.chain}/public/${round}` };
    } catch { /* the next one */ }
  }
  return null;
}
// the winners from the frozen list and the random number (see «Как проверить»)
async function gwPick(list, randomness, count) {
  const pool = list.map(x => ({ ...x })), out = [];
  for (let k = 0; k < count && pool.length; k++) {
    const total = pool.reduce((s, e) => s + Math.max(1, e.chances | 0), 0);
    const n = BigInt('0x' + await gwSha(randomness + ':' + k)) % BigInt(total);
    let acc = 0n, i = 0;
    for (; i < pool.length - 1; i++) { acc += BigInt(Math.max(1, pool[i].chances | 0)); if (n < acc) break; }
    out.push(pool.splice(i, 1)[0]);
  }
  return out;
}
async function gwResults() {
  const g = GW.cur;
  if (!GW.list) {
    const list = await gwRpc('giveaway_list', { p_id: g.id });
    GW.list = (Array.isArray(list) ? list : []).map(l => ({ no: +l.no, nick: String(l.nick), server: String(l.server), chances: +l.chances }));
    GW.hashOk = (await gwSha(gwListText(GW.list))) === g.list_hash;
  }
  if (!GW.rnd && gwNow() >= gwRoundTime(g.round)) GW.rnd = await gwDrand(g.round);
  if (GW.rnd && !GW.picked) GW.picked = await gwPick(GW.list, GW.rnd.randomness, g.winners);
}

// ---------- the page ----------
function gwPhase(g) {
  const now = gwNow();
  if (now < Date.parse(g.starts_at)) return 'soon';
  if (now < Date.parse(g.ends_at)) return 'open';
  return GW.picked ? 'done' : 'drawing';
}
const gwPl = (n, forms) => {
  if (lang === 'en') return n === 1 ? forms[0] : forms[2];
  const a = n % 10, b = n % 100;
  return forms[a === 1 && b !== 11 ? 0 : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 1 : 2];
};
// Показуємо за годинником глядача; msk=true — московський час (для підказки).
const gwDate = (iso, time = true, msk = false) => new Date(iso).toLocaleString(lang === 'en' ? 'en-GB' : lang === 'uk' ? 'uk-UA' : 'ru-RU',
  { day: 'numeric', month: 'long', ...(time ? { hour: '2-digit', minute: '2-digit' } : {}), ...(msk ? { timeZone: 'Europe/Moscow' } : {}) });
const gwSrv = s => GWT().srv[s] || s;
const gwReals = n => `${fmtNum(n)} ${gwPl(n, GWT().reals)}`;
const gwInitial = s => (String(s || '?').trim()[0] || '?').toUpperCase();
const GW_TONES = ['#e8a06d,#9a4f3c', '#6de8b0,#2f8a62', '#e86dc4,#8a2f72', '#d8d86d,#7a7a2f', '#6d9ce8,#2f4f8a', '#e86d6d,#8a2f2f', '#b06de8,#5a2f8a'];
function gwAva(nick, big) {
  let hsh = 0; for (const c of String(nick)) hsh = (hsh * 31 + c.charCodeAt(0)) >>> 0;
  return h('span', { class: 'gw-ava' + (big ? ' big' : ''), style: `background:linear-gradient(135deg,${GW_TONES[hsh % GW_TONES.length]})` }, gwInitial(nick));
}
function gwTimerBoxes(ms) {
  const t = GWT(), s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400), hh = Math.floor(s / 3600) % 24, mm = Math.floor(s / 60) % 60, ss = s % 60, p = v => String(v).padStart(2, '0');
  return [[d, gwPl(d, t.days)], [p(hh), t.hours], [p(mm), t.mins], [p(ss), t.secs]].map(([v, l]) => h('div', { class: 'gw-tb' }, h('b', null, String(v)), h('span', null, l)));
}
const GW_UNITS = { ru: ['дн', 'ч', 'мин'], uk: ['дн', 'год', 'хв'], en: ['d', 'h', 'min'] };
function gwSpan(ms) {
  const u = GW_UNITS[lang] || GW_UNITS.ru, s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), hh = Math.floor(s / 3600) % 24, mm = Math.floor(s / 60) % 60;
  return d ? `${d} ${u[0]} ${hh} ${u[1]}` : hh ? `${hh} ${u[1]} ${mm} ${u[2]}` : `${Math.max(1, mm)} ${u[2]}`;
}
// the days of the giveaway (Moscow days), for the chances row
function gwDays(g) {
  const day = ms => new Date(ms + 3 * 3600e3).toISOString().slice(0, 10);
  const out = [], end = day(Date.parse(g.ends_at) - 1);
  for (let d = day(Date.parse(g.starts_at)), i = 0; d <= end && i < 40; i++) {
    out.push(d);
    d = new Date(Date.parse(d + 'T00:00:00Z') + 864e5).toISOString().slice(0, 10);
  }
  return out;
}
const gwWd = d => new Date(d + 'T12:00:00Z').toLocaleDateString(lang === 'en' ? 'en-GB' : lang === 'uk' ? 'uk-UA' : 'ru-RU', { weekday: 'short', timeZone: 'UTC' });

function renderGiveaway(el) {
  const box = h('div', { class: 'gw', id: 'gwPage' });
  el.append(box);
  gwDraw();
  gwLoad().then(gwDraw);
  clearInterval(GW.tick);
  GW.tick = setInterval(() => {
    if (tab !== 'giveaway' || !document.getElementById('gwPage')) { clearInterval(GW.tick); GW.tick = null; return; }
    gwTickDraw();
  }, 1000);
}
let gwLastPhase = null;
function gwTickDraw() {
  const g = GW.cur;
  if (!g) return;
  const ph = gwPhase(g);
  if (ph !== gwLastPhase) { gwLoad(true).then(gwDraw); gwLastPhase = ph; return; }
  // waiting for the drand round: ask again every 20 s once it should be out
  if (ph === 'drawing' && !GW.loading && gwNow() >= gwRoundTime(g.round) && Date.now() - GW.at > 20e3) gwLoad(true).then(gwDraw);
  const tb = document.getElementById('gwTimer');
  if (tb) tb.replaceChildren(...gwTimerBoxes(gwTarget(g, ph) - gwNow()));
}
const gwTarget = (g, ph) => ph === 'soon' ? Date.parse(g.starts_at) : ph === 'open' ? Date.parse(g.ends_at) : gwRoundTime(g.round);

function gwDraw() {
  const box = document.getElementById('gwPage');
  if (!box) return;
  const t = GWT(), g = GW.cur;
  if (!g) {
    box.replaceChildren(h('div', { class: 'gw-card gw-sec gw-muted' }, GW.loading || (!GW.at && !GW.err) ? t.loading : GW.err ? t.err.net : t.nothing));
    return;
  }
  const ph = gwPhase(g); gwLastPhase = ph;
  const me = GW.me, user = gwGet('gwAuth', null) ? gwUser() : null;
  const authErr = gwGet('gwAuthErr', null);
  if (authErr) { gwSet('gwAuthErr', null); setTimeout(() => toast(fmtT(t.err.auth, { e: authErr })), 50); }

  // hero
  const lead = fmtT(t.lead, { w: `${g.winners} ${gwPl(g.winners, t.winners)}`.replace(/^./, c => c.toUpperCase()), p: gwReals(g.prize_each) });
  const tag = ph === 'done' || ph === 'drawing'
    ? h('span', { class: 'gw-tag' + (ph === 'done' ? ' end' : '') }, (ph === 'done' ? '✓ ' : '● ') + fmtT(t[ph], { d: gwDate(g.ends_at, false) }))
    : h('span', { class: 'gw-tag', title: fmtT(t[ph], { d: gwDate(g.starts_at, true, true) }) + ' ' + t.msk }, '● ' + fmtT(t[ph], { d: gwDate(g.starts_at) }));
  const timer = ph !== 'done' ? h('div', { class: 'gw-tw' }, h('div', { class: 'gw-timer', id: 'gwTimer' }, gwTimerBoxes(gwTarget(g, ph) - gwNow())),
    h('small', null, ph === 'soon' ? t.toStart : ph === 'open' ? t.toEnd : t.toDraw)) : null;
  let action = null;
  if (ph === 'open') {
    const count = h('span', { class: 'gw-count' }, h('b', null, fmtNum(g.entries)), ' ', gwPl(g.entries, t.people));
    if (!user) action = h('div', { class: 'gw-row' }, h('button', { class: 'gw-btn', onclick: gwLogin }, gwDiscordIcon(), t.join), count,
      h('small', { class: 'gw-hint' }, window.RQC_WEB ? '🔒 ' + t.trust : t.joinApp));
    else if (me && me.entered) action = h('div', { class: 'gw-row' }, h('div', { class: 'gw-mine' }, h('div', { class: 'gw-ok' }, '✓'),
      h('div', null, h('b', null, t.youIn), h('small', null, `${me.nick} · ${gwSrv(me.server)} · ${fmtT(t.entry, { n: me.no })}`)),
      h('button', { class: 'gw-link', onclick: gwDialog }, t.edit)), count);
    else if (me && !me.age_ok) action = h('div', { class: 'gw-row' }, h('div', { class: 'gw-warn' }, fmtT(t.young, { n: g.min_days })), h('button', { class: 'gw-link', onclick: gwLogout }, t.logout));
    else action = h('div', { class: 'gw-row' }, h('button', { class: 'gw-btn', onclick: gwDialog }, t.joinBtn), count);
  }
  let results = null;
  if (ph === 'done') {
    const mine = me && me.entered ? `${me.nick.toLowerCase()}|${me.server}` : null;
    results = h('div', null,
      h('p', { class: 'gw-lead strong' }, t.winnersH + ':'),
      h('div', { class: 'gw-wins' }, GW.picked.map(w => {
        const you = mine === `${w.nick.toLowerCase()}|${w.server}`;
        return h('div', { class: 'gw-win' + (you ? ' you' : '') }, gwAva(w.nick, true), h('b', null, w.nick), h('small', null, gwSrv(w.server) + (you ? ' · ' + t.you : '')), h('div', { class: 'gw-pr' }, fmtT(t.prizeEach, { p: gwReals(g.prize_each) })));
      })),
      h('div', { class: 'gw-row gw-after' }, h('p', { class: 'gw-lead small' }, fmtT(t.paid, { n: fmtNum(g.entries) })),
        h('button', { class: 'gw-link', onclick: () => { navigator.clipboard.writeText(GW.picked.map(w => `${w.nick} — ${gwSrv(w.server)}`).join('\n')).then(() => toast(t.copied)); } }, t.copy)));
  }
  if (ph === 'drawing') results = h('p', { class: 'gw-lead small' }, GW.rnd === null && gwNow() >= gwRoundTime(g.round) && GW.list ? t.noRnd : fmtT(t.drawWait, { r: fmtNum(g.round) }));
  const hero = h('section', { class: 'gw-card gw-hero' + (ph === 'done' ? ' done' : '') },
    GW.sel ? h('button', { class: 'gw-link gw-back', onclick: () => { GW.sel = null; GW.cur = null; gwLoad(true).then(gwDraw); gwDraw(); } }, t.back) : null,
    tag, h('h1', { class: 'gw-title' }, g.title), h('p', { class: 'gw-lead' }, lead), timer, action, results);

  // chances
  let chances = null;
  if (ph === 'open' && me && me.entered) {
    const days = gwDays(g), have = new Set(me.days || []), today = me.today, got = have.has(today);
    chances = h('section', { class: 'gw-card gw-sec' }, h('h2', null, t.chances),
      h('div', { class: 'gw-chance' }, h('div', { class: 'gw-big' }, String(Math.max(1, have.size))),
        h('div', { class: 'gw-ch-t' }, h('b', null, t.perDay), h('small', null, fmtT(t.perDaySub, { d: gwDate(g.ends_at) })),
          h('div', { class: 'gw-days' }, days.map(d => h('i', { class: (have.has(d) ? 'on' : '') + (d === today ? ' today' : ''), title: d }, gwWd(d))))),
        h('button', { class: 'gw-btn' + (got ? ' ghost' : ''), disabled: got, onclick: async e => {
          e.target.disabled = true;
          try { GW.me = await gwRpc('giveaway_daily', { p_id: g.id }, true); g.chances++; } catch (er) { toast(gwErr(er)); }
          gwDraw();
        } }, got ? t.taken : t.take)));
  }
  // how
  const how = ph === 'soon' || ph === 'open' ? h('section', { class: 'gw-card gw-sec' }, h('h2', null, t.how),
    h('div', { class: 'gw-steps' }, [[t.s1, t.s1s], [t.s2, t.s2s], [t.s3, fmtT(t.s3s, { d: gwDate(g.ends_at) })]].map(([a, b], i) =>
      h('div', { class: 'gw-step' }, h('div', { class: 'gw-n' }, String(i + 1)), h('div', null, h('b', null, a), h('small', null, b))))),
    h('div', { class: 'gw-note' }, t.free.map(x => h('span', null, x)))) : null;
  // fair
  const shield = h('div', { class: 'gw-shield' });
  shield.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6l-8-3Z"/><path d="m9 12 2 2 4-4"/></svg>';
  let fairBody;
  if (!g.list_hash) fairBody = h('p', null, fmtT(t.fairOpen, { r: fmtNum(g.round), d: gwDate(new Date(gwRoundTime(g.round)).toISOString()) }));
  else {
    const short = s => s ? s.slice(0, 10) + '…' + s.slice(-6) : '—';
    fairBody = h('div', null, h('p', null, t.fairDone),
      h('div', { class: 'gw-proof' },
        h('span', null, t.hash), h('div', null, h('code', { title: g.list_hash }, short(g.list_hash)), ' ', GW.hashOk == null ? null : h('em', { class: GW.hashOk ? 'ok' : 'bad' }, GW.hashOk ? t.match : t.mismatch), g.frozen_at ? h('small', null, ' ' + fmtT(t.frozen, { d: gwDate(g.frozen_at) })) : null),
        h('span', null, t.rnd), h('div', null, h('code', null, 'drand #' + g.round), ' ', GW.rnd ? [h('code', { title: GW.rnd.randomness }, short(GW.rnd.randomness)), ' ', h('em', { class: 'ok' }, t.sig)] : h('small', null, '—')),
        h('span', null, t.files), h('div', null, GW.list ? h('button', { class: 'gw-link', onclick: () => gwDownload(g) }, t.list + '.txt') : '—', ' · ',
          h('button', { class: 'gw-link', onclick: () => { GW.check = !GW.check; gwDraw(); } }, t.howCheck))),
      GW.check ? h('ol', { class: 'gw-check' }, t.check.map(x => h('li', null, fmtT(x, { r: g.round, u: GW.rnd ? GW.rnd.url : `${GW_DRAND.urls[0]}/${GW_DRAND.chain}/public/${g.round}` })))) : null);
  }
  const fair = h('section', { class: 'gw-card gw-sec' }, h('h2', null, t.fair), h('div', { class: 'gw-fair' }, shield, fairBody));

  // side
  const prize = h('section', { class: 'gw-card gw-sec' }, h('h2', null, t.prize),
    h('div', { class: 'gw-prize' }, h('div', { class: 'gw-coin' }, String(g.prize_each)), h('div', null, h('b', null, fmtT(t.prizeEach, { p: gwReals(g.prize_each) })), h('small', null, t.prizeSub)), h('b', { class: 'gw-x' }, '×' + g.winners)),
    h('div', { class: 'gw-muted' }, t.prizeNote));
  const recent = ph === 'open' && g.recent && g.recent.length ? h('section', { class: 'gw-card gw-sec' }, h('h2', null, t.recent),
    h('div', { class: 'gw-list' }, g.recent.map(r => h('div', { class: 'gw-li' }, gwAva(r.nick), h('div', null, h('b', null, r.nick), h('span', { class: 'gw-srv' }, gwSrv(r.server))), h('em', null, gwAgo(r.at)))))) : null;
  const past = h('section', { class: 'gw-card gw-sec' }, h('h2', null, t.past),
    g.past && g.past.length ? h('div', { class: 'gw-list' }, g.past.map(p => h('button', { class: 'gw-li gw-pastrow', onclick: () => { GW.sel = p.id; GW.cur = null; gwDraw(); gwLoad(true).then(gwDraw); } },
      h('div', null, h('b', null, p.title), h('small', null, `${gwDate(p.starts_at, false)} – ${gwDate(p.ends_at, false)} · ${fmtNum(p.entries)} ${gwPl(p.entries, t.people)}`)), h('em', { class: 'gold' }, t.results))))
      : h('div', { class: 'gw-muted' }, t.pastNone));
  const wait = h('section', { class: 'gw-card gw-sec' }, h('h2', null, t.wait),
    h('div', { class: 'gw-list' }, [['timer', 'skull', T.toolTimer, t.wTimer], ['calc', 'calc', T.toolCalc, t.wCalc], ['base', 'book', BTX().title, t.wBase]].map(([id, ic, a, b]) =>
      h('button', { class: 'gw-li gw-go', onclick: () => switchTool(id) }, h('span', { class: 'tool-ic' }, iconEl(ic)), h('div', null, h('b', null, a), h('small', null, b)), h('em', null, '›')))));
  const userBar = user ? h('div', { class: 'gw-user' }, user.avatar ? h('img', { src: user.avatar, alt: '' }) : gwAva(user.name || '?'), h('span', null, user.name || 'Discord'),
    h('button', { class: 'gw-link', onclick: gwLogout }, t.logout)) : null;

  box.replaceChildren(h('div', { class: 'gw-main' }, hero, chances, how, fair), h('aside', { class: 'gw-side' }, userBar, prize, recent, past, wait));
}
function gwAgo(iso) {
  const u = GW_UNITS[lang] || GW_UNITS.ru, m = Math.max(1, Math.round((gwNow() - Date.parse(iso)) / 60e3));
  if (m < 60) return `${m} ${u[2]}`;
  return m < 1440 ? `${Math.round(m / 60)} ${u[1]}` : gwDate(iso, false);
}
function gwDownload(g) {
  const a = h('a', { href: 'data:text/plain;charset=utf-8,' + encodeURIComponent(gwListText(GW.list)), download: `giveaway-${g.id}.txt` });
  document.body.append(a); a.click(); a.remove();
}
function gwDiscordIcon() {
  const s = h('span', { class: 'gw-dis' });
  s.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M20.3 4.4A19.6 19.6 0 0 0 15.4 3l-.6 1.3a18 18 0 0 0-5.6 0L8.6 3a19.6 19.6 0 0 0-4.9 1.4C.6 9 0 13.6.3 18.1a19.8 19.8 0 0 0 6 3l1.3-2a12.7 12.7 0 0 1-2-1l.5-.4a14 14 0 0 0 11.8 0l.5.4-2 1 1.3 2a19.7 19.7 0 0 0 6-3c.4-5.2-.7-9.8-3.4-13.7ZM8.3 15.3c-1.2 0-2.1-1.1-2.1-2.4s.9-2.4 2.1-2.4 2.2 1.1 2.1 2.4c0 1.3-.9 2.4-2.1 2.4Zm7.4 0c-1.2 0-2.1-1.1-2.1-2.4s.9-2.4 2.1-2.4 2.2 1.1 2.1 2.4c0 1.3-.9 2.4-2.1 2.4Z"/></svg>';
  return s;
}

// ---------- the nick and server dialog ----------
function gwDialog() {
  const t = GWT(), g = GW.cur, me = GW.me || {}, user = gwUser() || {};
  let server = me.server || gwGet('gwServer', 'fenix');
  const nick = h('input', { class: 'inp gw-inp', maxlength: 32, spellcheck: false, autocomplete: 'off', value: me.nick || gwGet('gwNick', '') });
  const seg = h('div', { class: 'gw-seg' });
  const drawSeg = () => seg.replaceChildren(...['fenix', 'helios'].map(s => h('button', { class: server === s ? 'on' : '', onclick: () => { server = s; drawSeg(); } }, gwSrv(s))));
  drawSeg();
  const agree = h('input', { type: 'checkbox', checked: !!me.entered });
  const msg = h('div', { class: 'gw-msg', hidden: true });
  const go = h('button', { class: 'gw-btn wide', onclick: async () => {
    msg.hidden = true;
    if (!agree.checked) { agree.parentElement.classList.add('need'); return; }
    go.disabled = true;
    try {
      GW.me = await gwRpc('giveaway_join', { p_id: g.id, p_nick: nick.value, p_server: server }, true);
      gwSet('gwNick', GW.me.nick); gwSet('gwServer', server);
      gwLoad(true).then(gwDraw);
      closeModal();
    } catch (e) { msg.textContent = gwErr(e); msg.hidden = false; go.disabled = false; }
  } }, me.entered ? t.saveEdit : t.save);
  openModal(h('div', { class: 'dialog gw-dlg' },
    h('div', { class: 'dialog-head' }, h('h3', null, t.dlgH), h('button', { class: 'btn small ghost', onclick: closeModal }, '✕')),
    h('div', { class: 'gw-dlg-body' },
      h('p', { class: 'gw-muted' }, t.dlgSub),
      h('div', { class: 'gw-disc' }, user.avatar ? h('img', { src: user.avatar, alt: '' }) : gwAva(user.name || '?'), h('div', null, h('b', null, user.name || 'Discord'), h('small', null, t.viaDiscord)), h('em', null, '✓')),
      h('label', { class: 'gw-lbl' }, t.nick), nick,
      h('label', { class: 'gw-lbl' }, t.server), seg,
      h('label', { class: 'gw-agree' }, agree, h('span', null, t.agree)),
      msg, go)));
  setTimeout(() => nick.focus(), 50);
  nick.addEventListener('keydown', e => { if (e.key === 'Enter') go.click(); });
}

// ---------- the home page: a strip above the tiles while a giveaway runs ----------
function gwHomeBanner() {
  const box = h('div', { class: 'gw-home', id: 'gwHome', hidden: true });
  const fill = () => {
    const g = GW.cur, t = GWT(), el = document.getElementById('gwHome');
    if (!el || !g || GW.sel) return;
    const ph = gwPhase(g);
    if (ph === 'done' && gwNow() - Date.parse(g.ends_at) > 3 * 864e5) { el.hidden = true; return; } // results stay on home for three days
    const sub = ph === 'soon' ? fmtT(t.homeSoon, { t: gwSpan(Date.parse(g.starts_at) - gwNow()) }) : ph === 'open' ? fmtT(t.homeOpen, { t: gwSpan(Date.parse(g.ends_at) - gwNow()) }) : t.homeDone;
    el.replaceChildren(h('span', { class: 'gw-home-ic' }, '🎁'), h('div', { class: 'gw-home-t' }, h('b', null, fmtT(t.home, { t: g.title })), h('small', null, sub)),
      h('span', { class: 'gw-btn small' }, ph === 'open' && !(GW.me && GW.me.entered) ? t.homeGo : t.homeSee));
    el.onclick = () => switchTool('giveaway');
    el.hidden = false;
  };
  setTimeout(fill, 0);
  gwLoad().then(fill);
  return box;
}

// back from the Discord sign-in, or a link rqcalc.com/#giveaway: open the page
document.addEventListener('DOMContentLoaded', () => {
  if (gwGet('gwOpen', false)) { gwSet('gwOpen', false); if (typeof switchTool === 'function') switchTool('giveaway'); }
  // the tools menu learns early whether there is a giveaway
  gwLoad();
});
