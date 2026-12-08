// Harbor Cup Soccer — every sound is synthesised with WebAudio: no audio
// files, no network. Whistles, boot thumps, a crowd that swells when the
// ball crosses the line, and a goal horn. Safe to call before any gesture:
// the context is created lazily and every call is guarded.
let ctx = null;
let muted = false;
let crowdGain = null;
let crowdSrc = null;

function ac() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    // A looping crowd bed: filtered noise, quiet until a goal swells it.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    crowdSrc = ctx.createBufferSource();
    crowdSrc.buffer = buf;
    crowdSrc.loop = true;
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = 480;
    filt.Q.value = 0.6;
    crowdGain = ctx.createGain();
    crowdGain.gain.value = 0.0;
    crowdSrc.connect(filt).connect(crowdGain).connect(ctx.destination);
    crowdSrc.start();
  } catch {
    ctx = null;
  }
  return ctx;
}

export function ensureAudio() {
  const c = ac();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

export function setMuted(m) {
  muted = m;
  if (crowdGain) crowdGain.gain.value = 0;
}
export function isMuted() {
  return muted;
}

function tone(freq, dur, type, vol, when = 0, slideTo = null) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  try {
    const t0 = c.currentTime + when;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(c.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  } catch { /* audio is garnish, never a crash */ }
}

function noiseBurst(dur, vol, freq) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  try {
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filt = c.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = freq;
    const g = c.createGain();
    g.gain.value = vol;
    src.connect(filt).connect(g).connect(c.destination);
    src.start();
  } catch { /* garnish */ }
}

export function playKick(power = 1) {
  noiseBurst(0.09, 0.5 * power, 900);
  tone(140, 0.1, 'sine', 0.4 * power, 0, 60);
}

export function playWhistle(times = 1) {
  // A pea whistle: two close tones beating against each other.
  for (let i = 0; i < times; i++) {
    tone(2350, 0.32, 'square', 0.12, i * 0.45);
    tone(2480, 0.32, 'square', 0.08, i * 0.45);
  }
}

export function playClick() {
  tone(880, 0.06, 'sine', 0.2);
}

export function playCheer(big = false) {
  if (muted) return;
  const c = ac();
  if (!c || !crowdGain) return;
  try {
    const t = c.currentTime;
    crowdGain.gain.cancelScheduledValues(t);
    crowdGain.gain.setValueAtTime(crowdGain.gain.value, t);
    crowdGain.gain.linearRampToValueAtTime(big ? 0.5 : 0.22, t + 0.15);
    crowdGain.gain.exponentialRampToValueAtTime(0.03, t + (big ? 3.2 : 1.4));
  } catch { /* garnish */ }
}

export function playGoalHorn() {
  // Three-note horn, then the crowd takes over.
  tone(196, 0.9, 'sawtooth', 0.16, 0);
  tone(262, 0.9, 'sawtooth', 0.16, 0);
  tone(330, 0.9, 'sawtooth', 0.14, 0);
  playCheer(true);
}

export function playSave() {
  noiseBurst(0.15, 0.35, 1400);
  playCheer(false);
}
