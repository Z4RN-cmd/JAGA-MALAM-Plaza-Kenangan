/* AI enam pencuri. Setiap ancaman punya tanda (suara + teks) dan waktu reaksi. */
'use strict';
G.enemies = {
  /* rute antar-kamera; 'ENTRY' = tiba di pos */
  ROUTES: {
    copet:   { start: [7], 7: [1, 1, 2], 2: [1, 4], 1: [8, 8, 4], 4: [8], 8: ['ENTRY'] },
    congkel: { start: [6], 6: [4, 2], 4: [2, 'ENTRY'], 2: ['ENTRY'] },
    vent:    { start: [3], 3: [5, 1], 1: [5], 5: ['ENTRY'] },
  },

  create() {
    const walker = key => ({ stage: 'walk', room: this.ROUTES[key].start[0], mt: 12 + G.rand(0, 5), at: 0, boss: false });
    return {
      copet: walker('copet'),
      congkel: Object.assign(walker('congkel'), { progress: 0, scared: 0, sfx: 0 }),
      vent: Object.assign(walker('vent'), { side: 'L', sfx: 0 }),
      hacker: { active: false, at: 0, mt: 25, boss: false, sfx: 0 },
      mimic: { active: false, room: 1, at: 0, mt: 25, moved: false, warned: false, boss: false },
      gembok: { mt: 40, invade: null, at: 0 },
    };
  },

  /* Level efektif: naik sedikit pada 02.00 dan 04.00 */
  level(type) {
    const r = G.run, base = r.levels[type];
    if (!base) return 0;
    if (r.mode !== 'story') return base;
    return Math.min(20, base + Math.floor(r.t / (2 * G.HOUR)));
  },

  seen(type) {
    const s = G.save.data.seen;
    if (!s[type]) { s[type] = true; G.save.write(); }
  },

  /* di atas level 10 pencuri juga bergerak lebih sering */
  interval(lv) { return G.rand(4, 6) * (1 - Math.max(0, (lv || 0) - 10) * 0.04); },
  roll(lv) { return Math.random() < (lv + 2) / 24; },

  retreat(key) {
    const e = G.run.th[key];
    e.stage = 'walk'; e.room = this.ROUTES[key].start[0]; e.boss = false;
    e.mt = G.rand(8, 14); e.progress = 0; e.scared = 0;
  },

  walk(key, dt) {
    const e = G.run.th[key], lv = this.level(key);
    if (!lv) return;
    e.mt -= dt;
    if (e.mt > 0) return;
    e.mt = this.interval(lv);
    if (!this.roll(lv)) return;
    const next = G.pick(this.ROUTES[key][e.room]);
    if (next === 'ENTRY') this.enter(key);
    else e.room = next;
  },

  enter(key, boss) {
    const r = G.run, e = r.th[key], lv = boss ? this.level('gembok') : this.level(key);
    e.boss = !!boss;
    this.seen(boss ? 'gembok' : key);
    if (key === 'copet') {
      e.stage = 'door';
      e.at = Math.max(4, 7.5 - lv * 0.18) + r.up.hinge * 0.6;
      G.audio.steps(-0.8, 5); G.cue('qStep');
    } else if (key === 'congkel') {
      e.stage = 'door'; e.progress = 0; e.scared = 0; e.sfx = 0;
      e.at = Math.max(7, 14 - lv * 0.35);
    } else {
      e.stage = 'duct'; e.side = Math.random() < 0.5 ? 'L' : 'R'; e.sfx = 0;
      e.at = Math.max(5.5, 10 - lv * 0.22);
    }
  },

  update(dt) {
    const r = G.run, th = r.th;
    this.updateGembok(dt);
    if (th.gembok.invade) return;              // ancaman lain menunggu (adil)

    // 1. Si Copet
    const c = th.copet;
    if (c.stage === 'walk') this.walk('copet', dt);
    else {
      c.at -= dt;
      if (c.at <= 0) {
        if (r.door) { G.audio.bang(-0.8); G.cue('qBang'); this.retreat('copet'); }
        else return G.kill(c.boss ? 'gembok' : 'copet');
      }
    }

    // 2. Si Congkel
    const k = th.congkel;
    if (k.stage === 'walk') this.walk('congkel', dt);
    else {
      k.sfx -= dt;
      if (k.sfx <= 0) { k.sfx = 2.2; G.audio.metal(0.8); G.cue('qMetal'); }
      if (r.alarm) {
        k.scared += dt;
        if (k.scared >= 2.5) { G.cue('qFlee'); this.retreat('congkel'); }
      } else {
        k.progress += dt / k.at;
        k.scared = Math.max(0, k.scared - dt * 0.5);
        if (k.progress >= 1) return G.kill(k.boss ? 'gembok' : 'congkel');
      }
    }

    // 3. Si Ventilasi
    const v = th.vent;
    if (v.stage === 'walk') this.walk('vent', dt);
    else {
      v.sfx -= dt;
      if (v.sfx <= 0) { v.sfx = 2.5; G.audio.dust(v.side === 'L' ? -0.9 : 0.9); G.cue(v.side === 'L' ? 'qVentL' : 'qVentR'); }
      v.at -= dt;
      if (v.at <= 0) {
        if (r['vent' + v.side]) { G.audio.bang(v.side === 'L' ? -0.8 : 0.8); G.cue('qVentGo'); this.retreat('vent'); }
        else return G.kill(v.boss ? 'gembok' : 'vent');
      }
    }

    // 4. Si Peretas
    const h = th.hacker;
    if (!h.active) {
      const lv = this.level('hacker');
      if (lv) {
        h.mt -= dt;
        if (h.mt <= 0) { h.mt = this.interval(lv); if (Math.random() < lv / 60) this.hack(); }
      }
    } else if (r.reboot <= 0) {                 // waktu berhenti selama reboot
      h.at -= dt; h.sfx -= dt;
      if (h.sfx <= 0) { h.sfx = h.at < 10 ? 1.2 : 4; G.audio.glitch(); G.cue('qHack'); }
      if (h.at <= 0) return G.kill(h.boss ? 'gembok' : 'hacker');
    }

    // 5. Si Penyamar
    const m = th.mimic;
    if (!m.active) {
      const lv = this.level('mimic');
      if (lv) {
        m.mt -= dt;
        if (m.mt <= 0) { m.mt = this.interval(lv); if (Math.random() < lv / 50) this.disguise(); }
      }
    } else if (r.reboot <= 0 && !h.active) {    // tidak menghukum saat kamera buta
      m.at -= dt;
      if (!m.moved && m.at < m.total * 0.55) { m.moved = true; m.room = this.mimicRoom(m.room); G.audio.creak(0); G.cue('qMimic'); }
      if (!m.warned && m.at < 10) { m.warned = true; G.audio.creak(0); G.cue('qMimicNear'); }
      if (m.at <= 0) return G.kill(m.boss ? 'gembok' : 'mimic');
    }
  },

  hack(boss) {
    const h = G.run.th.hacker;
    h.active = true; h.boss = !!boss; h.sfx = 0;
    h.at = Math.max(18, 34 - this.level(boss ? 'gembok' : 'hacker') * 0.7);
    this.seen(boss ? 'gembok' : 'hacker');
  },

  disguise(boss) {
    const m = G.run.th.mimic;
    m.active = true; m.boss = !!boss; m.moved = false; m.warned = false;
    m.room = this.mimicRoom(0);
    m.total = m.at = Math.max(26, 48 - this.level(boss ? 'gembok' : 'mimic'));
    this.seen(boss ? 'gembok' : 'mimic');
    G.audio.creak(0); G.cue('qMimic');
  },

  mimicRoom(not) {
    let n;
    do { n = 1 + Math.floor(Math.random() * 8); } while (n === not);
    return n;
  },

  onSpeaker(room) {
    const m = G.run.th.mimic;
    if (!m.active) return;
    if (m.room === room) { m.active = false; m.mt = G.rand(18, 28); G.cue('qMimicGone'); }
    else { m.at = Math.max(6, m.at - 6); G.cue('qMimicWrong'); }
  },

  onRebooted() {
    const h = G.run.th.hacker;
    if (h.active) { h.active = false; h.mt = G.rand(22, 34); G.cue('qHackOk'); }
  },

  /* 6. Juragan Gembok: meniru anak buah, atau masuk ke pos */
  updateGembok(dt) {
    const r = G.run, th = r.th, g = th.gembok;
    if (g.invade === 'warn') {
      g.at -= dt;
      if (g.at <= 0) {
        if (!r.hidden) return G.kill('gembok');
        g.invade = 'walk'; g.at = 7; G.audio.steps(0, 9, 0.7); G.cue('qHold');
      }
      return;
    }
    if (g.invade === 'walk') {
      if (!r.hidden) return G.kill('gembok');
      g.at -= dt;
      if (g.at <= 0) { g.invade = null; g.mt = G.rand(30, 45); G.cue('qGone'); G.save.unlock('hide'); }
      return;
    }
    const lv = this.level('gembok');
    if (!lv) return;
    g.mt -= dt;
    if (g.mt > 0) return;
    g.mt = this.interval(lv);
    if (Math.random() >= lv / 40) return;
    const choices = ['invade'];
    if (th.copet.stage === 'walk') choices.push('copet');
    if (th.congkel.stage === 'walk') choices.push('congkel');
    if (th.vent.stage === 'walk') choices.push('vent');
    if (!th.hacker.active) choices.push('hacker');
    if (!th.mimic.active) choices.push('mimic');
    const what = G.pick(choices);
    g.mt = G.rand(18, 28) * (1 - Math.max(0, lv - 10) * 0.05);
    this.seen('gembok');
    if (what === 'invade') this.invade();
    else {
      G.audio.keys(0); G.cue('qBoss');
      if (what === 'hacker') this.hack(true);
      else if (what === 'mimic') this.disguise(true);
      else this.enter(what, true);
    }
  },

  invade() {
    const g = G.run.th.gembok;
    g.invade = 'warn';
    g.at = Math.max(3.5, 6 - this.level('gembok') * 0.1);
    G.audio.keys(0); G.cue('qInvade', null, g.at);
  },
};
