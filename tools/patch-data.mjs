// Fixes and additions on top of Anon's database (applied to data/rqdata.js after export).
// Skill buffs that raise stats were missing; values from the Royal Quest Wiki skill descriptions (65 lvl).
// Usage: node tools/patch-data.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const dataFile = path.join(root, 'data', 'rqdata.js');
delete require.cache[dataFile];
const D = require(dataFile);

// bonus type ids (see BonusType table)
const T = {
  CRIT_RATING: 12, ATK_SPEED_PCT: 11, DEF_PCT: 7, DEF: 2, RUN_PCT: 29,
  RES_FIRE: 63, RES_WATER: 64, RES_EARTH: 65, RES_AIR: 66,
  DMG_FIRE: 46, DMG_WATER: 47, DMG_EARTH: 48, DMG_AIR: 49,
};
const CLASS = { FIGHTER: 1, CRUSADER: 2, HUNTER: 5, SNIPER: 6, WIZARD: 8, ROGUE: 11 };
const TALENT = { FURIOUS_FIGHT: 4, PACK_LEADER: 120, WILD_WEST: 122, FOUR_ELEMENTS: 192, PLANAR: 26 };

const patched = [];
const nextBuffId = () => Math.max(...D.Buff.map(b => b.Id)) + 1;
const nextTalentBonusId = () => Math.max(...D.TalentBonus.map(b => b.Id)) + 1;

function addBuff({ name, classId, level = 1, maxStack = 1, talentId = null, imageId = null, bonuses, talentBoosts = [] }) {
  if (D.Buff.some(b => b.Name === name && b.Class_Id === classId)) return; // already there
  const id = nextBuffId();
  D.Buff.push({ Id: id, Name: name, MaxStackCount: maxStack, Level: level, Class_Id: classId, ...(talentId ? { TalentCondition_Id: talentId } : {}), AutoEnabled: 0, IsNegate: 0, ...(imageId ? { Image_Id: imageId } : {}) });
  bonuses.forEach(([typeId, value], i) => D.BuffBonus.push({ Buff_Id: id, Type_Id: typeId, Value: value, OrderIndex: i }));
  // a talent that strengthens the buff: its bonus replaces the buff's bonus of the same type
  for (const [tId, typeId, value] of talentBoosts) D.TalentBonus.push({ Id: nextTalentBonusId(), Talent_Id: tId, Type_Id: typeId, Value: value, BuffCondition_Id: id });
  patched.push(`buff ${name}`);
}

// 1. «Вожак стаи» is the Hunter's talent ultimate, but the buff was bound to the Sniper class
const packLeader = D.Buff.find(b => b.Name === 'Вожак стаи');
if (packLeader && packLeader.Class_Id !== CLASS.HUNTER) { packLeader.Class_Id = CLASS.HUNTER; patched.push('Вожак стаи → Охотник'); }

// 2. Охотник — «Звериная ярость»: +30 crit rating and +30% attack speed for 8 s (30 lvl);
//    talent «Дикий-дикий вест» makes the bonuses 20% stronger (36).
addBuff({ name: 'Звериная ярость', classId: CLASS.HUNTER, level: 30, imageId: 1033,
  bonuses: [[T.CRIT_RATING, 30], [T.ATK_SPEED_PCT, 30]],
  talentBoosts: [[TALENT.WILD_WEST, T.CRIT_RATING, 36], [TALENT.WILD_WEST, T.ATK_SPEED_PCT, 36]] });

// 3. Крестоносец — «Планарный барьер»: allies inside the barrier get +40% defense
addBuff({ name: 'Планарный барьер', classId: CLASS.CRUSADER, imageId: 931, bonuses: [[T.DEF_PCT, 40]] });

// 4. Волшебник — «Кристалл четырёх стихий» (talent): near the crystal +5 resistance and +5% damage of fire/water/earth/air
addBuff({ name: 'Кристалл четырёх стихий', classId: CLASS.WIZARD, talentId: TALENT.FOUR_ELEMENTS, imageId: 1097,
  bonuses: [[T.RES_FIRE, 5], [T.RES_WATER, 5], [T.RES_EARTH, 5], [T.RES_AIR, 5], [T.DMG_FIRE, 5], [T.DMG_WATER, 5], [T.DMG_EARTH, 5], [T.DMG_AIR, 5]] });

