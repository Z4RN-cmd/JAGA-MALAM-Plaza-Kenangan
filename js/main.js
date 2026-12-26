/* Menu, pengaturan, loop permainan, input, genset, dan jumpscare. */
'use strict';
(function () {
  const $ = G.$;
  const view = $('view'), vctx = view.getContext('2d');
  const scare = $('scare'), sctx = scare.getContext('2d');

  /* ---------- Layar & tombol ---------- */
  let actions = {}, screenFn = null;
  G.render = (html, acts) => {
    actions = acts || {};
    const s = $('screen');
    s.innerHTML = '<div class="panel">' + html + '</div>';
    s.classList.remove('hidden');
  };
  G.btn = (act, key, vars, off) => '<button data-a="' + act + '"' + (off ? ' disabled' : '') + '>' + G.t(key, vars) + '</button>';
  G.show = fn => { screenFn = fn; fn(); $('screen').scrollTop = 0; };
  G.refresh = () => { const y = $('screen').scrollTop; if (screenFn) screenFn(); $('screen').scrollTop = y; };
  G.hideScreen = () => { screenFn = null; $('screen').classList.add('hidden'); };
  $('screen').addEventListener('click', e => {
    const b = e.target.closest('[data-a]');
    if (b && !b.disabled && actions[b.dataset.a]) { G.audio.click(); actions[b.dataset.a](); }
  });

  /* ---------- Teks sementara ---------- */
  let cueState = null;
  G.cue = (key, vars, dur) => { cueState = { key, vars, t: dur || 3.5 }; $('cue').textContent = G.t(key, vars); };
  G.subtitle = { key: null, t: 0 };
  G.say = (key, dur) => {
    G.subtitle = { key, t: dur };
    G.audio.stopVoice();
    // lama subtitle mengikuti panjang rekaman
    if (!G.audio.darto(key, len => { if (G.subtitle.key === key) G.subtitle.t = len + 1.5; })) G.audio.voice(Math.min(4, dur));
    $('subtitle').classList.remove('hidden');
    $('sub-text').textContent = G.t(key);
    $('b-skip').textContent = G.t('skip');
  };
  const endSay = () => { G.subtitle.key = null; G.audio.stopVoice(); $('subtitle').classList.add('hidden'); };

  /* ---------- Menu ---------- */
  function langScreen() {
    G.render('<h1>JAGA MALAM</h1><p>' + G.t('chooseLang') + '</p><button data-a="id">Bahasa Indonesia</button><button data-a="en">English</button>', {
      id: () => setLang('id', () => G.show(warnScreen)), en: () => setLang('en', () => G.show(warnScreen)),
    });
  }
  function setLang(lang, then) {
    G.save.data.lang = lang; G.save.write();
    document.documentElement.lang = lang;
    if (then) then();
  }
  function warnScreen() {
    G.render('<h1>⚠</h1><p class="warn">' + G.t('warning') + '</p>' + G.btn('ok', 'understand') + G.btn('safe', 'safeMode') + G.btn('set', 'settings'), {
      ok: () => { G.audio.init(); G.horror.preload(); G.menu(); },
      safe: () => { Object.assign(G.save.data, { lessScare: true, lessFlicker: true }); G.save.write(); G.audio.init(); G.audio.volumes(); G.horror.preload(); G.menu(); },
      set: () => { G.audio.init(); G.show(() => settingsScreen(() => G.show(warnScreen))); },
    });
  }
  function settingsScreen(back) {
    const d = G.save.data;
    const toggle = (k, label) => '<button data-a="' + k + '" class="' + (d[k] ? 'on' : '') + '">' + G.t(label) + ': ' + G.t(d[k] ? 'on' : 'off') + '</button>';
    G.render('<h2>' + G.t('settings') + '</h2>' +
      '<div class="card"><span class="grow">' + G.t('master') + '</span><input type="range" min="0" max="100" value="' + Math.round(d.master * 100) + '" data-vol="master"></div>' +
      '<div class="card"><span class="grow">' + G.t('scareVol') + '</span><input type="range" min="0" max="100" value="' + Math.round(d.scare * 100) + '" data-vol="scare"></div>' +
      toggle('lessScare', 'lessScare') + toggle('lessFlicker', 'lessFlicker') +
      '<p>' + G.t('language') + '</p><div class="row"><button data-a="id" class="' + (d.lang === 'id' ? 'on' : '') + '">Bahasa Indonesia</button><button data-a="en" class="' + (d.lang === 'en' ? 'on' : '') + '">English</button></div>' +
      G.btn('back', 'back'), {
      lessScare: () => { d.lessScare = !d.lessScare; G.save.write(); G.audio.volumes(); G.refresh(); },
      lessFlicker: () => { d.lessFlicker = !d.lessFlicker; G.save.write(); G.refresh(); },
      id: () => setLang('id', relabel), en: () => setLang('en', relabel), back,
    });
    $('screen').querySelectorAll('[data-vol]').forEach(el => {
      el.oninput = () => { d[el.dataset.vol] = el.value / 100; G.save.write(); G.audio.volumes(); };
    });
  }
  /* Ganti bahasa tanpa mengulang permainan */
  function relabel() {
    G.refresh();
    if (cueState) $('cue').textContent = G.t(cueState.key, cueState.vars);
    if (G.subtitle.key) { $('sub-text').textContent = G.t(G.subtitle.key); $('b-skip').textContent = G.t('skip'); }
    if (G.run && !G.run.over) {
      G.nights.showTut();
      $('ph-text').textContent = G.t('qPhone'); $('b-answer').textContent = G.t('answer'); $('b-ignore').textContent = G.t('ignore');
    }
  }

  G.menu = function () {
    endGame();
    G.show(() => {
      const d = G.save.data;
      const resume = d.started ? G.btn('cont', 'cont', { n: d.night }) : '';
      G.render('<h1>JAGA MALAM</h1><h2>' + G.t('subtitle') + '</h2><p>' + G.t('tagline') + '</p>' +
        resume + G.btn('story', 'story') + (d.maxNight > 1 ? G.btn('pick', 'pickNight') : '') +
        (d.finished ? G.btn('custom', 'custom') : '<button disabled>' + G.t('custom') + ' · ' + G.t('locked') + '</button>') +
        G.btn('endless', 'endless') + G.btn('gallery', 'gallery') + G.btn('set', 'settings'), {
        cont: () => G.nights.start(d.night),
        story: () => G.show(d.started ? confirmNew : introScreen),
        pick: () => G.show(pickScreen),
        custom: () => G.show(() => G.custom.screen()),
        endless: () => G.show(() => G.custom.endlessScreen()),
        gallery: () => G.show(() => G.custom.gallery('gThieves')),
        set: () => G.show(() => settingsScreen(() => G.menu())),
      });
    });
  };
  function confirmNew() {
    G.render('<p>' + G.t('confirmNew') + '</p>' + G.btn('yes', 'yes') + G.btn('no', 'no'), { yes: () => G.show(introScreen), no: () => G.menu() });
  }
  function introScreen() {
    G.render('<h2>' + G.t('night', { n: 1 }) + '</h2><p>' + G.t('intro') + '</p>' + G.btn('go', 'start') + G.btn('back', 'back'),
      { go: () => { G.save.resetStory(); G.nights.start(1); }, back: () => G.menu() });
  }
  function pickScreen() {
    const d = G.save.data, acts = { back: () => G.menu() };
    let html = '<h2>' + G.t('pickNight') + '</h2>';
    for (let n = 1; n <= d.maxNight; n++) { html += G.btn('n' + n, 'night', { n }); acts['n' + n] = () => G.nights.start(n); }
    G.render(html + G.btn('back', 'back'), acts);
  }

  /* ---------- Siklus permainan ---------- */
  G.begin = function (run) {
    endGame();
    run.th = G.enemies.create();
    G.run = run;
    G.audio.init(); G.audio.startAmbience();
    G.office.look = G.office.target = G.office.W / 2; G.office.aim = null;
    G.office.dust = [];
    G.hideScreen();
    $('hud').classList.remove('hidden'); $('controls').classList.remove('hidden');
    G.cameras.build();
  };
  function endGame() {
    G.cameras.dock(false);
    G.run = null; G.nights.tutStep = 0; G.nights.phoneT = 0; cueState = null;
    G.audio.stopAll(); endSay();
    ['hud', 'controls', 'cam', 'crank', 'phone', 'tut', 'scare'].forEach(id => $(id).classList.add('hidden'));
    $('cue').textContent = '';
  }

  G.pause = function () {
    const r = G.run;
    if (!r || r.over || r.paused) return;
    r.paused = true; r.alarm = false; r.light = false; G.audio.alarm(false);
    if (G.audio.ctx) G.audio.ctx.suspend();
    G.show(pauseScreen);
  };
  function pauseScreen() {
    G.render('<h2>' + G.t('pause') + '</h2>' + G.btn('go', 'resume') + G.btn('set', 'settings') + G.btn('quit', 'quit'), {
      go: () => { G.run.paused = false; G.audio.init(); G.hideScreen(); },
      set: () => G.show(() => settingsScreen(() => G.show(pauseScreen))),
      quit: () => { if (G.audio.ctx) G.audio.ctx.resume(); G.menu(); },
    });
  }

  /* ---------- Alat ---------- */
  function act(name) {
    const r = G.run;
    if (!r || r.paused || r.over) return;
    if (name === 'left') return G.office.pan(-500);
    if (name === 'right') return G.office.pan(500);
    if (r.outage) return;
    if (name === 'hide') {
      r.hidden = !r.hidden; r.light = false; setAlarm(false);
      G.cameras.toggle(false); G.audio.click(); return;
    }
    if (r.hidden) return;
    if (name === 'door') { r.door = !r.door; G.audio.door(); }
    if (name === 'ventL' || name === 'ventR') { r[name] = !r[name]; G.audio.door(); }
    if (name === 'cam') G.cameras.toggle();
    if (name === 'reboot' && r.reboot <= 0) { r.reboot = 8 - r.up.camera; G.audio.glitch(); }
  }
  function setLight(on) { const r = G.run; if (r) r.light = on && !r.paused && !r.outage && !r.hidden && !r.over; if (r && r.light) G.cameras.toggle(false); }
  function setAlarm(on) { const r = G.run; if (!r) return; r.alarm = on && !r.paused && !r.outage && !r.hidden && !r.over; G.audio.alarm(r.alarm); }
  G.act = act; G.setLight = setLight; G.setAlarm = setAlarm;

  $('controls').querySelectorAll('button').forEach(b => {
    const c = b.dataset.c;
    if (c === 'light' || c === 'alarm') {
      const set = c === 'light' ? setLight : setAlarm;
      b.addEventListener('pointerdown', e => { e.preventDefault(); set(true); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, () => set(false)));
    } else b.addEventListener('click', () => act(c));
  });
  $('b-pause').onclick = () => G.pause();
  $('b-speaker').onclick = () => G.cameras.speaker();
  $('camc').addEventListener('pointerdown', e => G.cameras.click(e));
  $('b-skip').onclick = endSay;
  $('b-tut').onclick = () => G.nights.nextTut();
  $('b-answer').onclick = () => G.nights.hangUp(true);
  $('b-ignore').onclick = () => G.nights.hangUp(false);
  $('b-crank').addEventListener('pointerdown', e => { e.preventDefault(); crank(); });

  /* Point-and-click di pos: klik benda, geser untuk menoleh */
  let drag = null, holdAlarm = false, mouseX = null;
  view.addEventListener('pointerdown', e => {
    if (!G.run) return;
    drag = { x: e.clientX, moved: false };
    G.office.aim = e.clientX;
    const s = G.office.spotAt(e.clientX, e.clientY);
    if (s && s.id === 'alarm') { holdAlarm = true; setAlarm(true); }
  });
  window.addEventListener('pointermove', e => {
    mouseX = e.pointerType === 'mouse' && e.target === view ? e.clientX : null;
    if (e.target === view) G.office.aim = e.clientX;
    if (!drag || !G.run) return;
    const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 8 || drag.moved) { drag.moved = true; drag.x = e.clientX; G.office.pan(-dx / G.office.view.s); }
  });
  window.addEventListener('pointerup', e => {
    if (holdAlarm) { holdAlarm = false; setAlarm(false); }
    else if (drag && !drag.moved && G.run && e.target === view) {
      const s = G.run.hidden ? { id: 'hide' } : G.office.spotAt(e.clientX, e.clientY);
      if (s) act(s.id);
    }
    drag = null;
  });

  const KEYS = { a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right', q: 'door', z: 'ventL', x: 'ventR', c: 'cam', r: 'reboot', s: 'hide' };
  window.addEventListener('keydown', e => {
    const k = e.key.toLowerCase(), r = G.run;
    if (!r || r.over) return;
    if (k === 'escape' || k === 'p') { if (!r.paused) G.pause(); return; }
    if (r.paused) return;
    if (k === 'f') { setLight(true); return; }
    if (k === 'e') { setAlarm(true); return; }
    if (k === ' ' && r.outage) { e.preventDefault(); if (!e.repeat) crank(); return; }
    if (r.cam && k >= '1' && k <= '8') { G.cameras.select(+k); return; }
    if (KEYS[k] && !e.repeat) { e.preventDefault(); act(KEYS[k]); }
  });
  window.addEventListener('keyup', e => {
    const k = e.key.toLowerCase();
    if (k === 'f') setLight(false);
    if (k === 'e') setAlarm(false);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) G.pause(); });
  window.addEventListener('blur', () => { setLight(false); setAlarm(false); });
  window.addEventListener('contextmenu', e => e.preventDefault());

  /* ---------- Genset ---------- */
  G.drain = function (r) {
    let u = 0.1;
    if (r.cam) u += 0.08 * (1 - r.up.camera * 0.15);
    if (r.light) u += 0.1;
    if (r.alarm) u += 0.1;
    const shut = [r.door, r.ventL, r.ventR].filter(Boolean).length;
    u += shut * 0.15 * (1 - r.up.hinge * 0.08);
    return u * (1 - r.up.battery * 0.08) * (r.mods.wasteful ? 1.5 : 1);
  };
  function startOutage() {
    const r = G.run;
    r.power = 0; r.door = r.ventL = r.ventR = r.light = r.hidden = false;
    setAlarm(false); G.cameras.toggle(false);
    // pemain terpaksa keluar dari meja, jadi serbuan bos dibatalkan (adil)
    r.th.gembok.invade = null; r.th.gembok.mt = G.rand(20, 30);
    r.outage = { t: 15, need: 20 + r.cranks * 10, done: 0 };
    $('crank').classList.remove('hidden');
  }
  function crank() {
    const r = G.run;
    if (!r || !r.outage || r.paused || r.over) return;
    r.outage.done++; G.audio.crank();
    if (r.outage.done >= r.outage.need) {
      r.outage = null; r.cranks++; r.power = 15;
      $('crank').classList.add('hidden');
      G.save.unlock('crank');
    }
  }

  /* ---------- Satu langkah simulasi ---------- */
  G.step = function (dt) {
    const r = G.run;
    if (!r || r.paused) return;
    if (r.over) return stepDeath(dt);
    if (cueState) { cueState.t -= dt; if (cueState.t <= 0) { cueState = null; $('cue').textContent = ''; } }
    if (G.subtitle.key) { G.subtitle.t -= dt; if (G.subtitle.t <= 0) endSay(); }
    if (G.nights.tutStep) return;                       // tutorial: waktu berhenti

    if (r.outage) {
      r.outage.t -= dt;
      if (r.outage.t <= 0) G.kill(G.pick(G.TYPES.filter(t => r.levels[t] > 0 && t !== 'hacker')) || 'copet');
      return;
    }
    r.t += dt;
    if (r.mode === 'endless') G.custom.ramp();
    else if (r.t >= G.NIGHT_LEN) return win();
    if (r.reboot > 0) { r.reboot -= dt; if (r.reboot <= 0) { r.reboot = 0; G.enemies.onRebooted(); } }
    r.speakerCd = Math.max(0, r.speakerCd - dt);
    r.usage = G.drain(r);
    r.power -= r.usage * dt;
    if (r.power <= 0) return startOutage();
    G.nights.events(dt);
    // detak jantung saat ada ancaman di dekat pos
    const th = r.th;
    r.beat = (r.beat || 0) - dt;
    if (r.beat <= 0 && (th.copet.stage === 'door' || th.congkel.stage === 'door' || th.vent.stage === 'duct' || th.gembok.invade)) { r.beat = th.gembok.invade ? 0.6 : 0.95; G.audio.heart(); }
    G.enemies.update(dt);
  };

  function win() {
    const r = G.run;
    r.t = G.NIGHT_LEN;
    const mode = r.mode;
    G.audio.stopAll(); G.audio.winBell();
    if (mode === 'story') G.nights.win(); else G.custom.winCustom();
    // simpan lalu bersihkan HUD; layar hasil sudah ditampilkan
    G.run = null; endSay(); cueState = null; $('cue').textContent = '';
    ['hud', 'controls', 'cam', 'crank', 'phone', 'tut'].forEach(id => $(id).classList.add('hidden'));
  }

  /* ---------- Kalah & jumpscare ---------- */
  G.kill = function (type) {
    const r = G.run;
    if (!r || r.over) return;
    r.over = true; r.death = { type, t: 0, screamed: false };
    r.light = false; r.alarm = false; r.hidden = false; r.outage = null;
    G.audio.hush(); endSay(); cueState = null; $('cue').textContent = '';
    G.cameras.toggle(false);
    ['controls', 'crank', 'phone', 'tut', 'hud'].forEach(id => $(id).classList.add('hidden'));
  };
  function stepDeath(dt) {
    const d = G.run.death;
    d.t += dt;
    if (d.t < 1.4) return;                               // hening sebelum jumpscare
    if (!d.screamed) { d.screamed = true; G.audio.scream(d.type); scare.classList.remove('hidden'); }
    if (d.t >= 3.0) return lose(d.type);
    drawScare(d.type, d.t - 1.4);
  }
  function drawScare(type, t) {
    const less = G.save.data.lessScare;
    const w = scare.width = window.innerWidth, h = scare.height = window.innerHeight;
    sctx.fillStyle = !less && !G.save.data.lessFlicker && Math.floor(t * 14) % 5 === 0 ? '#3a0000' : '#000';
    sctx.fillRect(0, 0, w, h);
    const base = Math.min(w, h * 0.9);
    if (less) return G.office.drawFace(sctx, type, w / 2, h / 2, base * 0.24);
    // menerkam: membesar cepat sampai memenuhi layar, berguncang, dan berbayang
    const grow = Math.min(1, t / 0.22);
    const r = base * (0.18 + grow * grow * 0.55 + Math.max(0, t - 0.22) * 0.12);
    const cx = w / 2 + G.rand(-30, 30), cy = h / 2 - r * 0.22 + G.rand(-30, 30);
    sctx.globalAlpha = 0.3;
    G.office.drawFace(sctx, type, cx - 34, cy, r * 1.06, true);
    G.office.drawFace(sctx, type, cx + 34, cy + 10, r * 1.1, true);
    sctx.globalAlpha = 1;
    G.office.drawFace(sctx, type, cx, cy, r, true);
    for (let i = 0; i < 6; i++) {                        // sobekan gambar
      const y = Math.random() * h, sh = G.rand(6, 34);
      sctx.drawImage(scare, 0, y, w, sh, G.rand(-60, 60), y, w, sh);
    }
  }
  function lose(type) {
    const r = G.run, mode = r.mode, night = r.night, score = r.t;
    let record = false;
    if (mode === 'endless') {
      const d = G.save.data;
      record = score > d.best;
      if (record) { d.best = score; G.save.write(); }
    }
    endGame();
    const retry = () => mode === 'story' ? G.nights.start(night) : mode === 'custom' ? G.custom.startCustom() : G.custom.startEndless();
    G.show(() => G.render('<h2>' + G.t('loseTitle') + '</h2><h2>' + G.t('n_' + type) + '</h2><p>' + G.t('tip_' + type) + '</p>' +
      (mode === 'endless' ? '<p>' + G.t('score', { t: G.custom.time(score) }) + (record ? '<br>' + G.t('newRecord') : '') + '</p>' : '') +
      G.btn('again', 'retry') + G.btn('menu', 'menu'), { again: retry, menu: () => G.menu() }));
  }

  /* ---------- Gambar & HUD ---------- */
  function hud() {
    const r = G.run;
    G.setText($('h-time'), G.nights.clock());
    G.setText($('h-night'), r.mode === 'story' ? G.t('night', { n: r.night }) : G.t(r.mode + 'Hud'));
    G.setText($('h-power'), G.t('power', { p: Math.ceil(r.power) }));
    G.setText($('h-use'), G.t('usage', { u: r.usage.toFixed(2) }));
    $('h-bar').style.width = r.power + '%';
    $('h-bar').style.background = r.power > 50 ? '#6bd46b' : r.power > 20 ? '#e0b04a' : '#e2533f';
    const label = (id, key, on, off) => { const b = $('c-' + id); G.setText(b, G.t(key)); b.classList.toggle('on', !!on); b.disabled = !!off; };
    const blocked = r.hidden || !!r.outage;
    label('left', 'cLeft'); label('right', 'cRight');
    label('door', 'cDoor', r.door, blocked); label('light', 'cLight', r.light, blocked);
    label('ventL', 'cVentL', r.ventL, blocked); label('ventR', 'cVentR', r.ventR, blocked);
    label('cam', r.cam ? 'cCamOff' : 'cCam', r.cam, blocked); label('alarm', 'cAlarm', r.alarm, blocked);
    label('reboot', 'cReboot', r.reboot > 0, blocked); label('hide', r.hidden ? 'cUnhide' : 'cHide', r.hidden, !!r.outage);
    const sp = $('b-speaker');
    G.setText(sp, r.speakerCd > 0 ? G.t('speakerWait', { s: Math.ceil(r.speakerCd) }) : G.t('speaker'));
    sp.disabled = r.speakerCd > 0 || r.reboot > 0 || r.th.hacker.active;
    if (r.outage) {
      G.setText($('cr-title'), G.t('crankTitle'));
      G.setText($('cr-info'), G.t('crankInfo', { n: r.outage.need - r.outage.done, s: Math.ceil(r.outage.t) }));
      G.setText($('b-crank'), G.t('crankBtn'));
    }
  }

  function resize() { view.width = window.innerWidth; view.height = window.innerHeight; }
  window.addEventListener('resize', resize); resize();

  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (G.run) {
      G.step(dt);
      const r = G.run;
      if (r && !r.over) {
        if (!r.paused && mouseX !== null && !drag) {      // menoleh dengan mouse di tepi layar
          if (mouseX < view.width * 0.08) G.office.pan(-900 * dt);
          if (mouseX > view.width * 0.92) G.office.pan(900 * dt);
        }
        hud();
        if (r.cam) G.cameras.draw(); else G.office.draw(vctx, view.width, view.height, r.paused ? 0 : dt);
      }
    } else { vctx.fillStyle = '#000'; vctx.fillRect(0, 0, view.width, view.height); }
  }
  requestAnimationFrame(frame);

  if (G.save.data.lang) { document.documentElement.lang = G.save.data.lang; G.show(warnScreen); }
  else G.show(langScreen);
})();
