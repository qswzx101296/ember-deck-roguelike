/* Ember Deck — battle engine. Pure state transitions where possible so
* the same functions can be sanity-tested headlessly in Node. */
'use strict';
window.ED = window.ED || {};

/* Damage after strength / weak / vulnerable modifiers. */
ED.calcDamage = function (base, attacker, defender) {
let dmg = base + (attacker.str || 0);
if (attacker.weak > 0) dmg = Math.floor(dmg * 0.75);
if (defender && defender.vuln > 0) dmg = Math.floor(dmg * 1.5);
return Math.max(0, dmg);
};
/* Apply damage through block. Returns hp actually lost. */
ED.applyDamage = function (target, amount) {
let remaining = amount;
if (target.block > 0) {
const absorbed = Math.min(target.block, remaining);
target.block -= absorbed;
remaining -= absorbed;
}
target.hp = Math.max(0, target.hp - remaining);
return remaining;
};

ED.makeEnemy = function (rng, typeId, floorScale) {
const def = ED.ENEMIES[typeId];
const hp = ED.rint(rng, def.hp[0], def.hp[1]) +
Math.floor((floorScale || 0) * 2);
return {
typeId: typeId, name: def.name, glyph: def.glyph,
hp: hp, maxHp: hp, block: 0, str: 0, weak: 0, vuln: 0,
moveIndex: ED.rint(rng, 0, def.moves.length - 1),
intent: null, dead: false, elite:!!def.elite, boss:!!def.boss
};
};
ED.enemyIntent = function (enemy) {
const def = ED.ENEMIES[enemy.typeId];
return def.moves[enemy.moveIndex % def.moves.length];
};
ED.intentText = function (enemy) {
const m = ED.enemyIntent(enemy);
if (m.kind === 'attack') {
const d = ED.calcDamage(m.dmg, enemy, null);
return { cls:'', text:'⚔️ ' + d + (m.hits > 1? '×' + m.hits: '')};
}
if (m.kind === 'attackBlock') {
return { cls:'', text:'⚔️ ' + ED.calcDamage(m.dmg, enemy, null) + ' 🛡️'};
}
if (m.kind === 'defend') return { cls:'defend', text:'🛡️ 防御'};
if (m.kind === 'buff') return { cls:'buff', text:'⬆️ ' + (m.label || '强化')};
if (m.kind === 'debuff') return { cls:'debuff', text:'⬇️ ' + (m.label || '削弱')};
return { cls:'', text:'❓'};
};

/* Create battle state from the run + a list of enemy type ids. */
ED.startBattle = function (run, enemyIds, kind) {
const b = {
kind: kind || 'battle', /* battle | elite | boss */
turn: 0,
energy: 0, maxEnergy: 3,
drawPile: ED.shuffle(run.rng, run.deck.map(function (c) {
return ED.makeCard(c.id, c.up);
})),
hand: [], discardPile: [], exhaustPile: [],
enemies: enemyIds.map(function (id) {
return ED.makeEnemy(run.rng, id, Math.max(0, run.floor - 2));
}),
playerBlock: 0, playerStr: 0, playerWeak: 0, playerVuln: 0,
retainBlock: false, strPerTurn: 0,
over: false, won: false, log: []
};
/* relic battle-start effects */
if (run.relics.indexOf('bronzeScale') >= 0) b.playerBlock += 8;
if (run.relics.indexOf('whetstone') >= 0) b.playerStr += 1;
if (run.relics.indexOf('vajra') >= 0) b.playerStr += 2;
return b;
};

ED.battleLog = function (b, msg) {
b.log.unshift(msg);
if (b.log.length > 7) b.log.length = 7;
};

ED.drawCards = function (run, b, n) {
let drawn = 0;
for (let i = 0; i < n; i++) {
if (b.hand.length >= 10) break;
if (b.drawPile.length === 0) {
if (b.discardPile.length === 0) break;
b.drawPile = ED.shuffle(run.rng, b.discardPile);
b.discardPile = [];
ED.battleLog(b, '弃牌堆洗回抽牌堆');
}
b.hand.push(b.drawPile.pop());
drawn++;
}
return drawn;
};

