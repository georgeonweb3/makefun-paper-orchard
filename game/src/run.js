// run.js — run state machine: title -> map -> combat -> draft -> shop /
// rest / event -> ... -> victory | defeat. Owns gold, deck, relics,
// score and difficulty; combat.js owns the inside of a fight.

import { Rng } from "./rng.js";
import { CARD_BY_ID, draftChoices, starterDeck } from "./cards.js";
import { generateMap, FLOORS } from "./mapgen.js";
import { startCombat } from "./combat.js";
import { grantRelic, hasRelic, offerRelic } from "./relics.js";

export const DIFFICULTIES = {
  spark: { name: "Spark", hp: 82, hpMult: 0.86, dmgMult: 0.82, scoreMult: 1, blurb: "A gentle season. Learn the graft." },
  flame: { name: "Flame", hp: 78, hpMult: 0.92, dmgMult: 0.9, scoreMult: 1.5, blurb: "The orchard as it is. Blight included." },
  inferno: { name: "Inferno", hp: 74, hpMult: 1.0, dmgMult: 1.02, scoreMult: 2.2, blurb: "Drought, hornets, and the Mother awake." },
};

export const EVENTS = [
  {
    id: "wishing-well", title: "The Wishing Well",
    text: "Coins glint under black water. Something down there is counting them.",
    choices: [
      { label: "Fish out 45 gold", apply: (run) => { run.gold += 45; return "Cold coins, warm pocket. +45 gold."; } },
      { label: "Drop a card in (remove weakest)", apply: (run) => { removeWeakest(run); return "The well accepts your worst card."; } },
      { label: "Walk away", apply: () => "The counting stops. Probably." },
    ],
  },
  {
    id: "old-keeper", title: "The Old Keeper",
    text: "A keeper older than the terraces offers to graft one of your cards, free.",
    choices: [
      { label: "Upgrade a random card", apply: (run) => { upgradeRandom(run); return "New wood, old roots. A card is upgraded."; } },
      { label: "Share lunch (heal 12)", apply: (run) => { heal(run, 12); return "Bread, cheese, orchard gossip. +12 HP."; } },
    ],
  },
  {
    id: "bee-shrine", title: "Bee Shrine",
    text: "A shrine of wax and humming. The bees are listening.",
    choices: [
      { label: "Offer 30 gold for a tool", apply: (run) => {
        if (run.gold < 30) return "The bees inspect your empty purse and shrug.";
        run.gold -= 30;
        const id = offerRelic(run.rng, run);
        grantRelic(run, id);
        return id ? "The hive approves. A tool is yours." : "The hive has nothing left to give.";
      } },
      { label: "Hum along (heal 8)", apply: (run) => { heal(run, 8); return "You hum in B-flat. The bees approve. +8 HP."; } },
    ],
  },
  {
    id: "blight-pool", title: "Blight Pool",
    text: "Purple water. It reflects a version of you with better cards and worse skin.",
    choices: [
      { label: "Drink (lose 6 HP, upgrade 2 cards)", apply: (run) => {
        run.hp = Math.max(1, run.hp - 6);
        upgradeRandom(run); upgradeRandom(run);
        return "It tastes like pennies and power.";
      } },
      { label: "Bottle it (gain 35 gold)", apply: (run) => { run.gold += 35; return "Alchemists pay well for this. +35 gold."; } },
    ],
  },
];

export function heal(run, amount) {
  run.hp = Math.min(run.maxHp, run.hp + amount);
}

export function upgradeRandom(run) {
  const pool = run.deck.filter((c) => !c.upgraded);
  if (!pool.length) return false;
  run.rng.pick(pool).upgraded = true;
  return true;
}

export function removeWeakest(run) {
  if (run.deck.length <= 5) return false;
  let worst = 0;
  for (let i = 1; i < run.deck.length; i += 1) {
    const a = CARD_BY_ID.get(run.deck[i].id);
    const b = CARD_BY_ID.get(run.deck[worst].id);
    if ((a.fx.dmg || 0) + (a.fx.block || 0) < (b.fx.dmg || 0) + (b.fx.block || 0)) worst = i;
  }
  run.deck.splice(worst, 1);
  return true;
}

export function newRun(seed, difficulty = "flame") {
  const diff = DIFFICULTIES[difficulty] || DIFFICULTIES.flame;
  const rng = new Rng(`${seed}:${difficulty}`);
  const run = {
    seed: String(seed), difficulty, diff, rng,
    screen: "map",
    hp: diff.hp, maxHp: diff.hp, gold: 60,
    deck: starterDeck(), relics: [],
    map: generateMap(rng),
    nodeId: null, floor: 0,
    score: 0, kills: 0, turnsTotal: 0, fightsWon: 0,
    combat: null, draft: null, shop: null, event: null,
    log: [], lastReward: "",
  };
  return run;
}

