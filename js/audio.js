/* Semua suara disintesis dengan Web Audio API.
   Rantai: bus -> master -> compressor (limiter) -> speaker. */
'use strict';
G.audio = {
  ctx: null,

  init() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = this.ctx = new AC();
    const lim = c.createDynamicsCompressor();
    lim.threshold.value = -10; lim.knee.value = 4; lim.ratio.value = 20;
    lim.attack.value = 0.002; lim.release.value = 0.2;
    lim.connect(c.destination);
    const boost = c.createGain(); boost.gain.value = 2.6; boost.connect(lim);   // lebih keras, dijaga limiter
    this.master = c.createGain(); this.master.connect(boost);
    this.vox = c.createGain(); this.vox.gain.value = 0.9; this.vox.connect(this.master);
    this.sfx = c.createGain(); this.sfx.connect(this.master);
    this.amb = c.createGain(); this.amb.connect(this.master);
    this.scare = c.createGain();
    const dist = c.createWaveShaper(), curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) curve[i] = Math.tanh((i / 511.5 - 1) * 3.5);
    dist.curve = curve; this.scare.connect(dist); dist.connect(this.master);
    this.noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.volumes();
  },

  volumes() {
    if (!this.ctx) return;
    const s = G.save.data;
    this.master.gain.value = s.master;
    this.scare.gain.value = s.scare * (s.lessScare ? 0.3 : 1);
  },

  _out(dest, pan) {
    if (pan && this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = pan; p.connect(dest); return p;
    }
    return dest;
  },

  tone(o) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + (o.at || 0), dur = o.dur || 0.2;
    const osc = c.createOscillator(), g = c.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.vol || 0.3, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(this._out(o.bus || this.sfx, o.pan));
    osc.start(t); osc.stop(t + dur + 0.05);
  },

  noise(o) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + (o.at || 0), dur = o.dur || 0.2;
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = this.noiseBuf; src.loop = true;
    f.type = o.filter || 'lowpass'; f.frequency.value = o.f || 800; f.Q.value = o.q || 1;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.vol || 0.3, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this._out(o.bus || this.sfx, o.pan));
    src.start(t); src.stop(t + dur + 0.05);
  },

  /* Hujan + dengung genset sebagai suasana */
  startAmbience() {
    if (!this.ctx || this.loops) return;
    const c = this.ctx;
    this.amb.gain.cancelScheduledValues(c.currentTime);
    this.amb.gain.value = 1;
    const rain = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    rain.buffer = this.noiseBuf; rain.loop = true;
    f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 0.4; g.gain.value = 0.07;
    rain.connect(f); f.connect(g); g.connect(this.amb); rain.start();
    const hum = c.createOscillator(), hg = c.createGain();
    hum.type = 'triangle'; hum.frequency.value = 55; hg.gain.value = 0.06;
    hum.connect(hg); hg.connect(this.amb); hum.start();
    // dengung rendah sumbang yang membuat tidak nyaman
    const lp = c.createBiquadFilter(), dg = c.createGain();
    lp.type = 'lowpass'; lp.frequency.value = 240; dg.gain.value = 0.07; lp.connect(dg); dg.connect(this.amb);
    const drones = [41.2, 43.7, 61.9].map(f => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(); return o; });
    this.loops = [rain, hum, ...drones];
  },

  stopAll() {
    this.alarm(false);
    this.stopVoice();
    if (this.loops) { this.loops.forEach(n => n.stop()); this.loops = null; }
  },

  /* Sunyi sesaat sebelum jumpscare */
  hush() {
    this.alarm(false);
    this.stopVoice();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.amb.gain.cancelScheduledValues(t);
    this.amb.gain.setValueAtTime(this.amb.gain.value, t);
    this.amb.gain.linearRampToValueAtTime(0.0001, t + 0.4);
  },

  alarm(on) {
    if (!this.ctx) return;
    if (on && !this.al) {
      const c = this.ctx, o = c.createOscillator(), l = c.createOscillator(), lg = c.createGain(), g = c.createGain();
      o.type = 'square'; o.frequency.value = 760; l.frequency.value = 5; lg.gain.value = 180; g.gain.value = 0.12;
      l.connect(lg); lg.connect(o.frequency); o.connect(g); g.connect(this.sfx); o.start(); l.start();
      this.al = [o, l];
    } else if (!on && this.al) {
      this.al.forEach(n => n.stop()); this.al = null;
    }
  },

  steps(pan, n, slow) {
    for (let i = 0; i < n; i++) {
      this.noise({ at: i * (slow || 0.22), dur: 0.12, f: 220, vol: 0.8 - i * 0.05, pan });
      this.tone({ at: i * (slow || 0.22), f: 90, to: 50, dur: 0.18, vol: 0.2, pan }); // gema
    }
  },
  door() { this.noise({ dur: 0.35, f: 500, vol: 0.6 }); this.tone({ f: 110, to: 45, dur: 0.4, vol: 0.5, type: 'square' }); },
  bang(pan) { [0, 0.3, 0.55].forEach(at => { this.noise({ at, dur: 0.18, f: 350, vol: 0.9, pan }); this.tone({ at, f: 140, to: 60, dur: 0.2, vol: 0.4, pan }); }); },
  metal(pan) { [0, 0.18, 0.5].forEach(at => [1210, 1873, 2740].forEach(f => this.tone({ at, f, dur: 0.25, vol: 0.09, type: 'triangle', pan }))); },
  dust(pan) { [0, 0.25, 0.6, 0.9].forEach(at => this.noise({ at, dur: 0.22, filter: 'highpass', f: 2500, vol: 0.25, pan })); },
  glitch() { for (let i = 0; i < 9; i++) this.tone({ at: i * 0.06, f: G.rand(200, 2400), dur: 0.05, type: 'square', vol: 0.1 }); },
  creak(pan) { this.tone({ f: 300, to: 520, dur: 0.5, type: 'sawtooth', vol: 0.09, pan }); this.tone({ at: 0.45, f: 500, to: 280, dur: 0.4, type: 'sawtooth', vol: 0.07, pan }); },
  keys(pan) { for (let i = 0; i < 12; i++) this.tone({ at: i * 0.07, f: G.rand(2600, 5200), dur: 0.12, type: 'triangle', vol: 0.12, pan }); },
  click() { this.tone({ f: 620, dur: 0.05, type: 'square', vol: 0.1 }); },
  crank() { this.noise({ dur: 0.08, f: 1200, vol: 0.4 }); this.tone({ f: G.rand(120, 180), dur: 0.1, type: 'square', vol: 0.15 }); },
  chime() { [659, 523, 587, 392].forEach((f, i) => this.tone({ at: i * 0.32, f, dur: 0.6, vol: 0.18 })); },
  ring() { [0, 0.5, 1.4, 1.9].forEach(at => [440, 480].forEach(f => this.tone({ at, f, dur: 0.4, vol: 0.14 }))); },
  /* "Suara orang" serak: gumaman dengan nada acak, teksnya tampil sebagai subtitle */
  voice(sec) {
    for (let at = 0; at < sec; at += G.rand(0.12, 0.24)) {
      const f = G.rand(95, 150);
      this.tone({ at, f, to: f * G.rand(0.8, 1.2), dur: 0.1, type: 'sawtooth', vol: 0.06 });
      this.noise({ at, dur: 0.09, filter: 'bandpass', f: G.rand(500, 1500), q: 6, vol: 0.12 });
    }
  },
  heart() { this.tone({ f: 62, to: 34, dur: 0.14, vol: 0.55 }); this.tone({ at: 0.2, f: 54, to: 30, dur: 0.16, vol: 0.4 }); },
  sting() { this.tone({ f: 1900, to: 700, dur: 0.22, type: 'sawtooth', vol: 0.16 }); this.noise({ dur: 0.18, filter: 'highpass', f: 1800, vol: 0.3 }); },

  /* Rekaman Pak Darto diputar seperti kaset tua: pita sempit, desis, nada goyang */
  darto(key, onLength) {
    const lang = G.save.data.lang || 'id';
    const data = G.VOICE && G.VOICE[lang] && G.VOICE[lang][key];
    if (!this.ctx || !data) return false;
    const c = this.ctx, token = this.voiceToken = (this.voiceToken || 0) + 1;
    const bytes = Uint8Array.from(atob(data), ch => ch.charCodeAt(0));
    c.decodeAudioData(bytes.buffer, buf => {
      if (token !== this.voiceToken) return;          // sudah dilewati / diganti
      const src = c.createBufferSource(), hp = c.createBiquadFilter(), lp = c.createBiquadFilter();
      const wow = c.createOscillator(), depth = c.createGain(), hiss = c.createBufferSource(), hg = c.createGain();
      src.buffer = buf;
      hp.type = 'highpass'; hp.frequency.value = 220; lp.type = 'lowpass'; lp.frequency.value = 4200;
      wow.frequency.value = 2.3; depth.gain.value = 0.012; wow.connect(depth); depth.connect(src.playbackRate);
      hiss.buffer = this.noiseBuf; hiss.loop = true; hg.gain.value = 0.012; hiss.connect(hg); hg.connect(this.vox);
      src.connect(hp); hp.connect(lp); lp.connect(this.vox);
      this.amb.gain.setTargetAtTime(0.35, c.currentTime, 0.1);   // suasana dikecilkan agar suara jelas
      src.onended = () => { if (token === this.voiceToken) this.stopVoice(); };
      src.start(); wow.start(); hiss.start();
      this.playing = [src, wow, hiss];
      if (onLength) onLength(buf.duration);
    }, () => {});
    return true;
  },
  stopVoice() {
    this.voiceToken = (this.voiceToken || 0) + 1;
    if (!this.playing) return;
    this.playing.forEach(n => { try { n.stop(); } catch (e) { /* sudah berhenti */ } });
    this.playing = null;
    if (this.loops) this.amb.gain.setTargetAtTime(1, this.ctx.currentTime, 0.3);
  },

  winBell() { [523, 659, 784, 1046].forEach((f, i) => this.tone({ at: i * 0.25, f, dur: 0.9, vol: 0.22 })); },

  /* Jumpscare khas tiap pencuri, maksimal 1,8 detik */
  scream(type) {
    if (!this.ctx) return;
    const bus = this.scare;
    this.noise({ bus, dur: 0.5, f: 3000, vol: 0.9 });
    this.tone({ bus, f: 80, to: 30, dur: 1.0, vol: 1, type: 'square' });
    const S = {
      copet:   [[900, 1600, 'sawtooth'], [1350, 2000, 'square']],
      congkel: [[1800, 600, 'square'], [2450, 900, 'triangle']],
      vent:    [[400, 2600, 'sawtooth'], [430, 2400, 'sawtooth']],
      hacker:  [[2000, 100, 'square'], [150, 3000, 'square']],
      mimic:   [[700, 710, 'sawtooth'], [745, 730, 'sawtooth']],
      gembok:  [[220, 90, 'sawtooth'], [233, 95, 'square']],
    }[type];
    S.forEach(([f, to, t]) => this.tone({ bus, f, to, type: t, dur: 1.6, vol: 0.5 }));
    if (type === 'hacker') for (let i = 0; i < 14; i++) this.tone({ bus, at: i * 0.1, f: G.rand(300, 4000), dur: 0.08, type: 'square', vol: 0.5 });
    if (type === 'gembok') for (let i = 0; i < 16; i++) this.tone({ bus, at: i * 0.08, f: G.rand(2500, 5000), dur: 0.15, type: 'triangle', vol: 0.4 });
  },
};
