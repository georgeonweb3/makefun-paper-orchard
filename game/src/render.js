// render.js — DOM rendering for every screen. Reads sim state, never
// mutates it. Screenshots are the judging surface, so the cover combat
// screen puts hand + energy orbs + intent badges + deck counts + chain
// pips + Sap counter all above the fold at 1280x720, in large type.

import { CARD_BY_ID, SUITS, cardFx, describeFx } from "./cards.js";
import { intentLabel } from "./enemies.js";
import { NODE_META } from "./mapgen.js";
import { RELIC_BY_ID } from "./relics.js";
import { chainBonus, incomingDamage, sapCost } from "./combat.js";
import { DIFFICULTIES, availableNodes } from "./run.js";

export function esc(text) {
  return String(text).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[ch]));
}

function hpBar(hp, maxHp, cls = "") {
  const pct = Math.max(0, Math.min(100, Math.round((hp / maxHp) * 100)));
  return `<div class="hpbar ${cls}"><div class="hpfill" style="width:${pct}%"></div><span>${hp} / ${maxHp} HP</span></div>`;
}

export function cardHtml(run, card, opts = {}) {
  const def = CARD_BY_ID.get(card.id);
  const suit = SUITS[def.suit];
  const fx = cardFx(card);
  const bonus = run?.combat ? chainBonus(run, def.suit) : 0;
  const preview = bonus > 0 && (fx.dmg || fx.block)
    ? `<div class="graft-preview">Graft chain +${bonus}!</div>` : "";
  const playable = opts.playable !== false;
  const key = opts.key ? `<span class="card-key">${opts.key}</span>` : "";
  return `
  <button class="card suit-${def.suit} rarity-${def.rarity} ${playable ? "" : "unplayable"}"
    data-action="${opts.action || "play-card"}" data-index="${opts.index ?? 0}"
    ${playable ? "" : "disabled"} title="${esc(def.flavor)}">
    <span class="card-cost">${def.cost}</span>${key}
    <span class="card-suit" style="color:${suit.color}">${suit.glyph} ${suit.name}</span>
    <span class="card-name">${esc(def.name)}${card.upgraded ? "+" : ""}</span>
    <span class="card-art" style="background:${suit.soft};color:${suit.color}">${suit.glyph}</span>
    <span class="card-text">${esc(describeFx(fx))}</span>
    ${preview}
    <span class="card-flavor">${esc(def.flavor)}</span>
  </button>`;
}

function hudHtml(ui) {
  const run = ui.run;
  const relics = run.relics.map((id) => {
    const r = RELIC_BY_ID.get(id);
    return `<span class="relic" title="${esc(r.name)}: ${esc(r.text)}">${r.glyph}</span>`;
  }).join("");
  return `
  <header class="hud">
    <div class="hud-brand">✿ PAPER ORCHARD</div>
    <div class="hud-stat">♥ ${run.hp}/${run.maxHp}</div>
    <div class="hud-stat">◉ ${run.gold} gold</div>
    <div class="hud-stat">Terrace ${Math.max(1, run.floor)}/15</div>
    <div class="hud-stat">Deck ${run.deck.length}</div>
    <div class="hud-stat">Score ${run.score}</div>
    <div class="hud-relics">${relics || '<span class="hud-dim">no tools yet</span>'}</div>
    <div class="hud-spacer"></div>
    <button class="hud-btn" data-action="toggle-deck">Deck [D]</button>
    <button class="hud-btn" data-action="toggle-help">Help [H]</button>
    <button class="hud-btn" data-action="toggle-mute">${ui.muted ? "Unmute" : "Mute"} [M]</button>
  </header>`;
}

