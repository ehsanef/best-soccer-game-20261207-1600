// Synthesized sound, no audio files: a kick thump, a pass tick, the
// referee's whistle, a goal cheer and a UI click, all from WebAudio
// oscillators and filtered noise. Created lazily on the first user gesture,
// so browsers never block it, and silenced with M.
export function createAudio() {
  let context = null;
  let muted = false;
  function ensure() {
    if (!context) {
      try { context = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
    }
    if (context && context.state === 'suspended') context.resume();
    return context;
  }
  function tone(freq, dur, type, gain, slideTo) {
    if (muted) return;
    const ctx = ensure(); if (!ctx) return;
    const osc = ctx.createOscillator(); const amp = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + dur);
  }
  function noise(dur, gain, freq) {
    if (muted) return;
    const ctx = ensure(); if (!ctx) return;
    const len = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buffer;
    const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
    const amp = ctx.createGain(); amp.gain.value = gain;
    src.connect(filter).connect(amp).connect(ctx.destination); src.start();
  }
  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    kick() { tone(140, 0.12, 'sine', 0.5, 55); noise(0.06, 0.25, 900); },
    pass() { tone(320, 0.07, 'triangle', 0.25, 210); },
    bounce() { tone(190, 0.05, 'sine', 0.18, 120); },
    whistle(long) {
      tone(2350, long ? 0.9 : 0.28, 'square', 0.12);
      tone(2480, long ? 0.9 : 0.28, 'square', 0.08);
    },
    goal() { noise(1.1, 0.5, 1200); tone(523, 0.5, 'triangle', 0.3, 784); tone(659, 0.5, 'triangle', 0.25, 880); },
    click() { tone(660, 0.05, 'triangle', 0.2); },
  };
}
