// cards.js — the 45-card pool: 3 suits (Root / Bloom / Thorn) x 15 cards,
// each in common, uncommon and rare bands, every card upgradeable.
// A card is pure data; combat.js interprets the effect fields:
//   dmg, hits, block, draw, energy, heal, sap, vigor (strength),
//   blight / drench / cracked / wilt / exposed (status stacks on target),
//   exhaust (leaves the fight), all (hits every enemy), selfWilt.

export const SUITS = {
  root: { name: "Root", glyph: "♣", color: "#2e7d46", soft: "#dff2e2" },
  bloom: { name: "Bloom", glyph: "✿", color: "#c2457e", soft: "#fbe3ee" },
  thorn: { name: "Thorn", glyph: "♠", color: "#8a5a12", soft: "#f7ecd2" },
};

const C = (id, name, suit, rarity, cost, fx, upFx, flavor) => ({
  id, name, suit, rarity, cost, fx, upFx, flavor,
});

export const CARDS = [
  // ---- Root: block, sap, staying alive (15) ----
  C("bark-guard", "Bark Guard", "root", "starter", 1, { block: 6 }, { block: 9 }, "Old bark, older patience."),
  C("rootwall", "Rootwall", "root", "common", 1, { block: 8 }, { block: 11 }, "The orchard holds its breath."),
  C("taproot", "Taproot", "root", "common", 0, { sap: 2 }, { sap: 3 }, "Drink deep, spend later."),
  C("moss-mat", "Moss Mat", "root", "common", 1, { block: 5, heal: 2 }, { block: 7, heal: 3 }, "Soft landing, green smell."),
  C("deep-roots", "Deep Roots", "root", "common", 2, { block: 13 }, { block: 17 }, "Nothing moves a rooted tree."),
  C("sap-tithe", "Sap Tithe", "root", "common", 1, { block: 4, sap: 2 }, { block: 6, sap: 3 }, "A tenth for the keeper."),
  C("graft-shield", "Graft Shield", "root", "uncommon", 1, { block: 7, draw: 1 }, { block: 9, draw: 1 }, "New wood over old wounds."),
  C("stonefruit", "Stonefruit", "root", "uncommon", 2, { block: 10, heal: 4 }, { block: 13, heal: 6 }, "Hard outside, sweet inside."),
  C("root-snare", "Root Snare", "root", "uncommon", 1, { dmg: 5, wilt: 2 }, { dmg: 7, wilt: 3 }, "The ground grabs back."),
  C("heartwood", "Heartwood", "root", "uncommon", 2, { vigor: 2, block: 6 }, { vigor: 3, block: 8 }, "The centre does not rot."),
  C("winter-store", "Winter Store", "root", "uncommon", 1, { draw: 2, sap: 1 }, { draw: 3, sap: 1 }, "Cellars full of last summer."),
  C("ancient-oak", "Ancient Oak", "root", "rare", 3, { block: 20, heal: 5 }, { block: 26, heal: 7 }, "It was old when the blight was seed."),
  C("worldroot", "Worldroot", "root", "rare", 2, { block: 9, energy: 1, draw: 1 }, { block: 12, energy: 1, draw: 2 }, "Every terrace is one tree."),
  C("sap-flood", "Sap Flood", "root", "rare", 1, { sap: 5, exhaust: true }, { sap: 7, exhaust: true }, "The cut weeps gold."),
  C("keeper-stand", "Keeper's Stand", "root", "rare", 2, { block: 12, vigor: 1, heal: 3 }, { block: 16, vigor: 2, heal: 4 }, "You shall not take this row."),

  // ---- Bloom: draw, statuses, tempo (15) ----
  C("petal-jab", "Petal Jab", "bloom", "starter", 1, { dmg: 5, draw: 1 }, { dmg: 7, draw: 1 }, "Pretty, then it stings."),
  C("pollen-burst", "Pollen Burst", "bloom", "common", 1, { dmg: 4, all: true }, { dmg: 6, all: true }, "Everyone sneezes at once."),
  C("first-blossom", "First Blossom", "bloom", "common", 0, { draw: 1, sap: 1 }, { draw: 2, sap: 1 }, "Spring, early and smug."),
  C("drenching-rain", "Drenching Rain", "bloom", "common", 1, { drench: 3, block: 3 }, { drench: 4, block: 5 }, "Wet wings do not fly."),
  C("nectar-draught", "Nectar Draught", "bloom", "common", 1, { heal: 5, exhaust: true }, { heal: 8, exhaust: true }, "Tastes like a good year."),
  C("thornless-rose", "Thornless Rose", "bloom", "common", 1, { dmg: 7 }, { dmg: 10 }, "Bred gentle, thrown hard."),
  C("bee-swarm", "Bee Swarm", "bloom", "uncommon", 2, { dmg: 3, hits: 3 }, { dmg: 4, hits: 3 }, "The orchard's small army."),
  C("photosynthesis", "Photosynthesis", "bloom", "uncommon", 1, { energy: 1, draw: 1 }, { energy: 1, draw: 2 }, "Sunlight, bottled."),
  C("blight-spores", "Blight Spores", "bloom", "uncommon", 1, { blight: 4 }, { blight: 6 }, "Fight the rot with rot."),
  C("cracked-bark", "Cracked Bark", "bloom", "uncommon", 1, { dmg: 4, cracked: 2 }, { dmg: 6, cracked: 3 }, "Find the split, widen it."),
  C("full-bloom", "Full Bloom", "bloom", "uncommon", 2, { draw: 3, block: 4 }, { draw: 4, block: 6 }, "Every branch shouting colour."),
  C("queen-bee", "Queen Bee", "bloom", "rare", 2, { dmg: 4, hits: 4, sap: 2 }, { dmg: 5, hits: 4, sap: 3 }, "She does not negotiate."),
  C("spring-flood", "Spring Flood", "bloom", "rare", 2, { dmg: 9, all: true, drench: 2 }, { dmg: 12, all: true, drench: 3 }, "The terraces become stairs of water."),
  C("eternal-spring", "Eternal Spring", "bloom", "rare", 3, { heal: 10, draw: 2, exhaust: true }, { heal: 14, draw: 3, exhaust: true }, "A season that refuses to end."),
  C("petal-storm", "Petal Storm", "bloom", "rare", 2, { dmg: 6, hits: 2, exposed: 2 }, { dmg: 8, hits: 2, exposed: 3 }, "Beautiful weather for dying."),

  // ---- Thorn: damage, chains, finishing (15) ----
  C("pruning-cut", "Pruning Cut", "thorn", "starter", 1, { dmg: 7 }, { dmg: 10 }, "Cut clean, cut once."),
  C("bramble-lash", "Bramble Lash", "thorn", "common", 1, { dmg: 4, hits: 2 }, { dmg: 5, hits: 2 }, "It remembers every hand."),
  C("hedge-shears", "Hedge Shears", "thorn", "common", 1, { dmg: 8, exposed: 1 }, { dmg: 11, exposed: 1 }, "Snip. Snip. Gone."),
  C("thistle-spike", "Thistle Spike", "thorn", "common", 0, { dmg: 4 }, { dmg: 6 }, "Small, purple, rude."),
  C("saw-branch", "Saw Branch", "thorn", "common", 2, { dmg: 13 }, { dmg: 17 }, "Two hands, full weight."),
  C("barbed-wire", "Barbed Wire", "thorn", "common", 1, { block: 5, dmg: 4 }, { block: 7, dmg: 6 }, "Fences bite both ways."),
  C("graft-knife", "Graft Knife", "thorn", "uncommon", 1, { dmg: 6, sap: 2 }, { dmg: 8, sap: 3 }, "The cut that joins."),
  C("widow-thorn", "Widow Thorn", "thorn", "uncommon", 2, { dmg: 11, blight: 2 }, { dmg: 14, blight: 3 }, "It keeps what it catches."),
  C("coppice", "Coppice", "thorn", "uncommon", 1, { dmg: 5, energy: 1 }, { dmg: 7, energy: 1 }, "Cut it down, it grows back faster."),
  C("thorn-crown", "Thorn Crown", "thorn", "uncommon", 2, { vigor: 2, dmg: 5 }, { vigor: 3, dmg: 7 }, "Wear it like you mean it."),
  C("exposed-root", "Exposed Root", "thorn", "uncommon", 1, { exposed: 3 }, { exposed: 4 }, "Trip them on their own tree."),
  C("felling-axe", "Felling Axe", "thorn", "rare", 3, { dmg: 24 }, { dmg: 32 }, "Timber."),
  C("thousand-thorns", "Thousand Thorns", "thorn", "rare", 2, { dmg: 2, hits: 5 }, { dmg: 3, hits: 5 }, "Count them. We dare you."),
  C("blight-cleaver", "Blight Cleaver", "thorn", "rare", 2, { dmg: 14, heal: 3 }, { dmg: 18, heal: 5 }, "Cut the rot, keep the tree."),
  C("last-pruning", "The Last Pruning", "thorn", "rare", 2, { dmg: 10, all: true, exhaust: true }, { dmg: 14, all: true, exhaust: true }, "One pass. Nothing left to save but everything."),
];

