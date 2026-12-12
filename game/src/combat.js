// combat.js — the turn engine. Pure rules, no DOM: hand, energy, draw /
// discard / exhaust piles (all counted on the HUD), enemy intents,
// statuses, and the hook mechanic — Graft chains + Sap banking:
//   * Play cards of one suit in a row: each chained card gains +2
//     damage/block per link (Grafting Wax: +3).
//   * End the turn with a live chain: bank 1 Sap per link.
//   * Spend 3 Sap (Keeper's Lantern: 2) for +1 Energy, any time.
// "Graft it or bank it" is the decision every single turn.

import { CARD_BY_ID, cardFx } from "./cards.js";
import { ENEMY_BY_ID, encounterFor, intentDamage } from "./enemies.js";
import { hasRelic } from "./relics.js";

export const SAP_PER_ENERGY = 3;

function blankStatus() {
  return { blight: 0, drench: 0, cracked: 0, wilt: 0, exposed: 0 };
}

export function startCombat(run, nodeType) {
  const rng = run.rng;
  const ids = encounterFor(rng, run.floor, nodeType);
  const enemies = ids.map((id) => {
    const def = ENEMY_BY_ID.get(id);
    const hp = Math.round(rng.int(def.hp[0], def.hp[1]) * run.diff.hpMult * (1 + (run.floor - 1) * 0.02));
    return {
      defId: id, name: def.name, glyph: def.glyph, color: def.color, tier: def.tier,
      hp, maxHp: hp, block: 0, vigor: 0, status: blankStatus(),
      moveIdx: rng.int(0, def.moves.length - 1), intent: null,
    };
  });
  const combat = {
    nodeType, enemies,
    hand: [], drawPile: rng.shuffle(run.deck.map((c) => ({ ...c }))),
    discard: [], exhaust: [],
    energy: 3, maxEnergy: 3, turn: 0,
    chainSuit: null, chainCount: 0,
    sap: hasRelic(run, "sap-flask") ? 3 : 0,
    playerBlock: hasRelic(run, "rain-barrel") ? 8 : 0,
    playerVigor: hasRelic(run, "brass-shears") ? 1 : 0,
    playerStatus: blankStatus(),
    events: [], over: false, won: false, dmgMult: run.diff.dmgMult,
  };
  if (hasRelic(run, "bee-smoker")) for (const e of enemies) e.status.wilt += 1;
  run.combat = combat;
  for (const e of enemies) rollIntent(run, e);
  startTurn(run, true);
  log(run, `${enemies.map((e) => e.name).join(" + ")} blocks terrace ${run.floor}.`);
  return combat;
}

function log(run, text, kind = "info") {
  run.combat.events.push({ text, kind });
  if (run.combat.events.length > 30) run.combat.events.shift();
  run.log.push(text);
  if (run.log.length > 60) run.log.shift();
}

function rollIntent(run, enemy) {
  const def = ENEMY_BY_ID.get(enemy.defId);
  enemy.intent = def.moves[enemy.moveIdx % def.moves.length];
  enemy.moveIdx += 1;
}

export function aliveEnemies(combat) {
  return combat.enemies.filter((e) => e.hp > 0);
}

export function incomingDamage(combat) {
  // Mirrors endTurn's per-hit arithmetic exactly, so the telegraph is honest.
  return aliveEnemies(combat).reduce((sum, e) => {
    if (!e.intent || e.intent.kind !== "attack") return sum;
    let per = e.intent.amt + e.vigor;
    if (e.status.wilt > 0) per = Math.floor(per * 0.75);
    per = Math.max(0, Math.round(per * (combat.dmgMult ?? 1)) - e.status.drench);
    return sum + per * e.intent.hits;
  }, 0);
}

function drawCards(run, n) {
  const c = run.combat;
  for (let i = 0; i < n; i += 1) {
    if (!c.drawPile.length) {
      if (!c.discard.length) return;
      c.drawPile = run.rng.shuffle(c.discard);
      c.discard = [];
    }
    if (c.hand.length >= 10) return;
    c.hand.push(c.drawPile.pop());
  }
}

