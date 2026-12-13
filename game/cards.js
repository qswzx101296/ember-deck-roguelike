/* Ember Deck — card / enemy / relic / potion data. All original. */
'use strict';
window.ED = window.ED || {};

/* Seeded RNG (mulberry32) so ?seed= runs are reproducible. */
ED.makeRng = function (seed) {
  let a = (seed >>> 0) || 1;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
ED.shuffle = function (rng, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
  }
  return arr;
};
ED.pick = function (rng, arr) { return arr[Math.floor(rng() * arr.length)]; };
ED.rint = function (rng, lo, hi) { return lo + Math.floor(rng() * (hi - lo + 1)); };

/*
 * Card definition fields:
 *  cost, type attack|skill|power, rarity starter|common|uncommon|rare,
 *  target enemy|all|self|none, art (css class), glyph,
 *  dmg, hits, block, vuln, weak, str, draw, energy, heal, exhaust, retainBlock
 *  up: upgraded overrides (merged when card.upgraded)
 */
ED.CARDS = {
  strike:   { name:'打击',   cost:1, type:'attack', rarity:'starter', target:'enemy',
              art:'art-stone', glyph:'⚔️', dmg:6,
              text:'造成 <b>6</b> 点伤害。', up:{ dmg:9, text:'造成 <b>9</b> 点伤害。' } },
  defend:   { name:'防御',   cost:1, type:'skill', rarity:'starter', target:'self',
              art:'art-ice', glyph:'🛡️', block:5,
              text:'获得 <b>5</b> 点格挡。', up:{ block:8, text:'获得 <b>8</b> 点格挡。' } },
  bash:     { name:'重锤',   cost:2, type:'attack', rarity:'starter', target:'enemy',
              art:'art-fire', glyph:'🔨', dmg:8, vuln:2,
              text:'造成 <b>8</b> 点伤害，施加 <b>2</b> 层易伤。',
              up:{ dmg:10, vuln:3, text:'造成 <b>10</b> 点伤害，施加 <b>3</b> 层易伤。' } },
  ember:    { name:'余烬飞弹', cost:1, type:'attack', rarity:'common', target:'enemy',
              art:'art-fire', glyph:'☄️', dmg:9,
              text:'造成 <b>9</b> 点伤害。', up:{ dmg:12, text:'造成 <b>12</b> 点伤害。' } },
  cleave:   { name:'横扫',   cost:1, type:'attack', rarity:'common', target:'all',
              art:'art-storm', glyph:'🌀', dmg:7,
              text:'对<b>所有</b>敌人造成 <b>7</b> 点伤害。',
              up:{ dmg:10, text:'对<b>所有</b>敌人造成 <b>10</b> 点伤害。' } },
  twin:     { name:'双生刃', cost:1, type:'attack', rarity:'common', target:'enemy',
              art:'art-stone', glyph:'🗡️', dmg:4, hits:2,
              text:'造成 <b>4</b> 点伤害 <b>2</b> 次。',
              up:{ dmg:5, text:'造成 <b>5</b> 点伤害 <b>2</b> 次。' } },
  ironwall: { name:'铁壁',   cost:1, type:'skill', rarity:'common', target:'self',
              art:'art-stone', glyph:'🧱', block:9,
              text:'获得 <b>9</b> 点格挡。', up:{ block:12, text:'获得 <b>12</b> 点格挡。' } },
  shrug:    { name:'耸肩卸力', cost:1, type:'skill', rarity:'common', target:'self',
              art:'art-leaf', glyph:'🍃', block:6, draw:1,
              text:'获得 <b>6</b> 点格挡，抽 <b>1</b> 张牌。',
              up:{ block:9, text:'获得 <b>9</b> 点格挡，抽 <b>1</b> 张牌。' } },
  weaken:   { name:'烟幕',   cost:1, type:'skill', rarity:'common', target:'enemy',
              art:'art-void', glyph:'🌫️', weak:2,
              text:'施加 <b>2</b> 层虚弱。', up:{ weak:3, text:'施加 <b>3</b> 层虚弱。' } },
  pommel:   { name:'柄击',   cost:1, type:'attack', rarity:'common', target:'enemy',
              art:'art-gold', glyph:'💥', dmg:7, draw:1,
              text:'造成 <b>7</b> 点伤害，抽 <b>1</b> 张牌。',
              up:{ dmg:9, draw:2, text:'造成 <b>9</b> 点伤害，抽 <b>2</b> 张牌。' } },
  inflame:  { name:'燃血',   cost:1, type:'power', rarity:'uncommon', target:'self',
              art:'art-blood', glyph:'🩸', str:2,
              text:'获得 <b>2</b> 点力量。', up:{ str:3, text:'获得 <b>3</b> 点力量。' } },
  battletrance:{ name:'战意', cost:0, type:'skill', rarity:'uncommon', target:'self',
              art:'art-storm', glyph:'⚡', draw:3, exhaust:true,
              text:'抽 <b>3</b> 张牌。消耗。', up:{ draw:4, text:'抽 <b>4</b> 张牌。消耗。' } },
  surge:    { name:'涌能',   cost:0, type:'skill', rarity:'uncommon', target:'self',
              art:'art-gold', glyph:'🔋', energy:2, exhaust:true,
              text:'获得 <b>2</b> 点能量。消耗。',
              up:{ energy:3, text:'获得 <b>3</b> 点能量。消耗。' } },
  uppercut: { name:'升龙拳', cost:2, type:'attack', rarity:'uncommon', target:'enemy',
              art:'art-fire', glyph:'👊', dmg:13, weak:1, vuln:1,
              text:'造成 <b>13</b> 点伤害，施加 <b>1</b> 层虚弱与易伤。',
              up:{ dmg:16, weak:2, vuln:2,
                   text:'造成 <b>16</b> 点伤害，施加 <b>2</b> 层虚弱与易伤。' } },
  whirlwind:{ name:'旋风斩', cost:2, type:'attack', rarity:'uncommon', target:'all',
              art:'art-storm', glyph:'🌪️', dmg:5, hits:2,
              text:'对<b>所有</b>敌人造成 <b>5</b> 点伤害 <b>2</b> 次。',
              up:{ dmg:7, text:'对<b>所有</b>敌人造成 <b>7</b> 点伤害 <b>2</b> 次。' } },
  barricade:{ name:'壁垒',   cost:2, type:'power', rarity:'uncommon', target:'self',
              art:'art-ice', glyph:'🏰', retainBlock:true,
              text:'格挡不再在回合开始时消失。',
              up:{ cost:1, text:'格挡不再在回合开始时消失。' } },
  secondwind:{ name:'回气', cost:1, type:'skill', rarity:'uncommon', target:'self',
              art:'art-leaf', glyph:'💚', heal:6, exhaust:true,
              text:'回复 <b>6</b> 点生命。消耗。',
              up:{ heal:10, text:'回复 <b>10</b> 点生命。消耗。' } },
  headbutt: { name:'头槌',   cost:1, type:'attack', rarity:'uncommon', target:'enemy',
              art:'art-stone', glyph:'🐏', dmg:11,
              text:'造成 <b>11</b> 点伤害。', up:{ dmg:14, text:'造成 <b>14</b> 点伤害。' } },
  bludgeon: { name:'巨锤天降', cost:3, type:'attack', rarity:'rare', target:'enemy',
              art:'art-fire', glyph:'🌋', dmg:32,
              text:'造成 <b>32</b> 点伤害。', up:{ dmg:42, text:'造成 <b>42</b> 点伤害。' } },
  immolate: { name:'焚天',   cost:2, type:'attack', rarity:'rare', target:'all',
              art:'art-blood', glyph:'🔥', dmg:21,
              text:'对<b>所有</b>敌人造成 <b>21</b> 点伤害。',
              up:{ dmg:28, text:'对<b>所有</b>敌人造成 <b>28</b> 点伤害。' } },
  demonform:{ name:'魔神形态', cost:3, type:'power', rarity:'rare', target:'self',
              art:'art-void', glyph:'😈', strPerTurn:2,
              text:'每回合开始时获得 <b>2</b> 点力量。',
              up:{ strPerTurn:3, text:'每回合开始时获得 <b>3</b> 点力量。' } },
  offering: { name:'献祭',   cost:0, type:'skill', rarity:'rare', target:'self',
              art:'art-blood', glyph:'🕯️', selfDmg:4, energy:2, draw:3, exhaust:true,
              text:'失去 <b>4</b> 点生命，获得 <b>2</b> 点能量，抽 <b>3</b> 张牌。消耗。',
              up:{ draw:5, text:'失去 <b>4</b> 点生命，获得 <b>2</b> 点能量，抽 <b>5</b> 张牌。消耗。' } },
  impervious:{ name:'金刚不坏', cost:2, type:'skill', rarity:'rare', target:'self',
              art:'art-gold', glyph:'💎', block:30, exhaust:true,
              text:'获得 <b>30</b> 点格挡。消耗。',
              up:{ block:40, text:'获得 <b>40</b> 点格挡。消耗。' } },
  reaper:   { name:'收割',   cost:2, type:'attack', rarity:'rare', target:'all',
              art:'art-void', glyph:'💀', dmg:9, lifesteal:true, exhaust:true,
              text:'对<b>所有</b>敌人造成 <b>9</b> 点伤害，并回复等量生命。消耗。',
              up:{ dmg:12, text:'对<b>所有</b>敌人造成 <b>12</b> 点伤害，并回复等量生命。消耗。' } }
};