export const CARD_BY_ID = new Map(CARDS.map((c) => [c.id, c]));
export const DRAFT_POOL = CARDS.filter((c) => c.rarity !== "starter");

export function starterDeck() {
  // 10 cards: 4 cuts, 3 guards, 3 jabs — a suit in every hand, chains live.
  return [
    ...Array(4).fill("pruning-cut"),
    ...Array(3).fill("bark-guard"),
    ...Array(3).fill("petal-jab"),
  ].map((id) => ({ id, upgraded: false }));
}

export function cardFx(card) {
  const def = CARD_BY_ID.get(card.id);
  return card.upgraded ? def.upFx : def.fx;
}

export function describeFx(fx) {
  const parts = [];
  if (fx.dmg) parts.push(`Deal ${fx.dmg}${fx.hits > 1 ? ` × ${fx.hits}` : ""}${fx.all ? " to ALL" : ""}`);
  if (fx.block) parts.push(`Gain ${fx.block} Block`);
  if (fx.draw) parts.push(`Draw ${fx.draw}`);
  if (fx.energy) parts.push(`+${fx.energy} Energy`);
  if (fx.heal) parts.push(`Heal ${fx.heal}`);
  if (fx.sap) parts.push(`+${fx.sap} Sap`);
  if (fx.vigor) parts.push(`+${fx.vigor} Vigor`);
  if (fx.blight) parts.push(`Apply ${fx.blight} Blight`);
  if (fx.drench) parts.push(`Apply ${fx.drench} Drench`);
  if (fx.cracked) parts.push(`Apply ${fx.cracked} Cracked`);
  if (fx.wilt) parts.push(`Apply ${fx.wilt} Wilt`);
  if (fx.exposed) parts.push(`Apply ${fx.exposed} Exposed`);
  if (fx.exhaust) parts.push("Exhaust");
  return parts.join(". ") + ".";
}

