// relics.js — 16 keeper's tools. Each is a named, countable system the
// HUD can point at; combat.js / run.js check them by id at the hook named
// in `hook`. No relic is pure flavour: every one changes a number.

export const RELICS = [
  { id: "brass-shears", name: "Brass Shears", glyph: "✂", hook: "combat-start", text: "Start each fight with +1 Vigor." },
  { id: "sap-flask", name: "Sap Flask", glyph: "◆", hook: "combat-start", text: "Start each fight with 3 Sap." },
  { id: "wax-seal", name: "Wax Seal", glyph: "⬢", hook: "turn-start", text: "Gain 3 Block at the start of each turn." },
  { id: "bee-smoker", name: "Bee Smoker", glyph: "☁", hook: "combat-start", text: "Enemies start with 1 Wilt." },
  { id: "grafting-wax", name: "Grafting Wax", glyph: "✿", hook: "chain", text: "Graft chains grant +3 per link instead of +2." },
  { id: "copper-bell", name: "Copper Bell", glyph: "♪", hook: "turn-start", text: "Draw +1 card on the first turn of each fight." },
  { id: "thorn-gloves", name: "Thorn Gloves", glyph: "♠", hook: "kill", text: "Heal 2 HP whenever an enemy dies." },
  { id: "seed-pouch", name: "Seed Pouch", glyph: "●", hook: "draft", text: "Drafts offer 4 cards instead of 3." },
  { id: "market-scale", name: "Market Scale", glyph: "⚖", hook: "shop", text: "Shop prices are 25% lower." },
  { id: "rain-barrel", name: "Rain Barrel", glyph: "≋", hook: "combat-start", text: "Start each fight with 8 Block." },
  { id: "sun-lens", name: "Sun Lens", glyph: "☀", hook: "combat-start", text: "Start each fight with +1 Energy on turn one." },
  { id: "root-cellar", name: "Root Cellar", glyph: "♣", hook: "rest", text: "Resting heals 50% instead of 30%." },
  { id: "paper-map", name: "Paper Map", glyph: "▦", hook: "gold", text: "Gain 30% more gold from fights." },
  { id: "iron-trowel", name: "Iron Trowel", glyph: "†", hook: "kill", text: "Gain 1 Sap whenever an enemy dies." },
  { id: "amber-heart", name: "Amber Heart", glyph: "♥", hook: "pickup", text: "+12 Max HP when taken, heal 12." },
  { id: "keeper-lantern", name: "Keeper's Lantern", glyph: "✦", hook: "sap", text: "Sap converts at 2 Sap per Energy instead of 3." },
];

export const RELIC_BY_ID = new Map(RELICS.map((r) => [r.id, r]));

export function hasRelic(run, id) {
  return run.relics.includes(id);
}

export function offerRelic(rng, run) {
  const pool = RELICS.filter((r) => !run.relics.includes(r.id));
  if (!pool.length) return null;
  return rng.pick(pool).id;
}

export function grantRelic(run, id) {
  if (!id || run.relics.includes(id)) return false;
  run.relics.push(id);
  if (id === "amber-heart") {
    run.maxHp += 12;
    run.hp = Math.min(run.maxHp, run.hp + 12);
  }
  return true;
}
