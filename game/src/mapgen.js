// mapgen.js — the 15-terrace branching map. Floor 1 is a battle, floor 14
// is always a rest (one breath before the boss), floor 15 is the boss.
// Every node links forward to 1-3 nodes on the next terrace, and every
// node is reachable from the start — the tests prove both.

export const FLOORS = 15;

export const NODE_META = {
  battle: { glyph: "⚔", name: "Battle", color: "#b5541e" },
  elite: { glyph: "♜", name: "Elite", color: "#6e1f3c" },
  rest: { glyph: "⌂", name: "Rest Site", color: "#2e7d46" },
  shop: { glyph: "⚖", name: "Market Stall", color: "#93763c" },
  event: { glyph: "?", name: "Strange Grove", color: "#4a7fa5" },
  boss: { glyph: "♔", name: "The Blight", color: "#3a1030" },
};

function nodeTypeFor(rng, floor) {
  if (floor === 1) return "battle";
  if (floor === FLOORS) return "boss";
  if (floor === FLOORS - 1) return "rest";
  if (floor === 8) return rng.weighted([["rest", 40], ["shop", 30], ["event", 30]]);
  return rng.weighted([
    ["battle", 52],
    ["elite", floor >= 4 ? 13 : 0],
    ["rest", 12],
    ["shop", 10],
    ["event", 13],
  ]);
}

export function generateMap(rng) {
  const rows = [];
  let id = 0;
  for (let floor = 1; floor <= FLOORS; floor += 1) {
    const width = floor === 1 || floor === FLOORS ? 1 : rng.int(2, 4);
    const row = [];
    for (let col = 0; col < width; col += 1) {
      row.push({
        id: id++,
        floor,
        col,
        width,
        type: floor === 1 ? "battle" : nodeTypeFor(rng, floor),
        next: [],
        visited: false,
      });
    }
    // Floor 14 rest is guaranteed by nodeTypeFor; make the whole row rest
    // so the pre-boss breath cannot be routed around by accident.
    if (floor === FLOORS - 1) for (const n of row) n.type = "rest";
    rows.push(row);
  }
  // Link each node to the nearest 1-3 nodes above; then repair any node
  // above that nobody points at, so the whole map stays reachable.
  for (let f = 0; f < FLOORS - 1; f += 1) {
    const here = rows[f];
    const above = rows[f + 1];
    for (const node of here) {
      const x = here.length === 1 ? 0.5 : node.col / (here.length - 1);
      const sorted = above
        .map((n) => ({ n, d: Math.abs((above.length === 1 ? 0.5 : n.col / (above.length - 1)) - x) }))
        .sort((a, b) => a.d - b.d);
      const links = 1 + (rng.chance(0.55) && sorted.length > 1 ? 1 : 0) + (rng.chance(0.2) && sorted.length > 2 ? 1 : 0);
      node.next = sorted.slice(0, links).map(({ n }) => n.id);
    }
    for (const target of above) {
      if (!here.some((n) => n.next.includes(target.id))) {
        const donor = rng.pick(here);
        donor.next.push(target.id);
      }
    }
    for (const node of here) node.next = [...new Set(node.next)].sort((a, b) => a - b);
  }
  const nodes = rows.flat();
  return { rows, nodes, byId: new Map(nodes.map((n) => [n.id, n])) };
}

export function reachableBoss(map) {
  // BFS from floor 1; used by tests and the map screen's path hint.
  const seen = new Set([map.rows[0][0].id]);
  const queue = [map.rows[0][0].id];
  while (queue.length) {
    const node = map.byId.get(queue.shift());
    for (const nextId of node.next) {
      if (!seen.has(nextId)) {
        seen.add(nextId);
        queue.push(nextId);
      }
    }
  }
  return seen;
}
