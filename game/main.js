/* Ember Deck 余烬牌局 — run state machine, screens, input, staging.
* A complete original roguelike deckbuilder: climb a branching map of
* rooms, fight card battles against enemies with visible intents,
* draft a deck from rewards, and end the run at the boss (or die). */
'use strict';
window.ED = window.ED || {};

const params = new URLSearchParams(location.search);
const SEED = parseInt(params.get('seed') || '1', 10) || 1;
const SHOT = params.get('shot') || '';

let run = null; /* persistent run state */
let battle = null; /* current battle state or null */
let selected = -1; /* selected hand index awaiting a target */
let busy = false; /* animating enemy turn / transitions */
let screenName = 'cover';

function newRun(seed) {
const rng = ED.makeRng(seed * 7919 + 13);
return {
rng: rng, seed: seed,
hp: 72, maxHp: 72, gold: 99, floor: 1,
deck: ED.starterDeck(),
relics: ['emberHeart'],
potions: ['heal'],
map: ED.generateMap(rng),
currentNodeId: null,
stats: { battles: 0, elites: 0, cardsPlayed: 0, damageDealt: 0, goldEarned: 0}
};
}
function refreshTop() {
ED.renderTopBar(run, function (i) { usePotionAt(i);});
}
function setScreen(name) { screenName = name;}

/* ---------------- background: ember particles over a tower silhouette -- */
const bg = ED.$('bg').getContext('2d');
const embers = [];
(function initEmbers() {
const r = ED.makeRng(42);
for (let i = 0; i < 90; i++) {
embers.push({ x: r() * 1280, y: r() * 720, s: 1 + r() * 3,
v: 0.25 + r() * 0.9, sway: r() * Math.PI * 2});
}
})();
function drawBg(t) {
const g = bg.createLinearGradient(0, 0, 0, 720);
g.addColorStop(0, '#241040'); g.addColorStop(0.55, '#180b2e');
g.addColorStop(1, '#0b0714');
bg.fillStyle = g; bg.fillRect(0, 0, 1280, 720);
/* moon */
const moon = bg.createRadialGradient(1085, 105, 8, 1085, 105, 120);
moon.addColorStop(0, 'rgba(255,240,200,0.95)');
moon.addColorStop(0.35, 'rgba(255,214,140,0.55)');
moon.addColorStop(1, 'rgba(255,214,140,0)');
bg.fillStyle = moon; bg.beginPath(); bg.arc(1085, 105, 120, 0, 7); bg.fill();
bg.fillStyle = '#ffedb8'; bg.beginPath(); bg.arc(1085, 105, 42, 0, 7); bg.fill();
/* distant tower + mountains */
bg.fillStyle = 'rgba(30,16,56,0.9)';
bg.beginPath();
bg.moveTo(0, 560); bg.lineTo(180, 400); bg.lineTo(340, 520);
bg.lineTo(520, 380); bg.lineTo(700, 530); bg.lineTo(900, 410);
bg.lineTo(1100, 540); bg.lineTo(1280, 440); bg.lineTo(1280, 720);
bg.lineTo(0, 720); bg.closePath(); bg.fill();
bg.fillStyle = 'rgba(18,9,36,0.95)';
bg.fillRect(596, 120, 88, 430);
bg.beginPath(); bg.moveTo(578, 124); bg.lineTo(640, 52); bg.lineTo(702, 124);
bg.closePath(); bg.fill();
bg.fillStyle = 'rgba(255,170,60,0.9)';
[[624, 180], [652, 250], [624, 330], [652, 420]].forEach(function (w) {
bg.fillRect(w[0], w[1], 12, 18);
});
/* rising embers */
embers.forEach(function (e) {
const y = 720 - ((720 - e.y + t * 0.02 * e.v) % 740);
const x = e.x + Math.sin(t * 0.001 + e.sway) * 14;
bg.fillStyle = 'rgba(255,' + (140 + Math.floor(e.s * 30)) + ',50,0.75)';
bg.beginPath(); bg.arc(x, y, e.s, 0, 7); bg.fill();
});
}
(function loop(t) { drawBg(t || 0); requestAnimationFrame(loop);})(0);

