/* Ember Deck — DOM rendering: cards, combatants, map, panels, FX. */
'use strict';
window.ED = window.ED || {};

ED.el = function (tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
};
ED.$ = function (id) { return document.getElementById(id); };

/* Build one card element from a card instance. */
ED.cardElement = function (inst, opts) {
  opts = opts || {};
  const def = ED.cardDef(inst);
  const card = ED.el('div',
    'card type-' + def.type + ' rarity-' + def.rarity + (opts.mini ? ' mini' : ''));
  card.dataset.cardId = inst.id;
  const name = def.name + (inst.up ? ' <span class="upg">+</span>' : '');
  card.innerHTML =
    '<div class="cost">' + def.cost + '</div>' +
    '<div class="cname">' + name + '</div>' +
    '<div class="art ' + def.art + '"><span class="glyph">' + def.glyph + '</span></div>' +
    '<div class="ctype">' + ED.TYPE_LABEL[def.type] + ' · ' +
      ED.RARITY_LABEL[def.rarity] + '</div>' +
    '<div class="ctext">' + def.text + '</div>';
  if (opts.unplayable) card.classList.add('unplayable');
  return card;
};

ED.statusChips = function (list) {
  const row = ED.el('div', 'status-row');
  list.forEach(function (s) {
    if (s.value > 0) {
      row.appendChild(ED.el('span', 'status ' + s.cls,
        s.icon + ' ' + s.label + ' ' + s.value));
    }
  });
  return row;
};

/* One combatant plate (player or enemy) for the battlefield. */
ED.combatantElement = function (opts) {
  const wrap = ED.el('div', 'combatant ' + (opts.cls || ''));
  wrap.style.left = opts.x + 'px';
  wrap.style.top = opts.y + 'px';
  if (opts.intent) {
    wrap.appendChild(ED.el('div', 'intent ' + opts.intent.cls, opts.intent.text));
  }
  wrap.appendChild(ED.el('div', 'sprite', opts.glyph));
  if (opts.block > 0) {
    wrap.appendChild(ED.el('div', 'block-badge', '🛡️' + opts.block));
  }
  wrap.appendChild(ED.el('div', 'cname-plate', opts.name));
  const bar = ED.el('div', 'hpbar');
  const fill = ED.el('div', 'hpfill' + (opts.isPlayer ? ' player' : ''));
  fill.style.width = Math.max(0, Math.min(100, (opts.hp / opts.maxHp) * 100)) + '%';
  bar.appendChild(fill);
  bar.appendChild(ED.el('div', 'hptext', opts.hp + ' / ' + opts.maxHp));
  wrap.appendChild(bar);
  wrap.appendChild(ED.statusChips(opts.statuses || []));
  return wrap;
};

/* Floating damage / heal numbers and slash FX over the stage. */
ED.floatText = function (x, y, text, color) {
  const fx = ED.$('fx');
  const n = ED.el('div', 'float-num', text);
  n.style.left = x + 'px'; n.style.top = y + 'px'; n.style.color = color;
  fx.appendChild(n);
  setTimeout(function () { n.remove(); }, 1050);
};
ED.slashFx = function (x, y) {
  const fx = ED.$('fx');
  const s = ED.el('div', 'slash', '💥');
  s.style.left = x + 'px'; s.style.top = y + 'px';
  fx.appendChild(s);
  setTimeout(function () { s.remove(); }, 420);
};
let bannerTimer = null;
ED.banner = function (text, ms) {
  const b = ED.$('banner');
  b.textContent = text;
  b.classList.remove('hidden');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(function () { b.classList.add('hidden'); }, ms || 1100);
};
let toastTimer = null;
ED.toast = function (text, ms) {
  const t = ED.$('toast');
  t.textContent = text;
  t.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { t.classList.add('hidden'); }, ms || 2200);
};
ED.tooltip = function (html, x, y) {
  const t = ED.$('tooltip');
  if (!html) { t.classList.add('hidden'); return; }
  t.innerHTML = html;
  t.style.left = Math.min(980, x + 16) + 'px';
  t.style.top = Math.max(60, y - 10) + 'px';
  t.classList.remove('hidden');
};

/* Top bar: hp / gold / floor / deck / relics / potions. */
ED.renderTopBar = function (run, onPotion) {
  ED.$('stat-hp').textContent = '❤ ' + run.hp + '/' + run.maxHp;
  ED.$('stat-gold').textContent = '🪙 ' + run.gold;
  ED.$('stat-floor').textContent = '🗺 第 ' + Math.max(1, run.floor) + ' 层';
  ED.$('stat-deck').textContent = '🂠 牌组 ' + run.deck.length;
  const relics = ED.$('relics');
  relics.innerHTML = '';
  run.relics.forEach(function (id) {
    const r = ED.RELICS[id];
    const e = ED.el('div', 'relic', r.glyph);
    e.addEventListener('mouseenter', function (ev) {
      ED.tooltip('<b>' + r.name + '</b><br>' + r.desc, ev.clientX, ev.clientY);
    });
    e.addEventListener('mouseleave', function () { ED.tooltip(null); });
    relics.appendChild(e);
  });
  const potions = ED.$('potions');
  potions.innerHTML = '';
  for (let i = 0; i < 3; i++) {
    const id = run.potions[i];
    if (id) {
      const p = ED.POTIONS[id];
      const e = ED.el('div', 'potion', p.glyph);
      e.addEventListener('mouseenter', function (ev) {
        ED.tooltip('<b>' + p.name + '</b><br>' + p.desc + '<br>（战斗中点击使用）',
          ev.clientX, ev.clientY);
      });
      e.addEventListener('mouseleave', function () { ED.tooltip(null); });
      e.addEventListener('click', function () { if (onPotion) onPotion(i); });
      potions.appendChild(e);
    } else {
      potions.appendChild(ED.el('div', 'potion empty', '·'));
    }
  }
};

