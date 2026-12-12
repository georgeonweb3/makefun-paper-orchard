// bot.js — autopilot that plays the real rules through every screen.
// Used by tests.mjs for balance sims (>=1,000 seeds per difficulty) and
// by shots.js to stage honest mid-run screenshots. It is deliberately
// decent, not perfect: it sequences graft chains, banks Sap, blocks
// telegraphed damage, drafts for suit density, and routes the map by HP.

import { CARD_BY_ID, cardFx, cardValue } from "./cards.js";
import { aliveEnemies, canPlay, convertSap, endTurn, incomingDamage, playCard, sapCost } from "./combat.js";
import {
  availableNodes, buyCardRemoval, buyShopCard, buyShopRelic, enterNode,
  eventChoice, leaveShop, pickDraft, resolveCombat, restChoice,
} from "./run.js";

function suitCounts(run) {
  const counts = {};
  for (const card of run.deck) {
    const suit = CARD_BY_ID.get(card.id).suit;
    counts[suit] = (counts[suit] || 0) + 1;
  }
  return counts;
}

function weakestEnemyIndex(combat) {
  const alive = aliveEnemies(combat);
  let best = 0;
  for (let i = 1; i < alive.length; i += 1) if (alive[i].hp < alive[best].hp) best = i;
  return best;
}

function playCombatTurn(run) {
  const c = run.combat;
  let guard = 0;
  while (!c.over && guard < 40) {
    guard += 1;
    const playable = c.hand
      .map((card, index) => ({ card, index, def: CARD_BY_ID.get(card.id), fx: cardFx(card) }))
      .filter(({ index }) => canPlay(run, index));
    if (!playable.length) {
      if (c.sap >= sapCost(run) && c.hand.length && convertSap(run)) continue;
      break;
    }
    const incoming = incomingDamage(c);
    const needBlock = incoming > c.playerBlock + 2 && run.hp < incoming + 14;
    // Score each play: lethal first, block when threatened, chain synergy,
    // draw/energy early so the hand refills inside the same turn.
    let best = null;
    for (const p of playable) {
      let score = cardValue(p.card, suitCounts(run));
      if (p.def.suit === c.chainSuit) score += 3 + c.chainCount * 2;
      if (p.fx.block && needBlock) score += 9;
      if (p.fx.block && !needBlock && incoming === 0) score -= 4;
      if ((p.fx.draw || p.fx.energy) && c.turn > 0) score += 2;
      if (p.fx.heal && run.hp > run.maxHp * 0.75) score -= 6;
      const target = aliveEnemies(c)[weakestEnemyIndex(c)];
      if (p.fx.dmg && target && p.fx.dmg * (p.fx.hits || 1) >= target.hp + target.block) score += 12;
      if (!best || score > best.score) best = { ...p, score };
    }
    // Hold pure block when nothing is incoming and chain would break.
    if (best.fx.block && !best.fx.dmg && incoming === 0 && c.chainCount >= 2 && playable.length > 1) {
      const alt = playable.find((p) => p.index !== best.index && p.def.suit === c.chainSuit);
      if (alt) best = alt;
    }
    if (!playCard(run, best.index, weakestEnemyIndex(c))) break;
  }
  if (!c.over) endTurn(run);
}

export function botStep(run) {
  // One decision on whatever screen the run is on. Returns false when the
  // run is finished (victory/defeat) so callers can detect soft-locks.
  switch (run.screen) {
    case "map": {
      const options = availableNodes(run);
      if (!options.length) return false;
      const hpFrac = run.hp / run.maxHp;
      const rank = (node) => {
        if (node.type === "boss") return 100;
        if (node.type === "rest") return hpFrac < 0.55 ? 90 : 30;
        if (node.type === "elite") return hpFrac > 0.7 && run.floor >= 5 ? 70 : 5;
        if (node.type === "shop") return run.gold >= 90 ? 65 : 35;
        if (node.type === "event") return 55;
        return 50;
      };
      const node = options.slice().sort((a, b) => rank(b) - rank(a))[0];
      return enterNode(run, node.id);
    }
    case "combat": {
      playCombatTurn(run);
      if (run.combat?.over) resolveCombat(run);
      return true;
    }
    case "draft": {
      const counts = suitCounts(run);
      let best = -1;
      let bestValue = 4.2; // skip (and take 12 gold) below this bar
      run.draft.forEach((card, i) => {
        const v = cardValue(card, counts);
        if (v > bestValue) { bestValue = v; best = i; }
      });
      return pickDraft(run, best);
    }
    case "shop": {
      if (run.shop.relic && !run.shop.relic.sold && run.gold >= run.shop.relic.price + 40) buyShopRelic(run);
      const counts = suitCounts(run);
      const sorted = run.shop.cards
        .map((item, i) => ({ item, i, v: cardValue(item.card, counts) }))
        .sort((a, b) => b.v - a.v);
      for (const { item, i, v } of sorted) {
        if (!item.sold && v > 6 && run.gold >= item.price) buyShopCard(run, i);
      }
      if (run.deck.length >= 14 && run.gold >= run.shop.removePrice + 60) buyCardRemoval(run);
      return leaveShop(run);
    }
    case "rest":
      return restChoice(run, run.hp < run.maxHp * 0.62 ? "heal" : "upgrade");
    case "event": {
      // Prefer the first choice unless it costs HP we cannot spare.
      const idx = run.hp < run.maxHp * 0.35 && run.event.choices.length > 1 ? run.event.choices.length - 1 : 0;
      return eventChoice(run, idx);
    }
    default:
      return false;
  }
}

export function botPlayRun(run, maxSteps = 4000) {
  let steps = 0;
  while (run.screen !== "victory" && run.screen !== "defeat" && steps < maxSteps) {
    if (!botStep(run)) break;
    steps += 1;
  }
  return {
    finished: run.screen === "victory" || run.screen === "defeat",
    won: run.screen === "victory",
    steps,
    floor: run.floor,
    hp: run.hp,
    deckSize: run.deck.length,
    relics: run.relics.length,
    score: run.score,
  };
}