/* ---------------- cover ---------------- */
function showCover() {
setScreen('cover'); battle = null;
ED.$('handzone').classList.add('hidden');
const screen = ED.$('screen');
screen.innerHTML = '';
const pad = ED.el('div', 'screen-pad');
pad.innerHTML =
'<div class="cover-title"><div class="flame">🔥</div>' +
'<h1>余烬牌局</h1><div class="en">EMBER DECK</div></div>' +
'<div class="cover-sub">组一副牌，爬一座塔。每场战斗三选一扩充牌组，<br>' +
'看穿敌人的意图，在塔顶迎战余烬龙王 —— 赢下整局，或倒在半路。</div>';
const cards = ED.el('div', 'cover-cards');
[['bludgeon', -7, 10], ['demonform', 0, 0], ['immolate', 7, 10]]
.forEach(function (spec) {
const c = ED.cardElement(ED.makeCard(spec[0]));
c.style.setProperty('--tilt', spec[1] + 'deg');
c.style.setProperty('--lift', spec[2] + 'px');
cards.appendChild(c);
});
pad.appendChild(cards);
const btn = ED.el('button', 'big-btn', '开始攀登');
btn.addEventListener('click', function () {
ED.audio.click(); showMap();
});
pad.appendChild(btn);
pad.appendChild(ED.el('div', 'cover-foot',
'鼠标点牌出牌 · 攻击牌再点敌人选目标 · E 结束回合 · M 看地图 · 种子 ' + SEED));
screen.appendChild(pad);
refreshTop();
}

/* ---------------- map & rooms ---------------- */
function showMap() {
setScreen('map'); battle = null; selected = -1;
ED.renderMap(run, enterNode);
refreshTop();
}
function enterNode(node) {
if (busy) return;
ED.audio.click();
run.currentNodeId = node.id;
run.floor = node.row + 1;
node.done = true;
refreshTop();
if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
startRoomBattle(node.type);
} else if (node.type === 'rest') showRest();
else if (node.type === 'shop') showShop();
else if (node.type === 'treasure') showTreasure();
else showEvent();
}
function startRoomBattle(kind) {
let group;
if (kind === 'boss') { group = ['dragon']; ED.audio.boss();}
else if (kind === 'elite') group = ED.pick(run.rng, ED.ELITE_GROUPS).slice();
else {
group = ED.pick(run.rng, ED.BATTLE_GROUPS).slice();
if (run.floor <= 1) group = [ED.pick(run.rng, ['cultist', 'jawworm', 'louse'])];
}
battle = ED.startBattle(run, group, kind);
ED.beginPlayerTurn(run, battle);
selected = -1; busy = false;
setScreen('battle');
ED.banner(kind === 'boss'? '🐲 余烬龙王':
kind === 'elite'? '💀 精英战': '⚔️ 战斗开始', 1000);
ED.audio.draw();
renderBattle();
refreshTop();
}

