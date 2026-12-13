/* Ember Deck — WebAudio synthesized sound, no audio files. */
'use strict';
window.ED = window.ED || {};
ED.audio = (function () {
  let ctx = null, master = null, enabled = true;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.5;
      master.connect(ctx.destination);
      return true;
    } catch (e) { return false; }
  }
  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!enabled || !ensure()) return;
    const t0 = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol || 0.25, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function noise(dur, vol, freq, delay) {
    if (!enabled || !ensure()) return;
    const t0 = ctx.currentTime + (delay || 0);
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass';
    f.frequency.value = freq || 1200; f.Q.value = 0.8;
    const g = ctx.createGain(); g.gain.value = vol || 0.3;
    src.connect(f); f.connect(g); g.connect(master); src.start(t0);
  }
  return {
    toggle: function () { enabled = !enabled; return enabled; },
    isOn: function () { return enabled; },
    click: function () { tone(660, 0.07, 'triangle', 0.18); },
    draw: function () { noise(0.12, 0.12, 2400); },
    playCard: function () { noise(0.16, 0.2, 1600); tone(440, 0.12, 'triangle', 0.16, 660); },
    slash: function () { noise(0.18, 0.35, 3200); tone(900, 0.14, 'sawtooth', 0.1, 180); },
    hit: function () { tone(140, 0.18, 'square', 0.22, 60); noise(0.14, 0.25, 500); },
    block: function () { tone(320, 0.16, 'triangle', 0.25, 210); noise(0.1, 0.15, 900); },
    buff: function () { tone(523, 0.16, 'sine', 0.2); tone(784, 0.22, 'sine', 0.2, null, 0.1); },
    debuff: function () { tone(392, 0.2, 'sine', 0.2, 196); },
    heal: function () { tone(659, 0.2, 'sine', 0.18); tone(988, 0.3, 'sine', 0.18, null, 0.12); },
    coin: function () { tone(1320, 0.09, 'square', 0.1); tone(1760, 0.16, 'square', 0.1, null, 0.07); },
    death: function () { tone(220, 0.5, 'sawtooth', 0.18, 40); noise(0.4, 0.2, 300); },
    victory: function () {
      [523, 659, 784, 1047].forEach(function (f, i) {
        tone(f, 0.34, 'triangle', 0.22, null, i * 0.13);
      });
    },
    defeat: function () {
      [392, 330, 262, 196].forEach(function (f, i) {
        tone(f, 0.42, 'triangle', 0.2, null, i * 0.18);
      });
    },
    boss: function () { tone(98, 0.8, 'sawtooth', 0.28, 65); tone(147, 0.8, 'square', 0.14, 98, 0.05); }
  };
})();