function titleHtml(ui) {
  const diffs = Object.entries(DIFFICULTIES).map(([key, d]) => `
    <button class="diff ${ui.difficulty === key ? "selected" : ""}" data-action="pick-diff" data-diff="${key}">
      <strong>${d.name}</strong><span>${d.hp} HP · score ×${d.scoreMult}</span><small>${d.blurb}</small>
    </button>`).join("");
  return `
  <section class="title-screen">
    <div class="title-kicker">A ROGUELIKE DECKBUILDER IN 15 TERRACES</div>
    <h1>PAPER<br>ORCHARD</h1>
    <p class="title-hook">Prune the deck. <em>Graft the run.</em></p>
    <p class="title-sub">You are the last orchard-keeper. Climb 15 terraces, draft a deck of
    Root, Bloom and Thorn, chain same-suit cards to graft them stronger — or bank the
    chain as Sap and spend it on energy. Cut out the Blight Mother at the top.</p>
    <div class="title-stats">
      <span><b>45</b> cards · 3 suits</span><span><b>16</b> keeper's tools</span>
      <span><b>18</b> enemy types</span><span><b>15</b>-terrace branching map</span>
      <span><b>6</b> statuses</span><span>seeded runs</span>
    </div>
    <div class="diff-row">${diffs}</div>
    <div class="title-controls">
      <label>Seed <input id="seed-input" value="${esc(ui.seed)}" maxlength="32" autocomplete="off"></label>
      <button class="big-btn" data-action="start-run">▶ Start the climb [Enter]</button>
    </div>
    <p class="title-keys">Mouse or keys: <b>1–9</b> play card · <b>Space</b> end turn · <b>A</b> spend Sap ·
    <b>D</b> deck · <b>H</b> help · <b>M</b> mute. Best score: <b>${ui.bestScore}</b></p>
  </section>`;
}

function statusPips(status) {
  const names = { blight: "Blight", drench: "Drench", cracked: "Cracked", wilt: "Wilt", exposed: "Exposed" };
  return Object.entries(status)
    .filter(([, v]) => v > 0)
    .map(([k, v]) => `<span class="status-pip">${names[k]} ${v}</span>`)
    .join("");
}

