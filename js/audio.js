/* Kagoj Cup - every sound is made here with WebAudio, so there are no sound files */
const Sound = (() => {
  let ac = null, out = null, noise = null, on = true;
  try { on = localStorage.getItem('kagoj-sound') !== 'off'; } catch (e) {}
  function wake() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC(); out = ac.createGain(); out.gain.value = on ? .7 : 0; out.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function hiss(freq, q, vol, len, type = 'bandpass', attack = .002, delay = 0) {
    if (!ac) return; const t = ac.currentTime + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(vol, .0002), t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + len + .05);
  }
  function tone(f0, f1, vol, len, type = 'sine', delay = 0) {
    if (!ac) return; const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + .02);
  }
  const lvl = v => Math.min(1, v / 22);
  return {
    wake,
    toggle() { on = !on; wake(); if (out) out.gain.value = on ? .7 : 0; try { localStorage.setItem('kagoj-sound', on ? 'on' : 'off'); } catch (e) {} return on; },
    get on() { return on; },
    tap(p) { hiss(2600, .8, .35 + p * .4, .07); tone(190, 70, .4 + p * .3, .09); },
    place() { hiss(1700, 1, .16, .05); tone(150, 90, .14, .05); },
    hit(type, v) {
      const k = lvl(v);
      if (type === 'card') { hiss(1900, 1.1, .1 + k * .5, .08); hiss(5200, 2, k * .2, .05); }
      if (type === 'rail') { tone(820, 520, .08 + k * .3, .07, 'triangle'); hiss(2400, 2, k * .25, .03); }
      if (type === 'post') { tone(1350, 1180, .3, .22, 'triangle'); tone(2280, 2200, .12, .18); }
      if (type === 'net') hiss(3600, .6, .1 + k * .2, .16);
      if (type === 'bounce') tone(300, 160, .08 + k * .2, .05, 'triangle');
    },
    whistle() { for (const d of [0, .16]) { tone(2350, 2300, .13, d ? .3 : .11, 'square', d); tone(2430, 2390, .1, d ? .3 : .11, 'square', d); } },
    cheer() { hiss(950, .5, .5, 2.4, 'bandpass', .25); hiss(1700, .7, .25, 1.9, 'bandpass', .35); [523, 659, 784, 1046].forEach((f, i) => tone(f, f, .12, .28, 'triangle', .05 + i * .09)); },
    groan() { hiss(420, .8, .3, 1.1, 'bandpass', .2); }
  };
})();