function startTurn(run, first = false) {
  const c = run.combat;
  c.turn += 1;
  run.turnsTotal += 1;
  c.energy = c.maxEnergy + (first && hasRelic(run, "sun-lens") ? 1 : 0);
  if (!first) c.playerBlock = 0;
  if (hasRelic(run, "wax-seal")) c.playerBlock += 3;
  c.chainSuit = null;
  c.chainCount = 0;
  drawCards(run, 5 + (first && hasRelic(run, "copper-bell") ? 1 : 0));
}

export function chainBonus(run, suit) {
  const c = run.combat;
  const links = c.chainSuit === suit ? c.chainCount : 0;
  return links * (hasRelic(run, "grafting-wax") ? 3 : 2);
}

export function sapCost(run) {
  return hasRelic(run, "keeper-lantern") ? 2 : SAP_PER_ENERGY;
}

export function convertSap(run) {
  const c = run.combat;
  if (!c || c.over || c.sap < sapCost(run)) return false;
  c.sap -= sapCost(run);
  c.energy += 1;
  log(run, `Banked Sap spent: +1 Energy (${c.sap} Sap left).`, "sap");
  return true;
}

function damageEnemy(run, enemy, raw) {
  if (enemy.hp <= 0 || raw <= 0) return 0;
  let amount = raw;
  if (enemy.status.exposed > 0) amount = Math.floor(amount * 1.5);
  amount += enemy.status.cracked;
  const blocked = Math.min(enemy.block, amount);
  enemy.block -= blocked;
  const dealt = amount - blocked;
  enemy.hp -= dealt;
  if (enemy.hp <= 0) {
    enemy.hp = 0;
    run.kills += 1;
    run.score += enemy.tier === "boss" ? 500 : enemy.tier === "elite" ? 150 : 40;
    log(run, `${enemy.name} is pruned away.`, "kill");
    if (hasRelic(run, "thorn-gloves")) run.hp = Math.min(run.maxHp, run.hp + 2);
    if (hasRelic(run, "iron-trowel")) run.combat.sap += 1;
  }
  return dealt;
}

function damagePlayer(run, raw) {
  const c = run.combat;
  const blocked = Math.min(c.playerBlock, raw);
  c.playerBlock -= blocked;
  const dealt = raw - blocked;
  run.hp -= dealt;
  if (dealt > 0) log(run, `You take ${dealt} damage (${run.hp} HP left).`, "hurt");
  else if (raw > 0) log(run, `Block absorbs ${raw}.`, "block");
  return dealt;
}

export function canPlay(run, handIndex) {
  const c = run.combat;
  if (!c || c.over) return false;
  const card = c.hand[handIndex];
  if (!card) return false;
  return CARD_BY_ID.get(card.id).cost <= c.energy;
}