/* Begin the player's turn: block reset (unless retained), energy, draw. */
ED.beginPlayerTurn = function (run, b) {
b.turn++;
if (!b.retainBlock) b.playerBlock = 0;
if (b.strPerTurn > 0) b.playerStr += b.strPerTurn;
b.energy = b.maxEnergy;
if (b.turn === 1 && run.relics.indexOf('lantern') >= 0) b.energy += 1;
let draw = 5;
if (run.relics.indexOf('prayerWheel') >= 0) draw += 1;
ED.drawCards(run, b, draw);
if (b.playerWeak > 0) b.playerWeak--;
if (b.playerVuln > 0) b.playerVuln--;
ED.battleLog(b, '—— 第 ' + b.turn + ' 回合 ——');
};

ED.livingEnemies = function (b) {
return b.enemies.filter(function (e) { return!e.dead && e.hp > 0;});
};

/* Player-as-attacker shim for calcDamage. */
ED.playerAttacker = function (b) {
return { str: b.playerStr, weak: b.playerWeak};
};

/*
* Play hand[index] at targetEnemy (required for target:'enemy').
* Returns {ok, events:[{type, enemy?, amount?}]} for FX/sound, or
* {ok:false, reason}. Mutates run.hp for self-damage / healing.
*/
ED.playCard = function (run, b, handIndex, targetEnemy) {
const inst = b.hand[handIndex];
if (!inst) return { ok:false, reason:'no-card'};
const def = ED.cardDef(inst);
if (def.cost > b.energy) return { ok:false, reason:'energy'};
if (def.target === 'enemy' && (!targetEnemy || targetEnemy.dead)) {
return { ok:false, reason:'target'};
}
b.energy -= def.cost;
b.hand.splice(handIndex, 1);
const events = [];
const name = def.name + (inst.up? '+': '');
ED.battleLog(b, '打出「' + name + '」');

if (def.selfDmg) {
run.hp = Math.max(0, run.hp - def.selfDmg);
events.push({ type:'selfHit', amount: def.selfDmg});
}
if (def.dmg) {
const targets = def.target === 'all'? ED.livingEnemies(b): [targetEnemy];
const hits = def.hits || 1;
let totalDealt = 0;
targets.forEach(function (enemy) {
for (let h = 0; h < hits; h++) {
if (enemy.hp <= 0) break;
const amount = ED.calcDamage(def.dmg, ED.playerAttacker(b), enemy);
const lost = ED.applyDamage(enemy, amount);
totalDealt += lost;
events.push({ type:'hitEnemy', enemy: enemy, amount: amount, hpLost: lost});
if (enemy.hp <= 0 &&!enemy.dead) {
enemy.dead = true;
events.push({ type:'enemyDeath', enemy: enemy});
ED.battleLog(b, enemy.name + ' 被击败！');
}
}
});
if (def.lifesteal && totalDealt > 0) {
const healed = Math.min(run.maxHp - run.hp, totalDealt);
run.hp += healed;
events.push({ type:'heal', amount: healed});
}
}
if (def.vuln || def.weak) {
const targets = def.target === 'all'? ED.livingEnemies(b)
: (targetEnemy? [targetEnemy]: []);
targets.forEach(function (enemy) {
if (enemy.dead) return;
if (def.vuln) enemy.vuln += def.vuln;
if (def.weak) enemy.weak += def.weak;
events.push({ type:'debuffEnemy', enemy: enemy});
});
}
if (def.block) {
b.playerBlock += def.block;
events.push({ type:'block', amount: def.block});
}
if (def.str) {
b.playerStr += def.str;
events.push({ type:'buff', amount: def.str});
ED.battleLog(b, '力量 +' + def.str);
}
if (def.strPerTurn) {
b.strPerTurn += def.strPerTurn;
events.push({ type:'buff', amount: def.strPerTurn});
}
if (def.retainBlock) {
b.retainBlock = true;
events.push({ type:'buff', amount: 0});
ED.battleLog(b, '壁垒生效：格挡保留');
}
if (def.energy) {
b.energy += def.energy;
events.push({ type:'energy', amount: def.energy});
}
if (def.heal) {
const healed = Math.min(run.maxHp - run.hp, def.heal);
run.hp += healed;
events.push({ type:'heal', amount: healed});
}
if (def.draw) {
ED.drawCards(run, b, def.draw);
events.push({ type:'draw', amount: def.draw});
}
if (def.type === 'power') {
/* powers leave play for the rest of the battle */
b.exhaustPile.push(inst);
} else if (def.exhaust) {
b.exhaustPile.push(inst);
} else {
b.discardPile.push(inst);
}
if (ED.livingEnemies(b).length === 0) { b.over = true; b.won = true;}
if (run.hp <= 0) { b.over = true; b.won = false;}
return { ok:true, events: events, def: def};
};

