// rng.js — seeded deterministic randomness for Paper Orchard.
// One job: every random decision in a run flows through here, so a seed
// string fully determines the map, drafts, shuffles and enemy intents.
// The sim never touches Math.random; render-only sparkle may.

export function hashSeed(text) {
  // FNV-1a over the seed string, folded to a uint32.
  let h = 0x811c9dc5;
  const s = String(text ?? "orchard");
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export class Rng {
  constructor(seedText) {
    this.state = hashSeed(seedText) || 0x9e3779b9;
    this.calls = 0;
  }

  // mulberry32: tiny, fast, good enough distribution for a card game.
  next() {
    this.calls += 1;
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  int(lo, hi) {
    // Inclusive both ends.
    return lo + Math.floor(this.next() * (hi - lo + 1));
  }

  chance(p) {
    return this.next() < p;
  }

  pick(list) {
    return list[Math.floor(this.next() * list.length)];
  }

  shuffle(list) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i -= 1) {
      const j = Math.floor(this.next() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  sample(list, n) {
    return this.shuffle(list).slice(0, Math.min(n, list.length));
  }

  weighted(pairs) {
    // pairs: [[value, weight], ...]
    let total = 0;
    for (const [, w] of pairs) total += w;
    let roll = this.next() * total;
    for (const [value, w] of pairs) {
      roll -= w;
      if (roll <= 0) return value;
    }
    return pairs[pairs.length - 1][0];
  }
}

export function dailySeed(date = new Date()) {
  return `orchard-${date.getUTCFullYear()}-${date.getUTCMonth() + 1}-${date.getUTCDate()}`;
}