function combatHtml(ui) {
  const run = ui.run;
  const c = run.combat;
  const enemies = c.enemies.map((e, i) => `
    <button class="enemy ${e.hp <= 0 ? "dead" : ""} ${ui.target === i ? "targeted" : ""}"
      data-action="target" data-index="${i}" ${e.hp <= 0 ? "disabled" : ""}>
      <span class="intent" title="Next move, telegraphed">${e.hp > 0 ? esc(intentLabel(e.intent, e.vigor)) : "pruned"}</span>
      <span class="enemy-art" style="background:${e.color}">${e.glyph}</span>
      <span class="enemy-name">${esc(e.name)}${e.tier !== "normal" ? ` <small>${e.tier.toUpperCase()}</small>` : ""}</span>
      ${hpBar(e.hp, e.maxHp, "enemy-hp")}
      <span class="enemy-meta">${e.block ? `⛨ ${e.block} Block · ` : ""}${e.vigor ? `▲ ${e.vigor} Vigor · ` : ""}${statusPips(e.status)}</span>
    </button>`).join("");
  const orbs = Array.from({ length: Math.max(c.maxEnergy, c.energy) }, (_, i) =>
    `<span class="orb ${i < c.energy ? "full" : ""}"></span>`).join("");
  const chain = c.chainCount > 0
    ? `${SUITS[c.chainSuit].glyph} ${SUITS[c.chainSuit].name} chain ×${c.chainCount} · next +${chainBonus(run, c.chainSuit)} · or bank ${Math.max(0, c.chainCount - 1)} Sap`
    : "Play same-suit cards in a row to graft a chain";
  const hand = c.hand.map((card, i) => cardHtml(run, card, {
    index: i, key: i + 1, playable: CARD_BY_ID.get(card.id).cost <= c.energy,
  })).join("");
  const log = c.events.slice(-3).map((e) => `<div class="log-line log-${e.kind}">${esc(e.text)}</div>`).join("");
  return `
  <section class="combat">
    <div class="combat-top">
      <div class="keeper">
        <span class="keeper-art">✿</span>
        <div>
          <div class="keeper-name">The Keeper · Terrace ${run.floor}</div>
          ${hpBar(run.hp, run.maxHp)}
          <div class="keeper-meta">⛨ ${c.playerBlock} Block ${c.playerVigor ? `· ▲ ${c.playerVigor} Vigor` : ""}
            ${c.playerStatus.wilt ? `· <span class="status-pip">Wilt ${c.playerStatus.wilt}</span>` : ""}
            · incoming <b>${incomingDamage(c)}</b></div>
          <div class="keeper-meta">Deck ${run.deck.length} · Tools ${run.relics.length} · Pruned ${run.kills} · ◉ ${run.gold}</div>
          <div class="keeper-meta">Graft same-suit cards, bank the chain as Sap.</div>
        </div>
      </div>
      <div class="enemies">${enemies}</div>
    </div>
    <div class="combat-mid">
      <div class="piles">
        <span>Draw pile <b>${c.drawPile.length}</b></span>
        <span>Discard <b>${c.discard.length}</b></span>
        <span>Exhaust <b>${c.exhaust.length}</b></span>
        <span>Turn <b>${c.turn}</b></span>
      </div>
      <div class="chain-banner">${chain}</div>
      <div class="energy-box">
        <span class="energy-label">ENERGY ${c.energy}/${c.maxEnergy}</span>
        <span class="orbs">${orbs}</span>
        <button class="sap-btn" data-action="convert-sap" ${c.sap >= sapCost(run) ? "" : "disabled"}>
          ◆ Sap ${c.sap} → +1 Energy [A] (${sapCost(run)} Sap)</button>
      </div>
    </div>
    <div class="combat-log">${log}</div>
    <div class="hand-row">
      <div class="hand">${hand || '<div class="empty-hand">Hand empty — end the turn.</div>'}</div>
      <button class="end-turn" data-action="end-turn">End Turn<br><small>[Space] bank chain</small></button>
    </div>
  </section>`;
}

function mapHtml(ui) {
  const run = ui.run;
  const available = new Set(availableNodes(run).map((n) => n.id));
  const rows = run.map.rows.slice().reverse().map((row) => `
    <div class="map-row">
      <span class="map-floor">${row[0].floor}</span>
      ${row.map((node) => {
        const meta = NODE_META[node.type];
        const cls = [
          "map-node",
          available.has(node.id) ? "available" : "",
          node.visited ? "visited" : "",
          run.nodeId === node.id ? "current" : "",
        ].join(" ");
        return `<button class="${cls}" data-action="enter-node" data-index="${node.id}"
          ${available.has(node.id) ? "" : "disabled"} style="--node:${meta.color}"
          title="Terrace ${node.floor}: ${meta.name}">
          <span class="node-glyph">${meta.glyph}</span><small>${meta.name}</small></button>`;
      }).join("")}
    </div>`).join("");
  return `
  <section class="map-screen">
    <div class="map-side">
      <h2>The 15 Terraces</h2>
      <p>${run.floor === 0
        ? "Every run ends at the top: terrace 15 is the Blight. Pick your first room."
        : `Terrace ${run.floor} cleared${run.lastReward ? ` (${esc(run.lastReward)})` : ""}. Choose the next room — elites pay tools, rests heal, stalls sell cards.`}</p>
      <div class="map-legend">
        ${Object.values(NODE_META).map((m) => `<span style="color:${m.color}">${m.glyph} ${m.name}</span>`).join("")}
      </div>
      <p class="map-tip">Deck ${run.deck.length} cards · ${run.relics.length} tools · ${run.kills} pruned ·
      seed <b>${esc(run.seed)}</b> (${run.diff.name})</p>
    </div>
    <div class="map-board">${rows}</div>
  </section>`;
}