/* ---------------- battle rendering ---------------- */
const ENEMY_POS = {
1: [[760, 150]],
2: [[640, 150], [910, 150]],
3: [[560, 150], [800, 128], [1030, 150]]
};
function enemyXY(i) {
const pos = ENEMY_POS[Math.min(3, battle.enemies.length)] || ENEMY_POS[3];
return pos[i] || [900, 150];
}
function renderBattle() {
const screen = ED.$('screen');
screen.innerHTML = '';
const field = ED.el('div');
field.id = 'battlefield';
field.appendChild(ED.el('div', 'ground'));

const kindLabel = battle.kind === 'boss'? '首领战 · 终结一局':
battle.kind === 'elite'? '精英战 · 胜利掉遗物': '战斗';
field.appendChild(ED.el('div', 'turn-banner',
'<div class="t1">' + kindLabel + ' · 第 ' + run.floor + ' 层</div>' +
'<div class="t2">第 ' + battle.turn + ' 回合</div>'));

const log = ED.el('div', 'battle-log');
battle.log.forEach(function (line) { log.appendChild(ED.el('div', '', line));});
field.appendChild(log);

/* player */
const player = ED.combatantElement({
cls: 'player', x: 150, y: 168, glyph: '🧝‍♀️', name: '余烬行者（你）',
hp: run.hp, maxHp: run.maxHp, block: battle.playerBlock, isPlayer: true,
statuses: [
{ icon:'💪', label:'力量', value: battle.playerStr, cls:'good'},
{ icon:'⬇️', label:'虚弱', value: battle.playerWeak, cls:'bad'},
{ icon:'🎯', label:'易伤', value: battle.playerVuln, cls:'bad'}
]
});
player.id = 'player-plate';
field.appendChild(player);

/* enemies with intents */
const needTarget = selected >= 0 && battle.hand[selected] &&
ED.cardDef(battle.hand[selected]).target === 'enemy';
battle.enemies.forEach(function (enemy, i) {
const pos = enemyXY(i);
const plate = ED.combatantElement({
cls: 'enemy' + (enemy.dead? ' dead': '') +
(needTarget &&!enemy.dead? ' targetable': ''),
x: pos[0], y: pos[1], glyph: enemy.glyph, name: enemy.name,
hp: Math.max(0, enemy.hp), maxHp: enemy.maxHp, block: enemy.block,
intent: enemy.dead? null: ED.intentText(enemy),
statuses: [
{ icon:'💪', label:'力量', value: enemy.str, cls:'bad'},
{ icon:'⬇️', label:'虚弱', value: enemy.weak, cls:'good'},
{ icon:'🎯', label:'易伤', value: enemy.vuln, cls:'good'}
]
});
plate.id = 'enemy-plate-' + i;
plate.addEventListener('click', function () {
if (needTarget &&!enemy.dead &&!busy) playSelectedAt(enemy);
});
field.appendChild(plate);
});
screen.appendChild(field);

/* hand zone */
ED.$('handzone').classList.remove('hidden');
ED.$('energy-num').textContent = battle.energy + '/' + battle.maxEnergy;
ED.$('draw-count').textContent = battle.drawPile.length;
ED.$('discard-count').textContent = battle.discardPile.length;
ED.$('exhaust-count').textContent = battle.exhaustPile.length;
ED.$('btn-endturn').disabled = busy || battle.over;

const hand = ED.$('hand');
hand.innerHTML = '';
const n = battle.hand.length;
battle.hand.forEach(function (inst, i) {
const def = ED.cardDef(inst);
const card = ED.cardElement(inst, { unplayable: def.cost > battle.energy});
const tilt = (i - (n - 1) / 2) * 2.4;
const lift = Math.abs(i - (n - 1) / 2) * 7;
card.style.setProperty('--tilt', tilt + 'deg');
card.style.setProperty('--lift', lift + 'px');
if (i === selected) card.classList.add('selected');
card.title = '快捷键 ' + (i + 1);
card.addEventListener('click', function () { onCardClicked(i);});
hand.appendChild(card);
});
refreshTop();
}