// 5. Разбойник — «Костёр»: +2098 defense around the campfire (value for 65 lvl; the engine counts it for the
//    character's level, LEVEL_BUFFS in src/engine.js)
addBuff({ name: 'Костёр', classId: CLASS.ROGUE, bonuses: [[T.DEF, 2098]] });

// 5g. Мечник (and Крестоносец, Тёмный рыцарь) — talent «Яростный бой»: +1% defense and +1% running speed per unit of
//     Ярость (the game: buffdb 96 F2 = 1, buffdb 111 F1 = self.Ap * F2; a player's report 2026-12-06). Stacks = units of
//     Ярость: 8, +1 per «к Ярости» card bonus in the gear (Карта Желудя) — the engine raises the limit (buffMaxStack in src/engine.js).
addBuff({ name: 'Яростный бой', classId: CLASS.FIGHTER, maxStack: 8, talentId: TALENT.FURIOUS_FIGHT, imageId: 909,
  bonuses: [[T.DEF_PCT, 1], [T.RUN_PCT, 1]] });

// 5a. «Зеркальный шар», «Штандарт тьмы» and «Знамя света» stack in the game, but Anon's database put them
// in one group, so turning one on turned the others off
for (const b of D.Buff) {
  if (['Зеркальный шар', 'Штандарт тьмы'].includes(b.Name) || b.Name.startsWith('Знамя света')) {
    if (b.Group != null) { delete b.Group; patched.push(`${b.Name}: складається з іншими`); }
  }
}

// 5b. Крестоносец — «Вера» gives «Защищённость» after «Великий крест» (−40% damage taken for 5 s, wiki),
// not +15% poison damage as Anon's database has it
const faith = D.Talent.find(t => t.Name === 'Вера' && D.TalentBranch.find(b => b.Id === t.Branch_Id)?.Class_Id === CLASS.CRUSADER);
if (faith) {
  const before = D.TalentBonus.length;
  D.TalentBonus = D.TalentBonus.filter(b => !(b.Talent_Id === faith.Id && b.Type_Id === 51));
  if (D.TalentBonus.length < before) patched.push('Вера: без +15% урону ядом');
}

// 5c. «Молота боли» can be put on an axe of a Разбойник too (players' report; the wiki lists only the warrior line)
const painHammer = D.Stamp.find(s => s.Name === 'Молота боли');
if (painHammer && D.StampClass.some(c => c.Stamp_Id === painHammer.Id) && !D.StampClass.some(c => c.Stamp_Id === painHammer.Id && c.Class_Id === CLASS.ROGUE)) {
  D.StampClass.push({ Stamp_Id: painHammer.Id, Class_Id: CLASS.ROGUE });
  patched.push('Молота боли: і для Розбійника');
}

// 5d. Ornaments that give "+N% к урону (не работает против игроков)" (wiki), not "% к Атаке" as Anon's database has it
for (const name of ['Снежный кристалин', 'Аура чистых помыслов', 'Некрополис']) {
  const it = D.Equipment.find(e => e.Name === name && e.Type_Id === 13);
  const b = it && D.EquipmentBonus.find(x => x.Equipment_Id === it.Id && x.Type_Id === 6);
  if (b) { b.Type_Id = 240; patched.push(`${name}: % к урону, а не к атаке`); }
}

// 5e. Talents changed in the game since Anon's database (the game's own data, 24.11.2026; a player's report):
//  «Отвага» (Мечник): +7% attack, not +5%
const courage = D.Buff.find(b => b.Name === 'Отвага' && b.TalentCondition_Id != null);
const courageAtk = courage && D.BuffBonus.find(x => x.Buff_Id === courage.Id && x.Type_Id === 6);
if (courageAtk && courageAtk.Value !== 7) { courageAtk.Value = 7; patched.push('Отвага: +7% атаки'); }
//  «Рвение» (Крестоносец): «Стойкость» for 5 s when Ярость is full; the +25 resistance to control is for the other classes only
const zeal = D.Talent.find(t => t.Name === 'Рвение' && D.TalentBranch.find(b => b.Id === t.Branch_Id)?.Class_Id === CLASS.CRUSADER);
if (zeal) {
  const before = D.TalentBonus.length;
  D.TalentBonus = D.TalentBonus.filter(b => !(b.Talent_Id === zeal.Id && b.Type_Id === 221));
  if (D.TalentBonus.length < before) patched.push('Рвение (Крестоносец): без +25 стійкості до контролю');
}

