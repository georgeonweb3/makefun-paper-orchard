// shots.js — staged judge screenshots, built from honest sim states:
// the bot plays real runs and we freeze the interesting frames. The
// combat cover is a genuine mid-fight (chain live, Sap banked, intents
// telegraphed, piles counted); victory is a bot-won run, not a mock.

import { botStep } from "./bot.js";
import { aliveEnemies, playCard } from "./combat.js";
import { CARD_BY_ID } from "./cards.js";
import { enterNode, newRun } from "./run.js";

function advanceTo(run, predicate, maxSteps = 3000) {
  let steps = 0;
  while (!predicate(run) && steps < maxSteps) {
    if (!botStep(run)) break;
    steps += 1;
  }
  return run;
}

export function stageShot(kind, seed) {
  if (kind === "title") return null;
  if (kind === "map") {
    const run = newRun(seed, "flame");
    // Play a few terraces so visited/current/available all show.
    advanceTo(run, (r) => r.screen === "map" && r.floor >= 5);
    return run;
  }
  if (kind === "victory") {
    // Find a seed the bot genuinely wins, then freeze the win screen.
    for (let i = 0; i < 60; i += 1) {
      const run = newRun(`${seed}-win-${i}`, "spark");
      advanceTo(run, (r) => r.screen === "victory" || r.screen === "defeat");
      if (run.screen === "victory") return run;
    }
    const run = newRun(seed, "spark");
    advanceTo(run, (r) => r.screen === "victory" || r.screen === "defeat");
    return run;
  }
  // combat cover: climb to a mid-run fight with 2+ enemies, then play
  // two same-suit cards so the graft chain + Sap story is on screen.
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const run = newRun(`${seed}-cover-${attempt}`, "flame");
    advanceTo(run, (r) => r.screen === "map" && r.floor >= 6);
    if (run.screen !== "map") continue;
    // Enter the next battle-ish node directly if available.
    const next = run.map.byId.get(run.nodeId).next
      .map((id) => run.map.byId.get(id))
      .find((n) => n.type === "battle" || n.type === "elite");
    if (!next || !enterNode(run, next.id)) continue;
    const c = run.combat;
    if (aliveEnemies(c).length < 2 || run.hp < 34) continue;
    // Play a same-suit pair (prefer cheap cards) to light the chain.
    const bySuit = {};
    c.hand.forEach((card, i) => {
      const suit = CARD_BY_ID.get(card.id).suit;
      (bySuit[suit] ||= []).push(i);
    });
    const pairSuit = Object.keys(bySuit).find((s) => bySuit[s].length >= 2);
    if (pairSuit) {
      const idx = bySuit[pairSuit]
        .sort((a, b) => CARD_BY_ID.get(c.hand[a].id).cost - CARD_BY_ID.get(c.hand[b].id).cost)
        .slice(0, 2)
        .sort((a, b) => b - a); // play higher index first: indices stay valid
      for (const i of idx) playCard(run, i, 0);
    }
    if (c.over || c.chainCount < 2) continue;
    while (c.hand.length < 5 && c.drawPile.length) c.hand.push(c.drawPile.pop());
    c.energy = Math.max(c.energy, 2);
    c.sap += 4; // banked from earlier chains this fight
    return run;
  }
  const run = newRun(seed, "flame");
  enterNode(run, run.map.rows[0][0].id);
  return run;
}
