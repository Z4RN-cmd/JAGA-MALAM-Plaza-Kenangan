/* Custom Night, Endless, dan Galeri. */
'use strict';
G.custom = {
  levels: { copet: 8, congkel: 8, vent: 8, hacker: 8, mimic: 8, gembok: 5 },
  mods: { wasteful: false, nomap: false, blackout: false },
  PRESETS: {
    pSantai: [3, 3, 3, 3, 3, 0],
    pLembur: [8, 8, 8, 7, 7, 5],
    pMimpi:  [14, 14, 14, 13, 13, 12],
    pMax:    [20, 20, 20, 20, 20, 20],
  },
  ACH: ['night1', 'story', 'secret', 'tapes', 'crank', 'hide', 'thrift', 'custom', 'stars', 'endless'],

  stars(levels, mods) {
    const sum = G.TYPES.reduce((a, t) => a + levels[t], 0) + Object.values(mods).filter(Boolean).length * 8;
    if (sum <= 0) return 0;
    return sum >= 120 ? 5 : sum >= 90 ? 4 : sum >= 60 ? 3 : sum >= 30 ? 2 : 1;
  },
  starText: n => '★'.repeat(n) + '☆'.repeat(5 - n),

  screen() {
    const rows = G.TYPES.map(t =>
      '<div class="card"><span style="width:150px">' + G.t('n_' + t) + '</span><input type="range" min="0" max="20" value="' + this.levels[t] + '" data-lv="' + t + '"><b id="v-' + t + '">' + this.levels[t] + '</b></div>').join('');
    const presets = Object.keys(this.PRESETS).map(p => '<button data-a="' + p + '">' + G.t(p) + '</button>').join('');
    const mods = [['wasteful', 'mWasteful'], ['nomap', 'mNomap'], ['blackout', 'mBlackout']]
      .map(([k, l]) => '<button data-a="m_' + k + '" class="' + (this.mods[k] ? 'on' : '') + '">' + G.t(l) + '</button>').join('');
    const acts = {
      go: () => this.startCustom(), back: () => G.menu(),
    };
    Object.keys(this.PRESETS).forEach(p => { acts[p] = () => { G.TYPES.forEach((t, i) => { this.levels[t] = this.PRESETS[p][i]; }); G.refresh(); }; });
    Object.keys(this.mods).forEach(k => { acts['m_' + k] = () => { this.mods[k] = !this.mods[k]; G.refresh(); }; });
    G.render('<h2>' + G.t('customTitle') + '</h2><div class="row">' + presets + '</div>' + rows + '<div class="row">' + mods + '</div>' +
      '<p id="rate">' + G.t('rating', { s: this.starText(this.stars(this.levels, this.mods)) }) + '<br>' + G.t('best', { s: this.starText(G.save.data.stars) }) + '</p>' +
      G.btn('go', 'start') + G.btn('back', 'back'), acts);
    G.$('screen').querySelectorAll('[data-lv]').forEach(el => {
      el.oninput = () => {
        this.levels[el.dataset.lv] = +el.value;
        G.$('v-' + el.dataset.lv).textContent = el.value;
        G.$('rate').firstChild.textContent = G.t('rating', { s: this.starText(this.stars(this.levels, this.mods)) });
      };
    });
  },

  startCustom() {
    G.begin(G.newRun('custom', 0, this.levels, this.mods));
  },

  winCustom() {
    const n = this.stars(G.run.levels, G.run.mods), d = G.save.data;
    d.stars = Math.max(d.stars, n); G.save.write();
    if (n > 0) G.save.unlock('custom');
    if (n === 5) G.save.unlock('stars');
    G.show(() => G.render('<h2>' + G.t('winTitle') + '</h2><p>' + G.t('customWin', { s: this.starText(n) }) + '</p>' + G.btn('again', 'retry') + G.btn('menu', 'menu'),
      { again: () => this.startCustom(), menu: () => G.menu() }));
  },

  /* ---------- Endless ---------- */
  time: s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'),

  endlessScreen() {
    G.render('<h2>' + G.t('endlessTitle') + '</h2><p>' + G.t('endlessDesc') + '</p><p>' + G.t('record', { t: this.time(G.save.data.best) }) + '</p>' + G.btn('go', 'start') + G.btn('back', 'back'),
      { go: () => this.startEndless(), back: () => G.menu() });
  },

  startEndless() {
    G.begin(G.newRun('endless', 0, { copet: 4 }));
  },

  /* Pencuri baru muncul tiap menit, level terus naik */
  ramp() {
    const r = G.run;
    G.TYPES.forEach((t, i) => {
      const since = r.t - [0, 60, 120, 180, 240, 360][i];
      r.levels[t] = since < 0 ? 0 : Math.min(20, 4 + Math.floor(since / 45));
    });
    const hour = Math.floor(r.t / G.HOUR);
    if (hour > r.hour) { r.hour = hour; r.power = Math.min(100, r.power + 14); }
    if (r.t >= 300) G.save.unlock('endless');
  },

  /* ---------- Galeri ---------- */
  gallery(tab) {
    const d = G.save.data;
    let body = '';
    if (tab === 'gThieves') body = G.TYPES.map(t =>
      '<div class="card' + (d.seen[t] ? '' : ' dim') + '"><canvas width="96" height="96" data-face="' + t + '"></canvas><div class="grow">' +
      (d.seen[t] ? '<b>' + G.t('n_' + t) + '</b><br>' + G.t('d_' + t) + '<br><i>' + G.t('tip_' + t) + '</i>' : G.t('unknown')) + '</div></div>').join('');
    const acts = {
      back: () => { G.audio.stopVoice(); G.menu(); },
      gThieves: () => G.show(() => this.gallery('gThieves')),
      gTapes: () => G.show(() => this.gallery('gTapes')),
      gAch: () => G.show(() => this.gallery('gAch')),
    };
    if (tab === 'gTapes') {
      for (let n = 1; n <= 6; n++) {
        // rekaman pengantar terbuka setelah malamnya dicapai; kaset harus ditemukan
        const intro = d.started && n <= d.maxNight, found = d.tapes.includes(n);
        const item = (ok, key, label) => {
          if (!ok) return '<div class="card dim">' + label + ' · ' + G.t('notFound') + '</div>';
          acts[key] = () => { G.audio.stopVoice(); if (!G.audio.darto(key)) G.audio.voice(4); G.$('tx-' + key).textContent = G.t(key); };
          return '<div class="card"><div class="grow" id="tx-' + key + '">' + label + '</div><button data-a="' + key + '">' + G.t('play') + '</button></div>';
        };
        body += item(intro, 'tape' + n, G.t('night', { n })) + item(found, 'kaset' + n, '📼 ' + n);
      }
    }
    if (tab === 'gAch') body = this.ACH.map(a => '<div class="card' + (d.ach[a] ? '' : ' dim') + '">' + (d.ach[a] ? '★ ' : '☆ ') + G.t('a_' + a) + '</div>').join('');
    G.render('<h2>' + G.t('gallery') + '</h2><div class="row">' + ['gThieves', 'gTapes', 'gAch'].map(k => '<button data-a="' + k + '" class="' + (k === tab ? 'on' : '') + '">' + G.t(k) + '</button>').join('') + '</div>' + body + G.btn('back', 'back'), acts);
    G.$('screen').querySelectorAll('[data-face]').forEach(c => {
      if (d.seen[c.dataset.face]) G.office.drawFace(c.getContext('2d'), c.dataset.face, 48, 52, 38);
    });
  },
};
