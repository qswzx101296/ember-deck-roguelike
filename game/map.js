/* Ember Deck — branching room map generation.
 * 8 rows (floors 1..8) + boss row. Each node links to 1-2 nodes above.
 * A run ends at the boss: win and the climb is complete, die anywhere
 * and the run is over. */
'use strict';
window.ED = window.ED || {};

ED.NODE_TYPES = {
  battle: { glyph:'⚔️', label:'战斗' },
  elite:  { glyph:'💀', label:'精英' },
  rest:   { glyph:'🔥', label:'篝火' },
  shop:   { glyph:'🛒', label:'商店' },
  event:  { glyph:'❓', label:'事件' },
  treasure:{ glyph:'🎁', label:'宝箱' },
  boss:   { glyph:'🐲', label:'首领' }
};

ED.generateMap = function (rng) {
  const rows = 8;
  const nodes = [];           /* flat list */
  const byRow = [];
  let id = 0;
  for (let r = 0; r < rows; r++) {
    const cols = r === 0 ? 3 : ED.rint(rng, 3, 4);
    const row = [];
    for (let c = 0; c < cols; c++) {
      const node = {
        id: id++, row: r, col: c, cols: cols,
        x: 0, y: 0, type: 'battle', next: [], prev: [],
        done: false
      };
      /* horizontal spread with jitter, kept inside the 1080px wrap */
      const span = 740;
      node.x = 170 + (cols === 1 ? span / 2 : (span * c) / (cols - 1)) +
               (rng() - 0.5) * 56;
      node.y = 472 - r * 54 + (rng() - 0.5) * 8;
      nodes.push(node); row.push(node);
    }
    byRow.push(row);
  }
  /* boss node on top */
  const boss = { id: id++, row: rows, col: 0, cols: 1, x: 540, y: 34,
                 type: 'boss', next: [], prev: [], done: false };
  nodes.push(boss); byRow.push([boss]);

  /* edges: each node connects upward to nearest 1-2 nodes */
  for (let r = 0; r < rows; r++) {
    const cur = byRow[r], above = byRow[r + 1];
    cur.forEach(function (node) {
      const sorted = above.slice().sort(function (a, b) {
        return Math.abs(a.x - node.x) - Math.abs(b.x - node.x);
      });
      const count = above.length === 1 ? 1 : (rng() < 0.45 ? 2 : 1);
      for (let i = 0; i < Math.min(count, sorted.length); i++) {
        if (node.next.indexOf(sorted[i].id) < 0) {
          node.next.push(sorted[i].id);
          sorted[i].prev.push(node.id);
        }
      }
    });
    /* make sure every node above is reachable from somewhere */
    above.forEach(function (target) {
      if (target.prev.length === 0) {
        const sorted = cur.slice().sort(function (a, b) {
          return Math.abs(a.x - target.x) - Math.abs(b.x - target.x);
        });
        sorted[0].next.push(target.id);
        target.prev.push(sorted[0].id);
      }
    });
  }

  /* assign room types with gentle pacing rules */
  byRow.forEach(function (row, r) {
    row.forEach(function (node) {
      if (r === 0) { node.type = 'battle'; return; }
      if (r === rows) { node.type = 'boss'; return; }
      if (r === rows - 1) { node.type = rng() < 0.7 ? 'rest' : 'shop'; return; }
      const roll = rng();
      if (r >= 2 && roll < 0.14) node.type = 'elite';
      else if (roll < 0.30) node.type = 'event';
      else if (roll < 0.42) node.type = 'rest';
      else if (roll < 0.54) node.type = 'shop';
      else if (roll < 0.60) node.type = 'treasure';
      else node.type = 'battle';
    });
  });
  /* guarantee at least one elite and one shop on the climb */
  const mid = nodes.filter(function (n) { return n.row >= 3 && n.row <= 5; });
  if (!nodes.some(function (n) { return n.type === 'elite'; }) && mid.length) {
    ED.pick(rng, mid).type = 'elite';
  }
  if (!nodes.some(function (n) { return n.type === 'shop'; }) && mid.length) {
    ED.pick(rng, mid).type = 'shop';
  }
  return { nodes: nodes, byRow: byRow, rows: rows, bossId: boss.id };
};

ED.mapNode = function (map, id) {
  for (let i = 0; i < map.nodes.length; i++) {
    if (map.nodes[i].id === id) return map.nodes[i];
  }
  return null;
};
/* Nodes the player may enter next: row 0 at start, else current.next */
ED.reachableNodes = function (run) {
  if (run.currentNodeId === null || run.currentNodeId === undefined) {
    return run.map.byRow[0].map(function (n) { return n.id; });
  }
  const cur = ED.mapNode(run.map, run.currentNodeId);
  return cur ? cur.next.slice() : [];
};
