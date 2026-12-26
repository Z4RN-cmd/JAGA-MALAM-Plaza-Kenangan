/* Penyimpanan progres di localStorage (aman jika diblokir browser). */
'use strict';
G.save = {
  KEY: 'jagaMalamKenanga.v1',
  defaults() {
    return {
      v: 2, lang: null, master: 1, scare: 1, lessScare: false, lessFlicker: false,
      night: 1, maxNight: 1, started: false, finished: false, money: 0,
      up: { battery: 0, camera: 0, hinge: 0 },
      tapes: [], seen: {}, ach: {}, stars: 0, best: 0,
    };
  },
  data: null,
  load() {
    this.data = this.defaults();
    try {
      const raw = JSON.parse(localStorage.getItem(this.KEY));
      if (raw) {
        Object.assign(this.data, raw);
        if (!raw.v) { this.data.master = 1; this.data.scare = 1; }   // versi lama terlalu pelan
        this.data.up = Object.assign(this.defaults().up, raw.up);
      }
    } catch (e) { /* data rusak atau storage diblokir: pakai default */ }
  },
  write() {
    try { localStorage.setItem(this.KEY, JSON.stringify(this.data)); } catch (e) { /* abaikan */ }
  },
  resetStory() {
    Object.assign(this.data, { night: 1, maxNight: 1, started: true, money: 0, up: this.defaults().up });
    this.write();
  },
  unlock(id) {
    if (this.data.ach[id]) return;
    this.data.ach[id] = true;
    this.write();
    if (G.cue) G.cue('achGot', { a: G.t('a_' + id) });
  },
};
G.save.load();