function onCardClicked(i) {
if (busy ||!battle || battle.over) return;
const inst = battle.hand[i];
if (!inst) return;
const def = ED.cardDef(inst);
if (def.cost > battle.energy) {
ED.toast('能量不足！需要 ' + def.cost + ' 点能量');
return;
}
if (def.target === 'enemy') {
if (selected === i) { selected = -1; renderBattle(); return;}
const living = ED.livingEnemies(battle);
if (living.length === 1) { selected = i; playSelectedAt(living[0]); return;}
selected = i;
ED.audio.click();
ED.toast('选择一个敌人作为「' + def.name + '」的目标（Esc 取消）');
renderBattle();
} else {
selected = i;
playSelectedAt(null);
}
}
function playSelectedAt(enemy) {
const i = selected;
selected = -1;
const result = ED.playCard(run, battle, i, enemy);
if (!result.ok) { renderBattle(); return;}
run.stats.cardsPlayed++;
ED.audio.playCard();
applyEventFx(result.events);
renderBattle();
checkBattleEnd();
}
function applyEventFx(events) {
events.forEach(function (ev, idx) {
setTimeout(function () {
if (ev.type === 'hitEnemy') {
run.stats.damageDealt += ev.hpLost || 0;
const i = battle.enemies.indexOf(ev.enemy);
const pos = enemyXY(i);
ED.slashFx(pos[0] + 70, pos[1] + 40);
ED.floatText(pos[0] + 78, pos[1] + 30,
ev.hpLost > 0? '-' + ev.hpLost: '格挡', '#ff6b5e');
ED.audio.slash();
const plate = ED.$('enemy-plate-' + i);
if (plate) { plate.classList.add('hit');
setTimeout(function () { plate.classList.remove('hit');}, 340);}
} else if (ev.type === 'hitPlayer') {
ED.slashFx(220, 210);
ED.floatText(228, 196, ev.hpLost > 0? '-' + ev.hpLost: '格挡', '#ff6b5e');
ED.audio.hit();
} else if (ev.type === 'enemyDeath') {
ED.audio.death();
const i = battle.enemies.indexOf(ev.enemy);
const pos = enemyXY(i);
ED.floatText(pos[0] + 60, pos[1] + 20, '💀 击败', '#ffd94d');
} else if (ev.type === 'block') {
ED.floatText(215, 200, '🛡️ +' + ev.amount, '#8fd0ff'); ED.audio.block();
} else if (ev.type === 'heal' && ev.amount > 0) {
ED.floatText(215, 200, '💚 +' + ev.amount, '#7CFC9B'); ED.audio.heal();
} else if (ev.type === 'buff') {
ED.floatText(215, 200, '💪 强化', '#e9c6ff'); ED.audio.buff();
} else if (ev.type === 'enemyBuff') {
const i = battle.enemies.indexOf(ev.enemy);
const pos = enemyXY(i);
ED.floatText(pos[0] + 70, pos[1] + 24, '⬆️ 强化', '#e9c6ff');
ED.audio.buff();
} else if (ev.type === 'debuffEnemy' || ev.type === 'debuffPlayer') {
ED.audio.debuff();
} else if (ev.type === 'draw') {
ED.audio.draw();
} else if (ev.type === 'selfHit') {
ED.floatText(228, 196, '-' + ev.amount, '#ff6b5e'); ED.audio.hit();
}
}, idx * 130);
});
}
function endTurn() {
if (busy ||!battle || battle.over) return;
busy = true; selected = -1;
ED.audio.click();
ED.banner('敌方回合', 700);
const events = ED.endPlayerTurn(run, battle);
renderBattle();
applyEventFx(events);
const wait = 650 + events.length * 150;
setTimeout(function () {
busy = false;
if (battle.over) { checkBattleEnd(); return;}
ED.beginPlayerTurn(run, battle);
ED.audio.draw();
renderBattle();
}, wait);
}
function checkBattleEnd() {
if (!battle ||!battle.over) return;
busy = true;
setTimeout(function () {
busy = false;
if (!battle.won) { showEnd(false); return;}
run.stats.battles++;
if (battle.kind === 'elite') run.stats.elites++;
if (run.relics.indexOf('emberHeart') >= 0) {
run.hp = Math.min(run.maxHp, run.hp + 6);
}
if (battle.kind === 'boss') { showEnd(true); return;}
showReward(battle.kind);
}, 750);
}
function usePotionAt(i) {
if (screenName!== 'battle' ||!battle || battle.over || busy) {
ED.toast('药水要在战斗中使用');
return;
}
const id = run.potions[i];
if (!id) return;
const result = ED.usePotion(run, battle, id);
if (!result.ok) return;
run.potions.splice(i, 1);
applyEventFx(result.events);
renderBattle();
checkBattleEnd();
}

/* ---------------- reward ---------------- */
function showReward(kind) {
setScreen('reward');
const gold = ED.battleGold(run, battle);
run.gold += gold; run.stats.goldEarned += gold;
let potionId = null;
if (run.rng() < 0.4 && run.potions.length < 3) {
potionId = ED.pick(run.rng, Object.keys(ED.POTIONS));
run.potions.push(potionId);
}
let relicId = null;
if (kind === 'elite') {
const unowned = Object.keys(ED.RELICS).filter(function (id) {
return run.relics.indexOf(id) < 0;
});
if (unowned.length) {
relicId = ED.pick(run.rng, unowned);
run.relics.push(relicId);
if (relicId === 'anchor') {
run.maxHp += 12; run.hp = Math.min(run.maxHp, run.hp + 12);
}
}
}
const choices = [];
const seen = {};
while (choices.length < 3) {
const id = ED.rollRewardCard(run.rng, kind === 'elite');
if (!seen[id]) { seen[id] = true; choices.push(id);}
}
ED.audio.victory(); ED.audio.coin();
renderRewardScreen({
title: kind === 'elite'? '💀 精英已击败！': '🏆 战斗胜利！',
gold: gold, potionId: potionId, relicId: relicId, choices: choices
});
refreshTop();
}
function renderRewardScreen(reward) {
ED.$('handzone').classList.add('hidden');
const screen = ED.$('screen');
screen.innerHTML = '';
const pad = ED.el('div', 'screen-pad');
const panel = ED.el('div', 'panel');
let loot = '<span class="loot-chip">🪙 +' + reward.gold + ' 金币</span>';
if (reward.potionId) {
loot += '<span class="loot-chip">' + ED.POTIONS[reward.potionId].glyph +
' ' + ED.POTIONS[reward.potionId].name + '</span>';
}
if (reward.relicId) {
loot += '<span class="loot-chip">' + ED.RELICS[reward.relicId].glyph +
' 遗物「' + ED.RELICS[reward.relicId].name + '」</span>';
}
panel.innerHTML = '<h2>' + reward.title + '</h2>' +
'<div class="sub">选择 <b>1</b> 张牌加入你的牌组（当前 ' + run.deck.length +
' 张），或跳过保持牌组精简。</div>' +
'<div class="reward-loot">' + loot + '</div>';
const row = ED.el('div', 'reward-cards');
reward.choices.forEach(function (id) {
const card = ED.cardElement(ED.makeCard(id));
card.addEventListener('click', function () {
run.deck.push(ED.makeCard(id));
ED.audio.coin();
ED.toast('「' + ED.CARDS[id].name + '」加入牌组');
showMap();
});
row.appendChild(card);
});
panel.appendChild(row);
const skip = ED.el('button', 'skip-btn', '跳过选牌');
skip.addEventListener('click', function () { ED.audio.click(); showMap();});
panel.appendChild(skip);
pad.appendChild(panel);
screen.appendChild(pad);
}