export function availableNodes(run) {
  if (run.nodeId === null) return [run.map.rows[0][0]];
  const node = run.map.byId.get(run.nodeId);
  return node.next.map((id) => run.map.byId.get(id));
}

export function enterNode(run, nodeId) {
  const options = availableNodes(run);
  const node = options.find((n) => n.id === nodeId);
  if (!node) return false;
  node.visited = true;
  run.nodeId = node.id;
  run.floor = node.floor;
  run.score += 25;
  if (node.type === "battle" || node.type === "elite" || node.type === "boss") {
    startCombat(run, node.type);
    run.screen = "combat";
  } else if (node.type === "shop") {
    run.shop = makeShop(run);
    run.screen = "shop";
  } else if (node.type === "rest") {
    run.screen = "rest";
  } else if (node.type === "event") {
    run.event = run.rng.pick(EVENTS);
    run.screen = "event";
  }
  return true;
}

function makeShop(run) {
  const discount = hasRelic(run, "market-scale") ? 0.75 : 1;
  const cards = draftChoices(run.rng, 4, 6).map((card) => ({
    card,
    price: Math.round((CARD_BY_ID.get(card.id).rarity === "rare" ? 150 : CARD_BY_ID.get(card.id).rarity === "uncommon" ? 95 : 55) * discount),
    sold: false,
  }));
  const relicId = offerRelic(run.rng, run);
  return {
    cards,
    relic: relicId ? { id: relicId, price: Math.round(160 * discount), sold: false } : null,
    removePrice: Math.round(75 * discount),
    removed: false,
  };
}

export function buyShopCard(run, index) {
  const item = run.shop?.cards[index];
  if (!item || item.sold || run.gold < item.price) return false;
  run.gold -= item.price;
  item.sold = true;
  run.deck.push({ ...item.card });
  return true;
}

export function buyShopRelic(run) {
  const item = run.shop?.relic;
  if (!item || item.sold || run.gold < item.price) return false;
  run.gold -= item.price;
  item.sold = true;
  grantRelic(run, item.id);
  return true;
}

export function buyCardRemoval(run) {
  if (!run.shop || run.shop.removed || run.gold < run.shop.removePrice) return false;
  if (!removeWeakest(run)) return false;
  run.gold -= run.shop.removePrice;
  run.shop.removed = true;
  return true;
}

export function resolveCombat(run) {
  // Called when combat.over flips; routes to draft / victory / defeat.
  const c = run.combat;
  if (!c || !c.over) return false;
  if (!c.won) {
    run.screen = "defeat";
    finalizeScore(run);
    return true;
  }
  run.fightsWon += 1;
  const baseGold = c.nodeType === "boss" ? 200 : c.nodeType === "elite" ? 90 : run.rng.int(18, 34);
  const gold = Math.round(baseGold * (hasRelic(run, "paper-map") ? 1.3 : 1));
  run.gold += gold;
  heal(run, 4); // orchard snack after every won fight
  run.lastReward = `+${gold} gold · +4 HP`;
  if (c.nodeType === "elite") {
    const id = offerRelic(run.rng, run);
    if (id) {
      grantRelic(run, id);
      run.lastReward += " · a keeper's tool";
    }
  }
  run.combat = null;
  if (run.floor >= FLOORS) {
    run.screen = "victory";
    run.score += 1000;
    finalizeScore(run);
    return true;
  }
  const count = hasRelic(run, "seed-pouch") ? 4 : 3;
  run.draft = draftChoices(run.rng, count, c.nodeType === "elite" ? 14 : 0);
  run.screen = "draft";
  return true;
}

export function pickDraft(run, index) {
  if (run.screen !== "draft") return false;
  if (index >= 0 && run.draft[index]) run.deck.push({ ...run.draft[index] });
  else run.gold += 12; // skipping pays a little: thin decks are a choice
  run.draft = null;
  run.screen = "map";
  return true;
}

export function restChoice(run, choice) {
  if (run.screen !== "rest") return false;
  if (choice === "heal") {
    heal(run, Math.round(run.maxHp * (hasRelic(run, "root-cellar") ? 0.5 : 0.3)));
  } else if (choice === "upgrade") {
    if (!upgradeRandom(run)) heal(run, 10);
  } else if (choice === "thin") {
    removeWeakest(run);
  }
  run.screen = "map";
  return true;
}

export function eventChoice(run, index) {
  if (run.screen !== "event" || !run.event) return false;
  const choice = run.event.choices[index];
  if (!choice) return false;
  run.lastReward = choice.apply(run);
  run.event = null;
  run.screen = "map";
  return true;
}

export function leaveShop(run) {
  if (run.screen !== "shop") return false;
  run.shop = null;
  run.screen = "map";
  return true;
}

function finalizeScore(run) {
  run.score = Math.round((run.score + run.floor * 60 + run.kills * 10 + Math.max(0, run.hp) * 2) * run.diff.scoreMult);
}