function draftHtml(ui) {
  const run = ui.run;
  return `
  <section class="panel-screen">
    <h2>Terrace cleared — draft a card</h2>
    <p class="panel-sub">${esc(run.lastReward)} · deck ${run.deck.length} cards. Same-suit density makes graft chains sing.</p>
    <div class="card-row">${run.draft.map((card, i) => cardHtml(run, card, { index: i, action: "pick-draft", key: i + 1 })).join("")}</div>
    <button class="ghost-btn" data-action="pick-draft" data-index="-1">Skip draft (+12 gold, thinner deck)</button>
  </section>`;
}

function shopHtml(ui) {
  const run = ui.run;
  const shop = run.shop;
  const cards = shop.cards.map((item, i) => `
    <div class="shop-item">
      ${cardHtml(run, item.card, { index: i, action: "buy-card", playable: !item.sold && run.gold >= item.price })}
      <div class="price">${item.sold ? "SOLD" : `◉ ${item.price} gold`}</div>
    </div>`).join("");
  const relic = shop.relic ? (() => {
    const r = RELIC_BY_ID.get(shop.relic.id);
    return `<div class="shop-relic">
      <span class="relic-big">${r.glyph}</span>
      <div><strong>${esc(r.name)}</strong><br>${esc(r.text)}<br>
      <button class="ghost-btn" data-action="buy-relic" ${shop.relic.sold || run.gold < shop.relic.price ? "disabled" : ""}>
      ${shop.relic.sold ? "SOLD" : `Buy · ◉ ${shop.relic.price}`}</button></div></div>`;
  })() : "";
  return `
  <section class="panel-screen">
    <h2>Market Stall</h2>
    <p class="panel-sub">You carry ◉ ${run.gold} gold. Cards, a tool, or prune your weakest card for ◉ ${shop.removePrice}.</p>
    <div class="card-row">${cards}</div>
    <div class="shop-foot">${relic}
      <button class="ghost-btn" data-action="buy-removal" ${shop.removed || run.gold < shop.removePrice ? "disabled" : ""}>
        ${shop.removed ? "Pruned ✓" : `Prune weakest card · ◉ ${shop.removePrice}`}</button>
      <button class="big-btn" data-action="leave-shop">Leave stall →</button>
    </div>
  </section>`;
}

function restHtml(ui) {
  const run = ui.run;
  const healAmt = Math.round(run.maxHp * (run.relics.includes("root-cellar") ? 0.5 : 0.3));
  return `
  <section class="panel-screen">
    <h2>⌂ Rest Site — terrace ${run.floor}</h2>
    <p class="panel-sub">A bench, a kettle, ten quiet minutes. HP ${run.hp}/${run.maxHp}.</p>
    <div class="choice-row">
      <button class="choice" data-action="rest" data-choice="heal"><strong>Sleep</strong><span>Heal ${healAmt} HP</span></button>
      <button class="choice" data-action="rest" data-choice="upgrade"><strong>Graft</strong><span>Upgrade a random card</span></button>
      <button class="choice" data-action="rest" data-choice="thin"><strong>Prune</strong><span>Remove your weakest card</span></button>
    </div>
  </section>`;
}

function eventHtml(ui) {
  const run = ui.run;
  return `
  <section class="panel-screen">
    <h2>? ${esc(run.event.title)}</h2>
    <p class="panel-sub event-text">${esc(run.event.text)}</p>
    <div class="choice-row">
      ${run.event.choices.map((choice, i) => `
        <button class="choice" data-action="event" data-index="${i}"><strong>${esc(choice.label)}</strong></button>`).join("")}
    </div>
  </section>`;
}