/* ---------------- rest / shop / treasure / event ---------------- */
function showRest() {
setScreen('rest');
const heal = Math.floor(run.maxHp * 0.3);
const upgradable = run.deck.filter(function (c) { return!c.up;});
ED.renderPanel({
glyph: '🔥', title: '篝火',
sub: '火光摇曳，灰烬里还有余温。休息一晚，或借火光打磨你的牌。',
choices: [
{ glyph:'🛌', title:'休息', desc:'回复 ' + heal + ' 点生命（当前 ' +
run.hp + '/' + run.maxHp + '）',
onClick: function () {
run.hp = Math.min(run.maxHp, run.hp + heal);
ED.audio.heal(); ED.toast('回复了 ' + heal + ' 点生命'); showMap();
}},
{ glyph:'🔨', title:'锻造', desc: upgradable.length
? '随机升级牌组中的一张牌（' + upgradable.length + ' 张可升级）'
: '所有牌都已升级',
disabled:!upgradable.length,
onClick: function () {
const c = ED.pick(run.rng, upgradable);
c.up = true; ED.audio.buff();
ED.toast('「' + ED.CARDS[c.id].name + '」升级为 + 版'); showMap();
}}
],
onSkip: showMap, skipLabel: '离开篝火'
});
refreshTop();
}
function showShop() {
setScreen('shop');
const stock = [];
const seen = {};
while (stock.length < 3) {
const id = ED.rollRewardCard(run.rng, false);
if (!seen[id]) { seen[id] = true; stock.push(id);}
}
const prices = stock.map(function (id) {
const base = { common: 50, uncommon: 75, rare: 150}[ED.CARDS[id].rarity] || 50;
return base + ED.rint(run.rng, -8, 12);
});
const potionId = ED.pick(run.rng, Object.keys(ED.POTIONS));
let bought = {};
function draw() {
const choices = stock.map(function (id, i) {
const def = ED.CARDS[id];
return {
glyph: def.glyph, title: def.name,
desc: ED.TYPE_LABEL[def.type] + ' · ' + ED.RARITY_LABEL[def.rarity] +
'<br>' + def.text.replace(/<[^>]+>/g, ''),
price: bought[i]? '已售出': '🪙 ' + prices[i],
disabled: bought[i] || run.gold < prices[i],
onClick: function () {
run.gold -= prices[i]; bought[i] = true;
run.deck.push(ED.makeCard(id));
ED.audio.coin(); ED.toast('买下「' + def.name + '」'); draw();
}
};
});
choices.push({
glyph: ED.POTIONS[potionId].glyph, title: ED.POTIONS[potionId].name,
desc: ED.POTIONS[potionId].desc,
price: bought.potion? '已售出': '🪙 45',
disabled: bought.potion || run.gold < 45 || run.potions.length >= 3,
onClick: function () {
run.gold -= 45; bought.potion = true;
run.potions.push(potionId);
ED.audio.coin(); draw();
}
});
choices.push({
glyph:'🗑️', title:'删牌服务', desc:'移除牌组中的一张随机初始牌，让牌组更精简',
price: bought.remove? '已使用': '🪙 75',
disabled: bought.remove || run.gold < 75 ||
!run.deck.some(function (c) { return ED.CARDS[c.id].rarity === 'starter';}),
onClick: function () {
const idxs = run.deck.map(function (c, i) { return i;})
.filter(function (i) { return ED.CARDS[run.deck[i].id].rarity === 'starter';});
const idx = ED.pick(run.rng, idxs);
const removed = run.deck.splice(idx, 1)[0];
run.gold -= 75; bought.remove = true;
ED.audio.coin();
ED.toast('移除了「' + ED.CARDS[removed.id].name + '」'); draw();
}
});
ED.renderPanel({
glyph:'🛒', title:'流浪商人',
sub:'“塔里的好东西都在我这儿，概不赊账。” 你有 <b>🪙 ' + run.gold + '</b>',
choices: choices, onSkip: showMap, skipLabel: '离开商店'
});
refreshTop();
}
draw();
}
function showTreasure() {
setScreen('treasure');
const unowned = Object.keys(ED.RELICS).filter(function (id) {
return run.relics.indexOf(id) < 0;
});
const relicId = unowned.length? ED.pick(run.rng, unowned): null;
const gold = ED.rint(run.rng, 40, 70);
ED.renderPanel({
glyph:'🎁', title:'宝箱',
sub: relicId
? '箱子里躺着一件遗物：<b>' + ED.RELICS[relicId].glyph + ' ' +
ED.RELICS[relicId].name + '</b> —— ' + ED.RELICS[relicId].desc +
'<br>还有 🪙 ' + gold + ' 金币。'
: '箱子里有 🪙 ' + gold + ' 金币。',
choices: [
{ glyph:'✨', title:'全部收下', desc:'拿走宝箱里的东西',
onClick: function () {
run.gold += gold; run.stats.goldEarned += gold;
if (relicId) {
run.relics.push(relicId);
if (relicId === 'anchor') {
run.maxHp += 12; run.hp = Math.min(run.maxHp, run.hp + 12);
}
}
ED.audio.coin(); showMap();
}}
]
});
refreshTop();
}
function showEvent() {
setScreen('event');
const ev = ED.pick(run.rng, ED.EVENTS);
const choices = ev.choices.map(function (c) {
return {
glyph:'👉', title: c.label, desc: c.desc,
disabled: (c.apply === 'bloodRelic' && run.hp <= 8) ||
(c.apply === 'goldHp' && run.gold < 50) ||
(c.apply === 'buyRare' && run.gold < 40),
onClick: function () { applyEvent(c.apply);}
};
});
ED.renderPanel({
glyph: ev.glyph, title: ev.title, sub: ev.text, choices: choices
});
refreshTop();
}
function applyEvent(kind) {
if (kind === 'heal20') {
run.hp = Math.min(run.maxHp, run.hp + 20); ED.audio.heal();
ED.toast('回复 20 点生命');
} else if (kind === 'upgradeRandom') {
const up = run.deck.filter(function (c) { return!c.up;});
if (up.length) {
const c = ED.pick(run.rng, up); c.up = true;
ED.toast('「' + ED.CARDS[c.id].name + '」升级了');
}
ED.audio.buff();
} else if (kind === 'bloodRelic') {
run.hp -= 8;
const unowned = Object.keys(ED.RELICS).filter(function (id) {
return run.relics.indexOf(id) < 0;
});
if (unowned.length) {
const id = ED.pick(run.rng, unowned);
run.relics.push(id);
ED.toast('获得遗物「' + ED.RELICS[id].name + '」');
}
ED.audio.buff();
} else if (kind === 'goldHp') {
run.gold -= 50; run.maxHp += 8; run.hp += 8;
ED.toast('最大生命 +8'); ED.audio.buff();
} else if (kind === 'lootBox') {
run.gold += 75; run.stats.goldEarned += 75;
if (run.potions.length < 3) {
run.potions.push(ED.pick(run.rng, Object.keys(ED.POTIONS)));
}
ED.toast('获得 75 金币与一瓶药水'); ED.audio.coin();
} else if (kind === 'buyRare') {
run.gold -= 40;
const rares = ED.rewardPool().filter(function (id) {
return ED.CARDS[id].rarity === 'rare';
});
const id = ED.pick(run.rng, rares);
run.deck.push(ED.makeCard(id));
ED.toast('获得稀有牌「' + ED.CARDS[id].name + '」'); ED.audio.coin();
} else if (kind === 'freeCard') {
const id = ED.rollRewardCard(run.rng, false);
run.deck.push(ED.makeCard(id));
ED.toast('获得「' + ED.CARDS[id].name + '」'); ED.audio.draw();
}
showMap();
}

