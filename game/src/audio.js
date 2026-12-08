// Spice Derby — audio.js
// All sound is synthesized live with the Web Audio API: no audio files,
// no network, nothing to download. Whistle, boot on ball, crowd roar and
// the goal horn are built from oscillators and filtered noise.

export function createAudio() {
  let ctx = null;
  let crowdGain = null;
  let crowdSrc = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      // A looping bed of crowd murmur, quiet until a goal lifts it.
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      crowdSrc = ctx.createBufferSource();
      crowdSrc.buffer = buf;
      crowdSrc.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 480;
      filter.Q.value = 0.6;
      crowdGain = ctx.createGain();
      crowdGain.gain.value = 0.0;
      crowdSrc.connect(filter).connect(crowdGain).connect(ctx.destination);
      crowdSrc.start();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = null) {
    const c = ensure();
    if (!c || muted) return;
    try {
      const t0 = c.currentTime + when;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g).connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch { /* sound is decoration; never break the game */ }
  }

  function noiseBurst(dur, vol, freq = 1200) {
    const c = ensure();
    if (!c || muted) return;
    try {
      const t0 = c.currentTime;
      const len = Math.floor(c.sampleRate * dur);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource();
      src.buffer = buf;
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = freq;
      const g = c.createGain();
      g.gain.value = vol;
      src.connect(filter).connect(g).connect(c.destination);
      src.start(t0);
    } catch { /* ignore */ }
  }

  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    kick(power = 0.6) {
      noiseBurst(0.09, 0.25 + power * 0.4, 900);
      tone(150, 0.08, 'sine', 0.25 + power * 0.3, 0, 70);
    },
    whistle(blasts = 1) {
      for (let i = 0; i < blasts; i++) tone(2350, 0.22, 'square', 0.11, i * 0.3);
    },
    fullTimeWhistle() {
      tone(2350, 0.25, 'square', 0.11, 0);
      tone(2350, 0.25, 'square', 0.11, 0.32);
      tone(2350, 0.6, 'square', 0.12, 0.64);
    },
    goalCheer() {
      // The crowd bed swells, then a horn and a cheer burst.
      if (crowdGain && ctx) {
        try {
          crowdGain.gain.cancelScheduledValues(ctx.currentTime);
          crowdGain.gain.setValueAtTime(0.16, ctx.currentTime);
          crowdGain.gain.exponentialRampToValueAtTime(0.02, ctx.currentTime + 3.2);
        } catch { /* ignore */ }
      }
      tone(392, 0.7, 'sawtooth', 0.07, 0, 392);
      tone(523, 0.7, 'sawtooth', 0.07, 0.05, 523);
      noiseBurst(1.4, 0.5, 2400);
    },
    setCrowd(level) {
      // level 0..1: background murmur follows the excitement.
      if (crowdGain && ctx && !muted) {
        try { crowdGain.gain.setTargetAtTime(0.008 + level * 0.03, ctx.currentTime, 0.4); } catch { /* ignore */ }
      }
    },
  };
}
