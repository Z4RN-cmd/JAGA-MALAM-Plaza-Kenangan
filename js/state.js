/* Namespace global, konstanta, dan state satu permainan. */
'use strict';
const G = {
  HOUR: 60,               // 1 jam game = 60 detik nyata
  NIGHT_LEN: 360,         // 00.00 - 06.00
  TYPES: ['copet', 'congkel', 'vent', 'hacker', 'mimic', 'gembok'],
  run: null,
  $: id => document.getElementById(id),
  rand: (a, b) => a + Math.random() * (b - a),
  pick: arr => arr[Math.floor(Math.random() * arr.length)],
  clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
  setText(el, text) { if (el.textContent !== text) el.textContent = text; },
};

/* mode: 'story' | 'custom' | 'endless' */
G.newRun = function (mode, night, levels, mods) {
  const up = G.save.data.up;
  return {
    mode, night, levels: Object.assign({ copet: 0, congkel: 0, vent: 0, hacker: 0, mimic: 0, gembok: 0 }, levels),
    mods: Object.assign({ wasteful: false, nomap: false, blackout: false }, mods),
    // Upgrade toko hanya berlaku di mode cerita.
    up: mode === 'story' ? Object.assign({}, up) : { battery: 0, camera: 0, hinge: 0 },
    t: 0, power: 100, usage: 0,
    door: false, ventL: false, ventR: false,
    cam: false, camId: 1, light: false, alarm: false, hidden: false,
    reboot: 0, speakerCd: 0,
    outage: null, cranks: 0,
    paused: false, over: false, death: null,
    flickerT: 0, blackoutT: 0, blackoutNext: G.rand(30, 60),
    phoneNext: G.rand(70, 140), annNext: G.rand(25, 60), shuffleNext: 15,
    mannSeed: 1, hour: 0,
    tapeRoom: 1 + Math.floor(Math.random() * 8),
  };
};
