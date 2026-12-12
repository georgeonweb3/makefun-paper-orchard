// tests.mjs — headless proof for Paper Orchard. The bot plays the real
// rules (bot.js) through full runs; unit checks pin the graft-chain /
// Sap-banking arithmetic; a random-input fuzz hunts soft-locks and
// invariant breaks. Run: node tests.mjs

import { CARDS, DRAFT_POOL, SUITS, starterDeck } from "./game/src/cards.js";
import { ENEMIES } from "./game/src/enemies.js";
import { RELICS } from "./game/src/relics.js";
import { FLOORS, generateMap, reachableBoss } from "./game/src/mapgen.js";
import { Rng } from "./game/src/rng.js";
import {
  chainBonus, convertSap, endTurn, incomingDamage, playCard, sapCost, startCombat,
} from "./game/src/combat.js";
import { availableNodes, enterNode, newRun, resolveCombat } from "./game/src/run.js";
import { botPlayRun, botStep } from "./game/src/bot.js";

let passed = 0;
let failed = 0;
function check(name, condition, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`ok   ${name}${detail ? ` — ${detail}` : ""}`);
  } else {
    failed += 1;
    console.log(`FAIL ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

// ---- Content counts (the adversary numbers, verified not asserted) ----
check("45-card pool across 3 suits", CARDS.length === 45
  && ["root", "bloom", "thorn"].every((s) => CARDS.filter((c) => c.suit === s).length === 15));
check("draft pool excludes starters", DRAFT_POOL.length === 42);
check("18 enemy types (13 normal, 3 elite, 2 boss)",
  ENEMIES.length === 18
  && ENEMIES.filter((e) => e.tier === "normal").length === 13
  && ENEMIES.filter((e) => e.tier === "elite").length === 3
  && ENEMIES.filter((e) => e.tier === "boss").length === 2);
check("16 relics, all with hooks", RELICS.length === 16 && RELICS.every((r) => r.hook && r.text));
check("starter deck is 10 cards, every suit present", starterDeck().length === 10
  && new Set(starterDeck().map((c) => CARDS.find((d) => d.id === c.id).suit)).size === 3);
check("every card upgradeable and described", CARDS.every((c) => c.upFx && c.flavor && SUITS[c.suit]));

// ---- Map structure ----
{
  let allReachable = true;
  let bossOk = true;
  let restOk = true;
  for (let i = 0; i < 200; i += 1) {
    const map = generateMap(new Rng(`map-${i}`));
    if (reachableBoss(map).size !== map.nodes.length) allReachable = false;
    if (map.rows[FLOORS - 1][0].type !== "boss") bossOk = false;
    if (!map.rows[FLOORS - 2].every((n) => n.type === "rest")) restOk = false;
  }
  check("200 maps: every node reachable, no orphan terraces", allReachable);
  check("floor 15 is always the boss, floor 14 always rest", bossOk && restOk);
}

// ---- Graft chain + Sap banking arithmetic ----
{
  const run = newRun("chain-test", "flame");
  enterNode(run, availableNodes(run)[0].id);
  const c = run.combat;
  // Force a known hand: three thorn cuts and a root guard.
  c.hand = [
    { id: "pruning-cut", upgraded: false },
    { id: "pruning-cut", upgraded: false },
    { id: "pruning-cut", upgraded: false },
    { id: "bark-guard", upgraded: false },
  ];
  c.energy = 9;
  const enemy = c.enemies[0];
  enemy.hp = enemy.maxHp = 500;
  enemy.block = 0;
  check("chain bonus starts at 0", chainBonus(run, "thorn") === 0);
  playCard(run, 0, 0); // 7
  check("second same-suit card grafts +2", chainBonus(run, "thorn") === 2);
  const hpAfterFirst = enemy.hp;
  playCard(run, 0, 0); // 7 + 2 graft
  check("grafted cut deals 9", hpAfterFirst - enemy.hp === 9, `dealt ${hpAfterFirst - enemy.hp}`);
  playCard(run, 0, 0); // 7 + 4 graft
  check("third link grafts +4 (chain x3)", c.chainCount === 3);
  const sapBefore = c.sap;
  endTurn(run);
  check("ending turn banks 1 Sap per link (2)", c.sap === sapBefore + 2, `sap ${sapBefore} -> ${c.sap}`);
  c.sap = sapCost(run);
  const energyBefore = c.energy;
  check("Sap converts to +1 Energy", convertSap(run) && c.energy === energyBefore + 1 && c.sap === 0);
}

// ---- Intents are telegraphed and honest ----
{
  const run = newRun("intent-test", "flame");
  startCombat(run, "elite");
  const c = run.combat;
  check("every enemy shows an intent", c.enemies.every((e) => e.intent && e.intent.kind));
  const incoming = incomingDamage(c);
  const hpBefore = run.hp;
  c.hand = [];
  c.playerBlock = 0;
  endTurn(run);
  check("telegraphed damage is the damage taken (block 0)",
    hpBefore - run.hp === incoming || run.hp === 0,
    `telegraphed ${incoming}, took ${hpBefore - run.hp}`);
}

// ---- Determinism: same seed, same run ----
{
  const a = botPlayRun(newRun("determinism-42", "flame"));
  const b = botPlayRun(newRun("determinism-42", "flame"));
  check("same seed replays identically",
    JSON.stringify(a) === JSON.stringify(b), JSON.stringify(a));
  const other = botPlayRun(newRun("determinism-43", "flame"));
  check("different seed, different run", JSON.stringify(a) !== JSON.stringify(other)
    || a.score !== other.score);
}

// ---- Balance sims: 1,000 seeds per difficulty, zero soft-locks ----
const simResults = {};
for (const difficulty of ["spark", "flame", "inferno"]) {
  let wins = 0;
  let finished = 0;
  let floors = 0;
  let deckTotal = 0;
  const N = 1000;
  for (let i = 0; i < N; i += 1) {
    const run = newRun(`sim-${i}`, difficulty);
    const outcome = botPlayRun(run);
    if (outcome.won) wins += 1;
    if (outcome.finished) finished += 1;
    floors += outcome.floor;
    deckTotal += outcome.deckSize;
  }
  simResults[difficulty] = { wins, finished, avgFloor: floors / N, avgDeck: deckTotal / N };
  console.log(`sim ${difficulty}: ${wins}/${N} bot wins (${(wins / N * 100).toFixed(1)}%), `
    + `avg terrace ${(floors / N).toFixed(1)}, avg deck ${(deckTotal / N).toFixed(1)}`);
  check(`${difficulty}: 1,000 seeded runs, zero soft-locks`, finished === N);
}
check("Spark is winnable but not free (55-92% bot wins)",
  simResults.spark.wins >= 550 && simResults.spark.wins <= 920, `${simResults.spark.wins}/1000`);
check("Flame is a real fight (30-70% bot wins)",
  simResults.flame.wins >= 300 && simResults.flame.wins <= 700, `${simResults.flame.wins}/1000`);
check("Inferno is hard but possible (5-45% bot wins)",
  simResults.inferno.wins >= 50 && simResults.inferno.wins <= 450, `${simResults.inferno.wins}/1000`);
check("difficulty ordering holds", simResults.spark.wins > simResults.flame.wins
  && simResults.flame.wins > simResults.inferno.wins);

// ---- Fuzz: random legal-ish inputs never break invariants ----
{
  const rng = new Rng("fuzz");
  let violations = 0;
  let actions = 0;
  for (let trial = 0; trial < 60; trial += 1) {
    const run = newRun(`fuzz-${trial}`, ["spark", "flame", "inferno"][trial % 3]);
    let guard = 0;
    while (run.screen !== "victory" && run.screen !== "defeat" && guard < 3000) {
      guard += 1;
      actions += 1;
      if (run.screen === "combat" && rng.chance(0.75)) {
        const c = run.combat;
        const pileTotal = c.hand.length + c.drawPile.length + c.discard.length + c.exhaust.length;
        if (pileTotal !== run.deck.length) violations += 1;
        if (c.energy < 0 || c.sap < 0 || run.hp < 0 || run.hp > run.maxHp) violations += 1;
        if (c.hand.length && rng.chance(0.8)) {
          playCard(run, rng.int(0, c.hand.length - 1), 0);
        } else if (rng.chance(0.3)) {
          convertSap(run);
        } else {
          endTurn(run);
        }
        if (run.combat?.over) resolveCombat(run);
      } else if (!botStep(run)) {
        break;
      }
      if (run.gold < 0 || run.deck.length < 5) violations += 1;
    }
    if (run.screen !== "victory" && run.screen !== "defeat") violations += 1;
  }
  check(`fuzz: ${actions} random actions, invariants hold, every run ends`,
    violations === 0, `${violations} violations`);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