ED.TYPE_LABEL = { attack:'攻击', skill:'技能', power:'能力' };
ED.RARITY_LABEL = { starter:'初始', common:'普通', uncommon:'罕见', rare:'稀有' };

/* A card instance in a deck/hand: {id, up} */
ED.makeCard = function (id, up) { return { id: id, up: !!up }; };
ED.cardDef = function (inst) {
  const base = ED.CARDS[inst.id];
  if (!inst.up || !base.up) return base;
  const merged = {};
  for (const k in base) merged[k] = base[k];
  for (const k in base.up) merged[k] = base.up[k];
  return merged;
};
ED.starterDeck = function () {
  const d = [];
  for (let i = 0; i < 5; i++) d.push(ED.makeCard('strike'));
  for (let i = 0; i < 4; i++) d.push(ED.makeCard('defend'));
  d.push(ED.makeCard('bash'));
  return d;
};
ED.rewardPool = function () {
  return Object.keys(ED.CARDS).filter(function (id) {
    return ED.CARDS[id].rarity !== 'starter';
  });
};
/* Roll one reward card id with rarity weights; elite/boss boost rare odds. */
ED.rollRewardCard = function (rng, boost) {
  const pool = ED.rewardPool();
  const r = rng();
  const rareCut = boost ? 0.30 : 0.10;
  const uncCut = boost ? 0.68 : 0.42;
  let want = 'common';
  if (r < rareCut) want = 'rare'; else if (r < uncCut) want = 'uncommon';
  const filtered = pool.filter(function (id) { return ED.CARDS[id].rarity === want; });
  return ED.pick(rng, filtered.length ? filtered : pool);
};

