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
//    talent «Дикий-дикий вест»: +20 crit rating and +20% attack speed more (50; before 10.12.2026 it was ×1.2 = 36).
addBuff({ name: 'Звериная ярость', classId: CLASS.HUNTER, level: 30, imageId: 1033,
  bonuses: [[T.CRIT_RATING, 30], [T.ATK_SPEED_PCT, 30]],
  talentBoosts: [[TALENT.WILD_WEST, T.CRIT_RATING, 50], [TALENT.WILD_WEST, T.ATK_SPEED_PCT, 50]] });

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

// 5c2. Ornaments (Украшения): three names were misspelt in Anon's database — the game says «Кристальный след»,
//      «Порхающие бабочки», «Снежный кристаллин» (localization/ru). Item ids stay, so saved builds keep them.
for (const [from, to] of [['Кристалический след', 'Кристальный след'], ['Порхающая бабочка', 'Порхающие бабочки'], ['Снежный кристалин', 'Снежный кристаллин']]) {
  const it = D.Equipment.find(e => e.Name === from && e.Type_Id === 13);
  if (it) { it.Name = to; patched.push(`${from} → ${to}`); }
}
// 5c3. Ornaments the game has and Anon's database lacks (a player's report 2026-12-20: «Душа бушующих песков» and more).
//      Bonuses from the wiki; event ornaments get what they give after the event (+5% health; events are over), like the
//      other event ornaments here. Icons = the wiki's pictures in data/img/2083–2103; the wiki has none for «Аура небесного
//      мерцания» and «Разгар торжества» → the slot's own picture (883).
{
  const HP = 8, ENERGY = 9, MANA = 10, DMG_PVE = 240, ORN = 13;
  const hp5 = [[HP, 5]];
  const ORNAMENTS = [
    ['Аура небесного блеска', 2083, hp5], ['Аура небесного блистания', 2084, hp5], ['Аура небесного мерцания', 883, hp5],
    ['Аура небесного света', 2085, hp5], ['Блеск золотых клинков', 2086, hp5], ['Всепоглощающее пламя души', 2087, hp5],
    ['Душа бушующих песков', 2088, hp5], ['Зарождающееся пламя души', 2089, hp5], ['Изящность золотых клинков', 2090, hp5],
    ['Крутилово-вертилово', 2091, hp5], ['Легендарность золотых клинков', 2092, hp5], ['Мелодия зимы', 2093, hp5],
    ['Неслыханная удача', 2094, [[HP, 5], [ENERGY, 1], [MANA, 1]]], ['Острота золотых клинков', 2095, hp5],
    ['Праздничное настроение', 2096, hp5], ["Пылающая метка Н'Галу", 2097, hp5],
    ['Разгар торжества', 883, [[HP, 6], [DMG_PVE, 2], [ENERGY, 1], [MANA, 1]]], ['Разгорающееся пламя души', 2098, hp5],
    ['Редкая удача', 2099, hp5], ['Смертоносность золотых клинков', 2100, hp5], ['Снеговерть', 2101, hp5],
    ['Тёмные крылья предательства', 2102, hp5], ['Яркое пламя души', 2103, hp5],
  ];
  const added = [];
  for (const [name, imageId, bonuses] of ORNAMENTS) {
    if (D.Equipment.some(e => e.Name === name && e.Type_Id === ORN)) continue;
    const id = Math.max(...D.Equipment.map(e => e.Id)) + 1;
    D.Equipment.push({ Id: id, Name: name, Type_Id: ORN, Level: 1, IsPersonal: 0, Image_Id: imageId });
    bonuses.forEach(([typeId, value], i) => {
      const bId = Math.max(...D.EquipmentBonus.map(b => b.Id)) + 1;
      D.EquipmentBonus.push({ Id: bId, Equipment_Id: id, Type_Id: typeId, OrderIndex: i });
      D.EquipmentBonusVariable.push({ Id: Math.max(...D.EquipmentBonusVariable.map(v => v.Id)) + 1, EquipmentBonus_Id: bId, Index: 0, Value: value });
    });
    added.push(name);
  }
  if (added.length) patched.push(`украшения: +${added.length}`);
}