/* ---------------- end screens ---------------- */
function showEnd(won) {
setScreen('end');
ED.$('handzone').classList.add('hidden');
if (won) ED.audio.victory(); else ED.audio.defeat();
const screen = ED.$('screen');
screen.innerHTML = '';
const pad = ED.el('div', 'screen-pad');
const panel = ED.el('div', 'panel');
panel.innerHTML =
'<div class="end-emoji">' + (won? '🏆': '💀') + '</div>' +
'<h2>' + (won? '余烬重燃，登顶成功！': '倒在了第 ' + run.floor + ' 层') + '</h2>' +
'<div class="sub">' + (won
? '余烬龙王化作漫天火星，塔顶的风把灰烬吹向远方。这一局，你的牌组无懈可击。'
: '牌局终了，余烬未熄。换个种子、换套构筑，再爬一次。') + '</div>' +
'<div class="end-stats">' +
'<div class="end-stat"><div class="v">' + run.floor + '</div><div class="k">到达层数</div></div>' +
'<div class="end-stat"><div class="v">' + run.stats.battles + '</div><div class="k">战斗胜利</div></div>' +
'<div class="end-stat"><div class="v">' + run.deck.length + '</div><div class="k">牌组张数</div></div>' +
'<div class="end-stat"><div class="v">' + run.relics.length + '</div><div class="k">遗物</div></div>' +
'<div class="end-stat"><div class="v">' + run.stats.damageDealt + '</div><div class="k">总伤害</div></div>' +
'</div>';
const grid = ED.el('div', 'deck-grid');
run.deck.slice(0, 14).forEach(function (c) {
grid.appendChild(ED.cardElement(c, { mini: true}));
});
panel.appendChild(grid);
const btn = ED.el('button', 'big-btn', '再来一局');
btn.addEventListener('click', function () {
run = newRun(SEED + Math.floor(Math.random() * 100000));
ED.audio.click(); showCover();
});
panel.appendChild(btn);
pad.appendChild(panel);
screen.appendChild(pad);
refreshTop();
}

