/* Mode cerita: 6 malam, tutorial, rekaman, telepon, toko, dan ending. */
'use strict';
G.nights = {
  /* copet, congkel, vent, hacker, mimic, gembok */
  LEVELS: [
    [5, 0, 0, 0, 0, 0],
    [6, 5, 0, 0, 0, 0],
    [6, 5, 6, 0, 0, 0],
    [7, 6, 6, 6, 0, 0],
    [7, 6, 7, 6, 7, 0],
    [7, 7, 7, 6, 7, 9],
  ],
  PRICES: [250, 450, 700],
  tutStep: 0,

  clock() {
    const h = Math.floor(G.run.t / G.HOUR), m = Math.floor((G.run.t % G.HOUR) / G.HOUR * 60);
    return String(h % 24).padStart(2, '0') + '.' + String(m).padStart(2, '0');
  },

  start(night) {
    const levels = {};
    G.TYPES.forEach((t, i) => { levels[t] = this.LEVELS[night - 1][i]; });
    G.save.data.night = night; G.save.data.started = true; G.save.write();
    G.begin(G.newRun('story', night, levels));
    if (night === 1) { this.tutStep = 1; this.showTut(); }
    else G.say('tape' + night, 9);
  },

  showTut() {
    const on = this.tutStep >= 1 && this.tutStep <= 4;
    G.$('tut').classList.toggle('hidden', !on);
    if (!on) return;
    G.setText(G.$('tut-text'), G.t('tut' + this.tutStep));
    G.setText(G.$('b-tut'), G.t('next'));
  },

  nextTut() {
    this.tutStep++;
    if (this.tutStep > 4) { this.tutStep = 0; G.say('tape1', 9); }
    this.showTut();
  },

  foundTape(n) {
    const d = G.save.data;
    if (d.tapes.includes(n)) return;
    d.tapes.push(n); G.save.write();
    G.cue('qTape');
    G.say('kaset' + n, 10);
    if (d.tapes.length === 6) G.save.unlock('tapes');
  },

  /* Kejadian suasana: pengumuman, telepon, kedipan, manekin bergeser */
  events(dt) {
    const r = G.run;
    r.shuffleNext -= dt;
    if (r.shuffleNext <= 0) { r.shuffleNext = G.rand(12, 25); r.mannSeed = 1 + Math.floor(Math.random() * 50); }
    r.flickerT -= dt;
    if (r.flickerT < -G.rand(8, 40)) r.flickerT = 0.5;
    r.annNext -= dt;
    if (r.annNext <= 0 && !G.subtitle.key) {
      r.annNext = G.rand(60, 100);
      G.audio.chime(); G.say('ann' + (1 + Math.floor(Math.random() * 4)), 6);
    }
    r.phoneNext -= dt;
    if (r.phoneNext <= 0) {
      r.phoneNext = G.rand(100, 160);
      this.phoneT = 8; G.audio.ring();
      G.$('phone').classList.remove('hidden');
      G.setText(G.$('ph-text'), G.t('qPhone'));
      G.setText(G.$('b-answer'), G.t('answer'));
      G.setText(G.$('b-ignore'), G.t('ignore'));
    }
    if (this.phoneT > 0) { this.phoneT -= dt; if (this.phoneT <= 0) this.hangUp(false); }
    if (r.mods.blackout) {
      r.blackoutNext -= dt;
      if (r.blackoutNext <= 0) { r.blackoutNext = G.rand(25, 50); r.blackoutT = G.rand(3, 6); G.cue('qBlackout'); }
    }
    r.blackoutT -= dt;
  },

  hangUp(answer) {
    this.phoneT = 0;
    G.$('phone').classList.add('hidden');
    if (answer) G.say('call' + (1 + Math.floor(Math.random() * 4)), 7);
  },

  win() {
    const d = G.save.data, n = G.run.night;
    G.save.unlock('night1');
    if (G.run.power >= 40) G.save.unlock('thrift');
    let pay = 0;
    if (n >= d.maxNight && !(n === 6 && d.finished)) pay = 300 + n * 50;   // tidak bisa "farming" gaji
    d.money += pay;
    if (n < 6) { d.night = n + 1; d.maxNight = Math.max(d.maxNight, n + 1); G.save.write(); G.show(() => this.shopScreen(pay, n + 1)); }
    else {
      d.finished = true; d.night = 6; G.save.write();
      const secret = d.tapes.length === 6;
      G.save.unlock('story');
      if (secret) G.save.unlock('secret');
      G.show(() => G.render(
        '<h2>' + G.t('winTitle') + '</h2><h2>' + G.t(secret ? 'endB' : 'endA') + '</h2><p>' + G.t(secret ? 'endBText' : 'endAText') + '</p>' +
        G.btn('menu', 'menu'), { menu: () => G.menu() }));
    }
  },

  shopScreen(pay, next) {
    const d = G.save.data;
    const card = (key, name) => {
      const lv = d.up[key], price = this.PRICES[lv];
      return '<div class="card"><div class="grow"><b>' + G.t(name) + '</b> ' + '●'.repeat(lv) + '○'.repeat(3 - lv) + '<br>' + G.t(name + 'D') + '</div>' +
        '<button data-a="' + key + '"' + (lv >= 3 || d.money < price ? ' disabled' : '') + '>' + (lv >= 3 ? G.t('maxed') : G.t('buy', { m: price })) + '</button></div>';
    };
    const buy = key => () => {
      const price = this.PRICES[d.up[key]];
      if (d.up[key] < 3 && d.money >= price) { d.money -= price; d.up[key]++; G.save.write(); G.audio.click(); G.refresh(); }
    };
    G.render(
      '<h2>' + G.t('winTitle') + '</h2><p>' + G.t('salary', { m: pay }) + '</p><h2>' + G.t('shop') + '</h2><p>' + G.t('money', { m: d.money }) + '</p>' +
      card('battery', 'upBattery') + card('camera', 'upCamera') + card('hinge', 'upHinge') +
      G.btn('go', 'toNight', { n: next }) + G.btn('menu', 'menu'),
      { battery: buy('battery'), camera: buy('camera'), hinge: buy('hinge'), go: () => this.start(next), menu: () => G.menu() });
  },
};