// 5f. «Парящие кинжалы Дарина»: +5% max health and +3% running speed (wiki, a player's report 2026-12-04);
//     Anon's database has the two numbers the other way round
const darin = D.Equipment.find(e => e.Name === 'Парящие кинжалы Дарина' && e.Type_Id === 13);
for (const [typeId, value] of [[8, 5], [29, 3]]) {
  const b = darin && D.EquipmentBonus.find(x => x.Equipment_Id === darin.Id && x.Type_Id === typeId);
  const v = b && D.EquipmentBonusVariable.find(x => x.EquipmentBonus_Id === b.Id && x.Index === 0);
  if (v && v.Value !== value) { v.Value = value; patched.push(`Парящие кинжалы Дарина: тип ${typeId} = ${value}`); }
}

// 6. Collection trophies have no pictures in the database: give each a fitting icon of a pet, mount,
//    book, potion or item that is already in data/img (picked by the trophy's theme).
const TROPHY_ICONS = {
  'День победы': 57, 'Анатомия Гиома': 679, 'Секреты Древней улитки': 1704, 'Механика Железных жуж': 1680,
  'Злобоглазу в глаз': 1674, 'Укрощённый Ирекс': 1886, 'Не дубовый Жёлудь': 1711, 'Кабан мясистый': 770,
  'Дрова из Кленовых энтов': 684, 'Пугалом не испугаешь': 1707, 'Соната лунатиков': 1700, 'Мерцание Жуж': 1862,
  'Травля Мохоедок': 1694, 'Небесный сбор с Остролитки': 60, 'Кто такие Песчанные Харриеры': 1882,
  'Как устроены сопелки': 678, 'Полезное из Хлыстовика': 674, 'Задымление': 1175, 'За автографом к Алисе': 487,
  'Кристаллоидов на крошку': 1685, 'Усмирение Малого пожирателя яда': 1976, 'Иссушение Малого пожирателя воды': 1703,
  'Грызть Гранит Истины': 1675, 'Знакомство с Орками Шахтёрами': 852, 'Саламандра на десерт': 1697,
  'Стихийное бедствие': 1097, 'Трансмутация оружия': 1679, 'Трансмутация экипировки': 1954, 'Морфология': 673,
  'Энтомология': 670, 'Зоология': 676, 'Расщепитель': 1673, 'Рудокоп': 1906, 'Металлург': 766, 'Портной': 699,
  'Кондитер': 56, 'Самогонщик': 59, 'Аптекарь': 2056, 'Буря в пустыне': 1695, 'Дары болот': 1678,
  'Суровый набор': 1690, 'Пепелище': 1698, 'Предания ночного леса': 1696, 'Нечисть не просочится': 1682,
  'Луговой сбор': 55, 'Снежная пора': 1688, 'Осенняя пора': 1676, 'Яркое настроение': 1705,
  'Сердцу не прикажешь': 155, 'За небесными покупками': 225, 'Военное дело не хитрое': 1844,
  'И кто тут БОСС?': 1687, 'Они сражались за Морру': 550, 'Тайны пирамид': 669, 'Кто в домике живёт': 1672,
};
let trophyIcons = 0;
for (const t of D.Trophy || []) {
  const img = TROPHY_ICONS[t.Name];
  if (img != null && fs.existsSync(path.join(root, 'data', 'img', img + '.png')) && t.Image_Id !== img) { t.Image_Id = img; trophyIcons++; }
}
if (trophyIcons) patched.push(`іконки трофеїв: ${trophyIcons}`);
const missing = (D.Trophy || []).filter(t => t.Image_Id == null).map(t => t.Name);
if (missing.length) console.warn('trophies without an icon:', missing.join(', '));

const js = `(function (d) { if (typeof module === 'object' && module.exports) module.exports = d; else window.RQDATA = d; })(${JSON.stringify(D)});\n`;
fs.writeFileSync(dataFile, js);
console.log(patched.length ? 'patched: ' + patched.join(', ') : 'nothing to patch');