/* ---------------- help / deck view ---------------- */
function showHelp() {
ED.renderPanel({
glyph:'📖', title:'玩法',
sub:'每回合 <b>3 点能量</b>、抽 <b>5 张牌</b>。点牌打出：攻击牌再点敌人选目标，' +
'其余牌直接生效。敌人头顶是它的<b>意图</b> —— ⚔️ 攻击数值、🛡️ 防御、⬆️ 强化、⬇️ 削弱，' +
'据此决定抢攻还是叠格挡。易伤让目标多受 50% 伤害，虚弱让攻击少 25%。' +
'赢下战斗三选一扩充牌组，沿地图爬到塔顶击败余烬龙王即通关；生命归零则本局结束。',
choices: [
{ glyph:'🂠', title:'查看牌组', desc:'当前 ' + run.deck.length + ' 张牌',
onClick: showDeck},
{ glyph:'⚔️', title:'回到游戏', desc:'继续攀登',
onClick: function () {
if (screenName === 'battle' && battle) renderBattle();
else if (screenName === 'cover') showCover();
else showMap();
}}
]
});
}
function showDeck() {
ED.$('handzone').classList.add('hidden');
const screen = ED.$('screen');
screen.innerHTML = '';
const pad = ED.el('div', 'screen-pad');
const panel = ED.el('div', 'panel');
panel.innerHTML = '<h2>🂠 我的牌组（' + run.deck.length + ' 张）</h2>';
const grid = ED.el('div', 'deck-grid');
run.deck.forEach(function (c) {
grid.appendChild(ED.cardElement(c, { mini: true}));
});
panel.appendChild(grid);
const back = ED.el('button', 'skip-btn', '返回');
back.addEventListener('click', function () {
if (battle && screenName === 'battle') renderBattle(); else showMap();
});
panel.appendChild(back);
pad.appendChild(panel);
screen.appendChild(pad);
}

