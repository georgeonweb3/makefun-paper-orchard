// main.js — boot, input (mouse + keyboard), backdrop painting, and the
// glue between sim actions and render. All rules live in combat/run;
// this file only routes intent and plays sounds.

import { convertSap, endTurn, playCard } from "./combat.js";
import { dailySeed } from "./rng.js";
import { renderApp } from "./render.js";
import {
  buyCardRemoval, buyShopCard, buyShopRelic, enterNode, eventChoice,
  leaveShop, newRun, pickDraft, resolveCombat, restChoice,
} from "./run.js";
import { isMuted, sfx, toggleMute } from "./audio.js";
import { stageShot } from "./shots.js";

const params = new URLSearchParams(location.search);
const ui = {
  run: null,
  difficulty: "flame",
  seed: params.get("seed") || dailySeed(),
  target: 0,
  showDeck: false,
  showHelp: false,
  muted: isMuted(),
  bestScore: Number(localStorage.getItem("paper-orchard-best") || 0),
};

const app = document.getElementById("app");

function paintBackdrop() {
  const canvas = document.getElementById("backdrop");
  const ctx = canvas.getContext("2d");
  const sky = ctx.createLinearGradient(0, 0, 0, 720);
  sky.addColorStop(0, "#fdf6dd");
  sky.addColorStop(0.55, "#f3e9c8");
  sky.addColorStop(1, "#dcebC4".toLowerCase());
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1280, 720);
  // Terrace bands climbing to the right.
  const bands = ["#cfe3ae", "#bcd99a", "#a8cc84", "#93bd6d"];
  bands.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 720 - i * 46);
    for (let x = 0; x <= 1280; x += 80) {
      ctx.lineTo(x, 700 - i * 46 - Math.sin(x / 190 + i * 1.7) * 16);
    }
    ctx.lineTo(1280, 720);
    ctx.closePath();
    ctx.fill();
  });
  // Paper trees: trunks + blossom canopies, deterministic placement.
  let seed = 1234567;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  for (let i = 0; i < 26; i += 1) {
    const x = rand() * 1280;
    const y = 470 + rand() * 220;
    const s = 0.6 + rand() * 0.9;
    ctx.strokeStyle = "#6b4a2a";
    ctx.lineWidth = 5 * s;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 44 * s);
    ctx.stroke();
    const colors = ["#f4b8cf", "#f7d774", "#a8d08d", "#f2a65a"];
    ctx.fillStyle = colors[i % colors.length];
    for (let j = 0; j < 5; j += 1) {
      ctx.beginPath();
      ctx.arc(x + (rand() - 0.5) * 52 * s, y - 58 * s + (rand() - 0.5) * 30 * s, 20 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Sun.
  ctx.fillStyle = "#f2c14e";
  ctx.beginPath();
  ctx.arc(1130, 96, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#e8a81e";
  ctx.lineWidth = 4;
  ctx.stroke();
}

function diag() {
  const run = ui.run;
  window.__diag = run ? {
    screen: run.screen, hp: run.hp, floor: run.floor, gold: run.gold,
    deck: run.deck.length, relics: run.relics.length, score: run.score,
    hand: run.combat ? run.combat.hand.length : 0,
    energy: run.combat ? run.combat.energy : 0,
    sap: run.combat ? run.combat.sap : 0,
    chain: run.combat ? run.combat.chainCount : 0,
    enemies: run.combat ? run.combat.enemies.filter((e) => e.hp > 0).length : 0,
  } : { screen: "title" };
}

function render() {
  app.innerHTML = renderApp(ui);
  diag();
}

function afterAction() {
  const run = ui.run;
  if (run?.combat?.over) {
    const won = run.combat.won;
    resolveCombat(run);
    if (run.screen === "victory") sfx.win();
    else if (run.screen === "defeat") sfx.lose();
    else if (won) sfx.coin();
    ui.target = 0;
  }
  if (run && (run.screen === "victory" || run.screen === "defeat") && run.score > ui.bestScore) {
    ui.bestScore = run.score;
    try { localStorage.setItem("paper-orchard-best", String(run.score)); } catch { /* ignore */ }
  }
  render();
}

function startRun() {
  const input = document.getElementById("seed-input");
  if (input && input.value.trim()) ui.seed = input.value.trim();
  ui.run = newRun(ui.seed, ui.difficulty);
  ui.target = 0;
  ui.showDeck = false;
  ui.showHelp = false;
  sfx.draft();
  render();
}

function handleAction(action, el) {
  const run = ui.run;
  const index = Number(el.dataset.index ?? 0);
  switch (action) {
    case "pick-diff": ui.difficulty = el.dataset.diff; sfx.click(); render(); break;
    case "start-run": startRun(); break;
    case "to-title": ui.run = null; render(); break;
    case "toggle-deck": ui.showDeck = !ui.showDeck; render(); break;
    case "toggle-help": ui.showHelp = !ui.showHelp; render(); break;
    case "toggle-mute": ui.muted = toggleMute(); render(); break;
    case "enter-node": if (enterNode(run, index)) { ui.target = 0; sfx.card(); } afterAction(); break;
    case "target": ui.target = index; render(); break;
    case "play-card": {
      const aliveIdx = run.combat.enemies
        .map((e, i) => (e.hp > 0 ? i : -1)).filter((i) => i >= 0);
      const targetPos = Math.max(0, aliveIdx.indexOf(ui.target));
      if (playCard(run, index, targetPos)) sfx.hit();
      afterAction();
      break;
    }
    case "convert-sap": if (convertSap(run)) sfx.sap(); afterAction(); break;
    case "end-turn": endTurn(run); ui.target = 0; sfx.block(); afterAction(); break;
    case "pick-draft": pickDraft(run, index); sfx.draft(); afterAction(); break;
    case "buy-card": if (buyShopCard(run, index)) sfx.coin(); afterAction(); break;
    case "buy-relic": if (buyShopRelic(run)) sfx.coin(); afterAction(); break;
    case "buy-removal": if (buyCardRemoval(run)) sfx.coin(); afterAction(); break;
    case "leave-shop": leaveShop(run); afterAction(); break;
    case "rest": restChoice(run, el.dataset.choice); sfx.sap(); afterAction(); break;
    case "event": eventChoice(run, index); sfx.draft(); afterAction(); break;
    default: break;
  }
}

app.addEventListener("click", (event) => {
  const el = event.target.closest("[data-action]");
  if (!el || el.disabled) return;
  handleAction(el.dataset.action, el);
});

document.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (event.target.tagName === "INPUT") {
    if (key === "enter") startRun();
    return;
  }
  if (!ui.run) {
    if (key === "enter") startRun();
    return;
  }
  const run = ui.run;
  if (key === "m") { ui.muted = toggleMute(); render(); return; }
  if (key === "d") { ui.showDeck = !ui.showDeck; render(); return; }
  if (key === "h") { ui.showHelp = !ui.showHelp; render(); return; }
  if (key === "enter" && (run.screen === "victory" || run.screen === "defeat")) { startRun(); return; }
  if (run.screen === "combat") {
    if (key === " ") { event.preventDefault(); endTurn(run); ui.target = 0; afterAction(); }
    else if (key === "a") { if (convertSap(run)) sfx.sap(); afterAction(); }
    else if (/^[1-9]$/.test(key)) {
      const index = Number(key) - 1;
      if (index < run.combat.hand.length && playCard(run, index, 0)) sfx.hit();
      afterAction();
    }
  } else if (run.screen === "draft" && /^[1-9]$/.test(key)) {
    pickDraft(run, Number(key) - 1);
    afterAction();
  }
});

paintBackdrop();
const shot = params.get("shot");
if (shot) {
  ui.run = stageShot(shot, ui.seed);
  render();
  window.__shotReady = true;
} else {
  render();
}
