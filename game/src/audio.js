// audio.js — every sound synthesised with WebAudio: card slides, lantern chimes, harbour air.
// No audio files, no network. Starts only after a user gesture, as browsers require.

let ctx = null;
let master = null;
let muted = false;
let ambienceTimer = null;

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export function isMuted() { return muted; }

function ensureContext() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  startAmbience();
  return ctx;
}

function tone(freq, { type = 'sine', dur = 0.25, gain = 0.18, when = 0, glide = null } = {}) {
  if (!ensureContext() || muted) return;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (glide) osc.frequency.exponentialRampToValueAtTime(glide, t + dur);
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(gain, t + 0.015);
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(env).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

function noiseBurst({ dur = 0.12, gain = 0.08, freq = 1800, when = 0 } = {}) {
  if (!ensureContext() || muted) return;
  const t = ctx.currentTime + when;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const env = ctx.createGain();
  env.gain.value = gain;
  src.connect(filter).connect(env).connect(master);
  src.start(t);
}

// A soft harbour bed: slow filtered noise swells, like water under the docks.
function startAmbience() {
  if (ambienceTimer || !ctx) return;
  const swell = () => {
    if (!muted) noiseBurst({ dur: 2.4, gain: 0.018, freq: 420 + Math.random() * 160 });
    ambienceTimer = setTimeout(swell, 2600 + Math.random() * 1800);
  };
  swell();
}

export const sfx = {
  unlock() { ensureContext(); },
  select() { tone(660, { type: 'triangle', dur: 0.09, gain: 0.08 }); },
  deal() { noiseBurst({ dur: 0.09, gain: 0.06, freq: 2400 }); },
  play() {
    noiseBurst({ dur: 0.14, gain: 0.1, freq: 1500 });
    tone(392, { type: 'triangle', dur: 0.16, gain: 0.1, when: 0.03 });
  },
  keeperPlay() {
    noiseBurst({ dur: 0.14, gain: 0.08, freq: 900 });
    tone(262, { type: 'triangle', dur: 0.18, gain: 0.09, when: 0.03 });
  },
  denied() { tone(180, { type: 'square', dur: 0.12, gain: 0.05, glide: 140 }); },
  lantern(step = 0) {
    const scale = [523.25, 587.33, 659.25, 783.99, 880];
    tone(scale[Math.min(step, scale.length - 1)], { type: 'sine', dur: 0.7, gain: 0.16 });
    tone(scale[Math.min(step, scale.length - 1)] * 2, { type: 'sine', dur: 0.4, gain: 0.05 });
  },
  hurt() { tone(220, { type: 'sawtooth', dur: 0.22, gain: 0.06, glide: 130 }); },
  sweep() { [523, 659, 784, 1047].forEach((f, i) => tone(f, { dur: 0.5, gain: 0.14, when: i * 0.11 })); },
  win() { [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.8, gain: 0.15, when: i * 0.14 })); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.7, gain: 0.12, when: i * 0.18 })); },
};