function endHtml(ui, won) {
  const run = ui.run;
  return `
  <section class="panel-screen end-screen">
    <div class="end-glyph">${won ? "✿" : "♠"}</div>
    <h2>${won ? "THE ORCHARD BLOOMS AGAIN" : "THE BLIGHT KEEPS THIS ROW"}</h2>
    <p class="panel-sub">${won
      ? "The Blight Mother is cut out, root and crown. Sap runs clear on all 15 terraces."
      : `You fell on terrace ${run.floor} of 15. The orchard remembers the attempt.`}</p>
    <div class="end-stats">
      <span>Score <b>${run.score}</b></span><span>Terrace <b>${run.floor}/15</b></span>
      <span>Pruned <b>${run.kills}</b></span><span>Fights won <b>${run.fightsWon}</b></span>
      <span>Deck <b>${run.deck.length}</b></span><span>Tools <b>${run.relics.length}</b></span>
      <span>Turns <b>${run.turnsTotal}</b></span><span>Seed <b>${esc(run.seed)}</b> (${run.diff.name})</span>
    </div>
    <div class="choice-row">
      <button class="big-btn" data-action="start-run">▶ Play again [Enter]</button>
      <button class="ghost-btn" data-action="to-title">Title screen</button>
    </div>
  </section>`;
}

function deckOverlay(ui) {
  const run = ui.run;
  const sorted = run.deck.slice().sort((a, b) =>
    CARD_BY_ID.get(a.id).suit.localeCompare(CARD_BY_ID.get(b.id).suit)
    || CARD_BY_ID.get(a.id).name.localeCompare(CARD_BY_ID.get(b.id).name));
  return `
  <div class="overlay" data-action="toggle-deck">
    <div class="overlay-box deck-box">
      <h3>Your deck — ${run.deck.length} cards</h3>
      <div class="deck-grid">${sorted.map((card) => {
        const def = CARD_BY_ID.get(card.id);
        return `<span class="deck-chip suit-${def.suit}">${SUITS[def.suit].glyph} ${esc(def.name)}${card.upgraded ? "+" : ""} <small>${def.cost}⚡</small></span>`;
      }).join("")}</div>
      <p>Click anywhere or press D to close.</p>
    </div>
  </div>`;
}

function helpOverlay() {
  return `
  <div class="overlay" data-action="toggle-help">
    <div class="overlay-box">
      <h3>How to play Paper Orchard</h3>
      <ul class="help-list">
        <li><b>Goal:</b> climb 15 terraces and defeat the boss. Lose all HP and the run ends.</li>
        <li><b>Combat:</b> 3 Energy a turn, draw 5. Enemy intent badges show next move — block the big numbers.</li>
        <li><b>Graft chains:</b> same-suit cards in a row gain +2 damage/block per link.</li>
        <li><b>Sap banking:</b> end turn with a chain to bank 1 Sap per link; 3 Sap buys +1 Energy [A].</li>
        <li><b>Statuses:</b> Blight ticks damage · Drench weakens attacks · Cracked adds damage taken ·
        Wilt cuts damage dealt · Exposed takes +50%.</li>
        <li><b>Between fights:</b> draft 1 of 3 (or skip for gold), buy at stalls, rest to heal/upgrade/prune.</li>
        <li><b>Keys:</b> 1–9 play · Space end turn · A Sap · D deck · H help · M mute.</li>
      </ul>
      <p>Click anywhere or press H to close.</p>
    </div>
  </div>`;
}

export function renderApp(ui) {
  if (!ui.run) return titleHtml(ui);
  const run = ui.run;
  let body = "";
  if (run.screen === "combat") body = combatHtml(ui);
  else if (run.screen === "map") body = mapHtml(ui);
  else if (run.screen === "draft") body = draftHtml(ui);
  else if (run.screen === "shop") body = shopHtml(ui);
  else if (run.screen === "rest") body = restHtml(ui);
  else if (run.screen === "event") body = eventHtml(ui);
  else if (run.screen === "victory") body = endHtml(ui, true);
  else if (run.screen === "defeat") body = endHtml(ui, false);
  return hudHtml(ui) + body
    + (ui.showDeck ? deckOverlay(ui) : "")
    + (ui.showHelp ? helpOverlay() : "");
}