/* ---------------- enemies ----------------
 * moves: {kind:'attack', dmg, hits} {kind:'defend', block}
 *        {kind:'buff', str} {kind:'debuff', weak|vuln} {kind:'attackBlock', dmg, block}
 */
ED.ENEMIES = {
  cultist:  { name:'灰袍信徒', glyph:'🧙', hp:[46,54],
              moves:[{kind:'buff',str:3,label:'仪式'},
                     {kind:'attack',dmg:6},{kind:'attack',dmg:6}] },
  jawworm:  { name:'钳口虫', glyph:'🐛', hp:[40,48],
              moves:[{kind:'attack',dmg:7},{kind:'defend',block:6},
                     {kind:'attackBlock',dmg:5,block:5}] },
  louse:    { name:'红虱兽', glyph:'🦟', hp:[22,30],
              moves:[{kind:'attack',dmg:6},{kind:'attack',dmg:8},
                     {kind:'buff',str:2,label:'蜷缩蓄力'}] },
  slime:    { name:'酸液史莱姆', glyph:'🟢', hp:[30,38],
              moves:[{kind:'attack',dmg:8},{kind:'debuff',weak:1,label:'酸液喷吐'},
                     {kind:'attack',dmg:6}] },
  gremlin:  { name:'地精窃贼', glyph:'👺', hp:[28,36],
              moves:[{kind:'attack',dmg:5,hits:2},{kind:'attack',dmg:9},
                     {kind:'defend',block:7}] },
  fungi:    { name:'孢子兽', glyph:'🍄', hp:[36,44],
              moves:[{kind:'attack',dmg:7},{kind:'debuff',vuln:1,label:'孢子云'},
                     {kind:'attack',dmg:10}] },
  sentry:   { name:'哨卫石像', glyph:'🗿', hp:[52,60],
              moves:[{kind:'attack',dmg:9},{kind:'defend',block:10},
                     {kind:'attack',dmg:7,hits:2}] },
  knight:   { name:'锈甲骑士', glyph:'♞', hp:[62,72],
              moves:[{kind:'attack',dmg:12},{kind:'defend',block:12},
                     {kind:'buff',str:2,label:'磨剑'}] },
  serpent:  { name:'余烬巨蛇', glyph:'🐍', hp:[58,68],
              moves:[{kind:'attack',dmg:6,hits:3},{kind:'debuff',weak:2,label:'毒雾'},
                     {kind:'attack',dmg:15}] },
  /* elites */
  ogre:     { name:'独眼巨魔', glyph:'👹', hp:[96,110], elite:true,
              moves:[{kind:'attack',dmg:16},{kind:'attack',dmg:8,hits:2},
                     {kind:'buff',str:3,label:'狂怒'}] },
  wraith:   { name:'寒霜怨灵', glyph:'👻', hp:[78,90], elite:true,
              moves:[{kind:'debuff',weak:2,vuln:1,label:'寒意侵蚀'},
                     {kind:'attack',dmg:13},{kind:'attack',dmg:6,hits:2}] },
  golem:    { name:'熔核傀儡', glyph:'🤖', hp:[110,126], elite:true,
              moves:[{kind:'defend',block:16},{kind:'attack',dmg:18},
                     {kind:'attackBlock',dmg:10,block:8}] },
  /* boss */
  dragon:   { name:'余烬龙王 · 焚天者', glyph:'🐲', hp:[205,205], boss:true,
              moves:[{kind:'attack',dmg:11,hits:2},{kind:'debuff',weak:2,label:'龙威'},
                     {kind:'attack',dmg:24},{kind:'buff',str:2,label:'龙血沸腾'},
                     {kind:'attack',dmg:8,hits:3}] }
};
ED.BATTLE_GROUPS = [
  ['cultist'], ['jawworm'], ['louse','louse'], ['slime','gremlin'],
  ['fungi','louse'], ['gremlin','gremlin'], ['sentry'], ['slime','slime'],
  ['knight'], ['serpent'], ['cultist','louse'], ['fungi','gremlin'],
  ['sentry','louse'], ['knight','gremlin']
];
ED.ELITE_GROUPS = [['ogre'], ['wraith'], ['golem']];