/* ---------------- input ---------------- */
ED.$('btn-endturn').addEventListener('click', endTurn);
ED.$('btn-map').addEventListener('click', function () {
if (screenName === 'battle') { ED.toast('战斗中不能离开，先打完这一场'); return;}
if (screenName!== 'cover' && screenName!== 'end') showMap();
});
ED.$('btn-sound').addEventListener('click', function () {
const on = ED.audio.toggle();
ED.$('btn-sound').textContent = on? '🔊': '🔇';
});
ED.$('btn-help').addEventListener('click', showHelp);
ED.$('stat-deck').addEventListener('click', showDeck);
document.addEventListener('keydown', function (ev) {
const k = ev.key.toLowerCase();
if (k === 'escape' && selected >= 0) { selected = -1; renderBattle(); return;}
if (screenName === 'battle' && battle &&!busy) {
if (k === 'e' || k === ' ') { ev.preventDefault(); endTurn(); return;}
const num = parseInt(k, 10);
if (num >= 1 && num <= 9 && battle.hand[num - 1]) onCardClicked(num - 1);
}
if (k === 'm' && screenName!== 'battle' && screenName!== 'cover') showMap();
});

/* ---------------- screenshot staging (?shot=...&seed=1) ----------------
* Deterministic, rich mid-run states so the dossier screenshots show
* the deck, hand, energy, enemy intents and the room map. */
function stageRun() {
run = newRun(SEED);
run.floor = 5; run.hp = 54; run.maxHp = 72; run.gold = 186;
run.deck = ED.starterDeck().concat([
ED.makeCard('ember', true), ED.makeCard('cleave'), ED.makeCard('inflame'),
ED.makeCard('shrug'), ED.makeCard('whirlwind'), ED.makeCard('battletrance'),
ED.makeCard('uppercut'), ED.makeCard('ironwall', true)
]);
run.relics = ['emberHeart', 'bronzeScale', 'lantern', 'whetstone'];
run.potions = ['fire', 'str'];
return run;
}
function stageBattle() {
stageRun();
battle = ED.startBattle(run, ['knight', 'cultist', 'gremlin'], 'battle');
battle.turn = 3;
battle.energy = 2; battle.maxEnergy = 3;
battle.playerBlock = 11; battle.playerStr = 2;
battle.hand = [ED.makeCard('ember', true), ED.makeCard('cleave'),
ED.makeCard('defend'), ED.makeCard('bash'),
ED.makeCard('battletrance')];
battle.drawPile = run.deck.slice(0, 7);
battle.discardPile = run.deck.slice(7, 11);
battle.exhaustPile = [ED.makeCard('surge')];
const e0 = battle.enemies[0];
e0.hp = 41; e0.vuln = 2; e0.moveIndex = 0; /* intent: attack 12 */
const e1 = battle.enemies[1];
e1.hp = 33; e1.str = 3; e1.moveIndex = 1; /* intent: attack 9 */
const e2 = battle.enemies[2];
e2.hp = 18; e2.block = 7; e2.weak = 1; e2.moveIndex = 0; /* intent: 4x2 */
battle.log = ['打出「余烬飞弹+」', '锈甲骑士 被施加易伤',
'—— 第 3 回合 ——', '地精窃贼 进入防御', '灰袍信徒 强化了自己'];
setScreen('battle');
renderBattle();
}
function stageMap() {
stageRun();
/* walk a believable path up the first four rows */
let node = run.map.byRow[0][1];
for (let r = 0; r < 4 && node; r++) {
node.done = true;
run.currentNodeId = node.id;
const nextId = node.next[Math.min(1, node.next.length - 1)];
node = ED.mapNode(run.map, nextId);
}
if (node) { /* current = last done node, its children reachable */
run.floor = 5;
}
showMap();
}
function stageReward() {
stageRun();
setScreen('reward');
renderRewardScreen({
title: '💀 精英已击败！', gold: 68, potionId: 'fire',
relicId: 'prayerWheel',
choices: ['immolate', 'demonform', 'whirlwind']
});
refreshTop();
}

/* ---------------- boot ---------------- */
run = newRun(SEED);
if (SHOT === 'battle') stageBattle();
else if (SHOT === 'map') stageMap();
else if (SHOT === 'reward') stageReward();
else showCover();