export function playCard(run, handIndex, targetIndex = 0) {
  const c = run.combat;
  if (!canPlay(run, handIndex)) return false;
  const [card] = c.hand.splice(handIndex, 1);
  const def = CARD_BY_ID.get(card.id);
  const fx = cardFx(card);
  c.energy -= def.cost;
  const bonus = chainBonus(run, def.suit);
  c.chainCount = c.chainSuit === def.suit ? c.chainCount + 1 : 1;
  c.chainSuit = def.suit;

  const alive = aliveEnemies(c);
  const target = alive[Math.min(targetIndex, alive.length - 1)] || c.enemies[0];
  const targets = fx.all ? alive : [target].filter(Boolean);

  if (fx.dmg) {
    let per = fx.dmg + c.playerVigor + bonus;
    if (c.playerStatus.wilt > 0) per = Math.floor(per * 0.75);
    for (const enemy of targets) {
      for (let hit = 0; hit < (fx.hits || 1); hit += 1) {
        const dealt = damageEnemy(run, enemy, per);
        log(run, `${def.name}${card.upgraded ? "+" : ""} hits ${enemy.name} for ${dealt}${bonus ? ` (graft +${bonus})` : ""}.`, "hit");
      }
    }
  }
  for (const key of ["blight", "drench", "cracked", "wilt", "exposed"]) {
    if (fx[key]) for (const enemy of targets) if (enemy.hp > 0) enemy.status[key] += fx[key];
  }
  if (fx.block) {
    c.playerBlock += fx.block + bonus;
    log(run, `${def.name}: +${fx.block + bonus} Block${bonus ? ` (graft +${bonus})` : ""}.`, "block");
  }
  if (fx.draw) drawCards(run, fx.draw);
  if (fx.energy) c.energy += fx.energy;
  if (fx.heal) run.hp = Math.min(run.maxHp, run.hp + fx.heal);
  if (fx.sap) c.sap += fx.sap;
  if (fx.vigor) c.playerVigor += fx.vigor;
  if (fx.exhaust) c.exhaust.push(card);
  else c.discard.push(card);

  checkCombatEnd(run);
  return true;
}

function decay(status) {
  for (const key of Object.keys(status)) if (status[key] > 0) status[key] -= 1;
}

export function endTurn(run) {
  const c = run.combat;
  if (!c || c.over) return false;
  // Sap banking: a live chain pays out one Sap per link.
  const banked = Math.max(0, c.chainCount - 1);
  if (banked > 0) {
    c.sap += banked;
    log(run, `Chain banked: +${banked} Sap (${c.sap} total).`, "sap");
  }
  c.discard.push(...c.hand);
  c.hand = [];
  c.chainSuit = null;
  c.chainCount = 0;

  for (const enemy of aliveEnemies(c)) {
    if (enemy.status.blight > 0) {
      const dealt = damageEnemy(run, enemy, enemy.status.blight);
      log(run, `Blight eats ${enemy.name} for ${dealt}.`, "hit");
      if (enemy.hp <= 0) continue;
    }
    enemy.block = 0;
    const move = enemy.intent;
    if (move.kind === "attack") {
      for (let hit = 0; hit < move.hits; hit += 1) {
        let amt = move.amt + enemy.vigor;
        if (enemy.status.wilt > 0) amt = Math.floor(amt * 0.75);
        amt = Math.max(0, Math.round(amt * run.diff.dmgMult) - enemy.status.drench);
        damagePlayer(run, amt);
        if (run.hp <= 0) break;
      }
      log(run, `${enemy.name} attacks.`, "hurt");
    } else if (move.kind === "guard") {
      enemy.block += move.amt;
      log(run, `${enemy.name} guards for ${move.amt}.`, "block");
    } else if (move.kind === "buff") {
      enemy.vigor += move.amt;
      log(run, `${enemy.name} gains ${move.amt} Vigor.`, "info");
    } else if (move.kind === "hex") {
      c.playerStatus.wilt += move.amt;
      log(run, `${enemy.name} wilts you (${move.amt}).`, "hurt");
    } else if (move.kind === "sap") {
      const stolen = Math.min(c.sap, move.amt);
      c.sap -= stolen;
      log(run, `${enemy.name} steals ${stolen} Sap.`, "hurt");
    }
    decay(enemy.status);
    rollIntent(run, enemy);
    if (run.hp <= 0) break;
  }
  decay(c.playerStatus);
  if (!checkCombatEnd(run)) startTurn(run);
  return true;
}

export function checkCombatEnd(run) {
  const c = run.combat;
  if (!c || c.over) return c?.over ?? false;
  if (run.hp <= 0) {
    run.hp = 0;
    c.over = true;
    c.won = false;
    return true;
  }
  if (aliveEnemies(c).length === 0) {
    c.over = true;
    c.won = true;
    return true;
  }
  return false;
}