/* Map screen: SVG edges + node buttons. */
ED.renderMap = function (run, onEnter) {
  const screen = ED.$('screen');
  screen.innerHTML = '';
  ED.$('handzone').classList.add('hidden');
  const pad = ED.el('div', 'screen-pad');
  const reachable = ED.reachableNodes(run);
  const title = ED.el('div', 'map-title',
    '<h2>🗺️ 余烬之塔</h2><p>' +
    (run.currentNodeId === null
      ? '选择一个入口开始攀登 —— 每条路都通向塔顶的余烬龙王'
      : '选择下一个房间继续攀登') + '</p>');
  pad.appendChild(title);

  const wrap = ED.el('div');
  wrap.id = 'map-wrap';
  let svg = '<svg id="map-svg" width="1080" height="498">';
  run.map.nodes.forEach(function (node) {
    node.next.forEach(function (nextId) {
      const t = ED.mapNode(run.map, nextId);
      const active = node.id === run.currentNodeId &&
                     reachable.indexOf(nextId) >= 0;
      svg += '<line x1="' + node.x + '" y1="' + node.y + '" x2="' + t.x +
        '" y2="' + t.y + '" stroke="' + (active ? '#7CFC9B' : '#6b5636') +
        '" stroke-width="' + (active ? 4 : 2.5) + '" stroke-dasharray="' +
        (active ? '0' : '7 6') + '" opacity="' + (node.done ? 0.35 : 0.9) + '"/>';
    });
  });
  svg += '</svg>';
  wrap.innerHTML = svg;

  run.map.nodes.forEach(function (node) {
    const info = ED.NODE_TYPES[node.type];
    let cls = 'map-node' + (node.type === 'boss' ? ' boss' : '');
    if (node.done) cls += ' done';
    if (node.id === run.currentNodeId) cls += ' current';
    const canEnter = reachable.indexOf(node.id) >= 0 && !node.done;
    if (canEnter) cls += ' reachable';
    const e = ED.el('div', cls,
      info.glyph + '<span class="node-label">' + info.label + '</span>');
    e.style.left = node.x + 'px';
    e.style.top = node.y + 'px';
    if (canEnter) {
      e.addEventListener('click', function () { onEnter(node); });
    }
    wrap.appendChild(e);
  });
  pad.appendChild(wrap);

  const legend = ED.el('div', 'map-legend',
    '<span>⚔️ <b>战斗</b> 赢牌与金币</span><span>💀 <b>精英</b> 掉遗物</span>' +
    '<span>🔥 <b>篝火</b> 回复/升级</span><span>🛒 <b>商店</b> 买牌删牌</span>' +
    '<span>❓ <b>事件</b> 未知际遇</span><span>🐲 <b>首领</b> 终结一局</span>');
  pad.appendChild(legend);
  screen.appendChild(pad);
};

/* Generic centered panel with choices (rest / shop / event / treasure). */
ED.renderPanel = function (opts) {
  const screen = ED.$('screen');
  screen.innerHTML = '';
  ED.$('handzone').classList.add('hidden');
  const pad = ED.el('div', 'screen-pad');
  const panel = ED.el('div', 'panel');
  panel.innerHTML = '<div class="end-emoji">' + opts.glyph + '</div>' +
    '<h2>' + opts.title + '</h2><div class="sub">' + opts.sub + '</div>';
  if (opts.extraHtml) {
    const extra = ED.el('div', '', opts.extraHtml);
    panel.appendChild(extra);
  }
  if (opts.choices && opts.choices.length) {
    const row = ED.el('div', 'choice-row');
    opts.choices.forEach(function (c) {
      const e = ED.el('div', 'choice' + (c.disabled ? ' disabled' : ''),
        '<div class="big">' + c.glyph + '</div><h3>' + c.title + '</h3><p>' +
        c.desc + '</p>' + (c.price ? '<div class="price">' + c.price + '</div>' : ''));
      if (!c.disabled) e.addEventListener('click', c.onClick);
      row.appendChild(e);
    });
    panel.appendChild(row);
  }
  if (opts.onSkip) {
    const skip = ED.el('button', 'skip-btn', opts.skipLabel || '离开');
    skip.addEventListener('click', opts.onSkip);
    panel.appendChild(skip);
  }
  pad.appendChild(panel);
  screen.appendChild(pad);
  return panel;
};