// 5d. Ornaments that give "+N% к урону (не работает против игроков)" (wiki), not "% к Атаке" as Anon's database has it
for (const name of ['Снежный кристаллин', 'Аура чистых помыслов', 'Некрополис']) {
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

// 5h. Снайпер after his rework (OBT 04.12.2026, live 10.12.2026; Steam news «Обновление ОБТ: Встречаем Снайпера!» + the
//     game's own logic.strg of 10.12.2026). New branches and layout, «Роланд X» is gone (the Roland is a skill now),
//     «Десперадо» is the new ultimate of the second branch. Talent ids stay, so saved builds keep what still exists.
const SNIPER_BRANCHES = {
  12: ['Меткая стрельба', [
    ['Неумолимость', 'Убойная сила'], ['Горсть колючек', 'Смертельные ловушки'], ['Механизм прицеливания', 'Мастерское прицеливание'],
    ['Разрывные снаряды'], ['Дальнобойная стрельба', 'Снайперская выучка'], ['Стрелок', 'Пунктуальность'], ['Снайперский выстрел']]],
  13: ['Пистолетчик', [
    ['Знание анатомии', 'Рикошет'], ['Стрельба без промаха', 'Походный боекомплект'], ['Детектор', 'Смекалка'],
    ['Цельнометаллические пули'], ['Отстрел', 'Разъедающие боеприпасы'], ['Солдат удачи', 'Охотник за головами'], ['Десперадо']]],
  14: ['Канонир', [
    ['Громила', 'Зловещий раж'], ['Взрывное исцеление', 'Медицинская подготовка'], ['Долговечная техника', 'Мишень снайпера'],
    ['Тяжелые боеприпасы'], ['Канонир', 'Острые осколки'], ['Оглушительный взрыв', 'Прожигатель брони'], ['Огнемёт']]],
};
const DESPERADO_ID = 337; // fixed: saved builds keep it
const sniperTalents = D.Talent.filter(t => D.TalentBranch.find(b => b.Id === t.Branch_Id)?.Class_Id === CLASS.SNIPER);
const roland = sniperTalents.find(t => t.Name === 'Роланд X');
if (roland) {
  D.Talent = D.Talent.filter(t => t !== roland);
  for (const k of ['TalentBonus', 'TalentBuffDescription', 'TalentVariable']) D[k] = D[k].filter(r => r.Talent_Id !== roland.Id);
  patched.push('Снайпер: без «Роланд X»');
}
const takenId = D.Talent.find(t => t.Id === DESPERADO_ID);
if (takenId && takenId.Name !== 'Десперадо') throw new Error('talent id ' + DESPERADO_ID + ' is taken');
if (!takenId) {
  D.Talent.push({ Id: DESPERADO_ID, Branch_Id: 13, Name: 'Десперадо', Active: 1, HIndex: 6, VIndex: 0, Image_Id: 2082, GrayImage_Id: 2082,
    Description: 'Снайпер производит молниеносную серию выстрелов по случайным противникам в радиусе 10 м. Изначально серия длится 5 сек. '
      + 'Первое попадание и попадания по цели, отличной от предыдущей, продлевают серию на 0,5 сек. (до 10 сек. оставшегося времени). '
      + 'Каждую секунду добавляется накопление, повышающее урон серии на 4% (до 25 накоплений). Во время серии можно двигаться и использовать «Скачок».' });
  sniperTalents.push(D.Talent[D.Talent.length - 1]);
}
for (const [branchId, [name, tiers]] of Object.entries(SNIPER_BRANCHES)) {
  const br = D.TalentBranch.find(b => b.Id === +branchId);
  br.Name = name;
  tiers.forEach((names, h) => names.forEach((n, v) => {
    const t = sniperTalents.find(x => x.Name === n);
    if (!t) throw new Error('sniper talent not found: ' + n);
    t.Branch_Id = +branchId; t.HIndex = h; t.VIndex = v;
  }));
}
const sniperLeft = sniperTalents.filter(t => D.Talent.includes(t) && !Object.values(SNIPER_BRANCHES).some(([, tiers]) => tiers.flat().includes(t.Name)));
if (sniperLeft.length) throw new Error('sniper talents without a place: ' + sniperLeft.map(t => t.Name).join(', '));
patched.push('Снайпер: нове дерево талантів');
// numbers the calculator counts (the game's values of 10.12.2026)
const talentId = name => D.Talent.find(t => t.Name === name && [8, 12, 13, 14].includes(t.Branch_Id))?.Id;
const setTalentBonus = (name, typeId, value) => {
  const b = D.TalentBonus.find(x => x.Talent_Id === talentId(name) && x.Type_Id === typeId);
  if (!b) throw new Error(`talent bonus not found: ${name} ${typeId}`);
  b.Value = value;
};
setTalentBonus('Второе дыхание', 348, 200); // energy regeneration under «Неутомимость»: +200% (was 50)
setTalentBonus('Второе дыхание', 18, 6); //    and +6 Выносливость (was 4)
setTalentBonus('Дальнобойная стрельба', 263, 20); // range +20% (was 12)
setTalentBonus('Стрельба без промаха', 20, 16); // «Орлиный глаз» 8 + 8 accuracy (was 8 + 4)
setTalentBonus('Стрельба без промаха', 13, 20); // and 10 + 10% crit damage (was 10 + 5)
setTalentBonus('Охотник за головами', 52, 10); // +10% PvP damage (was 5) …
D.TalentBonus = D.TalentBonus.filter(x => !(x.Talent_Id === talentId('Охотник за головами') && [55, 56, 269].includes(x.Type_Id))); // … and no race bonuses
// «Ружейное мастерство»: +8% skill damage with a rifle on «Неумолимость», «Дальнобойная стрельба», «Пунктуальность», «Убойная сила»; not on «Громила»
D.TalentBuffDescription = D.TalentBuffDescription.filter(r => !(r.Description_Id === 213 && r.Talent_Id === talentId('Громила')));
for (const r of D.TalentBuffDescription) if (r.Description_Id === 213 && [talentId('Неумолимость'), talentId('Пунктуальность'), talentId('Дальнобойная стрельба'), talentId('Убойная сила')].includes(r.Talent_Id)) r.Value = 8;
{ const v = D.TalentVariable.find(x => x.Talent_Id === talentId('Цельнометаллические пули') && x.Index === 0); if (v) v.Value = 0.25; }
// passive bonuses of the ultimates: «Снайперский выстрел» +2 m range and +2 accuracy (its 8% of the target's defense
// ignored with a rifle is not counted); «Десперадо» +15% running speed and +2% attack speed, +4% more with pistols
const addTalentBonus = (name, typeId, value, weaponTypeId = null) => {
  const id = talentId(name);
  if (D.TalentBonus.some(x => x.Talent_Id === id && x.Type_Id === typeId && (x.WeaponType_Id ?? null) === weaponTypeId)) return;
  D.TalentBonus.push({ Id: nextTalentBonusId(), Talent_Id: id, Type_Id: typeId, Value: value, ...(weaponTypeId != null ? { WeaponType_Id: weaponTypeId } : {}) });
};
addTalentBonus('Снайперский выстрел', 22, 2);
addTalentBonus('Снайперский выстрел', 20, 2);
addTalentBonus('Десперадо', 29, 15);
addTalentBonus('Десперадо', 11, 2);
addTalentBonus('Десперадо', 11, 4, D.EquipmentType.find(t => t.Name === 'Пистолеты').Id); // a player's report 2026-12-12
// buffs of the talents
const buffOf = (name, classId) => D.Buff.find(b => b.Name === name && b.Class_Id === classId);
const setBuff = (buff, value, maxStack) => {
  const bb = D.BuffBonus.find(x => x.Buff_Id === buff.Id);
  bb.Value = value;
  if (maxStack) buff.MaxStackCount = maxStack;
};
setBuff(buffOf('Азартный стрелок', 4), 4, 5); // +4% attack, up to 5 times, for every archer (was 2% × 8)
setBuff(buffOf('Отстрел', CLASS.SNIPER), 25); // +25% damage to controlled or slowed targets (was 12)
// «Стрелок»: +5% damage beyond 5 m and +5% more for every further full 3 m: one stack per step (5, 8, 11, 14, 17+ m)
setBuff(buffOf('Стрелок', CLASS.SNIPER), 5, 5);
// «Мощь» (the common effect many talents and skills give): up to 25 stacks since December 2026 (was 10), still +2% attack each
{ const b = D.Buff.find(x => x.Name === 'Мощь' && x.Class_Id == null); if (b && b.MaxStackCount !== 25) { b.MaxStackCount = 25; patched.push('«Мощь»: до 25 стаків'); } }
// «Снайперская выучка»: one stack every 3 s standing still, +2% attack each, up to 25 (was the bonuses of «Прицеливание»)
addBuff({ name: 'Снайперская выучка', classId: CLASS.SNIPER, maxStack: 25, talentId: talentId('Снайперская выучка'),
  imageId: D.Talent.find(t => t.Id === talentId('Снайперская выучка')).Image_Id, bonuses: [[6, 2]] });

// 5i. Охотник after the same update (the game's logic.strg of 10.12.2026; his tree did not move):
//  «Стрельба без промаха»: «Орлиный глаз» 8 + 8 accuracy and 10 + 10% crit damage (was 8 + 4 and 10 + 5)
const hunterTalent = name => D.Talent.find(t => t.Name === name && D.TalentBranch.find(b => b.Id === t.Branch_Id)?.Class_Id === CLASS.HUNTER)?.Id;
for (const [typeId, value] of [[20, 16], [13, 20]]) {
  const b = D.TalentBonus.find(x => x.Talent_Id === hunterTalent('Стрельба без промаха') && x.Type_Id === typeId);
  if (!b) throw new Error('hunter talent bonus not found: Стрельба без промаха ' + typeId);
  b.Value = value;
}
//  «Дикий-дикий вест»: «Звериная ярость» +20 crit rating and +20% attack speed more = 50 (was ×1.2 = 36)
for (const b of D.TalentBonus) if (b.Talent_Id === TALENT.WILD_WEST && b.BuffCondition_Id === buffOf('Звериная ярость', CLASS.HUNTER)?.Id) b.Value = 50;
//  «Отстрел»: +25% damage to controlled or slowed targets (was 12)
setBuff(buffOf('Отстрел', CLASS.HUNTER), 25);
//  «Громила» has no «Ружейное мастерство» any more
D.TalentBuffDescription = D.TalentBuffDescription.filter(r => !(r.Description_Id === 213 && r.Talent_Id === hunterTalent('Громила')));
patched.push('Охотник: цифри після оновлення 10.12');

// 5j. «Неутомимость» (the archers' aura): +20% running speed and +10% attack speed, half of it for the party
//     (the game's buffs 157 and 158 of 10.12.2026, a player's report 2026-12-12; was +10% running speed for everyone)
{
  const aura = D.Aura.find(a => a.Name === 'Неутомимость');
  let changed = false;
  [[29, 20, 10], [11, 10, 5]].forEach(([typeId, value, shared], i) => {
    let b = D.AuraBonus.find(x => x.Aura_Id === aura.Id && x.Type_Id === typeId);
    if (!b) D.AuraBonus.push(b = { Aura_Id: aura.Id, Type_Id: typeId, OrderIndex: i });
    if (b.Value !== value || b.SharedValue !== shared) { b.Value = value; b.SharedValue = shared; changed = true; }
  });
  if (changed) patched.push('Неутомимость: +20% бігу і +10% швидкості атаки, групі половина');
}

// 5k. Two typos in the attack speed tooltip
{
  const s = D.Stat.find(x => x.Id === 11);
  const t = s.DescriptionTemplate.replace('исциления', 'исцеления').replace('произнесение', 'произнесения');
  if (t !== s.DescriptionTemplate) { s.DescriptionTemplate = t; patched.push('підказка швидкості атаки: описки'); }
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
