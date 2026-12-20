'use strict';
/* «База»: a reference of the game built from facts only.
   - monsters: data/base-monsters.js (tools/update-base-wiki.mjs, the wiki's monster templates);
   - the world: data/base-world.js (tools/update-world-wiki.mjs) — locations with their map and markers, NPCs, quests,
     recipes, gathering points / ore veins / fishing spots;
   - the calculator's items, cards and stamps; loot (trophies, ores, consumables…) from data/market-items.js
     (tools/update-market-items.mjs; the name stayed from the removed Market tool).
   No article text, quest descriptions or dialogues are copied. Everything is linked: for any name the base knows where
   it comes from (monsters, gathering, vendors, quest rewards, recipes) and what it is needed for (recipes, quests).
   Uses globals from app.js / bosses.js at call time (h, T, ctx, ch, IMG, store, itemTip, locale, …). */

// loot catalog: id = wiki page id, icons in data/market-img
const MI_BY = new Map((window.RQ_MARKET_ITEMS || []).map(i => [i.id, i]));
const MI_IMG = id => `../data/market-img/${id}.png`;

const BASE_T = {
  uk: {
    title: 'База', sub: 'Монстри, локації з картами, НПС, завдання, рецепти, ресурси, предмети — і де що взяти',
    cardSigns: 'Знаки за обмін', toList: 'До списку', cats: { monster: 'Монстри', loc: 'Локації', npc: 'НПС', quest: 'Завдання', event: 'Івенти', recipe: 'Рецепти', res: 'Збір і рибалка', item: 'Спорядження', card: 'Карти', stamp: 'Печатки', skill: 'Уміння', talent: 'Таланти', good: 'Предмети', loot: 'Видобуток', thing: 'Предмет', ref: 'Довідник' },
    goods: { all: 'Усі', fx: 'Ефект', box: 'Вміст', more: 'Додатково', gift: 'У подарунку', where: 'Де', gets: 'Виходить', needs: 'Потрібно', mons: 'Монстри', given: 'Видає', feat: 'Особливості', make: 'Створення' },
    search: 'Пошук по всій базі…', empty: 'Нічого не знайдено', pick: 'Оберіть щось у списку ліворуч', back: 'Назад', more: 'Показано {n} з {all} — уточніть пошук',
    lvl: 'рів.', level: 'Рівень', hp: 'Життя', race: 'Раса', element: 'Стихія', defense: 'Захист', exp: 'Досвід', mode: 'Атака',
    aggro: 'Агресивний', yes: 'так', no: 'ні', event: 'Івент', group: 'Група', quest: 'Завдання', summoned: 'Призивається', type: 'Тип',
    boss: 'бос', elite: 'еліта', where: 'Де живе', resp: 'респаун', toTimer: 'У таймер', chests: { title: 'Скрині', any: 'Скрині (усі види локації)', boss: 'Боси й елітки', iron: 'Залізні скрині', gold: 'Золоті скрині', crystal: 'Кришталеві скрині', spot: 'Місце появи скрині', one: 'Тут з’являється', many: 'Тут може з’явитися будь-яка з них', area: 'Мітка показує невелику ділянку: скриня може стояти трохи осторонь.', click: 'Клік — що лежить у скрині', pick: 'Клік — вибрати скриню', open: 'Відкрити сторінку скрині', on: 'Скрині на карті: {n}' }, onMap: 'На карті', spawnOf: 'Респ на карті: {n}', spawnAll: 'Усі мітки',
    spawnEd: { edit: '✎ Ставити точки респу', done: '✓ Готово', here: 'На цій локації', others: 'Інші боси й елітки', undo: '↶ Відмінити', pts: 'точок: {n}',
      hint: 'Клік по карті — нова точка вибраного монстра · клік по його точці — прибрати · клік по чужій точці — вибрати того монстра', saved: 'Збережено в data/base-spawns.js', fail: 'Не вдалося зберегти' },
    drops: { equip: 'Спорядження', cards: 'Карти', drop: 'Видобуток', cons: 'Розхідники', questDrop: 'Для завдань', recipes: 'Рецепти', summon: 'Призов' },
    src: { drop: 'Хто дропає', node: 'Збір', shop: 'Продають', quest: 'Нагорода за завдання', craft: 'Створюється за рецептом', box: 'Міститься в', given: 'Видає', event: 'Івент', edition: 'Видання гри', season: 'Сезонна пригода', other: 'Ще', station: 'Створюється на верстаті', from: 'Створюється з', start: 'Початкове спорядження класу', card: 'Шанс з карти (бонус карти)' },
    notes: { leaders: 'Падає з вожаків (будь-яких)' },
    use: { recipe: 'Потрібно для рецептів', quest: 'Потрібно для завдань', coll: 'Потрібно для колекцій', station: 'Компонент на верстаті', made: 'З цього роблять' },
    ev: { cat: 'Івенти', yearly: 'Проводиться регулярно', past: 'Більше не проводиться', status: 'Статус', usual: 'Зазвичай', last: 'Останній раз', since: 'Уведено', now: 'Іде зараз', left: 'ще {t}', soon: 'Почнеться {d}', how: 'Як це працює', history: 'Коли проводився', toCal: 'Календар', groups: { monsters: 'Монстри', npcs: 'НПС', locs: 'Локації', quests: 'Завдання', chains: 'Ланцюжки завдань', mounts: 'Вихованці та їздові', gear: 'Спорядження', cards: 'Карти', transmog: 'Преобразці', boxes: 'Коробки та скрині', cons: 'Витратні та їжа', trophies: 'Трофеї', goods: 'Інші предмети' } },
    whereGet: 'Де взяти', usedFor: 'Де потрібно', nobody: 'Невідомо, звідки це береться',
    equip: 'Вдягнути в калькуляторі', equipped: 'Вдягнуто: {slot}', cantEquip: 'Не підходить поточному класу ({cls}) або рівню',
    slots: 'Куди ставиться', variants: 'Кольори печатки', monsters: 'Монстри', npc: 'Торговцю',
    everywhere: 'Це не окрема локація: так позначено монстрів, які можуть з\x27явитися на будь-якій локації — івентових і мандрівних.', map: 'Карта', npcsHere: 'НПС', questsHere: 'Завдання', questsHereTip: 'Їх дають НПС цієї локації або виконують тут', exits: 'Переходи', resHere: 'Ресурси', locType: 'Тип локації', levels: 'Рівні',
    gives: 'Дає завдання', takes: 'Приймає завдання', shop: 'Продає', price: 'Ціна', standsIn: 'Де стоїть',
    from: 'Видає', to: 'Здати', chain: 'Ланцюжок', prev: 'Перед цим', next: 'Далі', cls: 'Клас',
    task: 'Що зробити', kill: 'Убити', need: 'Принести', useIt: 'Використати', bring: 'Віднести', reward: 'Нагорода', choice: 'На вибір', gold: 'Золото',
    result: 'Результат', chance: 'Шанс', ingredients: 'Ресурси', recipeFrom: 'Де взяти рецепт',
    ct: { title: 'Дерево крафту', make: 'Зробити', pcs: 'шт.', chance: 'З урахуванням шансу', chanceTip: 'У середньому: скільки спроб і ресурсів піде, якщо частина крафтів не вдасться',
      fold: 'Згорнути: візьму цей предмет готовим', unfold: 'Розгорнути рецепт', recipe: 'рецепт', crafts: 'крафтів: {n}', tries: '≈ спроб: {n}', gives: 'вийде {n}',
      total: 'Усього зібрати', hint: '▾ згортає підрецепт — тоді предмет рахується як готовий',
      shop: 'НПС', node: 'Збір', drop: 'Дроп', quest: 'Завдання', box: 'З', event: 'Івент', craft: 'Можна скрафтити', none: 'невідомо, де взяти', fee: 'Обробка на верстатах',
      pricePer: 'Ціна за шт.', cost: 'Разом', pricePh: 'ціна', priceTip: 'Ваша ціна за 1 шт. — запам\x27ятовується для всіх рецептів', priceNpc: 'Порожньо — ціна НПС; впишіть свою, якщо купуєте в гравців',
      craftCost: 'Вартість крафту', priced: '(ціна є для {n} з {all} ресурсів)' },
    nodeKind: { gather: 'Точка збору', ore: 'Рудне родовище', fish: 'Рибне місце' }, bait: 'Наживка', yields: 'Що дає', locsOf: 'Де є',
    marks: { npc: 'НПС', shop: 'Торговець', exit: 'Перехід', fish: 'Рибалка', craft: 'Майстерня', post: 'Пошта', infanta: 'Інфанта' },
    questsN: 'завдань: {n}', sellsN: 'товарів: {n}', andMore: '…і ще {n}',
    sk: { cls: 'Клас', classes: 'Класи', any: 'Усі класи', cost: 'Витрата', dist: 'Дальність', m: 'м', cast: 'Застосування', instant: 'миттєво', sec: 'сек.', cd: 'Перезарядка',
      weapon: 'Потрібно', byTal: 'Відкривається талантом', ult: 'Ульта', passive: 'Пасивний бонус', branch: 'Гілка', row: 'Ряд у гілці', active: 'Активний', passiveT: 'Пасивний',
      talents: 'Таланти, що змінюють це вміння', skills: 'Уміння в описі', mention: 'Згадується в уміннях', fx: 'Що робить', terms: 'Ефекти й особливості' },
    schemes: 'Кольорові схеми',
  },
  ru: {
    title: 'База', sub: 'Монстры, локации с картами, НПС, задания, рецепты, ресурсы, предметы — и где что взять',
    cardSigns: 'Знаки за обмен', toList: 'К списку', cats: { monster: 'Монстры', loc: 'Локации', npc: 'НПС', quest: 'Задания', event: 'Ивенты', recipe: 'Рецепты', res: 'Сбор и рыбалка', item: 'Снаряжение', card: 'Карты', stamp: 'Печати', skill: 'Умения', talent: 'Таланты', good: 'Предметы', loot: 'Добыча', thing: 'Предмет', ref: 'Справочник' },
    goods: { all: 'Все', fx: 'Эффект', box: 'Содержимое', more: 'Дополнительно', gift: 'В подарке', where: 'Где', gets: 'Получается', needs: 'Требуется', mons: 'Монстры', given: 'Выдаёт', feat: 'Особенности', make: 'Создание' },
    search: 'Поиск по всей базе…', empty: 'Ничего не найдено', pick: 'Выберите что-нибудь в списке слева', back: 'Назад', more: 'Показано {n} из {all} — уточните поиск',
    lvl: 'ур.', level: 'Уровень', hp: 'Жизни', race: 'Раса', element: 'Стихия', defense: 'Защита', exp: 'Опыт', mode: 'Атака',
    aggro: 'Агрессивный', yes: 'да', no: 'нет', event: 'Ивент', group: 'Группа', quest: 'Задание', summoned: 'Призывается', type: 'Тип',
    boss: 'босс', elite: 'элита', where: 'Где живёт', resp: 'респаун', toTimer: 'В таймер', chests: { title: 'Сундуки', any: 'Сундуки (все виды локации)', boss: 'Боссы и элитки', iron: 'Железные сундуки', gold: 'Золотые сундуки', crystal: 'Кристальные сундуки', spot: 'Место появления сундука', one: 'Здесь появляется', many: 'Здесь может появиться любой из них', area: 'Метка показывает небольшую область: сундук может стоять чуть в стороне.', click: 'Клик — что лежит в сундуке', pick: 'Клик — выбрать сундук', open: 'Открыть страницу сундука', on: 'Сундуки на карте: {n}' }, onMap: 'На карте', spawnOf: 'Респ на карте: {n}', spawnAll: 'Все метки',
    spawnEd: { edit: '✎ Ставить точки респа', done: '✓ Готово', here: 'На этой локации', others: 'Другие боссы и элитки', undo: '↶ Отменить', pts: 'точек: {n}',
      hint: 'Клик по карте — новая точка выбранного монстра · клик по его точке — убрать · клик по чужой точке — выбрать того монстра', saved: 'Сохранено в data/base-spawns.js', fail: 'Не удалось сохранить' },
    drops: { equip: 'Снаряжение', cards: 'Карты', drop: 'Добыча', cons: 'Расходники', questDrop: 'Для заданий', recipes: 'Рецепты', summon: 'Призыв' },
    src: { drop: 'Кто дропает', node: 'Сбор', shop: 'Продают', quest: 'Награда за задание', craft: 'Создаётся по рецепту', box: 'Содержится в', given: 'Выдаёт', event: 'Ивент', edition: 'Издание игры', season: 'Сезонное приключение', other: 'Ещё', station: 'Создаётся на станке', from: 'Создаётся из', start: 'Начальная экипировка класса', card: 'Шанс с карты (бонус карты)' },
    notes: { leaders: 'Падает с вожаков (любых)' },
    use: { recipe: 'Нужно для рецептов', quest: 'Нужно для заданий', coll: 'Нужно для коллекций', station: 'Компонент на станке', made: 'Из этого делают' },
    ev: { cat: 'Ивенты', yearly: 'Проводится регулярно', past: 'Больше не проводится', status: 'Статус', usual: 'Обычно', last: 'Последний раз', since: 'Введён', now: 'Идёт сейчас', left: 'ещё {t}', soon: 'Начнётся {d}', how: 'Как это работает', history: 'Когда проводился', toCal: 'Календарь', groups: { monsters: 'Монстры', npcs: 'НПС', locs: 'Локации', quests: 'Задания', chains: 'Цепочки заданий', mounts: 'Питомцы и ездовые', gear: 'Снаряжение', cards: 'Карты', transmog: 'Преобразцы', boxes: 'Коробки и сундуки', cons: 'Расходники и еда', trophies: 'Трофеи', goods: 'Другие предметы' } },
    whereGet: 'Где взять', usedFor: 'Где нужно', nobody: 'Неизвестно, откуда это берётся',
    equip: 'Надеть в калькуляторе', equipped: 'Надето: {slot}', cantEquip: 'Не подходит текущему классу ({cls}) или уровню',
    slots: 'Куда ставится', variants: 'Цвета печати', monsters: 'Монстры', npc: 'Торговцу',
    everywhere: 'Это не отдельная локация: так помечены монстры, которые могут появиться на любой локации, — ивентовых и бродячих.', map: 'Карта', npcsHere: 'НПС', questsHere: 'Задания', questsHereTip: 'Их дают НПС этой локации или выполняют здесь', exits: 'Переходы', resHere: 'Ресурсы', locType: 'Тип локации', levels: 'Уровни',
    gives: 'Даёт задания', takes: 'Принимает задания', shop: 'Продаёт', price: 'Цена', standsIn: 'Где стоит',
    from: 'Выдаёт', to: 'Сдать', chain: 'Цепочка', prev: 'Перед этим', next: 'Дальше', cls: 'Класс',
    task: 'Что сделать', kill: 'Убить', need: 'Принести', useIt: 'Использовать', bring: 'Отнести', reward: 'Награда', choice: 'На выбор', gold: 'Золото',
    result: 'Результат', chance: 'Шанс', ingredients: 'Ресурсы', recipeFrom: 'Где взять рецепт',
    ct: { title: 'Дерево крафта', make: 'Сделать', pcs: 'шт.', chance: 'С учётом шанса', chanceTip: 'В среднем: сколько попыток и ресурсов уйдёт, если часть крафтов не удастся',
      fold: 'Свернуть: возьму этот предмет готовым', unfold: 'Развернуть рецепт', recipe: 'рецепт', crafts: 'крафтов: {n}', tries: '≈ попыток: {n}', gives: 'выйдет {n}',
      total: 'Всего собрать', hint: '▾ сворачивает подрецепт — тогда предмет считается готовым',
      shop: 'НПС', node: 'Сбор', drop: 'Дроп', quest: 'Задание', box: 'Из', event: 'Ивент', craft: 'Можно скрафтить', none: 'неизвестно, где взять', fee: 'Обработка на станках',
      pricePer: 'Цена за шт.', cost: 'Итого', pricePh: 'цена', priceTip: 'Ваша цена за 1 шт. — запоминается для всех рецептов', priceNpc: 'Пусто — цена НПС; впишите свою, если покупаете у игроков',
      craftCost: 'Стоимость крафта', priced: '(цена есть для {n} из {all} ресурсов)' },
    nodeKind: { gather: 'Точка сбора', ore: 'Рудное месторождение', fish: 'Рыбное место' }, bait: 'Наживка', yields: 'Что даёт', locsOf: 'Где есть',
    marks: { npc: 'НПС', shop: 'Торговец', exit: 'Переход', fish: 'Рыбалка', craft: 'Мастерская', post: 'Почта', infanta: 'Инфанта' },
    questsN: 'заданий: {n}', sellsN: 'товаров: {n}', andMore: '…и ещё {n}',
    sk: { cls: 'Класс', classes: 'Классы', any: 'Все классы', cost: 'Расход', dist: 'Дальность', m: 'м', cast: 'Применение', instant: 'мгновенно', sec: 'сек.', cd: 'Перезарядка',
      weapon: 'Требуется', byTal: 'Открывается талантом', ult: 'Ульта', passive: 'Пассивный бонус', branch: 'Ветка', row: 'Ряд в ветке', active: 'Активный', passiveT: 'Пассивный',
      talents: 'Таланты, которые меняют это умение', skills: 'Умения в описании', mention: 'Упоминается в умениях', fx: 'Что делает', terms: 'Эффекты и особенности' },
    schemes: 'Цветовые схемы',
  },
  en: {
    title: 'Database', sub: 'Monsters, locations with maps, NPCs, quests, recipes, resources, items — and where to get what',
    cardSigns: 'Signs when exchanged', toList: 'To the list', cats: { monster: 'Monsters', loc: 'Locations', npc: 'NPCs', quest: 'Quests', event: 'Events', recipe: 'Recipes', res: 'Gathering & fishing', item: 'Gear', card: 'Cards', stamp: 'Stamps', skill: 'Skills', talent: 'Talents', good: 'Items', loot: 'Loot', thing: 'Item', ref: 'Reference' },
    goods: { all: 'All', fx: 'Effect', box: 'Contents', more: 'Also', gift: 'In the gift', where: 'Where', gets: 'Gives', needs: 'Needs', mons: 'Monsters', given: 'Given by', feat: 'Features', make: 'Crafting' },
    search: 'Search the whole database…', empty: 'Nothing found', pick: 'Pick something in the list on the left', back: 'Back', more: 'Showing {n} of {all} — narrow the search',
    lvl: 'lvl', level: 'Level', hp: 'Health', race: 'Race', element: 'Element', defense: 'Defence', exp: 'Experience', mode: 'Attack',
    aggro: 'Aggressive', yes: 'yes', no: 'no', event: 'Event', group: 'Group', quest: 'Quest', summoned: 'Summoned by', type: 'Type',
    boss: 'boss', elite: 'elite', where: 'Lives in', resp: 'respawn', toTimer: 'To the timer', chests: { title: 'Chests', any: 'Chests (all kinds of the location)', boss: 'Bosses and elites', iron: 'Iron chests', gold: 'Golden chests', crystal: 'Crystal chests', spot: 'A place where a chest appears', one: 'Appears here', many: 'Any of them can appear here', area: 'The marker shows a small area: the chest can stand a little to the side.', click: 'Click — what is in the chest', pick: 'Click — choose a chest', open: 'Open the chest’s page', on: 'Chests on the map: {n}' }, onMap: 'On the map', spawnOf: 'Spawns on the map: {n}', spawnAll: 'All markers',
    spawnEd: { edit: '✎ Place spawn points', done: '✓ Done', here: 'On this location', others: 'Other bosses and elites', undo: '↶ Undo', pts: 'points: {n}',
      hint: 'Click the map — a new point of the chosen monster · click its point — remove it · click another monster’s point — choose that monster', saved: 'Saved to data/base-spawns.js', fail: 'Could not save' },
    drops: { equip: 'Gear', cards: 'Cards', drop: 'Loot', cons: 'Consumables', questDrop: 'Quest items', recipes: 'Recipes', summon: 'Summons' },
    src: { drop: 'Dropped by', node: 'Gathering', shop: 'Sold by', quest: 'Quest reward', craft: 'Crafted by recipe', box: 'Found in', given: 'Given by', event: 'Event', edition: 'Game edition', season: 'Seasonal adventure', other: 'Also', station: 'Made on a station', from: 'Made from', start: 'Starting gear of', card: 'Chance from a card (card bonus)' },
    notes: { leaders: 'Drops from pack leaders (any)' },
    use: { recipe: 'Used in recipes', quest: 'Needed for quests', coll: 'Needed for collections', station: 'Station component', made: 'Made into' },
    ev: { cat: 'Events', yearly: 'Runs regularly', past: 'No longer runs', status: 'Status', usual: 'Usually', last: 'Last time', since: 'Added', now: 'Running now', left: '{t} left', soon: 'Starts {d}', how: 'How it works', history: 'When it ran', toCal: 'Calendar', groups: { monsters: 'Monsters', npcs: 'NPCs', locs: 'Locations', quests: 'Quests', chains: 'Quest chains', mounts: 'Pets and mounts', gear: 'Gear', cards: 'Cards', transmog: 'Transmogs', boxes: 'Boxes and chests', cons: 'Consumables and food', trophies: 'Trophies', goods: 'Other items' } },
    whereGet: 'Where to get', usedFor: 'Used for', nobody: 'Where it comes from is unknown',
    equip: 'Put on in the calculator', equipped: 'Put on: {slot}', cantEquip: 'Not for the current class ({cls}) or level',
    slots: 'Goes into', variants: 'Stamp colours', monsters: 'Monsters', npc: 'To a vendor',
    everywhere: 'Not a real location: this is how the monsters are marked that can turn up on any location — event and wandering ones.', map: 'Map', npcsHere: 'NPCs', questsHere: 'Quests', questsHereTip: 'Given by this location\'s NPCs or done here', exits: 'Exits', resHere: 'Resources', locType: 'Location type', levels: 'Levels',
    gives: 'Gives quests', takes: 'Takes quests', shop: 'Sells', price: 'Price', standsIn: 'Stands in',
    from: 'Given by', to: 'Turn in to', chain: 'Chain', prev: 'Before', next: 'Next', cls: 'Class',
    task: 'To do', kill: 'Kill', need: 'Bring', useIt: 'Use', bring: 'Deliver to', reward: 'Reward', choice: 'Choice of', gold: 'Gold',
    result: 'Result', chance: 'Chance', ingredients: 'Resources', recipeFrom: 'Where to get the recipe',
    ct: { title: 'Crafting tree', make: 'Make', pcs: 'pcs', chance: 'Count the chance', chanceTip: 'On average: how many tries and resources it takes when some crafts fail',
      fold: 'Collapse: I\'ll get this item ready-made', unfold: 'Expand the recipe', recipe: 'recipe', crafts: '{n} crafts', tries: '≈ {n} tries', gives: 'makes {n}',
      total: 'Total to gather', hint: '▾ collapses a sub-recipe — the item then counts as ready-made',
      shop: 'NPC', node: 'Gathering', drop: 'Drop', quest: 'Quest', box: 'From', event: 'Event', craft: 'Can be crafted', none: 'source unknown', fee: 'Station fees',
      pricePer: 'Price each', cost: 'Total', pricePh: 'price', priceTip: 'Your price for 1 piece — remembered for every recipe', priceNpc: 'Empty — the NPC price; type your own if you buy from players',
      craftCost: 'Crafting cost', priced: '(priced: {n} of {all} resources)' },
    nodeKind: { gather: 'Gathering point', ore: 'Ore vein', fish: 'Fishing spot' }, bait: 'Bait', yields: 'Yields', locsOf: 'Found in',
    marks: { npc: 'NPC', shop: 'Vendor', exit: 'Exit', fish: 'Fishing', craft: 'Workshop', post: 'Post', infanta: 'Infanta' },
    questsN: 'quests: {n}', sellsN: 'goods: {n}', andMore: '…and {n} more',
    sk: { cls: 'Class', classes: 'Classes', any: 'All classes', cost: 'Cost', dist: 'Range', m: 'm', cast: 'Cast', instant: 'instant', sec: 's', cd: 'Cooldown',
      weapon: 'Requires', byTal: 'Unlocked by a talent', ult: 'Ultimate', passive: 'Passive bonus', branch: 'Branch', row: 'Row in the branch', active: 'Active', passiveT: 'Passive',
      talents: 'Talents that change this skill', skills: 'Skills in the text', mention: 'Mentioned in skills', fx: 'What it does', terms: 'Effects and features' },
    schemes: 'Colour schemes',
  },
};
const BTX = () => BASE_T[lang] || BASE_T.ru;
const bget2 = (k, def) => { try { const v = localStorage.getItem('rqc.' + k); return v == null ? def : JSON.parse(v); } catch { return def; } };
const BS = { cat: bget2('baseCat', 'monster'), q: '', sel: bget2('baseSel', null), back: [], pane: 'list', listY: 0 };
const BCATS = ['monster', 'loc', 'npc', 'quest', 'event', 'recipe', 'res', 'item', 'good', 'card', 'stamp', 'skill', 'talent', 'ref'];
BS.sub = bget2('baseSub', '');

