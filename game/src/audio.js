// audio.js — synthesized WebAudio, no audio files. Short orchard sounds:
// card flick, thorn hit, bark block, sap chime, coin, win/lose stingers.
// Everything is created lazily on first user gesture; mute persists.

let ctx = null;
let muted = false;
try {
  muted = localStorage.getItem("paper-orchard-muted") === "1";
} catch {
  muted = false;
}

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  try {
    localStorage.setItem("paper-orchard-muted", muted ? "1" : "0");
  } catch { /* private mode */ }
  return muted;
}

function ensureCtx() {
  if (muted) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, dur = 0.12, type = "sine", gain = 0.08, slide = 0) {
  const ac = ensureCtx();
  if (!ac) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  const t = ac.currentTime;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  card: () => tone(660, 0.07, "triangle", 0.05, 220),
  hit: () => tone(180, 0.14, "sawtooth", 0.07, -90),
  block: () => tone(240, 0.1, "square", 0.04, -60),
  sap: () => { tone(880, 0.1, "sine", 0.06); setTimeout(() => tone(1320, 0.12, "sine", 0.05), 70); },
  coin: () => { tone(1046, 0.08, "square", 0.04); setTimeout(() => tone(1568, 0.14, "square", 0.04), 60); },
  hurt: () => tone(140, 0.2, "sawtooth", 0.08, -60),
  draft: () => tone(523, 0.12, "triangle", 0.06, 260),
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.22, "triangle", 0.08), i * 130)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.26, "triangle", 0.08), i * 160)),
  click: () => tone(440, 0.05, "triangle", 0.04),
};