/* ---------------- relics & potions ---------------- */
ED.RELICS = {
  emberHeart:{ name:'余烬之心', glyph:'❤️‍🔥', desc:'每场战斗胜利后回复 6 点生命。' },
  bronzeScale:{ name:'青铜鳞片', glyph:'🐲', desc:'每场战斗开始时获得 8 点格挡。' },
  whetstone: { name:'磨刀石', glyph:'🪨', desc:'每场战斗开始时获得 1 点力量。' },
  lantern:   { name:'引路灯笼', glyph:'🏮', desc:'每场战斗的第一回合获得 1 点额外能量。' },
  prayerWheel:{ name:'转经筒', glyph:'☸️', desc:'每回合多抽 1 张牌。' },
  goldenIdol:{ name:'黄金神像', glyph:'🗿', desc:'战斗获得的金币 +50%。' },
  anchor:    { name:'船锚', glyph:'⚓', desc:'最大生命 +12，并回复 12 点。' },
  vajra:     { name:'金刚杵', glyph:'🔱', desc:'每场战斗开始时获得 2 点力量。' }
};
ED.POTIONS = {
  heal:  { name:'治疗药水', glyph:'🧪', desc:'回复 15 点生命。' },
  str:   { name:'力量药水', glyph:'💪', desc:'本场战斗获得 2 点力量。' },
  block: { name:'格挡药水', glyph:'🫧', desc:'获得 12 点格挡。' },
  energy:{ name:'能量药水', glyph:'⚗️', desc:'获得 2 点能量。' },
  fire:  { name:'火焰药水', glyph:'🍾', desc:'对所有敌人造成 14 点伤害。' }
};
ED.EVENTS = [
  { glyph:'⛲', title:'治愈之泉', text:'一汪清泉在废墟间汩汩涌动，泉水泛着微光。',
    choices:[
      { label:'饮泉疗伤', desc:'回复 20 点生命', apply:'heal20' },
      { label:'浸泡武器', desc:'随机升级一张牌', apply:'upgradeRandom' },
      { label:'离开', desc:'什么也不做', apply:'none' } ] },
  { glyph:'🗡️', title:'古代祭坛', text:'祭坛上刻着一行字：以血换力，以痛换强。',
    choices:[
      { label:'献祭鲜血', desc:'失去 8 点生命，获得一件随机遗物', apply:'bloodRelic' },
      { label:'供奉金币', desc:'失去 50 金币，最大生命 +8', apply:'goldHp' },
      { label:'离开', desc:'什么也不做', apply:'none' } ] },
  { glyph:'📦', title:'遗落的补给箱', text:'箱子半掩在灰烬里，锁已经锈穿了。',
    choices:[
      { label:'打开箱子', desc:'获得 75 金币与一瓶药水', apply:'lootBox' },
      { label:'谨慎离开', desc:'什么也不做', apply:'none' } ] },
  { glyph:'🧙‍♂️', title:'流浪占卜师', text:'“年轻人，我看你骨骼惊奇……要不要算一卦？”',
    choices:[
      { label:'付 40 金币占卜', desc:'获得一张稀有牌', apply:'buyRare' },
      { label:'免费摸一张牌', desc:'获得一张随机牌', apply:'freeCard' },
      { label:'离开', desc:'什么也不做', apply:'none' } ] }
];