// ---------- the index (built on first use) ----------
const bnorm = s => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
// the «Знаки» a card gives when exchanged (data/card-signs.js, the same list the card scanner reads)
// the calculator and the wiki spell some cards differently: «Гоблина мародера» / «Гоблина-мародёра», «Феллура» / «Фелура»
const signKey = s => bnorm(s).replace(/[-‐–—]/g, ' ').replace(/\s+/g, ' ');
const SIGN_ALIAS = { 'карта воспитаницы соло': 'карта воспитанницы соло', 'карта воспитаника соло': 'карта воспитанника соло', 'карта феллура': 'карта фелура' };
let cardSignMap = null;
const cardSignsOf = name => {
  cardSignMap ||= new Map(Object.entries(window.RQ_CARD_SIGNS || {}).map(([n, s]) => [signKey(n), s]));
  const k = signKey(name);
  return cardSignMap.get(SIGN_ALIAS[k] || k);
};
// "Ледяная коса к.вд2сл", "Брюки ловца 1 слот", "Перчатки лучника 1СЛ", "Кинжал новичка ЭОГ" → the item itself
const bstrip = s => String(s || '').replace(/\s+\d+\s+слот(а|ов)?\s*$/i, '').replace(/\s*\d\s*сл\.?$/i, '').replace(/\s+к\.\s*\S+$/i, '').replace(/\s+Э[А-ЯЁ]{1,2}\d?$/, '').replace(/\s*\(Класс [A-ZА-Я]\)$/, '').trim();
// talents: the branch, the class it belongs to and every class that can take it (a base class's branch: its subclasses too)
const talBranch = tl => ctx.talentBranches && ctx.talentBranches.get(tl.branchId);
const talClassId = tl => (talBranch(tl) || {}).classId;
const talClass = tl => (ctx.classes.get(talClassId(tl)) || {}).name || '';
const talClasses = tl => { const id = talClassId(tl); return [...ctx.classes.values()].filter(c => c.id === id || c.baseId === id).map(c => c.name); };
// the skill names a talent's game text marks (yellow in the game): «"Скачок"» → скачок
const skKey = s => bnorm(String(s).replace(/["«»“”]/g, ''));
let TSK = null;
function talentSkills(tl) {
  if (!TSK) {
    TSK = new Map();
    for (const [id, byCls] of Object.entries((window.RQ_TALENTS_GAME || {}).ru || {})) {
      const set = new Set();
      for (const lines of Object.values(byCls)) for (const l of lines) for (const sg of l) if (Array.isArray(sg) && sg[0] === 'sk') set.add(skKey(sg[1]));
      TSK.set(+id, set);
    }
  }
  return TSK.get(tl.id) || new Set();
}
const skillSkills = sk => new Set((sk.refs || []).map(skKey));
// our own lines of what a skill does (data/base-skills.js, from tools/skill-notes.mjs + skill-notes-en.mjs) in the UI language
const skNotes = (x, k = 'notes') => (x[k] && (x[k][lang] || x[k].ru)) || [];
const skTerms = () => (window.RQ_BASE_SKILLS || {}).terms || {};
// a line as HTML: «a shared effect» and «another skill» get their colours
const skLine = n => esc(n).replace(/«([^»]+)»/g, (m, w) => (skTerms()[w] ? `«<span class="fx">${w}</span>»` : baseIndex().skillBy.has(skKey(w)) ? `«<span class="sk">${w}</span>»` : m));
const fmtSec = (v, t = BTX()) => (v >= 60 ? (v % 60 ? `${Math.floor(v / 60)} ${T.mShort} ${v % 60} ${t.sk.sec}` : `${v / 60} ${T.mShort}`) : `${v} ${t.sk.sec}`);
// a name of the Справочник (a season, a collection, an achievement) opens its table there
const refChip = (n, id) => bchip(n, baseIndex().refBy.has(id) ? { kind: 'ref', key: id } : null);
let BX = null;
function baseIndex() {
  if (BX) return BX;
  const W = window.RQ_BASE_WORLD || { locs: [], npcs: [], quests: [], recipes: [], nodes: [] };
  const special = m => !!m.event || /Ивент|Квест|Призыва/i.test(m.group || '') || !(m.locs || []).length;
  const monsters = (window.RQ_BASE_MONSTERS || []).slice().sort((a, b) => special(a) - special(b) || (a.level ?? 999) - (b.level ?? 999) || a.name.localeCompare(b.name, 'ru'));
  const items = [...ctx.equipment.values()].filter(i => i.inVersion !== false);
  // old cards («Древняя карта …», «Старинная карта …») are out of the calculator, but players still have them and trade
  // them for signs: those with a sign value stay in the Base
  const cards = [...ctx.cards.values()].filter(c => c.inVersion !== false && (!c.isLegacy || cardSignsOf(c.name) != null));
  const stamps = [...ctx.stamps.values()].filter(s => !s.isLegacy);
  const loot = (window.RQ_MARKET_ITEMS || []).filter(i => i.cat !== 'card');
  const goods = window.RQ_BASE_GOODS || [];
  const byName = list => new Map(list.map(x => [bnorm(x.name), x]));
  const X = { W, monsters, items, cards, stamps, loot, npcs: W.npcs, recipes: W.recipes,
    // quests: the story ones by level first, event and level-1 ones at the end
    quests: W.quests.slice().sort((a, b) => (!!a.event || (a.level ?? 0) <= 1) - (!!b.event || (b.level ?? 0) <= 1) || (a.level ?? 0) - (b.level ?? 0) || a.name.localeCompare(b.name, 'ru')), nodes: W.nodes,
    itemBy: byName(items), cardBy: byName(cards), lootBy: byName(window.RQ_MARKET_ITEMS || []), monBy: byName(monsters),
    events: window.RQ_BASE_EVENTS || [], eventBy: byName(window.RQ_BASE_EVENTS || []),
    refs: window.RQ_BASE_REF || [], refBy: new Map((window.RQ_BASE_REF || []).map(x => [x.id, x])),
    npcBy: byName(W.npcs), questBy: byName(W.quests), recipeBy: byName(W.recipes), nodeBy: byName(W.nodes) };

  // locations: the wiki's (map, markers) together with the ones the monsters name
  const locs = new Map();
  const loc = name => { if (!locs.has(name)) locs.set(name, { name, monsters: [], npcs: [], nodes: [] }); return locs.get(name); };
  for (const l of W.locs) Object.assign(loc(l.name), l);
  for (const m of monsters) for (const l of m.locs || []) loc(l.loc).monsters.push({ m, resp: l.resp });
  for (const n of W.npcs) for (const l of n.locs || []) loc(l).npcs.push(n);
  for (const n of W.nodes) for (const l of n.locs || []) loc(l).nodes.push(n);
  X.locs = [...locs.values()].sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  for (const l of X.locs) {
    l.monsters.sort((a, b) => (a.m.level ?? 999) - (b.m.level ?? 999));
    const lv = l.monsters.map(x => x.m.level).filter(v => v != null && v > 1);
    if (lv.length && l.name !== 'Все локации') { l.min = Math.min(...lv); l.max = Math.max(...lv); } // "everywhere" has no level range
  }
  X.locBy = new Map(X.locs.map(l => [l.name, l]));

  // where every name comes from, and what it is needed for
  const src = new Map(), use = new Map();
  const put = (map, name, kind, v) => { const k = bnorm(name); if (!k) return; if (!map.has(k)) map.set(k, {}); const o = map.get(k); (o[kind] ||= []).includes(v) || o[kind].push(v); };
  for (const m of monsters) {
    for (const x of m.equip || []) { put(src, bstrip(x), 'drop', m); put(src, 'Рецепт: ' + bstrip(x), 'drop', m); }
    for (const k of ['cards', 'drop', 'cons', 'questDrop', 'recipes']) for (const x of m[k] || []) put(src, x, 'drop', m);
  }
  for (const n of W.nodes) for (const d of n.drops || []) put(src, d.n, 'node', n);
  for (const n of W.npcs) for (const s of n.shop || []) put(src, s.n, 'shop', { npc: n, price: s.p });
  for (const q of W.quests) {
    for (const r of [...(q.reward || []), ...(q.choice || [])]) put(src, r.n, 'quest', q);
    for (const r of [...(q.need || []), ...(q.use || [])]) put(use, r.n, 'quest', q);
  }
  for (const r of W.recipes) {
    if (r.result) put(src, bstrip(r.result), 'craft', r);
    for (const x of r.res || []) put(use, x.n, 'recipe', r);
  }
  for (const g of goods) {
    for (const k of ['Дроп', 'ДопДроп', 'Подарок']) for (const x of (g.lists || {})[k] || []) put(src, x.n, 'box', g);
    for (const x of (g.lists || {})['Выдаёт'] || []) put(src, g.name, 'given', x.n);
  }
  X.goods = goods; X.goodBy = byName(goods);
  // class skills (data/base-skills.js) and the calculator's talents, by class and branch
  X.skills = ((window.RQ_BASE_SKILLS || {}).skills || []).slice();
  X.skillBy = byName(X.skills);
  X.talents = ctx.talents ? [...ctx.talents.values()].filter(tl => talBranch(tl)).sort((a, b) => talBranch(a).classId - talBranch(b).classId
    || talBranch(a).orderIndex - talBranch(b).orderIndex || a.h - b.h || a.v - b.v) : [];
  X.talentBy = byName(X.talents);
  // market items the wiki item pages do not cover stay as «loot»
  X.lootOnly = loot.filter(i => !X.goodBy.has(bnorm(i.name)));
  X.src = src; X.use = use;
  X.questsFrom = new Map(); X.questsTo = new Map(); X.questsAfter = new Map();
  const add = (map, k, v) => { if (!k) return; if (!map.has(k)) map.set(k, []); map.get(k).push(v); };
  for (const q of W.quests) { add(X.questsFrom, q.from, q); if (q.to && q.to !== q.from) add(X.questsTo, q.to, q); for (const p of q.prev || []) add(X.questsAfter, bnorm(p), q); }
  // colour schemes of a costume
  X.schemes = new Map();
  for (const g of goods) if (g.tpl === 'Цветовая схема' && (g.f || {})['Костюм']) add(X.schemes, bnorm(g.f['Костюм']), g);
  BX = X;
  return X;
}
const srcCache = new Map();
const eqv = (a, b) => a === b;
let WSN = null;
const wikiSrc = name => {
  if (!WSN) { WSN = new Map(); for (const [k, v] of Object.entries(window.RQ_BASE_SOURCES || {})) { const n = bnorm(k); WSN.set(n, [...(WSN.get(n) || []), ...v]); } }
  const a = bnorm(name), b = bnorm(bstrip(name));
  return [...(WSN.get(a) || []), ...(b !== a ? WSN.get(b) || [] : [])];
};
// name → a kind of source from BTX().notes (the wiki page says «Выпадают из вожаков» and names no monsters)
const SRC_NOTES = { 'осколок хрустальной реки': 'leaders' };
function sourcesOf(name) {
  const ck = bnorm(name);
  if (srcCache.has(ck)) return srcCache.get(ck);
  const X = baseIndex();
  const own = X.src.get(bnorm(bstrip(name))) || X.src.get(bnorm(name)) || {};
  const out = {};
  for (const [k, v] of Object.entries(own)) out[k] = v.slice();
  const add = (k, v, same = eqv) => { const l = (out[k] ||= []); if (!l.some(x => same(x, v))) l.push(v); };
  for (const [src, how, kind] of wikiSrc(name)) {
    if (kind === 'k') continue; // a collection needs the item
    if (kind === 'z') { add('card', src); continue; } // a card whose bonus gives a chance at the item
    const page = src.replace(/^Монстр\s+/, '').replace(/^Задание\s*[—-]\s*/, '');
    const g = X.goodBy.get(bnorm(src)), n = X.nodeBy.get(bnorm(src.replace(/\s*\(ресурс\)$/, '')));
    if (how === 'd' && kind === 'm') { const m = X.monBy.get(bnorm(page)); m ? add('drop', m) : add('other', src); }
    else if (how === 'd' && kind === 'e') add('event', src);
    else if ((how === 'b' || how === 'g') && g) add('box', g);
    else if ((how === 'b' && kind === 'x') || how === 'f' || n) n ? add('node', n) : add('other', src);
    else if (how === 'g' && kind === 'i') add('edition', src);
    else if (how === 's') { const p = X.npcBy.get(bnorm(src)); p ? add('shop', { npc: p, price: (p.shop || []).find(x => bnorm(x.n) === bnorm(name))?.p || '' }, (a, b) => a.npc === b.npc) : add('other', src); }
    else if (how === 'q' && kind === 'p') add('season', src.replace(/^Сезонное приключение\s*[—-]\s*/, ''));
    else if (how === 'q') { const q = X.questBy.get(bnorm(page)); q ? add('quest', q) : add('other', src); }
    else if (how === 'r') { const r = X.recipeBy.get(bnorm(src)); r ? add('craft', r) : add('other', src); }
    else if (how === 'w') add('station', src);
    else if (how === 'c') add('from', src);
    else if (how === 't') add('start', src);
    else if (how === 'u' || how === 'v') continue; // uses, see usesOf
    else add('other', src);
  }
  // nothing else known: an event item at least comes from its event
  if (!Object.keys(out).length) {
    const g = X.goodBy.get(bnorm(name)), ev = g && g.f && g.f['Ивент'];
    if (ev) add('event', ev);
    else for (const e of X.events) if (Object.values(e).some(v => Array.isArray(v) && v.includes(name))) { add('event', e.name); break; }
  }
  // a source the wiki only states in a note, with no list of monsters
  if (!Object.keys(out).length && SRC_NOTES[bnorm(name)]) add('note', SRC_NOTES[bnorm(name)]);
  srcCache.set(ck, out);
  return out;
}
function usesOf(name) {
  const out = Object.assign({}, baseIndex().use.get(bnorm(name)) || {});
  const coll = wikiSrc(name).filter(x => x[2] === 'k').map(x => x[0]);
  if (coll.length) out.coll = [...new Set(coll)];
  const w = wikiSrc(name);
  const st = w.filter(x => x[1] === 'u').map(x => x[0]); if (st.length) out.station = [...new Set(st)];
  const mk = w.filter(x => x[1] === 'v').map(x => x[0]); if (mk.length) out.made = [...new Set(mk)];
  return out;
}

const hideImg = e => { e.target.style.visibility = 'hidden'; };
// ---------- entries: { kind, key, name, icon, round, meta } ----------
const ph = kind => ({ loc: 'globe', npc: 'group', quest: 'book', recipe: 'calc', res: 'globe', event: 'calendar' }[kind] || 'book');
// a text of ours in the data: { ru, uk, en } → the current language; the wiki's own strings pass through
const rtr = v => (v && typeof v === 'object' && !Array.isArray(v) && 'ru' in v ? v[lang] || v.ru : v);
function iconOfName(name) {
  const X = baseIndex(), k = bnorm(bstrip(name));
  const it = X.itemBy.get(k); if (it) return IMG(it.imageId);
  const c = X.cardBy.get(bnorm(name)); if (c) return IMG(c.imageId);
  const l = X.lootBy.get(bnorm(name)); if (l) return MI_IMG(l.id);
  const W = window.RQ_BASE_ICONS || {};
  const f = W[name] || W[bstrip(name)];
  return f ? `../data/icons/${f}` : null;
}
function entryOf(kind, x) {
  const t = BTX();
  switch (kind) {
    case 'monster': return { kind, key: x.name, name: x.name, icon: x.img ? `../data/monsters/${x.img}` : null, round: true,
      meta: [x.level != null ? `${t.lvl} ${x.level}` : '', x.race, /босс/i.test(x.type || '') ? t.boss : /элит/i.test(x.type || '') ? t.elite : ''].filter(Boolean).join(' · ') };
    case 'item': return { kind, key: x.id, name: x.name, icon: IMG(x.imageId), meta: `${ctx.eqTypes.get(x.typeId)?.name || ''} · ${t.lvl} ${x.level}` };
    case 'card': { const s = cardSignsOf(x.name); return { kind, key: x.id, name: x.name, icon: IMG(x.imageId), meta: cardTypeLabel(x), tail: s == null ? '' : `${s} ${signsWord(s)}` }; }
    case 'stamp': return { kind, key: x.id, name: `${T.stampWord} ${x.name}`, icon: IMG(x.variants[x.variants.length - 1]?.color?.Image_Id), meta: `${x.variants.length} · ${t.variants.toLowerCase()}` };
    case 'loc': return { kind, key: x.name, name: x.name, icon: x.map ? `../data/maps/${x.map}` : null, cover: true, meta: [(x.type || [])[0], x.min != null ? `${t.lvl} ${x.min === x.max ? x.min : `${x.min}–${x.max}`}` : ''].filter(Boolean).join(' · ') };
    case 'loot': return { kind, key: x.id, name: x.name, icon: MI_IMG(x.id), meta: x.type || '' };
    case 'npc': return { kind, key: x.name, name: x.name, icon: x.img ? `../data/npcs/${x.img}` : null, round: true,
      meta: [(x.locs || [])[0], (baseIndex().questsFrom.get(x.name) || []).length ? fmtT(t.questsN, { n: baseIndex().questsFrom.get(x.name).length }) : '', (x.shop || []).length ? fmtT(t.sellsN, { n: x.shop.length }) : ''].filter(Boolean).join(' · ') };
    case 'quest': return { kind, key: x.name, name: x.name, icon: (n => n && n.img ? `../data/npcs/${n.img}` : null)(baseIndex().npcBy.get(bnorm(x.from))), round: true, meta: [x.level != null ? `${t.lvl} ${x.level}` : '', x.from, x.type].filter(Boolean).join(' · ') };
    case 'recipe': return { kind, key: x.name, name: x.name.replace(/^Рецепт:\s*/, ''), icon: iconOfName(x.result), meta: [`${t.chance} ${x.chance ?? '?'}%`, `${(x.res || []).length} ${t.ingredients.toLowerCase()}`].join(' · ') };
    case 'res': return { kind, key: x.name, name: x.name, icon: (x.drops || []).map(d => iconOfName(d.n)).find(Boolean) || null, meta: [t.nodeKind[x.kind], (x.locs || []).length ? `${t.locsOf.toLowerCase()}: ${x.locs.length}` : ''].filter(Boolean).join(' · ') };
    case 'good': return { kind, key: x.name, name: x.name, icon: iconOfName(x.name), meta: [(x.f || {})['Тип'] || x.cat, (x.f || {})['МинУровень'] ? `${t.lvl} ${x.f['МинУровень']}+` : '', (x.f || {})['Ивент']].filter(Boolean).join(' · ') };
    case 'thing': return { kind, key: x, name: x, icon: iconOfName(x), meta: '' };
    case 'skill': return { kind, key: x.name, name: x.name, icon: x.img ? `../data/skills/${x.img}` : null,
      meta: [(x.cls || [])[0] || t.sk.any, x.level != null ? `${t.lvl} ${x.level}` : ''].filter(Boolean).join(' · ') };
    case 'talent': return { kind, key: x.id, name: x.name, icon: IMG(x.imageId), meta: [talClass(x), (talBranch(x) || {}).name].filter(Boolean).join(' · ') };
    case 'ref': return { kind, key: x.id, name: rtr(x.name), icon: null, meta: rtr(x.group) };
    case 'event': return { kind, key: x.name, name: x.name, icon: x.img ? `../data/events/${x.img}` : null, cover: true,
      meta: [x.running ? evMonths(x) : t.ev.past, x.dates[0] ? x.dates[0].to.slice(0, 4) : ''].filter(Boolean).join(' · ') };
  }
  return null;
}
const entryCache = new Map();
function entriesOf(kind) {
  const ck = kind + ':' + lang;
  if (entryCache.has(ck)) return entryCache.get(ck);
  const X = baseIndex();
  const src = { event: X.events, monster: X.monsters, item: X.items, card: X.cards, stamp: X.stamps, loc: X.locs, loot: X.loot, good: X.goods, npc: X.npcs, quest: X.quests, recipe: X.recipes, res: X.nodes, skill: X.skills, talent: X.talents, ref: X.refs }[kind] || [];
  const list = src.map(x => entryOf(kind, x));
  if (kind === 'good') list.push(...X.lootOnly.map(x => entryOf('loot', x)));
  entryCache.set(ck, list);
  return list;
}
function findEntry(kind, key) {
  const X = baseIndex();
  const pick = (x) => x && { e: entryOf(kind, x), x };
  switch (kind) {
    case 'monster': return pick(X.monBy.get(bnorm(key)));
    case 'item': return pick(ctx.equipment.get(key));
    case 'card': return pick(ctx.cards.get(key));
    case 'stamp': return pick(ctx.stamps.get(key));
    case 'loc': return pick(X.locBy.get(key));
    case 'loot': return pick(MI_BY.get(key));
    case 'good': return pick(X.goodBy.get(bnorm(key)));
    case 'npc': return pick(X.npcBy.get(bnorm(key)));
    case 'quest': return pick(X.questBy.get(bnorm(key)));
    case 'recipe': return pick(X.recipeBy.get(bnorm(key)));
    case 'res': return pick(X.nodeBy.get(bnorm(key)));
    case 'thing': return { e: entryOf('thing', key), x: key };
    case 'event': return pick(X.eventBy.get(bnorm(key)));
    case 'ref': return pick(X.refBy.get(key));
    case 'skill': return pick(X.skillBy.get(bnorm(key)));
    case 'talent': return pick(ctx.talents && X.talents.includes(ctx.talents.get(+key)) ? ctx.talents.get(+key) : null);
  }
  return null;
}
// any name → the entry it opens, or null (an item, a card, loot, a recipe, an NPC, a monster, a location, or a «thing»
// the base knows sources or uses of)
function linkOfName(name) {
  const X = baseIndex(), k = bnorm(bstrip(name)), n = bnorm(name);
  const it = X.itemBy.get(k); if (it) return { kind: 'item', key: it.id };
  const c = X.cardBy.get(n); if (c) return { kind: 'card', key: c.id };
  if (X.recipeBy.has(n)) return { kind: 'recipe', key: X.recipeBy.get(n).name };
  if (X.goodBy.has(n)) return { kind: 'good', key: X.goodBy.get(n).name };
  const l = X.lootBy.get(n); if (l && l.cat !== 'card') return { kind: 'loot', key: l.id };
  if (X.eventBy.has(n)) return { kind: 'event', key: X.eventBy.get(n).name };
  if (X.npcBy.has(n)) return { kind: 'npc', key: X.npcBy.get(n).name };
  if (X.monBy.has(n)) return { kind: 'monster', key: X.monBy.get(n).name };
  if (X.locBy.has(name)) return { kind: 'loc', key: name };
  if (X.nodeBy.has(n)) return { kind: 'res', key: X.nodeBy.get(n).name };
  if (X.skillBy.has(n)) return { kind: 'skill', key: X.skillBy.get(n).name };
  if (X.talentBy.has(n)) return { kind: 'talent', key: X.talentBy.get(n).id };
  if (X.src.has(k) || X.src.has(n) || X.use.has(n)) return { kind: 'thing', key: name };
  return null;
}

// ---------- the view (after nwdb.info): a tree of sections on the left; on the right a table with filters, or one page ----------
const DB_T = {
  uk: { db: 'База даних', tools: 'Інструменти', filters: 'Фільтри', reset: 'Скинути', lvFrom: 'від', lvTo: 'до', onlyAggro: 'Лише агресивні', find: 'Знайти в цьому списку…',
    none: 'Нічого не знайдено — зніміть частину фільтрів', of: '{n} з {all}', name: 'Назва', found: 'Пошук: «{q}»', section: 'Розділ', moreN: 'ще {n}…', less: 'згорнути',
    type: 'Тип', norm: 'звичайний', bosses: 'Боси', elites: 'Еліти', norms: 'Звичайні', where: 'Де', from: 'Видає', price: 'Ціна', status: 'Статус', last: 'Востаннє',
    cat: 'Категорія', kind: 'Вид', quests: 'Завдань', goods: 'Товарів', monsters: 'Монстрів', ingr: 'Ресурсів', locs: 'Локацій', signs: 'Знаки', variants: 'Кольорів', toList: 'До списку', moreMaps: 'Ще карт: {n} — у списку вище', mode: 'Бій', elHits: 'Шкода по ньому за стихією атаки', elTip: 'Скільки шкоди завдає атака кожної стихії, у відсотках від звичайної (таблиця гри)', link: 'Посилання', linkTip: 'Скопіювати посилання на цю сторінку', linkCopied: 'Посилання скопійовано' },
  ru: { db: 'База данных', tools: 'Инструменты', filters: 'Фильтры', reset: 'Сбросить', lvFrom: 'от', lvTo: 'до', onlyAggro: 'Только агрессивные', find: 'Найти в этом списке…',
    none: 'Ничего не найдено — снимите часть фильтров', of: '{n} из {all}', name: 'Название', found: 'Поиск: «{q}»', section: 'Раздел', moreN: 'ещё {n}…', less: 'свернуть',
    type: 'Тип', norm: 'обычный', bosses: 'Боссы', elites: 'Элиты', norms: 'Обычные', where: 'Где', from: 'Выдаёт', price: 'Цена', status: 'Статус', last: 'Последний раз',
    cat: 'Категория', kind: 'Вид', quests: 'Заданий', goods: 'Товаров', monsters: 'Монстров', ingr: 'Ресурсов', locs: 'Локаций', signs: 'Знаки', variants: 'Цветов', toList: 'К списку', moreMaps: 'Ещё карт: {n} — в списке выше', mode: 'Бой', elHits: 'Урон по нему по стихии атаки', elTip: 'Сколько урона наносит атака каждой стихии, в процентах от обычного (таблица игры)', link: 'Ссылка', linkTip: 'Скопировать ссылку на эту страницу', linkCopied: 'Ссылка скопирована' },
  en: { db: 'Database', tools: 'Tools', filters: 'Filters', reset: 'Reset', lvFrom: 'from', lvTo: 'to', onlyAggro: 'Aggressive only', find: 'Find in this list…',
    none: 'Nothing found — remove some filters', of: '{n} of {all}', name: 'Name', found: 'Search: “{q}”', section: 'Section', moreN: '{n} more…', less: 'show less',
    type: 'Type', norm: 'normal', bosses: 'Bosses', elites: 'Elites', norms: 'Normal', where: 'Where', from: 'Given by', price: 'Price', status: 'Status', last: 'Last time',
    cat: 'Category', kind: 'Kind', quests: 'Quests', goods: 'Goods', monsters: 'Monsters', ingr: 'Resources', locs: 'Locations', signs: 'Signs', variants: 'Colours', toList: 'To the list', moreMaps: '{n} more maps — in the list above', mode: 'Combat', elHits: 'Damage to it by attack element', elTip: 'How much damage an attack of each element deals, in percent of normal (the game\'s table)', link: 'Link', linkTip: 'Copy a link to this page', linkCopied: 'Link copied' },
};
const DBT = () => DB_T[lang] || DB_T.ru;
const DB_GLYPH = { monster: '☠', loc: '⌖', npc: '☺', quest: '!', event: '✦', recipe: '⚗', res: '⛏', item: '⚔', good: '◈', card: '▣', stamp: '✪', skill: '✧', talent: '★', ref: '≡', maped: '✎' };
const DB_PER = 50;
// filters, sorting and the page of every section live while the program runs
BS.f = {}; BS.sort = {}; BS.page = {}; BS.tabs = {}; BS.navMore = false;
const dbF = kind => (BS.f[kind] ||= { sets: kind === 'good' && BS.sub ? { cat: [BS.sub] } : {}, lmin: '', lmax: '', aggro: false, q: '' });
const monT = m => (/босс/i.test(m.type || '') ? 'boss' : /элит/i.test(m.type || '') ? 'elite' : 'norm');
const monLabel = k => (k === 'boss' ? BTX().boss : k === 'elite' ? BTX().elite : DBT().norm);
const EL_COLOR = { 'Нейтрал': '#c9c2b2', 'Воздух': '#9fe0ff', 'Земля': '#c99a5b', 'Огонь': '#ff7b4f', 'Вода': '#4fa6ff', 'Хаос': '#b07bff', 'Яд': '#86d46d', 'Все': '#e6b85c' };
const elDot = v => (v ? h('span', { class: 'db-el' }, h('i', { style: `background:${EL_COLOR[String(v).split(' ')[0]] || '#888'}` }), v) : '—');
// how hard an attack of each element hits a monster of the given element («Земля 3»): the game's own table
// (Monster_element_level → Monster_damage_modifier); a neutral monster has one row only, for every level
const EL_NAMES = { uk: { Огонь: 'Вогонь', Вода: 'Вода', Земля: 'Земля', Воздух: 'Повітря', Хаос: 'Хаос', Яд: 'Отрута', Нейтральный: 'Нейтральна' },
  en: { Огонь: 'Fire', Вода: 'Water', Земля: 'Earth', Воздух: 'Air', Хаос: 'Chaos', Яд: 'Poison', Нейтральный: 'Neutral' } };
const elName = n => (EL_NAMES[lang] || {})[n] || n;
function elHits(el) {
  const T = window.RQDATA || {}, m = String(el || '').match(/^(\S+)(?:\s+(\d))?/);
  const E = m && (T.Element || []).find(e => e.Name.startsWith(m[1]));
  if (!E) return null;
  const lv = (T.Monster_element_level || []).filter(r => r.Element_Id === E.Id);
  const row = lv.find(r => r.Level === +(m[2] || 1)) || lv[lv.length - 1];
  if (!row) return null;
  const out = (T.Monster_damage_modifier || []).filter(r => r.DefElement_Id === row.Id).map(r => ({ e: T.Element.find(x => x.Id === r.AttElement_Id), p: r.DamagePercent })).filter(r => r.e);
  return out.length ? out.sort((a, b) => b.p - a.p || a.e.Id - b.e.Id) : null;
}
const dbNum = v => (v == null || v === '' ? '—' : fmtNum(v));
const dbMany = list => (list.length ? h('span', { class: 'db-many' }, list[0], list.length > 1 ? h('em', null, ' +' + (list.length - 1)) : null) : '—');

// rows of a section: { kind, x, e } — the raw thing and its entry
const DBR = new Map();
function dbSource(kind) {
  const X = baseIndex();
  return { event: X.events, monster: X.monsters, item: X.items, card: X.cards, stamp: X.stamps, loc: X.locs, good: X.goods, npc: X.npcs, quest: X.quests, recipe: X.recipes, res: X.nodes, skill: X.skills, talent: X.talents, ref: X.refs }[kind] || [];
}
function rowsOf(kind) {
  const ck = kind + ':' + lang;
  if (DBR.has(ck)) return DBR.get(ck);
  const rows = dbSource(kind).map(x => ({ kind, x, e: entryOf(kind, x) }));
  if (kind === 'good') rows.push(...baseIndex().lootOnly.map(x => ({ kind: 'loot', x, e: entryOf('loot', x) })));
  DBR.set(ck, rows);
  return rows;
}
const dbCount = kind => dbSource(kind).length + (kind === 'good' ? baseIndex().lootOnly.length : 0);

// the columns of each section's table (the name with its icon always comes first); hide = not on a phone
function dbCols(kind) {
  const t = BTX(), d = DBT(), X = baseIndex();
  const lv = { k: 'lv', label: t.level, num: true, get: r => r.x.level ?? -1, cell: r => r.x.level ?? '—' };
  switch (kind) {
    case 'monster': return [lv,
      { k: 'type', label: d.type, get: r => ['boss', 'elite', 'norm'].indexOf(monT(r.x)), cell: r => h('span', { class: 'db-tag ' + monT(r.x) }, monLabel(monT(r.x))) },
      { k: 'el', label: t.element, hide: true, get: r => r.x.element || '', cell: r => elDot(r.x.element) },
      { k: 'hp', label: t.hp, num: true, hide: true, get: r => r.x.hp ?? -1, cell: r => dbNum(r.x.hp) },
      { k: 'exp', label: t.exp, num: true, hide: true, get: r => r.x.exp ?? -1, cell: r => dbNum(r.x.exp) },
      { k: 'where', label: t.where, hide: true, get: r => (r.x.locs || [])[0]?.loc || '', cell: r => dbMany((r.x.locs || []).map(l => l.loc)) }];
    case 'loc': return [
      { k: 'lv', label: t.levels, num: true, get: r => r.x.min ?? -1, cell: r => (r.x.min != null ? (r.x.min === r.x.max ? r.x.min : `${r.x.min}–${r.x.max}`) : '—') },
      { k: 'mon', label: d.monsters, num: true, hide: true, get: r => r.x.monsters.length, cell: r => dbNum(r.x.monsters.length || null) },
      { k: 'npc', label: t.npcsHere, num: true, hide: true, get: r => r.x.npcs.length, cell: r => dbNum(r.x.npcs.length || null) },
      { k: 'chest', label: t.chests.title, hide: true, get: r => chestsOf(r.x.name).length, cell: r => h('span', { class: 'db-chests' }, chestsOf(r.x.name).map(n => { const i = h('i', { title: n }); i.innerHTML = chestSvg(CHEST[n]); return i; })) }];
    case 'npc': return [
      { k: 'where', label: t.standsIn, get: r => (r.x.locs || [])[0] || '', cell: r => dbMany(r.x.locs || []) },
      { k: 'q', label: d.quests, num: true, get: r => (X.questsFrom.get(r.x.name) || []).length, cell: r => dbNum((X.questsFrom.get(r.x.name) || []).length || null) },
      { k: 'shop', label: d.goods, num: true, hide: true, get: r => (r.x.shop || []).length, cell: r => dbNum((r.x.shop || []).length || null) }];
    case 'quest': return [lv,
      { k: 'from', label: d.from, hide: true, get: r => r.x.from || '', cell: r => r.x.from || '—' },
      { k: 'type', label: d.type, get: r => r.x.type || '', cell: r => r.x.type || '—' },
      { k: 'exp', label: t.exp, num: true, hide: true, get: r => r.x.exp || 0, cell: r => dbNum(r.x.exp || null) },
      { k: 'gold', label: t.gold, num: true, hide: true, get: r => r.x.gold || 0, cell: r => (r.x.gold ? priceEl(r.x.gold) : '—') }];
    case 'event': return [
      { k: 'st', label: d.status, get: r => (r.x.running ? 0 : 1), cell: r => h('span', { class: 'db-tag ' + (r.x.running ? 'on' : 'norm') }, r.x.running ? t.ev.yearly : t.ev.past) },
      { k: 'last', label: d.last, hide: true, get: r => (r.x.dates[0] || {}).to || '', cell: r => (r.x.dates[0] ? evRange(r.x.dates[0]) : '—') }];
    case 'recipe': return [
      { k: 'ch', label: t.chance, num: true, get: r => r.x.chance ?? -1, cell: r => (r.x.chance != null ? r.x.chance + '%' : '—') },
      { k: 'res', label: d.ingr, num: true, get: r => (r.x.res || []).length, cell: r => (r.x.res || []).length }];
    case 'res': return [
      { k: 'kind', label: d.kind, get: r => t.nodeKind[r.x.kind] || '', cell: r => t.nodeKind[r.x.kind] || '—' },
      { k: 'locs', label: d.locs, num: true, get: r => (r.x.locs || []).length, cell: r => dbNum((r.x.locs || []).length || null) }];
    case 'item': return [
      { k: 'type', label: d.type, get: r => ctx.eqTypes.get(r.x.typeId)?.name || '', cell: r => ctx.eqTypes.get(r.x.typeId)?.name || '—' }, lv];
    case 'good': return [
      { k: 'cat', label: d.cat, get: r => (r.kind === 'loot' ? r.x.type : r.x.cat) || '', cell: r => (r.kind === 'loot' ? r.x.type : r.x.cat) || '—' },
      { k: 'lv', label: t.level, num: true, hide: true, get: r => +((r.x.f || {})['МинУровень'] || -1), cell: r => (r.x.f || {})['МинУровень'] || '—' },
      { k: 'price', label: d.price, num: true, hide: true, get: r => +((r.kind === 'loot' ? r.x.npc : (r.x.f || {})['Цена']) ?? -1), cell: r => { const p = r.kind === 'loot' ? r.x.npc : (r.x.f || {})['Цена']; return p != null && p !== '' ? priceEl(p) : '—'; } }];
    case 'card': return [
      { k: 'type', label: d.type, get: r => cardTypeLabel(r.x), cell: r => cardTypeLabel(r.x) },
      { k: 'signs', label: d.signs, num: true, get: r => cardSignsOf(r.x.name) ?? -1, cell: r => dbNum(cardSignsOf(r.x.name)) }];
    case 'stamp': return [{ k: 'var', label: d.variants, num: true, get: r => r.x.variants.length, cell: r => r.x.variants.length }];
    case 'skill': return [lv,
      { k: 'cls', label: t.sk.cls, get: r => (r.x.cls || [])[0] || '', cell: r => (r.x.cls || []).join(', ') || t.sk.any },
      { k: 'cost', label: t.sk.cost, num: true, hide: true, get: r => parseFloat(r.x.cost) || -1, cell: r => r.x.cost || '—' },
      { k: 'cd', label: t.sk.cd, num: true, hide: true, get: r => r.x.cd ?? -1, cell: r => (r.x.cd != null ? fmtSec(r.x.cd) : '—') }];
    case 'talent': return [
      { k: 'cls', label: t.sk.cls, get: r => talClassId(r.x) ?? 99, cell: r => talClass(r.x) || '—' },
      { k: 'br', label: t.sk.branch, get: r => (talBranch(r.x) || {}).name || '', cell: r => (talBranch(r.x) || {}).name || '—' },
      { k: 'act', label: d.type, hide: true, get: r => (r.x.active ? 0 : 1), cell: r => (r.x.active ? t.sk.active : t.sk.passiveT) }];
    case 'ref': return [{ k: 'grp', label: d.section, get: r => rtr(r.x.group) || '', cell: r => rtr(r.x.group) || '—' }];
    case 'found': return [{ k: 'sec', label: d.section, get: r => t.cats[r.e.kind] || '', cell: r => t.cats[r.e.kind] || '' },
      { k: 'meta', label: '', hide: true, get: r => r.e.meta || '', cell: r => r.e.meta || '' }];
  }
  return [];
}
// the small line under a name
function dbSub(r) {
  const t = BTX(), x = r.x;
  switch (r.kind) {
    case 'monster': return [x.race, x.aggro ? t.aggro.toLowerCase() : ''].filter(Boolean).join(' · ');
    case 'loc': return (x.type || []).join(', ');
    case 'quest': return x.chain || x.event || '';
    case 'recipe': return x.result || '';
    case 'npc': return x.race || x.event || '';
    case 'item': case 'good': case 'loot': case 'card': case 'stamp': case 'ref': case 'res': case 'event': return r.e.tail || '';
    case 'skill': return [x.ult ? t.sk.ult : '', ...(x.weapon || []).filter(w => w !== 'Талант')].filter(Boolean).join(' · ');
    case 'talent': return '';
  }
  return r.e.meta || '';
}
// the filters of each section: chips over a field (of → a value or a list of values), a level range, aggressive only
function dbFilters(kind) {
  const t = BTX(), d = DBT();
  switch (kind) {
    case 'monster': return { chips: [{ k: 'type', label: d.type, of: r => monT(r.x), name: monLabel, order: ['boss', 'elite', 'norm'] },
      { k: 'race', label: t.race, of: r => r.x.race }, { k: 'el', label: t.element, of: r => (r.x.element || '').split(' ')[0] },
      { k: 'def', label: t.defense, of: r => r.x.defense, order: ['Нет', 'Низкая', 'Средняя', 'Высокая'] }, { k: 'mode', label: d.mode, of: r => r.x.mode },
      { k: 'event', label: t.event, of: r => r.x.event }], level: r => r.x.level, aggro: true };
    case 'loc': return { chips: [{ k: 'type', label: t.locType, of: r => r.x.type || [] }], level: r => r.x.min };
    case 'quest': return { chips: [{ k: 'type', label: d.type, of: r => r.x.type }, { k: 'cls', label: BTX().cls, of: r => r.x.cls || [] }, { k: 'event', label: BTX().event, of: r => r.x.event }], level: r => r.x.level };
    case 'item': return { chips: [{ k: 'type', label: d.type, of: r => ctx.eqTypes.get(r.x.typeId)?.name }, { k: 'cls', label: t.cls, of: r => itemBaseClasses(r.x), order: baseClassNames() }], level: r => r.x.level };
    case 'good': return { chips: [{ k: 'cat', label: d.cat, of: r => (r.kind === 'loot' ? r.x.type : r.x.cat) }] };
    case 'res': return { chips: [{ k: 'kind', label: d.kind, of: r => t.nodeKind[r.x.kind] }] };
    case 'card': return { chips: [{ k: 'type', label: d.type, of: r => cardTypeLabel(r.x) }] };
    case 'event': return { chips: [{ k: 'st', label: d.status, of: r => (r.x.running ? t.ev.yearly : t.ev.past) }] };
    case 'skill': return { chips: [{ k: 'cls', label: t.sk.cls, of: r => r.x.cls || [] }, { k: 'ult', label: t.sk.ult, of: r => (r.x.ult ? t.sk.ult : null) }], level: r => r.x.level };
    case 'talent': return { chips: [{ k: 'cls', label: t.sk.cls, of: r => talClass(r.x) }, { k: 'br', label: t.sk.branch, of: r => (talBranch(r.x) || {}).name },
      { k: 'act', label: d.type, of: r => (r.x.active ? t.sk.active : t.sk.passiveT) }] };
  }
  return { chips: [] };
}
// who can wear a thing, by the four first classes (a thing for a Thief's later class counts as the Thief's)
const baseClassNames = () => [...ctx.classes.values()].filter(c => c.baseId == null && ctx.itemClassConditions && [...ctx.classes.values()].some(x => x.baseId === c.id)).map(c => c.name);
const IBC = new Map();
function itemBaseClasses(item) {
  if (IBC.has(item.id)) return IBC.get(item.id);
  const l = ctx.itemClassConditions(item);
  const v = l.length ? [...new Set(l.map(id => { const c = ctx.classes.get(id); return (c.baseId != null ? ctx.classes.get(c.baseId) : c).name; }))] : baseClassNames();
  IBC.set(item.id, v);
  return v;
}
function dbFiltered(kind) {
  const F = dbF(kind), spec = dbFilters(kind), q = F.q.trim();
  return rowsOf(kind).filter(r => spec.chips.every(c => { const s = F.sets[c.k]; if (!s || !s.length) return true; const v = c.of(r); return Array.isArray(v) ? v.some(y => s.includes(y)) : s.includes(v); })
    && (!spec.level || ((F.lmin === '' || (spec.level(r) ?? -1) >= +F.lmin) && (F.lmax === '' || (spec.level(r) ?? 1e9) <= +F.lmax)))
    && (!F.aggro || r.x.aggro) && (!q || matches(q, r.e.name)));
}
const dbActive = kind => { const F = dbF(kind); return Object.values(F.sets).reduce((n, s) => n + s.length, 0) + (F.lmin !== '' ? 1 : 0) + (F.lmax !== '' ? 1 : 0) + (F.aggro ? 1 : 0); };

function openBase(kind, key, { push = true, spot = null, url = 'push' } = {}) {
  if (typeof popView === 'function') popView(kind, key); // «Популярне» (popular.js)
  // from a list a new way starts: «Назад» leads back to that list, not to pages seen before it
  if (BS.pane !== 'view') BS.back = [];
  else if (push && BS.sel && !(BS.sel.kind === kind && BS.sel.key === key)) BS.back.push(BS.sel);
  BS.sel = { kind, key };
  BS.spot = spot;
  store.set('baseSel', BS.sel);
  // what was opened last, for the home page (kept between starts)
  store.set('baseRecent', [BS.sel, ...store.get('baseRecent', []).filter(r => !(r.kind === kind && String(r.key) === String(key)))].slice(0, 8));
  basePane('view', false);
  baseUrl(url);
  if (tab !== 'base') { switchTool('base'); return; }
  drawBaseDetail();
  drawNav();
}
// the site's address follows the Base: rqcalc.com/#base/<kind>/<key> opens that page, the browser's «Back» goes back
const baseHash = (kind, key) => `#base/${kind}/${encodeURIComponent(key)}`;
const baseLink = (kind, key) => SITE_URL + baseHash(kind, key);
function baseUrl(mode) {
  if (!window.RQC_WEB || !mode) return;
  const want = BS.pane === 'view' && BS.sel ? baseHash(BS.sel.kind, BS.sel.key) : '';
  if (location.hash === want) return;
  // rqb: 1 — an entry the Base made itself, so its «Back» button may step back in the browser's history
  const st = mode === 'push' ? { rqb: 1 } : { rqb: (history.state && history.state.rqb) || 0 };
  history[mode === 'push' ? 'pushState' : 'replaceState'](st, '', location.pathname + location.search + want);
}
function baseRoute() {
  const m = location.hash.match(/^#base\/(\w+)\/(.+)$/);
  if (!m) return null;
  let key; try { key = decodeURIComponent(m[2]); } catch { return null; }
  if (/^\d+$/.test(key) && findEntry(m[1], +key)) return { kind: m[1], key: +key };
  return findEntry(m[1], key) ? { kind: m[1], key } : null;
}
// a link from outside (typed, pasted, a search result): open its page and keep the address
function openBaseLink() {
  if (!/^#base\//.test(location.hash)) return;
  let r = null; try { r = baseRoute(); } catch { /* the index is not ready: nothing to open */ }
  // the browser's own steps (popstate) have shown this page already
  if (r && tab === 'base' && BS.pane === 'view' && BS.sel && BS.sel.kind === r.kind && String(BS.sel.key) === String(r.key)) return;
  if (!r) { history.replaceState(null, '', location.pathname + location.search); if (tab !== 'base') switchTool('base'); return; }
  BS.pane = 'list';
  openBase(r.kind, r.key, { url: false });
}
document.addEventListener('DOMContentLoaded', openBaseLink);
window.addEventListener('hashchange', openBaseLink);
// the browser's «Back» / «Forward»: the page of that entry, or the list
window.addEventListener('popstate', () => {
  if (!window.RQC_WEB) return;
  const r = baseRoute();
  if (r) {
    const top = BS.back[BS.back.length - 1];
    if (top && top.kind === r.kind && String(top.key) === String(r.key)) BS.back.pop();
    else if (BS.sel && BS.pane === 'view') BS.back.push(BS.sel);
    openBase(r.kind, r.key, { push: false, url: false });
  } else if (tab === 'base' && BS.pane === 'view') { BS.back = []; basePane('list', false); drawNav(); }
});
// «Назад» on a page: on the site it is the browser's own step back, so both ways agree
function baseBack() {
  if (window.RQC_WEB && history.state && history.state.rqb === 1) { history.back(); return; }
  const p = BS.back.pop();
  if (p) openBase(p.kind, p.key, { push: false, url: 'replace' }); else basePane('list', 'replace');
}
// the list or the opened page; the list keeps its place while a page is open
const basePhone = () => matchMedia('(max-width: 760px)').matches;
const dbScroller = () => (basePhone() ? null : document.getElementById('dbMain'));
function basePane(p, url = 'push') {
  const was = BS.pane, sc = dbScroller();
  BS.pane = p;
  if (p === 'list' && was === 'view') baseUrl(url);
  const w = document.querySelector('.db');
  const y = () => (sc ? sc.scrollTop : scrollY), to = v => (sc ? (sc.scrollTop = v) : scrollTo(0, v));
  // the list's place is read before it is hidden (a phone's page gets shorter then)
  if (p === 'view' && was !== 'view' && w) BS.listY = y();
  if (w) w.classList.toggle('view', p === 'view');
  if (p === 'view') to(0); else if (was === 'view') to(BS.listY || 0);
}
// kept for the code that only moves a highlight (the list and the page are not side by side any more)
function markBaseList() {}

function renderBase(el) {
  const t = BTX();
  if (BS.cat === 'maped' && !mpTabOn()) BS.cat = 'loc';
  if (BS.cat === 'pop' && !popOn()) BS.cat = 'monster';
  if (!BS.sel || !findEntry(BS.sel.kind, BS.sel.key)) BS.pane = 'list';
  const search = h('input', { class: 'inp db-search', placeholder: t.search, value: BS.q, spellcheck: false });
  // the list is drawn once typing pauses: a whole-Base search over thousands of names on every key lags on a phone
  let qt = 0;
  search.addEventListener('input', () => { clearTimeout(qt); qt = setTimeout(() => { BS.q = search.value; BS.page.found = 1; if (BS.pane === 'view') basePane('list'); drawBaseList(); drawNav(); }, 120); });
  el.append(h('div', { class: 'db' + (BS.pane === 'view' ? ' view' : '') },
    h('nav', { class: 'db-nav' }, search, h('div', { id: 'dbTree' })),
    h('div', { class: 'db-main', id: 'dbMain' }, h('div', { class: 'db-listview', id: 'dbList' }), h('div', { class: 'db-page', id: 'baseDetail' }))));
  drawNav();
  drawBaseList();
  drawBaseDetail();
  if (BS.pane === 'view' && dbScroller()) dbScroller().scrollTop = 0;
  // the players' points arrive: «Редактор карт» appears in the tree (or gets its new numbers)
  mpLoad().then(diff => { if (!document.getElementById('dbTree')) return; drawNav(); if (diff) mpTabRefresh(); });
  // «Популярне» appears in the tree once the server answers
  popProbe().then(() => { if (document.getElementById('dbTree')) drawNav(); });
}
// a section of the tree: the whole list, or a preset of its filters (bosses, a category of items)
function dbGo(cat, preset) {
  BS.cat = cat; BS.q = ''; store.set('baseCat', cat);
  if (preset) { const F = dbF(cat); F.sets = { ...preset }; F.q = ''; F.lmin = F.lmax = ''; F.aggro = false; }
  BS.page[cat] = 1;
  const s = document.querySelector('.db-search'); if (s) s.value = '';
  basePane('list');
  drawNav(); drawBaseList();
  const sc = dbScroller(); if (sc) sc.scrollTop = 0; else scrollTo(0, 0);
}
function drawNav() {
  const el = document.getElementById('dbTree');
  if (!el) return;
  const t = BTX(), d = DBT(), q = BS.q.trim(), cur = q ? null : BS.pane === 'view' && BS.sel ? ({ loot: 'good', thing: 'good' }[BS.sel.kind] || BS.sel.kind) : BS.cat;
  const F = c => dbF(c).sets;
  const one = (c, k, v) => { const s = F(c)[k] || []; return s.length === 1 && s[0] === v && Object.values(F(c)).flat().length === 1; };
  const item = (label, n, on, onclick, glyph, sub) => h('a', { class: 'db-ti' + (on ? ' on' : '') + (sub ? ' sub' : ''), onclick }, glyph != null ? h('i', null, glyph) : null, h('span', null, label), n != null ? h('small', null, fmtNum(n)) : null);
  const kids = [popOn() ? item(POPT().tab, null, cur === 'pop', () => dbGo('pop'), '🔥') : null, h('h4', null, d.db)].filter(Boolean);
  for (const c of BCATS) {
    const plain = cur === c && !(BS.pane === 'list' && Object.values(F(c)).flat().length && (c === 'monster' || c === 'good'));
    kids.push(item(t.cats[c], dbCount(c), plain, () => dbGo(c, {}), DB_GLYPH[c]));
    if (c === 'monster') {
      const box = h('div', { class: 'db-tsub' });
      for (const [v, label] of [['boss', d.bosses], ['elite', d.elites], ['norm', d.norms]]) box.append(item(label, baseIndex().monsters.filter(m => monT(m) === v).length, cur === 'monster' && BS.pane === 'list' && one('monster', 'type', v), () => dbGo('monster', { type: [v] }), null, true));
      kids.push(box);
    }
    if (c === 'good') {
      const cnt = new Map();
      for (const g of baseIndex().goods) cnt.set(g.cat, (cnt.get(g.cat) || 0) + 1);
      const cats = [...cnt.entries()].sort((a, b) => b[1] - a[1]), N = 7;
      const box = h('div', { class: 'db-tsub' });
      for (const [v, n] of BS.navMore ? cats : cats.slice(0, N)) box.append(item(v, n, cur === 'good' && BS.pane === 'list' && one('good', 'cat', v), () => dbGo('good', { cat: [v] }), null, true));
      if (cats.length > N) box.append(h('a', { class: 'db-ti sub more', onclick: () => { BS.navMore = !BS.navMore; drawNav(); } }, h('span', null, BS.navMore ? d.less : fmtT(d.moreN, { n: cats.length - N }))));
      kids.push(box);
    }
  }
  if (mpTabOn()) {
    const left = mpLocs().filter(l => !mpDone(l.name)).length;
    kids.push(h('h4', null, d.tools), item(MPT().tab.replace(/^✎\s*/, ''), left, cur === 'maped', () => dbGo('maped'), DB_GLYPH.maped));
  }
  el.replaceChildren(...kids);
}

// a row of the Base's own lists that are not tables (the map editor, the home page's search)
function baseRow(e, showCat, onclick) {
  const on = BS.sel && BS.sel.kind === e.kind && BS.sel.key === e.key;
  const row = h('div', { class: 'bs-row' + (on ? ' on' : ''), onclick: onclick || (() => openBase(e.kind, e.key, { push: false })) },
    e.icon ? h('img', { class: 'bs-ic' + (e.round ? ' round' : '') + (e.cover ? ' cover' : ''), src: e.icon, loading: 'lazy', decoding: 'sync', draggable: 'false', onerror: hideImg }) : h('span', { class: 'bs-ic ph' }, iconEl(ph(e.kind))),
    h('div', { class: 'bs-name' }, e.name, h('small', null, (showCat ? BTX().cats[e.kind] + ' · ' : '') + [e.meta, e.tail].filter(Boolean).join(' · '))));
  row._bs = e;
  return row;
}
const dbIcon = e => (e.icon ? h('img', { class: 'db-ic' + (e.round ? ' round' : '') + (e.cover ? ' cover' : '') + (e.kind === 'monster' && e._t ? ' ' + e._t : ''), src: e.icon, loading: 'lazy', decoding: 'sync', draggable: 'false', onerror: hideImg })
  : h('span', { class: 'db-ic ph' }, iconEl(ph(e.kind))));

// the whole Base's search, best first: the name itself, then names that start with it, then a word that starts with it, then the rest;
// within one step the things people look up most (monsters, items, goods) and the shorter names come first
const RANK_KIND = { monster: 3, item: 3, good: 2, loot: 2, card: 2, loc: 2, npc: 1, recipe: 1, res: 1, quest: 0, event: 1, stamp: 1, skill: 1, talent: 1, ref: 0 };
function baseRank(q, list, ent = x => x) {
  const nq = normSearch(q).replace(/\s+/g, ' ').trim();
  const word = new RegExp('(^|[\\s\\-«"(/])' + nq.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const tier = n => (n === nq ? 4 : n.startsWith(nq) ? 3 : word.test(n) ? 2 : 1);
  return list.map((x, i) => {
    const e = ent(x);
    if (!matches(q, e.name)) return null;
    const names = [e.name, gameName(e.name)].map(n => normSearch(n).replace(/^рецепт:\s*/, ''));
    return { x, i, s: Math.max(...names.map(tier)) * 10 + (RANK_KIND[e.kind] || 0), l: e.name.length };
  }).filter(Boolean).sort((a, b) => b.s - a.s || a.l - b.l || a.i - b.i).map(r => r.x);
}
function drawBaseList() {
  const box = document.getElementById('dbList');
  if (!box) return;
  const t = BTX(), d = DBT(), q = BS.q.trim();
  if (!q && BS.cat === 'pop') { popPage(box); return; } // popular.js
  // the map editor keeps its own head and rows (map-points.js)
  if (!q && BS.cat === 'maped') {
    if (!box.querySelector('#mpTabHead')) box.replaceChildren(h('div', { class: 'db-crumbs' }, h('span', { class: 'db-path' }, d.tools, ' › ', h('b', null, MPT().tab))), mpTabHead(), h('div', { class: 'bs-list db-rows', id: 'baseList' }));
    const el = document.getElementById('baseList');
    el.innerHTML = '';
    mpTabList(el);
    return;
  }
  const kind = q ? 'found' : BS.cat, cols = dbCols(kind), spec = q ? { chips: [] } : dbFilters(kind), F = q ? null : dbF(kind);
  const all = q ? baseRank(q, BCATS.flatMap(c => rowsOf(c)), r => r.e) : rowsOf(kind);
  const rows = q ? all.slice() : dbFiltered(kind);
  const S = BS.sort[kind] || { k: '', dir: 1 };
  if (S.k) {
    const col = S.k === 'name' ? { get: r => r.e.name } : cols.find(c => c.k === S.k);
    if (col) rows.sort((a, b) => { const x = col.get(a), y = col.get(b); return (typeof x === 'string' ? x.localeCompare(y, 'ru') : x - y) * S.dir || a.e.name.localeCompare(b.e.name, 'ru'); });
  }
  const pages = Math.max(1, Math.ceil(rows.length / DB_PER)), page = Math.min(BS.page[kind] || 1, pages);
  BS.page[kind] = page;
  const redraw = () => { const f = document.activeElement, id = f && f.dataset ? f.dataset.k : null, pos = f && f.selectionStart; drawBaseList(); drawNav();
    if (id) { const n = document.querySelector(`#dbList [data-k="${id}"]`); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch {} } } };
  const toPage = p => { BS.page[kind] = p; drawBaseList(); const sc = dbScroller(); if (sc) sc.scrollTop = 0; else document.getElementById('dbList').scrollIntoView(); };
  const sortBy = k => { BS.sort[kind] = { k, dir: S.k === k ? -S.dir : 1 }; BS.page[kind] = 1; drawBaseList(); };
  const th = (k, label, c = {}) => h('th', { class: [c.num ? 'num' : '', c.hide ? 'db-h' : '', S.k === k ? 'on' : ''].filter(Boolean).join(' '), onclick: () => sortBy(k) }, label, S.k === k ? (S.dir > 0 ? ' ▲' : ' ▼') : '');

  // the title, the search in this list and the filters that are on
  const title = q ? fmtT(d.found, { q }) : (() => { const s = F.sets, one = Object.values(s).flat(); if (one.length === 1 && kind === 'monster' && (s.type || []).length) return { boss: d.bosses, elite: d.elites, norm: d.norms }[s.type[0]]; if (one.length === 1 && kind === 'good' && (s.cat || []).length) return s.cat[0]; return t.cats[kind]; })();
  const head = h('div', { class: 'db-lhead' }, h('h2', null, title), h('span', null, fmtT(d.of, { n: fmtNum(rows.length), all: fmtNum(q ? all.length : rowsOf(kind).length) })));
  const crumbs = h('div', { class: 'db-crumbs' }, h('span', { class: 'db-path' }, h('a', { onclick: () => dbGo(q ? BS.cat : kind, {}) }, t.title), ' › ', h('b', null, q ? d.found.replace(/[:：].*$/, '') : t.cats[kind])));
  const on = [];
  if (F) for (const c of spec.chips) for (const v of F.sets[c.k] || []) on.push(h('button', { class: 'db-chip on', onclick: () => { F.sets[c.k] = F.sets[c.k].filter(x => x !== v); BS.page[kind] = 1; redraw(); } }, (c.name ? c.name(v) : v) + ' ✕'));
  const find = F ? h('input', { class: 'inp db-find', 'data-k': 'find', placeholder: d.find, value: F.q, spellcheck: false }) : null;
  if (find) find.addEventListener('input', () => { F.q = find.value; BS.page[kind] = 1; clearTimeout(find._t); find._t = setTimeout(redraw, 160); });
  const ftoggle = F && spec.chips.length ? h('button', { class: 'btn small ghost db-ft', onclick: () => box.querySelector('.db-filters').classList.toggle('open') }, dbActive(kind) ? fmtT(d.filters + ' · {n}', { n: dbActive(kind) }) : d.filters) : null;
  const tools = h('div', { class: 'db-tools' }, find, ftoggle, on);

  // the table: 50 rows a page
  const slice = rows.slice((page - 1) * DB_PER, page * DB_PER);
  const table = h('table', { class: 'db-table' },
    h('thead', null, h('tr', null, th('name', d.name), cols.map(c => th(c.k, c.label, c)))),
    h('tbody', null, slice.map(r => { if (r.kind === 'monster') r.e._t = monT(r.x); return h('tr', { onclick: () => openBase(r.e.kind, r.e.key) },
      h('td', null, h('div', { class: 'db-nm', tip: () => dbCard(r.e.kind, r.e.key) }, dbIcon(r.e), h('div', null, h('b', null, r.e.name), (s => (s ? h('small', null, s) : null))(dbSub(r))))),
      cols.map(c => h('td', { class: [c.num ? 'num' : '', c.hide ? 'db-h' : ''].filter(Boolean).join(' ') }, c.cell(r)))); })));
  const nums = Array.from({ length: pages }, (_, i) => i + 1).filter(p => p === 1 || p === pages || Math.abs(p - page) <= 2);
  const pager = pages > 1 ? h('div', { class: 'db-pager' },
    h('button', { disabled: page === 1, onclick: () => toPage(page - 1) }, '‹'),
    nums.map((p, i) => [i && p - nums[i - 1] > 1 ? h('span', null, '…') : null, h('button', { class: p === page ? 'on' : '', onclick: () => toPage(p) }, p)]),
    h('button', { disabled: page === pages, onclick: () => toPage(page + 1) }, '›')) : null;

  // the filters on the right
  let panel = null;
  if (F && (spec.chips.length || spec.level)) {
    const cnt = (c, v) => rowsOf(kind).filter(r => { const x = c.of(r); return Array.isArray(x) ? x.includes(v) : x === v; }).length;
    const groups = spec.chips.map(c => {
      const vals = c.order || [...new Set(rowsOf(kind).flatMap(r => { const x = c.of(r); return Array.isArray(x) ? x : [x]; }).filter(v => v != null && v !== ''))].sort((a, b) => cnt(c, b) - cnt(c, a));
      return h('div', { class: 'db-fg' }, h('b', null, c.label), h('div', { class: 'db-chips' }, vals.map(v => { const s = F.sets[c.k] || [], is = s.includes(v);
        return h('button', { class: 'db-chip' + (is ? ' on' : ''), onclick: () => { F.sets[c.k] = is ? s.filter(x => x !== v) : [...s, v]; BS.page[kind] = 1; redraw(); } }, c.name ? c.name(v) : v, h('small', null, ' ' + cnt(c, v))); })));
    });
    const lvIn = k => { const i = h('input', { class: 'inp', type: 'number', min: 0, placeholder: d[k === 'lmin' ? 'lvFrom' : 'lvTo'], value: F[k] }); i.addEventListener('change', () => { F[k] = i.value; BS.page[kind] = 1; redraw(); }); return i; };
    panel = h('aside', { class: 'db-filters' }, h('div', { class: 'db-fh' }, h('b', null, d.filters), h('button', { class: 'db-reset', onclick: () => { F.sets = {}; F.lmin = F.lmax = ''; F.aggro = false; BS.page[kind] = 1; redraw(); } }, d.reset)),
      spec.chips.length ? groups[0] : null,
      spec.level ? h('div', { class: 'db-fg' }, h('b', null, t.level), h('div', { class: 'db-range' }, lvIn('lmin'), '—', lvIn('lmax'))) : null,
      groups.slice(1),
      spec.aggro ? h('label', { class: 'db-chk' }, h('input', { type: 'checkbox', checked: F.aggro, onchange: e => { F.aggro = e.target.checked; BS.page[kind] = 1; redraw(); } }), d.onlyAggro) : null);
  }
  box.replaceChildren(crumbs, head, h('div', { class: 'db-lgrid' + (panel ? '' : ' wide') },
    h('div', { class: 'db-lcol' }, tools, rows.length ? table : h('div', { class: 'bs-empty' }, q ? t.empty : d.none), pager), panel));
}

// ---------- pieces of a page ----------
const bsec = (title, ...kids) => h('div', { class: 'bs-sec' }, h('h4', null, title), kids);
const bfacts = rows => h('div', { class: 'bs-facts' }, rows.filter(([, v]) => v != null && v !== '').map(([k, v]) => h('div', null, h('span', null, k), h('b', null, v instanceof Node ? v : String(v)))));
// "Цветущий лук 2 слота", "Перчатки лучника 1СЛ" → the name and that many card-slot icons, like in the game
const slotsOf = s => {
  const m = String(s || '').match(/^(.*?)\s+(\d)\s+слот(?:а|ов)?\s*$/i) || String(s || '').match(/^(.*?\S)\s*(\d)\s*сл\.?$/i);
  return m && +m[2] > 0 ? { name: m[1].trim(), n: +m[2] } : null;
};
const slotIcons = n => h('span', { class: 'bs-slots', title: n + ' ' + (n === 1 ? 'слот' : n < 5 ? 'слота' : 'слотов') }, Array.from({ length: n }, () => h('i', { class: 'tt-empty-card' })));
function bchip(name, link, { count, extra, icon } = {}) {
  if (link === undefined) link = linkOfName(name);
  const f = link && findEntry(link.kind, link.key);
  const ic = icon || (f && f.e.icon);
  const sl = typeof name === 'string' ? slotsOf(name) : null;
  return h(link ? 'button' : 'span', { class: 'bs-chip' + (link ? ' link' : ''), tip: link ? () => dbCard(link.kind, link.key) : null, onclick: link ? () => openBase(link.kind, link.key, { spot: link.spot || null }) : null },
    ic ? h('img', { src: ic, decoding: 'sync', draggable: 'false', class: f && f.e.round ? 'round' : '', onerror: hideImg }) : null,
    sl ? sl.name : name, sl ? slotIcons(sl.n) : null,
    count && count > 1 ? h('b', { class: 'bs-n' }, '×' + fmtNum(count)) : null, extra ? h('small', null, extra) : null);
}
const chips = (list, fn) => h('div', { class: 'bs-chips' }, list.map(fn));
const mchip = m => bchip(`${m.name}${m.level != null ? ` · ${BTX().lvl} ${m.level}` : ''}`, { kind: 'monster', key: m.name });
const qchip = q => bchip(`${q.name}${q.level != null ? ` · ${BTX().lvl} ${q.level}` : ''}`, { kind: 'quest', key: q.name });
const fmtMin = min => { const hh = Math.floor(min / 60), mm = min % 60; return (hh ? `${hh} ${T.hShort} ` : '') + (mm || !hh ? `${mm} ${T.mShort}` : ''); };

// ---------- «Дерево крафта»: a recipe with its sub-recipes for N pieces, and the total of what to gather ----------
// State of the open recipe: how many to make, collapsed sub-recipes (taken ready-made), the chosen recipe where there are several.
// Station recipes (data/base-stations.js) join in as recipes with a fee. A conversion for runes (Элениумный преобразователь)
// is only an alternative and stays folded until opened — otherwise an ore you dig would turn into a cheaper ore.
const CRAFT = { key: null, qty: 1, chance: bget2('craftChance', false), off: new Set(), on: new Set(), pick: new Map(), prices: bget2('craftPrices', {}) || {} };
const feeOf = r => { const m = String(r.fee || '').trim().match(/^(\d+)\s*(\S*)$/); return m ? { n: +m[1], cur: m[2] } : null; };
const stationRecipes = () => (window.RQ_BASE_STATIONS || []).flatMap(st => st.items.map(it => ({
  name: `${st.name}: ${it.n}`, result: it.n, count: 1, chance: 100, res: it.res, station: st.name, fee: it.price, conv: !/^\d+$/.test(String(it.price).trim()) })));
let RBY = null;
// result name → the recipes that make it: the plain recipe, «(Очистка)», a station for gold, a conversion for runes
function recipesFor(name) {
  if (!RBY) {
    RBY = new Map();
    for (const r of [...baseIndex().recipes, ...stationRecipes()]) if (r.result) { const k = bnorm(bstrip(r.result)); if (!RBY.has(k)) RBY.set(k, []); RBY.get(k).push(r); }
    const rank = r => r.conv ? 3 : r.station ? 2 : /\(Очистка\)/.test(r.name) ? 1 : 0;
    for (const l of RBY.values()) l.sort((a, b) => rank(a) - rank(b));
  }
  return RBY.get(bnorm(bstrip(name))) || [];
}
// the station recipes that make a name / that take it as a component
const stationMaking = name => recipesFor(name).filter(r => r.station);
const stationUsing = name => stationRecipes().filter(r => r.res.some(x => bnorm(x.n) === bnorm(name)));
// one node: need = pieces wanted; a craftable node holds its recipe, the number of crafts and its ingredients
function craftNode(name, need, path, seen, recipe) {
  const alts = recipe ? [recipe] : recipesFor(name).filter(r => !seen.has(bnorm(r.name)));
  const node = { name, need, path, craftable: alts.length > 0 };
  if (!alts.length) return node;
  const ri = Math.min(CRAFT.pick.get(path) || 0, alts.length - 1), r = alts[ri];
  if (!recipe && (CRAFT.off.has(path) || (r.conv && !CRAFT.on.has(path)))) return node;
  const per = r.count || 1, crafts = Math.ceil(need / per - 1e-9);
  // with the chance: the average number of tries (not rounded — only the resource counts are rounded up)
  const tries = CRAFT.chance && r.chance && r.chance < 100 ? crafts * 100 / r.chance : crafts;
  const s2 = new Set(seen).add(bnorm(r.name));
  Object.assign(node, { recipe: r, alts: recipe ? [] : alts, crafts, tries, made: crafts * per,
    kids: (r.res || []).map((x, i) => craftNode(x.n, (x.c || 1) * tries, `${path}>${ri}.${i}`, s2)) });
  return node;
}
// a short «where to get it» for a resource; the cheapest NPC price in gold when someone sells it
function craftHint(name, craftable) {
  // every way to get it, one part per kind: «Збір: X; Дроп: Y · рів. 60 +2; Карта: Z» (the whole list in the tooltip)
  const c = BTX().ct, s = sourcesOf(name), parts = [];
  const more = l => l.length > 1 ? ` +${l.length - 1}` : '';
  let gold = null;
  if (s.shop) {
    const best = s.shop.map(x => ({ x, p: goldNum(x.price) })).sort((a, b) => (a.p ?? Infinity) - (b.p ?? Infinity))[0];
    gold = best.p; parts.push(`${c.shop}: ${best.x.npc.name}${more(s.shop)}`);
  }
  if (s.node) parts.push(`${c.node}: ${s.node[0].name}${more(s.node)}`);
  if (s.note) parts.push(BTX().notes[s.note[0]] || s.note[0]);
  if (s.drop) { const m = s.drop.slice().sort((a, b) => (a.level ?? 999) - (b.level ?? 999))[0]; parts.push(`${c.drop}: ${m.name}${m.level != null ? ` · ${BTX().lvl} ${m.level}` : ''}${more(s.drop)}`); }
  if (s.card) parts.push(`${s.card[0]}${more(s.card)}`); // the name already says «Карта …»
  if (s.quest) parts.push(`${c.quest}: ${s.quest[0].name}${more(s.quest)}`);
  if (s.box) parts.push(`${c.box}: ${s.box[0].name}${more(s.box)}`);
  if (s.event) parts.push(`${c.event}: ${s.event[0]}`);
  if (!parts.length && craftable) parts.push(c.craft);
  if (!parts.length) for (const k of ['given', 'season', 'station', 'from', 'other']) if (s[k]) { parts.push(String(s[k][0])); break; }
  if (!parts.length) return { text: c.none, none: true };
  return { text: parts.join('; '), gold };
}
function craftBlock(x) {
  const t = BTX(), c = t.ct;
  if (CRAFT.key !== x.name) Object.assign(CRAFT, { key: x.name, qty: x.count || 1, off: new Set(), on: new Set(), pick: new Map() });
  const body = h('div');
  const qty = h('input', { class: 'inp ct-qty', type: 'number', min: 1, max: 99999, value: CRAFT.qty });
  const setQty = v => { CRAFT.qty = clamp(Math.round(+v) || 1, 1, 99999); qty.value = CRAFT.qty; draw(); };
  qty.addEventListener('input', () => { if (+qty.value >= 1) { CRAFT.qty = Math.min(Math.round(+qty.value), 99999); draw(); } });
  qty.addEventListener('change', () => setQty(qty.value));
  const step = d => h('button', { class: 'btn small ghost ct-step', onclick: () => setQty(CRAFT.qty + d * (x.count || 1)) }, d > 0 ? '+' : '−');
  const chk = h('label', { class: 'check ct-chance', title: c.chanceTip }, h('input', { type: 'checkbox', checked: CRAFT.chance,
    onchange: e => { CRAFT.chance = e.target.checked; store.set('craftChance', CRAFT.chance); draw(); } }), c.chance);
  function draw() {
    const root = craftNode(x.result || x.name, CRAFT.qty, 'r', new Set(), x);
    const rows = [], tot = new Map(), fees = new Map();
    let unsure = false, foldable = false;
    const walk = (n, d) => {
      if (n.recipe && n.recipe.chance != null && n.recipe.chance < 100) unsure = true;
      if (d > 0 && n.craftable) foldable = true;
      const tog = d === 0 ? null : n.recipe
        ? h('button', { class: 'ct-tog', title: c.fold, onclick: () => { CRAFT.off.add(n.path); CRAFT.on.delete(n.path); draw(); } }, '▾')
        : n.craftable ? h('button', { class: 'ct-tog off', title: c.unfold, onclick: () => { CRAFT.off.delete(n.path); CRAFT.on.add(n.path); draw(); } }, '▸') : h('span', { class: 'ct-tog none' });
      let info;
      if (n.recipe) {
        const st = n.recipe.station, fee = feeOf(n.recipe);
        const bits = [st || `${c.recipe} ${n.recipe.chance ?? '?'}%`, fmtT(c.crafts, { n: fmtNum(n.crafts) })];
        if (n.tries !== n.crafts) bits.push(fmtT(c.tries, { n: fmtNum(n.tries, n.tries % 1 ? 1 : 0) }));
        if (n.made !== Math.ceil(n.need - 1e-9)) bits.push(fmtT(c.gives, { n: fmtNum(n.made) }));
        if (fee) fees.set(fee.cur, (fees.get(fee.cur) || 0) + fee.n * n.crafts);
        info = h('span', { class: 'ct-info' },
          d === 0 || st ? h('small', null, bits.join(' · ')) : h('button', { class: 'ct-rlink', onclick: () => openBase('recipe', n.recipe.name) }, bits.join(' · ')),
          fee ? h('span', { class: 'bs-price' }, priceEl(fee.cur ? `${fee.n * n.crafts} ${fee.cur}` : fee.n * n.crafts)) : null,
          n.alts.length > 1 ? h('select', { class: 'inp ct-alt', onchange: e => { CRAFT.pick.set(n.path, +e.target.value); draw(); } },
            n.alts.map((r, i) => h('option', { value: i, selected: r === n.recipe }, r.station ? `${r.station} · ${r.fee}` : r.name.replace(/^Рецепт:\s*/, '')))) : null);
      } else {
        const hn = craftHint(n.name, n.craftable);
        const k = bnorm(n.name);
        const o = tot.get(k) || { name: n.name, n: 0, hint: hn };
        o.n += n.need; tot.set(k, o);
        info = h('small', { class: 'ct-info' + (hn.none ? ' none' : ''), title: hn.text }, hn.text);
      }
      rows.push(h('div', { class: 'ct-row' + (d === 0 ? ' root' : ''), style: `--d:${d}` }, tog, bchip(n.name, undefined, { count: d === 0 ? n.made : Math.ceil(n.need - 1e-9) }), info));
      for (const k of n.kids || []) walk(k, d + 1);
    };
    walk(root, 0);
    chk.style.display = unsure ? '' : 'none';
    const list = [...tot.values()].sort((a, b) => b.n - a.n);
    for (const o of list) o.n = Math.ceil(o.n - 1e-9);
    // a price per piece for every resource: the player's own (remembered for every recipe) or else the NPC price;
    // typing only refreshes the sums, so the field keeps its focus
    const priceOf = o => { const v = CRAFT.prices[bnorm(o.name)]; return v != null ? v : o.hint.gold ?? null; };
    const lineEls = new Map();
    const sumEl = h('span', { class: 'bs-price' }), sumNote = h('small');
    const goldFee = fees.get('') || 0;
    const recount = () => {
      let sum = goldFee, priced = 0;
      for (const o of list) {
        const p = priceOf(o), el = lineEls.get(o);
        el.replaceChildren(p != null ? priceEl(p * o.n) : '');
        if (p != null) { sum += p * o.n; priced++; }
      }
      sumEl.replaceChildren(priceEl(sum));
      sumNote.textContent = priced < list.length ? ' ' + fmtT(c.priced, { n: priced, all: list.length }) : '';
    };
    const priceInput = o => {
      const own = CRAFT.prices[bnorm(o.name)];
      const inp = h('input', { class: 'inp ct-price', type: 'number', min: 0, step: 'any', inputmode: 'decimal', value: own ?? '',
        placeholder: o.hint.gold != null ? fmtNum(o.hint.gold) : c.pricePh, title: o.hint.gold != null ? c.priceNpc : c.priceTip });
      inp.addEventListener('input', () => {
        const v = inp.value.trim() === '' ? null : +inp.value;
        if (v == null || !isFinite(v) || v < 0) delete CRAFT.prices[bnorm(o.name)]; else CRAFT.prices[bnorm(o.name)] = v;
        store.set('craftPrices', CRAFT.prices);
        recount();
      });
      return inp;
    };
    body.replaceChildren(
      h('div', { class: 'ct-tree' }, rows),
      foldable ? h('div', { class: 'hint ct-note' }, c.hint) : null,
      bsec(c.total, h('div', { class: 'ct-tot' },
        h('div', { class: 'ct-tot-h' }, h('span'), h('span'), h('span'), h('span', null, c.pricePer), h('span', null, c.cost)),
        list.map(o => { const line = h('span', { class: 'bs-price ct-line' }); lineEls.set(o, line); return h('div', null,
          bchip(o.name), h('b', { class: 'ct-n' }, '×' + fmtNum(o.n)),
          h('small', { class: o.hint.none ? 'none' : '', title: o.hint.text }, o.hint.text),
          priceInput(o), line); }))),
      goldFee ? h('div', { class: 'ct-sum' }, h('span', null, c.fee), h('span', { class: 'bs-price' }, priceEl(goldFee))) : null,
      [...fees].filter(([cur]) => cur).map(([cur, v]) => h('div', { class: 'ct-sum' }, h('span', null, c.fee), h('span', { class: 'bs-price' }, priceEl(`${v} ${cur}`)))),
      h('div', { class: 'ct-sum ct-total' }, h('span', null, c.craftCost, sumNote), sumEl));
    recount();
  }
  draw();
  return h('div', { class: 'bs-group ct' },
    h('div', { class: 'ct-head' }, h('h3', null, c.title),
      h('div', { class: 'ct-ctl' }, h('span', null, c.make), step(-1), qty, step(1), h('span', null, c.pcs), chk)),
    body);
}

/** «Где взять» and «Где нужно» for any name. */
function whereBlocks(name) {
  const t = BTX(), s = sourcesOf(name), u = usesOf(name);
  const out = [];
  const parts = [];
  if (s.drop) parts.push(bsec(t.src.drop, chips(s.drop.slice().sort((a, b) => (a.level ?? 999) - (b.level ?? 999)), mchip)));
  if (s.note) parts.push(bsec(t.src.drop, chips(s.note, k => bchip(t.notes[k] || k, null))));
  if (s.card) parts.push(bsec(t.src.card, chips(s.card, n => bchip(n))));
  if (s.node) parts.push(bsec(t.src.node, chips(s.node, n => bchip(n.name, { kind: 'res', key: n.name }, { extra: t.nodeKind[n.kind] }))));
  if (s.shop) parts.push(bsec(t.src.shop, chips(s.shop, x => bchip(x.npc.name, { kind: 'npc', key: x.npc.name }, { extra: priceEl(x.price) }))));
  if (s.quest) parts.push(bsec(t.src.quest, chips(s.quest, qchip)));
  if (s.box) parts.push(bsec(t.src.box, chips(s.box, g => bchip(g.name, { kind: 'good', key: g.name }))));
  if (s.given) parts.push(bsec(t.src.given, chips(s.given, n => bchip(n))));
  if (s.event) parts.push(bsec(t.src.event, chips(s.event, n => { const l = evLink(n); return l instanceof Node ? l : bchip(n, null); })));
  if (s.season) parts.push(bsec(t.src.season, chips(s.season, n => refChip(n, 'seasons'))));
  if (s.edition) parts.push(bsec(t.src.edition, chips(s.edition, n => bchip(n, null))));
  if (s.craft) parts.push(bsec(t.src.craft, chips(s.craft, r => bchip(r.name.replace(/^Рецепт:\s*/, ''), { kind: 'recipe', key: r.name }, { extra: `${r.chance ?? '?'}%` }))));
  if (s.station) {
    // with the station's table: what goes in and the fee per piece; a station without one (Расщепитель) stays a chip
    const made = stationMaking(name), rest = s.station.filter(n => !made.some(r => r.station === n));
    parts.push(bsec(t.src.station, made.map(r => h('div', { class: 'bs-strow' }, bchip(r.station, null), h('span', { class: 'bs-st-eq' }, '='),
      chips(r.res, x => bchip(x.n, undefined, { count: x.c })), h('span', { class: 'bs-price' }, priceEl(r.fee)))),
      rest.length ? chips(rest, n => bchip(n)) : null));
  }
  if (s.from) parts.push(bsec(t.src.from, chips(s.from, n => bchip(n))));
  if (s.start) parts.push(bsec(t.src.start, chips(s.start, n => bchip(n, null))));
  if (s.other) parts.push(bsec(t.src.other, chips(s.other, n => bchip(n))));
  out.push(h('div', { class: 'bs-group' }, h('h3', null, t.whereGet), parts.length ? parts : h('div', { class: 'hint' }, t.nobody)));
  const uses = [];
  if (u.recipe) uses.push(bsec(t.use.recipe, chips(u.recipe, r => bchip(r.name.replace(/^Рецепт:\s*/, ''), { kind: 'recipe', key: r.name }, { count: (r.res.find(x => bnorm(x.n) === bnorm(name)) || {}).c }))));
  if (u.quest) uses.push(bsec(t.use.quest, chips(u.quest, qchip)));
  if (u.coll) uses.push(bsec(t.use.coll, chips(u.coll, n => refChip(n, 'collections'))));
  if (u.station) {
    const into = stationUsing(name), rest = u.station.filter(n => !into.some(r => r.station === n));
    uses.push(bsec(t.use.station, into.length ? chips(into, r => bchip(r.result, undefined, { extra: `${r.station} · ${(r.res.find(x => bnorm(x.n) === bnorm(name)) || {}).c} ${t.ct.pcs}` })) : null,
      rest.length ? chips(rest, n => bchip(n)) : null));
  }
  if (u.made) uses.push(bsec(t.use.made, chips(u.made, n => bchip(n))));
  if (uses.length) out.push(h('div', { class: 'bs-group' }, h('h3', null, t.usedFor), uses));
  return out;
}

// the location map: the wiki's frame is 800 × 640, the map image sits in it at its own size and offset
const MARK_KIND = { 'НПС': 'npc', 'Лорд': 'npc', 'Инфанта': 'infanta', 'Продавец': 'shop', 'Рынок': 'shop', 'ТорговецРыбой': 'shop', 'Почта': 'post',
  'Локация': 'exit', 'Подземелье': 'exit', 'Здание': 'exit', 'Замок': 'exit', 'Летающий': 'exit', 'Рыбалка': 'fish' };
const MARK_GLYPH = { npc: '!', infanta: '♛', shop: '$', post: '✉', exit: '➜', fish: '≈', craft: '⚒' };
const markKind = t => MARK_KIND[t] || 'craft';
function markTip(m) {
  const t = BTX(), X = baseIndex(), k = markKind(m.t);
  const title = `<div class="bs-tt-h"><b>${esc(m.n)}</b><span>${esc(m.t === 'Продавец' ? t.marks.shop : t.marks[k] || m.t)}</span></div>`;
  if (k === 'npc' || k === 'shop' || k === 'infanta' || k === 'post') {
    const n = X.npcBy.get(bnorm(m.n));
    const qs = (n && X.questsFrom.get(n.name)) || [];
    const img = n && n.img ? `<img class="bs-tt-img" src="../data/npcs/${n.img}">` : '';
    let body = '';
    if (qs.length) body += `<div class="bs-tt-s">${esc(t.gives)}</div>` + qs.slice(0, 6).map(q => `<div>${q.level != null ? `<span class="m">${t.lvl} ${q.level}</span> ` : ''}${esc(q.name)}</div>`).join('') + (qs.length > 6 ? `<div class="m">${esc(fmtT(t.andMore, { n: qs.length - 6 }))}</div>` : '');
    if (n && (n.shop || []).length) body += `<div class="bs-tt-s">${esc(t.shop)}</div>` + n.shop.slice(0, 5).map(s => `<div>${esc(s.n)} <span class="m">${priceHtml(s.p)}</span></div>`).join('') + (n.shop.length > 5 ? `<div class="m">${esc(fmtT(t.andMore, { n: n.shop.length - 5 }))}</div>` : '');
    return `<div class="bs-tt">${img}<div>${title}${body}</div></div>`;
  }
  if (k === 'exit') {
    const l = X.locBy.get(m.n);
    return `<div class="bs-tt"><div>${title}${l && l.min != null ? `<div class="m">${t.lvl} ${l.min}–${l.max}</div>` : ''}</div></div>`;
  }
  if (k === 'fish') {
    const n = X.nodeBy.get(bnorm(m.n));
    return `<div class="bs-tt"><div>${title}${n ? (n.drops || []).slice(0, 6).map(d => `<div>${esc(d.n)}</div>`).join('') : ''}</div></div>`;
  }
  return `<div class="bs-tt"><div>${title}</div></div>`;
}
function markOpen(m) {
  const X = baseIndex(), k = markKind(m.t);
  if ((k === 'npc' || k === 'shop' || k === 'infanta' || k === 'post') && X.npcBy.has(bnorm(m.n))) openBase('npc', X.npcBy.get(bnorm(m.n)).name);
  else if (k === 'exit' && X.locBy.has(m.n)) openBase('loc', m.n);
  else if (k === 'fish' && X.nodeBy.has(bnorm(m.n))) openBase('res', X.nodeBy.get(bnorm(m.n)).name);
}
// ---------- where bosses and elites spawn (data/base-spawns.js: points moved from Steam guides, credited under the map) ----------
const SPAWN = () => window.RQ_BASE_SPAWNS || { spots: {} };
const spawnPts = (mon, loc) => (SPAWN().spots[mon] || {})[loc] || [];
let SPAWN_AT = null;
function spawnsAt(loc) {
  if (!SPAWN_AT) {
    SPAWN_AT = new Map();
    for (const [mon, locs] of Object.entries(SPAWN().spots)) for (const [l, pts] of Object.entries(locs)) {
      if (!SPAWN_AT.has(l)) SPAWN_AT.set(l, []);
      SPAWN_AT.get(l).push({ mon, pts });
    }
  }
  return SPAWN_AT.get(loc) || [];
}
function spawnTip(mon, loc) {
  const t = BTX(), m = baseIndex().monBy.get(bnorm(mon));
  const resp = m && (m.locs || []).find(x => x.loc === loc);
  const img = m && m.img ? `<img class="bs-tt-img" src="../data/monsters/${m.img}">` : '';
  const kind = m && m.type === 'Босс' ? t.boss : m && m.type === 'Элита' ? t.elite : '';
  return `<div class="bs-tt">${img}<div><div class="bs-tt-h"><b>${esc(mon)}</b><span>${esc([kind, m && m.level != null ? `${t.lvl} ${m.level}` : ''].filter(Boolean).join(' · '))}</span></div>${resp && resp.resp ? `<div class="m">${esc(t.resp)} ${esc(fmtMin(resp.resp))}</div>` : ''}</div></div>`;
}
// ---------- chests: points under «Сундуки» (any chest of the location) or under one chest's name; which chests a location
// has comes from the chests' own pages («Лока» in data/base-goods.js) ----------
const CHEST = { 'Железный сундук': 'iron', 'Золотой сундук': 'gold', 'Кристальный сундук': 'crystal' }, CHEST_ANY = 'Сундуки';
const isChest = mon => mon === CHEST_ANY || !!CHEST[mon];
let CHEST_AT = null;
function chestsOf(loc) { // → the names of the chests the location has
  if (!CHEST_AT) {
    CHEST_AT = new Map();
    for (const n of Object.keys(CHEST)) { const g = baseIndex().goodBy.get(bnorm(n)); for (const l of (g && g.lists && g.lists['Лока']) || []) { if (!CHEST_AT.has(l.n)) CHEST_AT.set(l.n, []); CHEST_AT.get(l.n).push(n); } }
  }
  return CHEST_AT.get(loc) || [];
}
const chestKinds = (mon, loc) => (mon === CHEST_ANY ? chestsOf(loc) : [mon]);
// has the location points of this monster / chest?
const markOn = (spot, loc) => ((baseIndex().locBy.get(loc) || {}).marks || []).some(m => m.n === spot && m.x != null);
const spotOn = (spot, loc) => !!spot && (spawnPts(spot, loc).length > 0 || markOn(spot, loc) || (!!CHEST[spot] && ((chestsOf(loc).includes(spot) && spawnPts(CHEST_ANY, loc).length > 0) || mpAt(loc).some(p => mpKinds(p).includes(spot)))));
const CHEST_TINT = { iron: ['#c3ccd6', '#8792a0', '#4d5663', '#e9eef3'], gold: ['#ffd968', '#d79a22', '#8a5a10', '#fff3c4'], crystal: ['#a4f1fb', '#3fbfda', '#1b7796', '#eafdff'], any: ['#d39a5c', '#9a6430', '#5b3717', '#f2c65a'] };
function chestSvg(kind) { // lid, body, dark edge, metal
  const [a, b, d, m] = CHEST_TINT[kind];
  return `<svg viewBox="0 0 20 18" aria-hidden="true"><path d="M2 8V6.4C2 3.6 4 1.6 6.6 1.6h6.8C16 1.6 18 3.6 18 6.4V8Z" fill="${a}"/><path d="M2 8.6h16v6.2c0 .9-.7 1.6-1.6 1.6H3.6c-.9 0-1.6-.7-1.6-1.6Z" fill="${b}"/><path d="M2 8h16v1.1H2Z" fill="${d}"/>`
    + `<path d="M5 1.9V8M15 1.9V8M5 9v7.4M15 9v7.4" stroke="${d}" stroke-width="1.1" opacity=".55"/><path d="M3.6 5.2C3.9 3.8 5 2.9 6.6 2.9h4.2" stroke="${m}" stroke-width=".9" fill="none" stroke-linecap="round" opacity=".8"/>`
    + `<rect x="8" y="6.4" width="4" height="4.6" rx="1" fill="${m}" stroke="${d}" stroke-width=".8"/><path d="M10 7.9v1.5" stroke="${d}" stroke-width="1" stroke-linecap="round"/><path d="M2 8V6.4C2 3.6 4 1.6 6.6 1.6h6.8C16 1.6 18 3.6 18 6.4v8.4c0 .9-.7 1.6-1.6 1.6H3.6c-.9 0-1.6-.7-1.6-1.6Z" fill="none" stroke="#1b120a" stroke-width="1.1"/></svg>`;
}
const chestFace = kinds => kinds.length === 1 ? chestSvg(CHEST[kinds[0]]) : chestSvg('any') + `<span class="bs-dots">${kinds.map(n => `<i style="background:${CHEST_COLOR[CHEST[n]]}"></i>`).join('')}</span>`;
const CHEST_COLOR = { iron: '#a9b4bf', gold: '#f2c230', crystal: '#62e0f2' };
function chestTip(kinds, p) { // p = a point an editor placed (map-points.js)
  const t = BTX().chests, X = baseIndex();
  return `<div class="bs-ct"><div class="bs-ct-h">${esc(t.spot)}</div><div class="bs-ct-s">${esc(kinds.length > 1 ? t.many : t.one)}</div>`
    + kinds.map(n => { const g = X.goodBy.get(bnorm(n)), ic = g && entryOf('good', g).icon;
      return `<div class="bs-ct-r">${ic ? `<img src="${esc(ic)}">` : '<i></i>'}<span>${esc(n)}</span></div>`; }).join('')
    + (p ? mpByHtml(p) : '') + `<div class="bs-ct-f">${esc(t.area)}<br>${esc(kinds.length > 1 ? t.pick : t.click)}</div></div>`;
}
// a click on a place several kinds share: a small menu by the marker, one row per chest
function chestMenu(anchor, kinds) {
  const X = baseIndex();
  mapPopover(anchor, [h('div', { class: 'pop-group' }, BTX().chests.open), kinds.map(n => { const g = X.goodBy.get(bnorm(n)), ic = g && entryOf('good', g).icon;
    return h('button', { class: 'pop-opt', onclick: () => { closePopover(); openBase('good', n); } }, ic ? h('img', { src: ic, draggable: 'false' }) : null, h('span', null, n)); })]);
}
function mapPopover(anchor, content) {
  if (!popoverToggle(anchor)) return;
  tipEl.hidden = true;
  popover = h('div', { class: 'pop bs-cm' }, content);
  const own = popover;
  document.body.append(own);
  const a = anchor.getBoundingClientRect(), m = own.getBoundingClientRect(), z = pageZoom();
  const left = Math.max(8, Math.min(a.left + a.width / 2 - m.width / 2, innerWidth - m.width - 8)), below = a.bottom + 6 + m.height <= innerHeight - 8;
  own.style.left = left / z + 'px'; own.style.top = Math.max(8, below ? a.bottom + 6 : a.top - m.height - 6) / z + 'px';
  // it stands still on the screen: scrolling the page under it closes it
  document.addEventListener('scroll', function away(e) { if (popover !== own) document.removeEventListener('scroll', away, true); else if (!own.contains(e.target)) { document.removeEventListener('scroll', away, true); closePopover(); } }, true);
}
function layerIcon(k) { const i = h('i', { class: k === 'boss' ? 'boss' : '' }); if (k === 'boss') i.textContent = '☠'; else i.innerHTML = chestSvg(k); return i; }
// what the maps show: 'boss' | 'iron' | 'gold' | 'crystal' switched off by the player
const MAP_OFF = new Set(bget2('mapOff', []));
// the map; focus = the monster whose spawn points the page was opened for: they pulse, everything else fades
// edit = { mon, add(x, y), remove(mon, i), pick(mon) }: the TEST client's spawn-point editor (locMapBox below)
// mp = { add(x, y), draw }: the editor of the players' chest points (map-points.js)
function mapView(l, focus, edit, mp) {
  const wrap = h('div', { class: 'bs-map' + (focus ? ' focus' : '') + (edit || mp ? ' edit' : '') + (mp ? ' mp' : '') });
  if (edit || mp) wrap.addEventListener('click', e => {
    if (e.target !== wrap && e.target !== im) return;
    const r = wrap.getBoundingClientRect();
    (edit || mp).add(Math.round((e.clientX - r.left) / r.width * 800), Math.round((e.clientY - r.top) / r.height * 640));
  });
  const sz = l.size || 800;
  const im = h('img', { class: 'bs-map-img', src: `../data/maps/${l.map}`, draggable: 'false' });
  Object.assign(im.style, { left: `${((800 - sz) / 2 / 800) * 100}%`, top: `${(((640 - sz) / 2 + (l.off || 0)) / 640) * 100}%`, width: `${(sz / 800) * 100}%` });
  wrap.append(im);
  for (const m of l.marks || []) {
    if (m.x == null || m.y == null) continue;
    const k = markKind(m.t);
    wrap.append(h('button', { class: `bs-mark ${k}${focus && m.n === focus ? ' on' : ''}`, style: `left:${(m.x / 800) * 100}%;top:${(m.y / 640) * 100}%`, tip: () => markTip(m), onclick: () => markOpen(m) }, MARK_GLYPH[k]));
  }
  for (const { mon, pts } of spawnsAt(l.name)) {
    if (isChest(mon)) {
      const all = chestKinds(mon, l.name), hit = focus && (focus === mon || (!edit && all.includes(focus))), kinds = edit || mp ? all : hit && CHEST[focus] ? [focus] : all.filter(n => !MAP_OFF.has(CHEST[n]));
      if (!kinds.length) { if (!edit) continue; }
      pts.forEach(([x, y], i) => { const b = h('button', { class: `bs-mark spawn chest${hit ? ' on' : ''}`, style: `left:${(x / 800) * 100}%;top:${(y / 640) * 100}%`,
        tip: () => (popAnchor === b ? '' : chestTip(kinds)), onclick: () => mp ? toast(MPT().builtin) : !edit ? (kinds.length > 1 ? chestMenu(b, kinds) : openBase('good', kinds[0])) : mon === edit.mon ? edit.remove(mon, i) : edit.pick(mon) }); b.innerHTML = chestFace(kinds); wrap.append(b); });
      continue;
    }
    if (mp || (!edit && MAP_OFF.has('boss') && focus !== mon)) continue;
    const m = baseIndex().monBy.get(bnorm(mon)), boss = m && m.type === 'Босс';
    pts.forEach(([x, y], i) => wrap.append(h('button', { class: `bs-mark spawn ${boss ? 'boss' : 'elite'}${focus === mon ? ' on' : ''}`, style: `left:${(x / 800) * 100}%;top:${(y / 640) * 100}%`,
      tip: () => spawnTip(mon, l.name), onclick: () => !edit ? openBase('monster', m ? m.name : mon) : mon === edit.mon ? edit.remove(mon, i) : edit.pick(mon) }, boss ? '☠' : '★')));
  }
  for (const p of edit ? [] : mpAt(l.name)) {
    const all = mpKinds(p), hit = focus && all.includes(focus), kinds = mp ? all : hit ? [focus] : all.filter(n => !MAP_OFF.has(CHEST[n]));
    if (!kinds.length) continue;
    const b = h('button', { class: `bs-mark spawn chest by${hit ? ' on' : ''}`, style: `left:${(p.x / 800) * 100}%;top:${(p.y / 640) * 100}%`,
      tip: () => (popAnchor === b ? '' : chestTip(kinds, p)), onclick: () => mp ? mpMenu(b, p, mp.draw) : kinds.length > 1 ? chestMenu(b, kinds) : openBase('good', kinds[0]) });
    b.innerHTML = chestFace(kinds); wrap.append(b);
  }
  return wrap;
}

// the location's map with its spawn points; in the TEST client also the spawn-point editor: click the map to place
// a point, every change is written to data/base-spawns.js at once (main.js rqc-save-spawns)
const SE = { on: bget2('spawnEdit', false), mon: bget2('spawnEditMon', null), undo: [], msg: '' };
const spawnEditable = () => typeof IS_TEST !== 'undefined' && IS_TEST && !!(window.rqcApp && window.rqcApp.saveSpawns);
function locMapBox(x) {
  const box = h('div', { class: 'bs-mapbox' });
  const draw = () => {
    const t = BTX(), X = baseIndex(), e = t.spawnEd;
    const bossy = m => m.type === 'Босс' || m.type === 'Элита';
    const byLv = (a, b) => (a.level ?? 0) - (b.level ?? 0) || a.name.localeCompare(b.name, 'ru');
    const here = [...new Map(x.monsters.map(o => o.m).filter(bossy).map(m => [m.name, m])).values()].sort(byLv);
    const others = X.monsters.filter(m => bossy(m) && !here.includes(m)).sort(byLv);
    const chestNames = [CHEST_ANY, ...Object.keys(CHEST)];
    if (SE.on && !SE.mon) SE.mon = (here[0] || others[0] || {}).name || null;
    const edit = SE.on && spawnEditable() ? {
      mon: SE.mon,
      add: (px, py) => change(sp => { ((sp[SE.mon] ||= {})[x.name] ||= []).push([px, py]); }),
      remove: (mon, i) => change(sp => { sp[mon][x.name].splice(i, 1); if (!sp[mon][x.name].length) delete sp[mon][x.name]; if (!Object.keys(sp[mon]).length) delete sp[mon]; }),
      pick: mon => { SE.mon = mon; store.set('spawnEditMon', mon); draw(); },
    } : null;
    const mp = !edit && MP.on && MP.ready && MP.code && chestsOf(x.name).length ? { add: (px, py) => mpAdd(x.name, px, py, draw), draw } : null;
    const focus = edit ? SE.mon : mp ? null : spotOn(BS.spot, x.name) ? BS.spot : null;
    const parts = [];
    if (spawnEditable()) {
      const bar = h('div', { class: 'bs-spawned' }, h('button', { class: 'btn small' + (SE.on ? '' : ' ghost'), onclick: () => { SE.on = !SE.on; store.set('spawnEdit', SE.on); SE.msg = ''; draw(); } }, SE.on ? e.done : e.edit));
      if (edit) {
        const opt = m => { const n = spawnPts(m.name, x.name).length;
          return h('option', { value: m.name, selected: m.name === SE.mon }, `${m.name} · ${t.lvl} ${m.level ?? '?'} · ${m.type === 'Босс' ? t.boss : t.elite}${n ? ' · ' + fmtT(e.pts, { n }) : ''}`); };
        bar.append(h('select', { class: 'bs-spawned-sel', onchange: ev => edit.pick(ev.target.value) },
          h('optgroup', { label: t.chests.title }, chestNames.map(n => { const k = spawnPts(n, x.name).length; return h('option', { value: n, selected: n === SE.mon }, `${n === CHEST_ANY ? t.chests.any : n}${k ? ' · ' + fmtT(e.pts, { n: k }) : ''}`); })),
          here.length ? h('optgroup', { label: e.here }, here.map(opt)) : null, h('optgroup', { label: e.others }, others.map(opt))),
          h('button', { class: 'btn small ghost', disabled: !SE.undo.length, onclick: () => { if (!SE.undo.length) return; SPAWN().spots = JSON.parse(SE.undo.pop()); save(); } }, e.undo),
          h('span', { class: 'bs-spawned-msg' }, SE.msg));
      }
      parts.push(bar);
      if (edit) parts.push(h('div', { class: 'bs-spawned-hint' }, e.hint));
    }
    if (focus && !edit) parts.push(h('div', { class: 'bs-spotbar' }, h('span', null, '📍 ' + fmtT(isChest(focus) ? t.chests.on : t.spawnOf, { n: focus })),
      h('button', { class: 'btn small ghost', onclick: () => { BS.spot = null; draw(); } }, t.spawnAll)));
    // the switches: bosses and each kind of chest that has points here
    const on = spawnsAt(x.name), layers = [];
    if (on.some(s => !isChest(s.mon))) layers.push(['boss', t.chests.boss]);
    for (const [n, k] of Object.entries(CHEST)) if (on.some(s => isChest(s.mon) && chestKinds(s.mon, x.name).includes(n)) || mpAt(x.name).some(p => mpKinds(p).includes(n))) layers.push([k, t.chests[k]]);
    if (mp) parts.push(mpBar(x, draw));
    if (!edit && !mp && !focus && layers.length) parts.push(h('div', { class: 'bs-layers' }, layers.map(([k, label]) => h('button', { class: 'bs-layer' + (MAP_OFF.has(k) ? ' off' : ''), 'aria-pressed': String(!MAP_OFF.has(k)),
      onclick: () => { if (!MAP_OFF.delete(k)) MAP_OFF.add(k); store.set('mapOff', [...MAP_OFF]); draw(); } }, layerIcon(k), label))));
    const mv = mapView(x, focus, edit, mp);
    parts.push(mv);
    const credits = [mpCredit(x.name)].filter(Boolean), door = edit || mp ? null : mpDoor(x, draw);
    if (credits.length) parts.push(h('div', { class: 'bs-mapsrc' }, ...credits));
    if (door) parts.push(door);
    box.replaceChildren(...parts);
    return mv;
  };
  const save = async () => {
    SPAWN_AT = null;
    draw();
    const ok = await window.rqcApp.saveSpawns(SPAWN().spots).catch(() => false);
    SE.msg = ok ? BTX().spawnEd.saved : BTX().spawnEd.fail;
    draw();
  };
  const change = fn => { SE.undo.push(JSON.stringify(SPAWN().spots)); fn(SPAWN().spots); save(); };
  box._mv = draw();
  // the players' points, when the page opens; a map that is already gone from the page is left alone
  mpLoad().then(diff => { if (diff && box.isConnected && !popover) draw(); });
  return box;
}

// ---------- events (data/base-events.js; how they work: our own short points in tools/event-notes.mjs) ----------
const evDate = (iso, year) => new Date(iso + 'T12:00:00').toLocaleDateString(locale(), { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}) });
const evRange = r => `${evDate(r.from, r.from.slice(0, 4) !== r.to.slice(0, 4))} – ${evDate(r.to, true)}`;
// «октябрь – ноябрь»: the months of the latest run
function evMonths(x) {
  const r = x.dates && x.dates[0];
  if (!r) return '';
  const m = iso => new Date(iso + 'T12:00:00').toLocaleDateString(locale(), { month: 'long' });
  return m(r.from) === m(r.to) ? m(r.from) : `${m(r.from)} – ${m(r.to)}`;
}
// the event name on other pages opens the event
function evLink(name) {
  if (!name) return null;
  const ev = baseIndex().eventBy.get(bnorm(name));
  return ev ? bchip(name, { kind: 'event', key: ev.name }, { icon: ev.img ? `../data/events/${ev.img}` : undefined }) : name;
}
// running now or coming: from the calendar (Steam news), else from the wiki's dates
function evLive(x) {
  const now = Date.now() / 1000;
  const c = (typeof SN !== 'undefined' && SN.cal || []).find(c => (c.kind === 'event' || c.kind === 'season') && bnorm(c.name) === bnorm(x.name) && (c.end == null || c.end > now));
  if (c) return c.start != null && c.start > now ? { soon: c.start } : { left: c.end != null ? c.end - now : null };
  const r = x.dates && x.dates[0];
  if (r && now >= Date.parse(r.from + 'T00:00:00+03:00') / 1000 && now < Date.parse(r.to + 'T23:59:59+03:00') / 1000) return { left: Date.parse(r.to + 'T23:59:59+03:00') / 1000 - now };
  return null;
}
function drawEventPage(el, x) {
  const t = BTX(), v = t.ev, X = baseIndex();
  if (x.img) el.insertBefore(h('img', { class: 'bs-banner', src: `../data/events/${x.img}`, draggable: 'false', onerror: hideImg }), el.querySelector('.bs-head'));
  const live = evLive(x);
  if (live) el.append(h('div', { class: 'bs-live' }, h('b', null, live.soon ? fmtT(v.soon, { d: evDate(new Date(live.soon * 1000).toISOString().slice(0, 10)) }) : v.now),
    live.left != null && typeof calSpan === 'function' ? ' · ' + v.left.replace('{t}', calSpan(live.left)) : '',
    typeof switchTool === 'function' ? h('button', { class: 'btn small ghost', onclick: () => switchTool('calendar') }, '📅 ' + v.toCal) : null));
  el.append(bfacts([[v.status, x.running ? v.yearly : v.past], [v.usual, x.running ? evMonths(x) : ''], [v.last, x.dates[0] ? evRange(x.dates[0]) : ''], [v.since, x.since]]));
  const notes = x.notes && (x.notes[lang] || x.notes.ru);
  if (notes && notes.length) el.append(bsec(v.how, h('ul', { class: 'bs-how' }, notes.map(n => h('li', null, n)))));
  const G = v.groups;
  // the page's own lists, and everything else in the Base that names this event (its NPCs, monsters, quests, items)
  const merge = (...lists) => { const seen = new Set(); return lists.flat().filter(n => n && !seen.has(bnorm(n)) && seen.add(bnorm(n))); };
  const evQ = X.quests.filter(q => q.event === x.name);
  const listed = new Set(['mounts', 'gear', 'cards', 'transmog', 'boxes', 'cons', 'trophies'].flatMap(k => x[k] || []).map(bnorm));
  const L = { ...x,
    npcs: merge(x.npcs || [], X.npcs.filter(n => n.event === x.name).map(n => n.name)),
    monsters: merge(x.monsters || [], X.monsters.filter(m => m.event === x.name).map(m => m.name)),
    quests: merge(x.quests || [], evQ.map(q => q.name)),
    chains: merge(x.chains || [], evQ.map(q => q.chain)),
    goods: X.goods.filter(g => (g.f || {})['Ивент'] === x.name && !listed.has(bnorm(g.name))).map(g => g.name) };
  const sec = (k, fn) => { const list = L[k] || []; if (list.length) el.append(bsec(`${G[k]} · ${list.length}`, chips(list, fn))); };
  // a chain opens at its first quest
  const chainStart = n => X.quests.filter(q => q.chain === n).sort((a, b) => (a.num ?? 0) - (b.num ?? 0))[0];
  sec('locs', n => bchip(n, X.locBy.has(n) ? { kind: 'loc', key: n } : null));
  sec('npcs', n => bchip(n, X.npcBy.has(bnorm(n)) ? { kind: 'npc', key: X.npcBy.get(bnorm(n)).name } : null));
  sec('monsters', n => { const m = X.monBy.get(bnorm(n)); return m ? mchip(m) : bchip(n, null); });
  sec('quests', n => { const q = X.questBy.get(bnorm(n)); return q ? qchip(q) : bchip(n, null); });
  sec('chains', n => { const q = chainStart(n); return bchip(n, q ? { kind: 'quest', key: q.name } : null); });
  for (const k of ['mounts', 'gear', 'cards', 'transmog', 'boxes', 'cons', 'trophies', 'goods']) sec(k, n => bchip(n));
  // the official posts about it on Steam (guides, dates), opened in «Новости»
  const posts = (typeof SN !== 'undefined' && SN.items || []).filter(it => bnorm((it.ru || {}).t).includes(bnorm(x.name)) || bnorm((it.ru || {}).b).includes('«' + bnorm(x.name) + '»'));
  if (posts.length && typeof snText === 'function') el.append(bsec(STX().title, h('div', { class: 'bs-chips' }, posts.slice(0, 8).map(it =>
    h('button', { class: 'bs-chip link', onclick: () => { SN.sel = it.id; switchTool('steam'); } }, '📰 ' + snText(it).t, h('small', null, snDate(it.at)))))));
  if (x.dates && x.dates.length) el.append(bsec(v.history, h('div', { class: 'bs-chips' }, x.dates.map(r => h('span', { class: 'bs-chip' }, evRange(r))))));
}

// ---------- «Справочник»: a mechanic = our short points + the wiki's tables (data/base-ref.js) ----------
const REF_T = {
  uk: { how: 'Коротко', breaks: 'злам', quest: 'Завдання', gold: 'Золото', exp: 'Досвід', event: 'Подія', rows: 'рядків: {n}' },
  ru: { how: 'Коротко', breaks: 'слом', quest: 'Задание', gold: 'Золото', exp: 'Опыт', event: 'Событие', rows: 'строк: {n}' },
  en: { how: 'In short', breaks: 'breaks', quest: 'Quest', gold: 'Gold', exp: 'Exp', event: 'Event', rows: 'rows: {n}' },
};
const RTX = () => REF_T[lang] || REF_T.ru;
// one cell of a table: text, things of the base (chips with links), a value with a small note
function refCell(c, tb) {
  if (c == null || c === '') return '';
  if (typeof c !== 'object') {
    const p = tb.pct && /^(\d+)%$/.exec(c);
    return p && +p[1] !== 100 ? h('span', { class: +p[1] > 100 ? 'rf-up' : 'rf-down' }, c) : String(c);
  }
  if ('ru' in c) return rtr(c);
  if (c.q) { const q = baseIndex().questBy.get(bnorm(c.q)); return q ? qchip(q) : c.q; }
  if (c.l) return h('div', { class: 'bs-chips' }, c.l.map(o => bchip(o.n, undefined, { count: o.c })));
  if (c.i) return h('div', { class: 'bs-chips' }, c.i.map(n => bchip(n)), c.t ? h('span', null, c.t) : null);
  if ('v' in c) return h('span', { class: c.hl ? 'rf-up' : null }, rtr(c.v), c.s ? h('small', { class: 'rf-br' }, `${RTX().breaks} ${c.s}`) : null);
  return '';
}
function refTable(tb) {
  // the stones over the chance columns: the picture and the first word, so five of them fit («Осколок», «Чёрный»…)
  const stone = n => {
    const link = linkOfName(n), f = link && findEntry(link.kind, link.key);
    return h(link ? 'button' : 'span', { class: 'bs-chip' + (link ? ' link' : ''), title: n, onclick: link ? () => openBase(link.kind, link.key) : null },
      f && f.e.icon ? h('img', { src: f.e.icon, decoding: 'sync', draggable: 'false', onerror: hideImg }) : null, h('span', { class: 'rf-stone' }, n.split(' ')[0]));
  };
  // a phone turns a table with chips or long text into cards: one row = one card, every cell under its column's name
  const chipsIn = c => (c && typeof c === 'object' ? (c.l || c.i || (c.q ? [1] : [])).length : 0);
  const long = c => (typeof c === 'string' && c.length > 40) || (c && typeof c === 'object' && 'ru' in c && String(rtr(c)).length > 40);
  const stack = !tb.chance && !tb.pct && tb.rows.some(r => r.some(long) || r.some(c => chipsIn(c) > 2) || (r.length > 2 && r.some(chipsIn)));
  const label = c => (c && typeof c === 'object' && c.i ? c.i[0] : String(rtr(c) ?? ''));
  const none = c => c == null || c === '' || (typeof c === 'object' && c.l && !c.l.length);
  return h('div', { class: 'rf-wrap' + (stack ? ' rf-stack' : '') + (tb.chance ? ' rf-chance' : '') + (tb.pct ? ' rf-pct' : '') }, h('table', { class: 'rf' },
    h('thead', null, h('tr', null, tb.head.map(c => h('th', null, tb.chance && c && c.i ? stone(c.i[0]) : refCell(c, tb))))),
    h('tbody', null, tb.rows.map(r => h('tr', null, r.map((c, i) => h('td', { 'data-l': label(tb.head[i]), class: none(c) ? 'rf-none' : !i && typeof c === 'string' && c.length < 4 ? 'rf-lead' : null }, refCell(c, tb))))))));
}
// the daily quests: straight from the quests of the base, the ones of game events last
function dailyQuestsTable() {
  const r = RTX(), list = baseIndex().quests.filter(q => q.type === 'Ежедневное').sort((a, b) => !!a.event - !!b.event || (a.level ?? 0) - (b.level ?? 0));
  return { head: [r.quest, r.gold, r.exp, r.event], rows: list.map(q => [{ q: q.name }, q.gold ? fmtNum(q.gold) : '', q.exp ? fmtNum(q.exp) : '', q.event ? { i: [q.event] } : '']) };
}
function drawRefPage(el, x) {
  const notes = x.notes && (x.notes[lang] || x.notes.ru);
  if (notes && notes.length) el.append(bsec(RTX().how, h('ul', { class: 'bs-how' }, notes.map(n => h('li', null, n)))));
  const tables = x.dyn === 'dailyQuests' ? [dailyQuestsTable()] : x.tables || [];
  for (const tb of tables) {
    const title = rtr(tb.title) || '';
    // long lists in groups (achievements by category) open on demand
    if (tb.fold) el.append(h('details', { class: 'rf-fold' }, h('summary', null, title), refTable(tb)));
    else el.append(title ? bsec(title, refTable(tb)) : refTable(tb));
  }
}

// ---------- skills (data/base-skills.js) and talents (the calculator's, with the game's own texts) ----------
function drawSkillPage(el, x) {
  const t = BTX(), k = t.sk, X = baseIndex();
  const weapons = (x.weapon || []).filter(w => w !== 'Талант');
  const q = x.quest && X.questBy.get(bnorm(x.quest.replace(/^Задание\s*[—-]\s*/, '')));
  el.append(bfacts([[(x.cls || []).length > 1 ? k.classes : k.cls, (x.cls || []).join(', ') || k.any], [t.level, x.level], [k.cost, x.cost2 ? `${x.cost} / ${x.cost2}` : x.cost],
    [k.dist, x.dist != null ? `${x.dist} ${k.m}` : null], [k.cast, x.cast != null ? `${x.cast} ${k.sec}` : k.instant], [k.cd, x.cd != null ? fmtSec(x.cd) : null],
    [k.weapon, weapons.join(', ')], [k.byTal, (x.weapon || []).includes('Талант') ? t.yes : null], [k.ult, x.ult ? t.yes : null], [t.quest, x.quest ? (q ? qchip(q) : x.quest) : null]]));
  const list = lines => { const ul = h('ul', { class: 'bs-how bs-skfx' }); ul.innerHTML = lines.map(n => `<li>${skLine(n)}</li>`).join(''); return ul; };
  if (skNotes(x).length) el.append(bsec(k.fx, list(skNotes(x))));
  if (skNotes(x, 'pas').length) el.append(bsec(k.passive, list(skNotes(x, 'pas'))));
  // the shared effects and features it uses, explained
  const terms = (x.terms || []).filter(n => skTerms()[n]);
  if (terms.length) {
    const dl = h('dl', { class: 'bs-terms' });
    dl.innerHTML = terms.map(n => { const d = skTerms()[n]; return `<dt>${esc(n)}</dt><dd>${skLine(d[lang] || d.ru)}</dd>`; }).join('');
    el.append(bsec(k.terms, dl));
  }
  // the talents whose text names this skill (they change or unlock it), the skills it names, the skills that name it
  const me = skKey(x.name);
  const tals = X.talents.filter(tl => talentSkills(tl).has(me) && talClasses(tl).some(c => !(x.cls || []).length || x.cls.includes(c)));
  if (tals.length) el.append(bsec(`${k.talents} · ${tals.length}`, chips(tals, tl => bchip(tl.name, { kind: 'talent', key: tl.id }, { extra: talClass(tl) }))));
  const named = [...skillSkills(x)].map(n => X.skillBy.get(n)).filter(o => o && o !== x);
  if (named.length) el.append(bsec(k.skills, chips(named, o => bchip(o.name, { kind: 'skill', key: o.name }))));
  const by = X.skills.filter(o => o !== x && skillSkills(o).has(me));
  if (by.length) el.append(bsec(k.mention, chips(by, o => bchip(o.name, { kind: 'skill', key: o.name }))));
}
function drawTalentPage(el, x) {
  const t = BTX(), k = t.sk, X = baseIndex(), br = talBranch(x) || {};
  el.append(bfacts([[k.classes, talClasses(x).join(', ')], [k.branch, br.name], [k.row, x.h != null ? x.h + 1 : null], [DBT().type, x.active ? k.active : k.passiveT]]));
  const tip = h('div', { class: 'bs-tip bs-tal' });
  tip.innerHTML = talentText(x, talClassId(x));
  el.append(tip);
  const named = [...talentSkills(x)].map(n => X.skillBy.get(n) || X.talentBy.get(n)).filter(o => o && o !== x);
  if (named.length) el.append(bsec(k.skills, chips(named, o => (o.id != null ? bchip(o.name, { kind: 'talent', key: o.id }) : bchip(o.name, { kind: 'skill', key: o.name })))));
  // the rest of its branch, in the tree's order
  const rest = (br.talents || []).filter(o => o !== x).sort((a, b) => a.h - b.h || a.v - b.v);
  if (rest.length) el.append(bsec(`${k.branch}: ${br.name} · ${rest.length + 1}`, chips(rest, o => bchip(o.name, { kind: 'talent', key: o.id }))));
}
// a costume's colour schemes (bought separately in the shop)
function schemesBlock(name) {
  const list = baseIndex().schemes.get(bnorm(name)) || [];
  return list.length ? bsec(`${BTX().schemes} · ${list.length}`, chips(list, g => bchip(g.name, { kind: 'good', key: g.name }, { extra: (g.f || {})['Цена'] ? priceEl(g.f['Цена']) : '' }))) : null;
}

// ---------- the page ----------
function drawBaseDetail() {
  const el = document.getElementById('baseDetail');
  if (!el) return;
  const t = BTX(), X = baseIndex();
  el.innerHTML = '';
  const f = BS.sel && findEntry(BS.sel.kind, BS.sel.key);
  if (!f) { el.append(h('div', { class: 'bs-empty big' }, t.pick)); return; }
  const { e, x } = f, d = DBT(), cat = { loot: 'good', thing: 'good' }[e.kind] || e.kind;
  // the way back: the page before, or the list; the path opens the section
  el.append(h('div', { class: 'db-crumbs' },
    h('button', { class: 'btn small ghost db-back', onclick: baseBack }, '← ' + (BS.back.length ? t.back : d.toList)),
    h('span', { class: 'db-path' }, h('a', { onclick: () => dbGo(BS.cat, null) }, t.title), ' › ',
      BCATS.includes(cat) ? h('a', { onclick: () => dbGo(cat, {}) }, t.cats[cat]) : t.cats[e.kind], ' › ', h('b', null, e.name))));
  const mt = e.kind === 'monster' ? monT(x) : null;
  el.append(h('div', { class: 'db-hero bs-head' },
    e.kind === 'event' ? null : e.icon ? h('img', { class: 'bs-big' + (e.round ? ' round' : '') + (e.cover ? ' cover' : '') + (mt ? ' ' + mt : ''), src: e.icon, draggable: 'false', onerror: hideImg }) : h('span', { class: 'bs-big ph' }, iconEl(ph(e.kind))),
    h('div', { class: 'bs-title' }, h('h2', null, e.name),
      // in English / Ukrainian: the name as the Russian game client shows it (app/game-names.js leaves .gn-raw alone)
      gameName(e.name) !== e.name ? h('div', { class: 'bs-orig gn-raw' }, e.name) : null,
      h('div', { class: 'bs-meta' }, t.cats[e.kind] + (e.meta ? ' · ' + e.meta : '')),
      mt ? h('div', { class: 'db-tags' }, h('span', { class: 'db-tag ' + mt }, monLabel(mt)), x.aggro ? h('span', { class: 'db-tag boss soft' }, t.aggro) : null, x.mode ? h('span', { class: 'db-tag norm' }, x.mode) : null) : null),
    h('div', { class: 'db-acts' }, h('button', { class: 'btn small bs-act db-link', title: d.linkTip, onclick: () => copyText(baseLink(e.kind, e.key), d.linkCopied) }, iconEl('link'), d.link))));

  if (e.kind === 'monster') {
    el.append(bfacts([[t.level, x.level], [t.hp, x.hp != null ? fmtNum(x.hp) : null], [t.race, x.race], [t.element, x.element], [t.defense, x.defense],
      [t.exp, x.exp != null ? fmtNum(x.exp) : null], [t.event, evLink(x.event)], [t.group, x.group], [t.quest, x.quest], [t.summoned, x.summoned]]));
    const hits = elHits(x.element);
    if (hits) el.append(h('div', { class: 'bs-sec bs-elhits', title: d.elTip }, h('h4', null, d.elHits), h('div', { class: 'bs-ehs' }, hits.map(r =>
      h('span', { class: 'bs-eh' + (r.p > 100 ? ' up' : r.p < 100 ? ' down' : '') }, h('i', { style: `background:${EL_COLOR[r.e.Name] || EL_COLOR[r.e.Name.slice(0, 7)] || '#888'}` }), elName(r.e.Name), h('b', null, r.p + '%'))))));
    if ((x.locs || []).length) {
      el.append(bsec(t.where, h('div', { class: 'bs-chips' }, x.locs.map(l => bchip(l.loc, { kind: 'loc', key: l.loc }, { extra: l.resp ? `${t.resp} ${fmtMin(l.resp)}` : '' }))),
        locMaps(x.locs.map(l => l.loc), x.name, l => { const r = x.locs.find(y => y.loc === l.name); return r && r.resp ? `${t.resp} ${fmtMin(r.resp)}` : ''; })));
      const onMap = x.locs.filter(l => spawnPts(x.name, l.loc).length);
      if (onMap.length) el.append(h('div', { class: 'bs-acts' }, onMap.map(l => h('button', { class: 'btn small bs-act bs-onmap', onclick: () => openBase('loc', l.loc, { spot: x.name }) }, '📍 ' + t.onMap + (x.locs.length > 1 ? ' · ' + l.loc : '')))));
      if (typeof BOSSES !== 'undefined' && BOSSES.find(b => b.name === x.name)) el.append(h('button', { class: 'btn small bs-act', onclick: () => { BT.q = x.name; switchTool('timer'); } }, iconEl('skull'), t.toTimer));
    }
    for (const k of ['equip', 'cards', 'drop', 'cons', 'questDrop', 'recipes', 'summon']) {
      const list = x[k] || [];
      if (list.length) el.append(bsec(t.drops[k], chips(list, n => bchip(n, k === 'summon' ? linkOfName(n) : undefined))));
    }
  } else if (e.kind === 'event') {
    drawEventPage(el, x);
  } else if (e.kind === 'skill') {
    drawSkillPage(el, x);
  } else if (e.kind === 'talent') {
    drawTalentPage(el, x);
  } else if (e.kind === 'ref') {
    drawRefPage(el, x);
  } else if (e.kind === 'loc' && x.name === 'Все локации') {
    // not a place: the wiki writes it for monsters that can turn up on any location (event and wandering ones)
    el.append(h('div', { class: 'note bs-everywhere' }, t.everywhere));
    const grid = h('div', { class: 'bs-mlist' });
    for (const { m } of x.monsters) grid.append(baseRow(entryOf('monster', m), false, () => openBase('monster', m.name)));
    el.append(bsec(t.monsters, grid));
  } else if (e.kind === 'loc') {
    el.append(bfacts([[t.locType, (x.type || []).join(', ')], [t.levels, x.min != null ? `${x.min}–${x.max}` : (x.lv || []).join('–')], [t.event, evLink(x.event)]]));
    if (x.map) {
      const box = locMapBox(x);
      el.append(box);
      if (spotOn(BS.spot, x.name)) requestAnimationFrame(() => box._mv.scrollIntoView({ block: 'center', behavior: 'smooth' }));
    }
    const chestHere = chestsOf(x.name);
    if (chestHere.length) el.append(bsec(t.chests.title, chips(chestHere, n => bchip(n, { kind: 'good', key: n }))));
    const marks = x.marks || [];
    const npcNames = [...new Set([...marks.filter(m => ['npc', 'shop', 'infanta', 'post'].includes(markKind(m.t))).map(m => m.n), ...x.npcs.map(n => n.name)])];
    if (npcNames.length) el.append(bsec(t.npcsHere, chips(npcNames, n => bchip(n, X.npcBy.has(bnorm(n)) ? { kind: 'npc', key: X.npcBy.get(bnorm(n)).name } : null))));
    // the quests of the place: given by its NPCs, or done here (killing, finding)
    const qs = [...new Set([...npcNames.flatMap(n => X.questsFrom.get((X.npcBy.get(bnorm(n)) || {}).name) || []), ...X.quests.filter(q => (q.loc || []).includes(x.name))])]
      .sort((a, b) => (a.level ?? 0) - (b.level ?? 0) || a.name.localeCompare(b.name, 'ru'));
    if (qs.length) el.append(h('div', { class: 'bs-sec', title: t.questsHereTip }, h('h4', null, t.questsHere), chips(qs, qchip)));
    if (x.monsters.length) {
      const grid = h('div', { class: 'bs-mlist' });
      for (const { m, resp } of x.monsters) { const en = entryOf('monster', m); if (resp) en.meta += ` · ${t.resp} ${fmtMin(resp)}`; grid.append(baseRow(en, false, () => openBase('monster', m.name))); }
      el.append(bsec(t.monsters, grid));
    }
    const res = [...new Set([...x.nodes.map(n => n.name), ...marks.filter(m => markKind(m.t) === 'fish').map(m => m.n)])];
    if (res.length) el.append(bsec(t.resHere, chips(res, n => bchip(n, X.nodeBy.has(bnorm(n)) ? { kind: 'res', key: X.nodeBy.get(bnorm(n)).name } : null))));
    const exits = marks.filter(m => markKind(m.t) === 'exit');
    if (exits.length) el.append(bsec(t.exits, chips(exits, m => bchip(m.n, X.locBy.has(m.n) ? { kind: 'loc', key: m.n } : null, { extra: m.t }))));
  } else if (e.kind === 'npc') {
    el.append(bfacts([[t.race, x.race], [t.event, evLink(x.event)]]));
    if ((x.locs || []).length) el.append(bsec(t.standsIn, chips(x.locs, l => bchip(l, X.locBy.has(l) ? { kind: 'loc', key: l, spot: markOn(x.name, l) ? x.name : null } : null, { extra: markOn(x.name, l) ? '📍' : '' })), locMaps(x.locs, x.name)));
    const gives = X.questsFrom.get(x.name) || [], takes = X.questsTo.get(x.name) || [];
    if (gives.length) el.append(bsec(`${t.gives} (${gives.length})`, chips(gives, qchip)));
    if (takes.length) el.append(bsec(`${t.takes} (${takes.length})`, chips(takes, qchip)));
    if ((x.shop || []).length) {
      el.append(bsec(`${t.shop} (${x.shop.length})`, h('div', { class: 'bs-shop' }, x.shop.map(s => h('div', null, bchip(s.n), h('span', { class: 'bs-price' }, priceEl(s.p)))))));
    }
  } else if (e.kind === 'quest') {
    el.append(bfacts([[t.level, x.level], [t.type, x.type], [t.event, evLink(x.event)], [t.chain, x.chain ? `${x.chain}${x.num ? ` · №${x.num}` : ''}` : ''], [t.cls, (x.cls || []).join(', ')],
      [t.exp, x.exp ? fmtNum(x.exp) : null], [t.gold, x.gold ? priceEl(x.gold) : null]]));
    const npcLink = n => bchip(n, X.npcBy.has(bnorm(n)) ? { kind: 'npc', key: X.npcBy.get(bnorm(n)).name } : null);
    el.append(h('div', { class: 'bs-pair' }, x.from ? bsec(t.from, npcLink(x.from)) : null, x.to ? bsec(t.to, npcLink(x.to)) : null));
    const prev = (x.prev || []).map(p => X.questBy.get(bnorm(p))).filter(Boolean);
    const next = X.questsAfter.get(bnorm(x.name)) || [];
    if (prev.length || next.length) el.append(h('div', { class: 'bs-pair' }, prev.length ? bsec(t.prev, chips(prev, qchip)) : null, next.length ? bsec(t.next, chips(next, qchip)) : null));
    // the whole chain in its order, this quest marked
    const chain = x.chain ? X.quests.filter(q => q.chain === x.chain).sort((a, b) => (a.num ?? 0) - (b.num ?? 0)) : [];
    if (chain.length > 1) {
      // a long chain shows the quests around this one; the rest open with a button
      const at = chain.indexOf(x), near = (q, i) => chain.length <= 12 || Math.abs(i - at) <= 3;
      const ol = h('ol', { class: chain.length > 12 ? 'cut' : '' }, chain.map((q, i) => h('li', { class: (q === x ? 'on' : '') + (near(q, i) ? '' : ' far') }, h('span', { class: 'bs-cn' }, q.num ?? ''),
        q === x ? h('b', null, q.name) : h('a', { onclick: () => openBase('quest', q.name) }, q.name), q.level != null ? h('small', null, `${t.lvl} ${q.level}`) : null)));
      const all = chain.length > 12 ? h('button', { class: 'btn small ghost bs-chain-all', onclick: () => { ol.classList.remove('cut'); all.remove(); } }, fmtT(DBT().moreN, { n: chain.length - ol.querySelectorAll('li:not(.far)').length })) : null;
      el.append(h('div', { class: 'bs-sec bs-chain' }, h('h4', null, `${t.chain}: ${x.chain} · ${chain.length}`), ol, all));
    }
    const task = [];
    if ((x.kill || []).length) task.push(bsec(t.kill, chips(x.kill, k => bchip(k.n, X.monBy.has(bnorm(k.n)) ? { kind: 'monster', key: X.monBy.get(bnorm(k.n)).name } : null, { count: k.c }))));
    if ((x.need || []).length) task.push(bsec(t.need, chips(x.need, k => bchip(k.n, undefined, { count: k.c }))));
    if ((x.use || []).length) task.push(bsec(t.useIt, chips(x.use, k => bchip(k.n, undefined, { count: k.c }))));
    if ((x.bring || []).length) task.push(bsec(t.bring, chips(x.bring, npcLink)));
    if ((x.loc || []).length) task.push(bsec(t.where, chips(x.loc, l => bchip(l, X.locBy.has(l) ? { kind: 'loc', key: l } : null))));
    if (task.length) el.append(h('div', { class: 'bs-group' }, h('h3', null, t.task), task));
    const rew = [];
    if ((x.reward || []).length) rew.push(bsec(t.reward, chips(x.reward, k => bchip(k.n, undefined, { count: k.c }))));
    if ((x.choice || []).length) rew.push(bsec(t.choice, chips(x.choice, k => bchip(k.n, undefined, { count: k.c }))));
    if (rew.length) el.append(h('div', { class: 'bs-group' }, h('h3', null, t.reward), rew));
  } else if (e.kind === 'recipe') {
    el.append(bfacts([[t.chance, x.chance != null ? `${x.chance}%` : null]]));
    el.append(craftBlock(x));
    const s = sourcesOf(x.name);
    const parts = [];
    if (s.drop) parts.push(bsec(t.src.drop, chips(s.drop.slice().sort((a, b) => (a.level ?? 999) - (b.level ?? 999)), mchip)));
    if (s.box) parts.push(bsec(t.src.box, chips(s.box, g => bchip(g.name, { kind: 'good', key: g.name }))));
    if (s.shop) parts.push(bsec(t.src.shop, chips(s.shop, y => bchip(y.npc.name, { kind: 'npc', key: y.npc.name }, { extra: priceEl(y.price) }))));
    if (s.quest) parts.push(bsec(t.src.quest, chips(s.quest, qchip)));
    if (s.season) parts.push(bsec(t.src.season, chips(s.season, n => refChip(n, 'seasons'))));
    if (s.other) parts.push(bsec(t.src.other, chips(s.other, n => bchip(n))));
    if (x.from) parts.push(bsec(t.from, chips([x.from], n => bchip(n))));
    el.append(h('div', { class: 'bs-group' }, h('h3', null, t.recipeFrom), parts.length ? parts : h('div', { class: 'hint' }, t.nobody)));
  } else if (e.kind === 'res') {
    if ((x.bait || []).length) el.append(bsec(t.bait, chips(x.bait, n => bchip(n))));
    el.append(bsec(t.yields, chips(x.drops || [], d => bchip(d.n, undefined, { count: d.c, extra: d.ev || '' }))));
    if ((x.locs || []).length) el.append(bsec(t.locsOf, chips(x.locs, l => bchip(l, X.locBy.has(l) ? { kind: 'loc', key: l } : null))));
  } else if (e.kind === 'item') {
    const tip = h('div', { class: 'bs-tip' });
    tip.innerHTML = itemTip(x, null);
    el.append(tip);
    const sets = allowedSets(ch);
    const keys = [...sets.keys()].filter(k => sets.get(k).has(x.id));
    const key = keys.find(k => !ch.equipment[k]) || keys[0];
    el.append(key
      ? h('button', { class: 'btn primary small bs-act', onclick: () => {
        changed(c => {
          const n = ctx.cardCount(x);
          const en = { itemId: x.id, upgrade: 0, cards: Array.from({ length: n }, () => null) };
          if (x.primaryCardId) en.cards[0] = x.primaryCardId;
          c.equipment[key] = en;
          if (slotLockedByTwoHander(c, ctx.reverseKey(key) || '')) delete c.equipment[ctx.reverseKey(key)];
        }, { center: false });
        toast(fmtT(t.equipped, { slot: ctx.slots.get(+key.split(':')[0])?.name || '' }));
      } }, iconEl('calc'), t.equip)
      : h('div', { class: 'hint' }, fmtT(t.cantEquip, { cls: ctx.classes.get(ch.classId)?.name || '' })));
    const schI = schemesBlock(x.name);
    if (schI) el.append(schI);
    el.append(...whereBlocks(x.name));
  } else if (e.kind === 'card') {
    if (cardSignsOf(x.name) != null) el.append(bfacts([[t.cardSigns, cardSignsOf(x.name)]]));
    el.append(h('div', { class: 'bs-bonuses' }, x.bonuses.map(cb => h('div', null, bonusText({ typeId: cb.typeId, vars: cardBonusVarsForDisplay(cb) })))));
    const where = [...(x.slotIds || []).map(id => ctx.slots.get(id)?.name), ...(x.typeIds || []).map(id => ctx.eqTypes.get(id)?.name)].filter(Boolean);
    if (where.length) el.append(bsec(t.slots, chips(where, w => h('span', { class: 'bs-chip' }, w))));
    el.append(...whereBlocks(x.name));
  } else if (e.kind === 'stamp') {
    el.append(bsec(t.variants, h('div', { class: 'bs-variants' }, x.variants.map(v => h('div', { class: 'bs-var' },
      h('i', { style: `background:${v.color?.Argb || '#888'}` }),
      h('div', null, v.bonuses.map(b => h('div', null, bonusText({ typeId: b.typeId, vars: [b.value] })))))))));
  } else if (e.kind === 'good') {
    const g = x, F = g.f || {}, L = g.lists || {}, gt = t.goods;
    const priceKeys = new Set(['Цена', 'РыбнаяЦена']);
    // «Класс1…Класс6» → one «Класс» row; the event links to its page
    const rows = [], cls = [];
    for (const [k, v] of Object.entries(F)) {
      if (/^Класс\d$/.test(k)) { if (!cls.length) rows.push(['Класс', cls]); cls.push(v); continue; }
      rows.push([k, priceKeys.has(k) ? priceEl(v) : k === 'Ивент' ? evLink(v) : k === 'Костюм' && linkOfName(v) ? bchip(v) : v]);
    }
    el.append(bfacts(rows.map(([k, v]) => [goodLabel(k), Array.isArray(v) ? v.join(', ') : v])));
    if (L['Бонус']) el.append(bsec(gt.fx, h('div', { class: 'bs-bonuses' }, L['Бонус'].map(b => h('div', null, b.n)))));
    if (L['Особенность']) el.append(bsec(gt.feat, h('div', { class: 'bs-bonuses' }, L['Особенность'].map(b => h('div', null, b.n)))));
    if (L['Дроп']) el.append(bsec(gt.box, chips(L['Дроп'], d => bchip(d.n, undefined, { count: d.c }))));
    if (L['ДопДроп']) el.append(bsec(gt.more, chips(L['ДопДроп'], d => bchip(d.n, undefined, { count: d.c }))));
    if (L['Подарок']) el.append(bsec(gt.gift, chips(L['Подарок'], d => bchip(d.n, undefined, { count: d.c }))));
    if (L['Получается']) el.append(bsec(gt.gets, chips(L['Получается'], d => bchip(d.n))));
    if (L['Требуется']) el.append(bsec(gt.needs, chips(L['Требуется'], d => bchip(d.n))));
    if (L['Создание']) el.append(bsec(gt.make, chips(L['Создание'], d => bchip(d.n))));
    if (L['Монстр']) el.append(bsec(gt.mons, chips(L['Монстр'], d => bchip(d.n))));
    // a chest's locations: those with points on the map come first and open with the points highlighted
    if (L['Лока']) el.append(bsec(gt.where, chips(CHEST[g.name] ? [...L['Лока']].sort((a, b) => spotOn(g.name, b.n) - spotOn(g.name, a.n)) : L['Лока'],
      d => bchip(d.n, X.locBy.has(d.n) ? { kind: 'loc', key: d.n, spot: CHEST[g.name] && spotOn(g.name, d.n) ? g.name : null } : null, { extra: CHEST[g.name] && spotOn(g.name, d.n) ? '📍' : '' })),
      CHEST[g.name] ? locMaps(L['Лока'].map(d => d.n).filter(n => spotOn(g.name, n)), g.name) : null));
    const schG = schemesBlock(g.name);
    if (schG) el.append(schG);
    el.append(...whereBlocks(g.name));
  } else if (e.kind === 'loot' || e.kind === 'thing') {
    const mi = e.kind === 'loot' ? x : X.lootBy.get(bnorm(x));
    if (mi) {
      el.append(bfacts([[t.npc, mi.npc != null ? priceEl(mi.npc) : null], [t.event, evLink(mi.event)]]));
    }
    el.append(...whereBlocks(e.kind === 'loot' ? x.name : x));
  }
  dbDress(el, e.kind);
}
// maps of some locations side by side, the ones with the thing's points first (they pulse); a caption opens the location
function locMaps(names, focus, extra) {
  const X = baseIndex(), on = l => !!focus && spotOn(focus, l.name);
  const list = [...new Set(names)].map(n => X.locBy.get(n)).filter(l => l && l.map).sort((a, b) => on(b) - on(a));
  if (!list.length) return null;
  const N = 4;
  return h('div', { class: 'db-maps' }, list.slice(0, N).map(l => h('figure', null, mapView(l, on(l) ? focus : null),
    h('figcaption', null, h('a', { onclick: () => openBase('loc', l.name, { spot: on(l) ? focus : null }) }, l.name), h('span', null, extra ? extra(l) : on(l) ? '📍' : '')))),
    list.length > N ? h('div', { class: 'hint db-maps-more' }, fmtT(DBT().moreMaps, { n: list.length - N })) : null);
}
// a hover card of anything in the Base (after nwdb's tooltips): the picture, what it is, a few facts, where it comes from
function dbCard(kind, key) {
  const f = findEntry(kind, key);
  if (!f) return '';
  const { e, x } = f, t = BTX(), X = baseIndex();
  if (kind === 'item') return itemTip(x, null);
  if (kind === 'card') return cardTip(x);
  if (kind === 'talent') return talentText(x, talClassId(x));
  const rows = [], lines = [];
  const src = name => { const s = sourcesOf(name), parts = [];
    for (const [k, label] of [['drop', t.src.drop], ['box', t.src.box], ['shop', t.src.shop], ['quest', t.src.quest], ['craft', t.src.craft], ['node', t.src.node]]) if ((s[k] || []).length) parts.push(`${label}: ${s[k].length}`);
    return parts.join(' · '); };
  let foot = '';
  switch (kind) {
    case 'monster': rows.push([t.hp, dbNum(x.hp)], [t.exp, dbNum(x.exp)], [t.element, x.element || '—'], [t.where, (x.locs || []).map(l => l.loc).slice(0, 2).join(', ') + ((x.locs || []).length > 2 ? ' …' : '') || '—']);
      foot = [['drop', t.drops.drop], ['equip', t.drops.equip], ['cards', t.drops.cards]].filter(([k]) => (x[k] || []).length).map(([k, l]) => `${l}: ${x[k].length}`).join(' · '); break;
    case 'loc': rows.push([t.levels, x.min != null ? `${x.min}–${x.max}` : '—'], [t.monsters, x.monsters.length], [t.npcsHere, x.npcs.length]);
      if (chestsOf(x.name).length) rows.push([t.chests.title, chestsOf(x.name).length]); break;
    case 'npc': rows.push([t.standsIn, (x.locs || []).join(', ') || '—']);
      foot = [(X.questsFrom.get(x.name) || []).length ? fmtT(t.questsN, { n: X.questsFrom.get(x.name).length }) : '', (x.shop || []).length ? fmtT(t.sellsN, { n: x.shop.length }) : ''].filter(Boolean).join(' · '); break;
    case 'quest': rows.push([t.from, x.from || '—'], [t.type, x.type || '—']);
      if ((x.reward || []).length) lines.push(...x.reward.slice(0, 4).map(r => r.n + (r.c > 1 ? ' ×' + r.c : ''))); break;
    case 'recipe': rows.push([t.result, x.result || '—'], [t.chance, x.chance != null ? x.chance + '%' : '—']);
      lines.push(...(x.res || []).slice(0, 5).map(r => r.n + (r.c > 1 ? ' ×' + r.c : ''))); break;
    case 'res': lines.push(...(x.drops || []).slice(0, 5).map(d => d.n)); rows.push([t.locsOf, (x.locs || []).length]); break;
    case 'event': rows.push([t.ev.status, x.running ? t.ev.yearly : t.ev.past], [t.ev.usual, x.running ? evMonths(x) : '—']); break;
    case 'good': { const F = x.f || {}, L = x.lists || {};
      if (F['Цена']) rows.push([t.price, priceHtml(F['Цена'])]);
      if (F['Ключ']) rows.push([goodLabel('Ключ'), esc(F['Ключ'])]);
      if (F['МинУровень']) rows.push([goodLabel('МинУровень'), F['МинУровень']]);
      lines.push(...(L['Бонус'] || []).slice(0, 3).map(b => b.n));
      if ((L['Дроп'] || []).length) rows.push([t.goods.box, L['Дроп'].length]);
      foot = src(x.name); break; }
    case 'loot': if (x.npc != null) rows.push([t.npc, priceHtml(x.npc)]); foot = src(x.name); break;
    case 'thing': foot = src(x); break;
    case 'stamp': rows.push([t.variants, x.variants.length]); break;
    case 'skill': rows.push([t.sk.cost, x.cost || '—'], [t.sk.cd, x.cd != null ? fmtSec(x.cd) : '—']);
      if (x.dist != null) rows.push([t.sk.dist, `${x.dist} ${t.sk.m}`]);
      { const p = skNotes(x)[0]; if (p) lines.push(p.length > 220 ? p.slice(0, 217) + '…' : p); } break;
  }
  const img = e.icon ? `<img class="bs-tt-img db-tt-img${e.round ? ' round' : ''}${e.cover ? ' cover' : ''}" src="${esc(e.icon)}">` : '';
  const kv = rows.length ? `<div class="db-tt-kv">${rows.map(([k, v]) => `<span>${esc(k)}</span><b>${typeof v === 'number' ? fmtNum(v) : String(v).startsWith('<') ? v : esc(v)}</b>`).join('')}</div>` : '';
  return `<div class="bs-tt db-tt">${img}<div><div class="bs-tt-h"><b>${esc(e.name)}</b><span>${esc(t.cats[kind] + (e.meta ? ' · ' + e.meta : ''))}</span></div>${kv}`
    + (lines.length ? `<div class="db-tt-l">${lines.map(l => `<div>${esc(l)}</div>`).join('')}</div>` : '') + (foot ? `<div class="db-tt-f">${esc(foot)}</div>` : '') + '</div></div>';
}
// the page after nwdb: the actions go up into the head, the lists of things become tabs with their numbers
const DB_TABS = new Set(['monster', 'loc', 'npc', 'good', 'loot', 'thing', 'item', 'card', 'res']);
function dbDress(el, kind) {
  const acts = el.querySelector('.db-acts');
  for (const a of el.querySelectorAll(':scope > .bs-acts .bs-act, :scope > .bs-act, :scope > .bs-foot .bs-wiki')) acts.append(a);
  for (const x of el.querySelectorAll(':scope > .bs-acts, :scope > .bs-foot')) if (!x.children.length) x.remove();
  if (!acts.children.length) acts.remove();
  if (!DB_TABS.has(kind)) return;
  const own = c => c.querySelector(':scope > h4, :scope > h3');
  const secs = [...el.children].filter(c => (c.classList.contains('bs-sec') && !c.querySelector('.bs-bonuses, .bs-how') && !c.classList.contains('bs-elhits')) || (c.classList.contains('bs-group') && !c.classList.contains('ct')));
  if (secs.length < 2) return;
  const label = s => (own(s)?.textContent || '').replace(/\s*\(\d+\)$/, '').replace(/\s*·\s*\d+$/, '');
  // a monster: what it drops first, where it lives last
  if (kind === 'monster') secs.sort((a, b) => (label(a) === BTX().where) - (label(b) === BTX().where));
  const count = s => s.querySelectorAll('.bs-chip, .bs-row, .bs-strow, .bs-shop > div').length;
  const bar = h('div', { class: 'db-tabs', role: 'tablist' });
  secs[0].before(bar);
  bar.after(...secs);
  const want = BS.tabs[kind], start = Math.max(0, secs.findIndex(s => label(s) === want));
  const pick = i => { secs.forEach((s, j) => { s.hidden = j !== i; }); [...bar.children].forEach((b, j) => b.classList.toggle('on', j === i)); };
  secs.forEach((s, i) => { s.classList.add('db-pane'); const n = count(s);
    bar.append(h('button', { role: 'tab', onclick: () => { BS.tabs[kind] = label(s); pick(i); } }, label(s), n ? h('small', null, fmtNum(n)) : null)); });
  pick(start);
}

// the wiki's field names → readable labels («МинУровень» → «Мин. уровень»); unknown ones get spaces between words
const GOOD_L = {
  ru: { Цена: 'Цена', Тип: 'Тип', Ивент: 'Ивент', Выдаёт: 'Выдаёт', МинУровень: 'Мин. уровень', МаксУровень: 'Макс. уровень', ФактУровень: 'Факт. уровень', КлассПредмета: 'Класс предмета', Класс: 'Класс', Слоты: 'Слоты для карт', Защита: 'Защита', Атака: 'Атака', Пол: 'Пол', Скорость: 'Скорость', БонусКоллекции: 'Бонус коллекции', Корм: 'Корм', Создаётся: 'Создаётся', СоздаётсяШт: 'Создаётся, шт.', Жизни: 'Жизни', Требования: 'Требования', Раса: 'Раса', Элемент: 'Стихия', Устаревший: 'Устаревший', РыбнаяЦена: 'Цена рыбой' },
  uk: { Цена: 'Ціна', Тип: 'Тип', Ивент: 'Івент', Выдаёт: 'Видає', МинУровень: 'Мін. рівень', МаксУровень: 'Макс. рівень', ФактУровень: 'Факт. рівень', КлассПредмета: 'Клас предмета', Класс: 'Клас', Слоты: 'Слоти для карт', Защита: 'Захист', Атака: 'Атака', Пол: 'Стать', Скорость: 'Швидкість', БонусКоллекции: 'Бонус колекції', Корм: 'Корм', Создаётся: 'Створюється', СоздаётсяШт: 'Створюється, шт.', Жизни: 'Життя', Требования: 'Вимоги', Раса: 'Раса', Элемент: 'Стихія', Устаревший: 'Застарілий', РыбнаяЦена: 'Ціна рибою' },
  en: { Цена: 'Price', Тип: 'Type', Ивент: 'Event', Выдаёт: 'Given by', МинУровень: 'Min level', МаксУровень: 'Max level', ФактУровень: 'Actual level', КлассПредмета: 'Grade', Класс: 'Class', Слоты: 'Card slots', Защита: 'Defense', Атака: 'Attack', Пол: 'Gender', Скорость: 'Speed', БонусКоллекции: 'Collection bonus', Корм: 'Food', Создаётся: 'Made at', СоздаётсяШт: 'Made, pcs', Жизни: 'HP', Требования: 'Requirements', Раса: 'Race', Элемент: 'Element', Устаревший: 'Obsolete', РыбнаяЦена: 'Fish price' },
};
const goodLabel = k => (GOOD_L[lang] || GOOD_L.ru)[k] || k.replace(/([а-яё])([А-ЯЁ])/g, (m, a, b) => a + ' ' + b.toLowerCase());

// the index takes a few tens of ms: it is made while the app is idle after the start, so the first search
// (here or on the home page) and the first opening of the Base don't wait for it
(window.requestIdleCallback || (f => setTimeout(f, 2000)))(() => { try { baseIndex(); } catch { /* made on first use instead */ } }, { timeout: 5000 });