/* End player turn: discard hand, then enemies act one by one.
* Returns ordered events so the UI can animate them sequentially. */
ED.endPlayerTurn = function (run, b) {
while (b.hand.length) b.discardPile.push(b.hand.pop());
const events = [];
ED.livingEnemies(b).forEach(function (enemy) {
if (run.hp <= 0) return;
enemy.block = 0; /* enemy block expires at its own turn start */
const move = ED.enemyIntent(enemy);
enemy.moveIndex++;
if (move.kind === 'attack' || move.kind === 'attackBlock') {
const hits = move.hits || 1;
for (let h = 0; h < hits; h++) {
const amount = ED.calcDamage(move.dmg, enemy,
{ vuln: b.playerVuln});
const holder = { hp: run.hp, block: b.playerBlock};
const lost = ED.applyDamage(holder, amount);
run.hp = holder.hp; b.playerBlock = holder.block;
events.push({ type:'hitPlayer', enemy: enemy, amount: amount, hpLost: lost});
if (run.hp <= 0) break;
}
ED.battleLog(b, enemy.name + ' 攻击！');
if (move.block) {
enemy.block += move.block;
events.push({ type:'enemyBlock', enemy: enemy, amount: move.block});
}
} else if (move.kind === 'defend') {
enemy.block += move.block;
events.push({ type:'enemyBlock', enemy: enemy, amount: move.block});
ED.battleLog(b, enemy.name + ' 进入防御');
} else if (move.kind === 'buff') {
enemy.str += move.str || 0;
events.push({ type:'enemyBuff', enemy: enemy, amount: move.str || 0});
ED.battleLog(b, enemy.name + ' 强化了自己');
} else if (move.kind === 'debuff') {
if (move.weak) b.playerWeak += move.weak;
if (move.vuln) b.playerVuln += move.vuln;
events.push({ type:'debuffPlayer', enemy: enemy});
ED.battleLog(b, enemy.name + ' 施加了负面效果');
}
if (enemy.weak > 0) enemy.weak--;
if (enemy.vuln > 0) enemy.vuln--;
});
if (run.hp <= 0) { b.over = true; b.won = false;}
return events;
};

/* Use a potion during battle. Returns events or {ok:false}. */
ED.usePotion = function (run, b, potionId) {
const events = [];
if (potionId === 'heal') {
const healed = Math.min(run.maxHp - run.hp, 15);
run.hp += healed; events.push({ type:'heal', amount: healed});
} else if (potionId === 'str') {
b.playerStr += 2; events.push({ type:'buff', amount: 2});
} else if (potionId === 'block') {
b.playerBlock += 12; events.push({ type:'block', amount: 12});
} else if (potionId === 'energy') {
b.energy += 2; events.push({ type:'energy', amount: 2});
} else if (potionId === 'fire') {
ED.livingEnemies(b).forEach(function (enemy) {
const lost = ED.applyDamage(enemy, 14);
events.push({ type:'hitEnemy', enemy: enemy, amount: 14, hpLost: lost});
if (enemy.hp <= 0 &&!enemy.dead) {
enemy.dead = true;
events.push({ type:'enemyDeath', enemy: enemy});
}
});
if (ED.livingEnemies(b).length === 0) { b.over = true; b.won = true;}
} else {
return { ok:false};
}
ED.battleLog(b, '使用药水「' + ED.POTIONS[potionId].name + '」');
return { ok:true, events: events};
};

/* Gold for winning, scaled by battle kind and relics. */
ED.battleGold = function (run, b) {
let gold;
if (b.kind === 'boss') gold = 0;
else if (b.kind === 'elite') gold = ED.rint(run.rng, 55, 80);
else gold = ED.rint(run.rng, 18, 34);
if (run.relics.indexOf('goldenIdol') >= 0) gold = Math.floor(gold * 1.5);
return gold;
};