export function draftChoices(rng, count = 3, rareBoost = 0) {
  // Rarity-weighted, distinct, suit-mixed where the pool allows.
  const out = [];
  const used = new Set();
  let guard = 0;
  while (out.length < count && guard < 200) {
    guard += 1;
    const rarity = rng.weighted([
      ["common", 58],
      ["uncommon", 32],
      ["rare", 10 + rareBoost],
    ]);
    const pool = DRAFT_POOL.filter((c) => c.rarity === rarity && !used.has(c.id));
    if (!pool.length) continue;
    const card = rng.pick(pool);
    used.add(card.id);
    out.push({ id: card.id, upgraded: false });
  }
  return out;
}

export function cardValue(card, suitCounts = {}) {
  // Bot/shop heuristic: rough power per energy, suit synergy on top.
  const def = CARD_BY_ID.get(card.id);
  const fx = cardFx(card);
  let v = 0;
  v += (fx.dmg || 0) * (fx.hits || 1) * (fx.all ? 1.7 : 1);
  v += (fx.block || 0) * 0.85;
  v += (fx.draw || 0) * 4 + (fx.energy || 0) * 6 + (fx.heal || 0) * 0.7;
  v += (fx.sap || 0) * 1.6 + (fx.vigor || 0) * 5;
  v += ((fx.blight || 0) + (fx.drench || 0)) * 1.8;
  v += ((fx.cracked || 0) + (fx.exposed || 0) + (fx.wilt || 0)) * 2.2;
  v /= 1 + def.cost * 0.85;
  v += (suitCounts[def.suit] || 0) * 0.35; // graft-chain density
  if (def.rarity === "rare") v += 2.5;
  if (def.rarity === "uncommon") v += 1;
  return v;
}
