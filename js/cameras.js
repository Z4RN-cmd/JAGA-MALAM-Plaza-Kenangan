/* 8 kamera CCTV, peta mall, manekin, speaker, dan kaset tersembunyi. */
'use strict';
G.cameras = {
  /* posisi tombol di peta (%) */
  MAP: { 1: [50, 45], 2: [72, 33], 3: [22, 22], 4: [76, 62], 5: [50, 14], 6: [84, 84], 7: [16, 74], 8: [30, 60] },
  MANNEQUINS: { 1: 2, 2: 1, 3: 4, 4: 1, 5: 2, 6: 3, 7: 0, 8: 1 },
  TAPE_POS: { 1: [120, 470], 2: [820, 480], 3: [60, 380], 4: [520, 505], 5: [880, 420], 6: [200, 505], 7: [760, 440], 8: [640, 450] },

  build() {
    const map = G.$('map');
    map.innerHTML = '';
    map.classList.toggle('nomap', !!(G.run && G.run.mods.nomap));
    for (let i = 1; i <= 8; i++) {
      const b = document.createElement('button');
      b.dataset.cam = i; b.textContent = 'CAM ' + i;
      b.style.left = this.MAP[i][0] + '%'; b.style.top = this.MAP[i][1] + '%';
      b.onclick = () => this.select(i);
      map.appendChild(b);
    }
    const you = document.createElement('span');
    you.className = 'you'; you.id = 'you'; you.style.left = '50%'; you.style.top = '88%';
    map.appendChild(you);
    this.select(G.run.camId);
  },

  select(i) {
    G.run.camId = i;
    // jarang: sekelebat wajah saat ganti kamera
    const d = G.save.data;
    if (!d.lessScare && !d.lessFlicker && Math.random() < 0.05) { this.flash = performance.now() + 140; this.flashType = G.pick(G.TYPES); G.audio.sting(); }
    G.$('map').querySelectorAll('button').forEach(b => b.classList.toggle('sel', +b.dataset.cam === i));
    G.audio.click();
  },

  toggle(on) {
    const r = G.run;
    r.cam = on === undefined ? !r.cam : on;
    if (r.hidden || r.outage) r.cam = false;
    if (r.cam) { r.light = false; G.audio.click(); }
    this.dock(r.cam);
    G.$('cam').classList.toggle('hidden', !r.cam);
  },

  /* saat kamera terbuka, subtitle pindah ke bawah panel agar tidak menutupi peta */
  dock(open) {
    const sub = G.$('subtitle');
    if (open) G.$('cam').appendChild(sub); else document.body.appendChild(sub);
  },

  tapeVisible() {
    const r = G.run;
    return r.mode === 'story' && r.t >= G.HOUR && !G.save.data.tapes.includes(r.night) && r.camId === r.tapeRoom;
  },

  click(e) {
    const c = G.$('camc'), b = c.getBoundingClientRect(), r = G.run;
    const x = (e.clientX - b.left) / b.width * 960, y = (e.clientY - b.top) / b.height * 540;
    if (!this.tapeVisible() || r.reboot > 0 || r.th.hacker.active) return;
    const [tx, ty] = this.TAPE_POS[r.camId];
    if (Math.abs(x - tx) < 40 && Math.abs(y - ty) < 34) G.nights.foundTape(r.night);
  },

  draw() {
    const r = G.run, c = G.$('camc'), ctx = c.getContext('2d'), i = r.camId;
    const R = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); };
    const T = (t, x, y, size, col) => { ctx.fillStyle = col; ctx.font = 'bold ' + size + 'px monospace'; ctx.textAlign = 'center'; ctx.fillText(t, x, y); };
    G.setText(G.$('cam-name'), 'CAM ' + i + ' · ' + G.t('cam' + i));
    G.setText(G.$('you'), G.t('you'));

    if (r.reboot > 0) { R(0, 0, 960, 540, '#000'); T(G.t('rebooting', { s: Math.ceil(r.reboot) }), 480, 280, 40, '#9f9'); return; }
    if (r.th.hacker.active) {
      for (let y = 0; y < 540; y += 12) for (let x = 0; x < 960; x += 16) R(x, y, 16, 12, 'hsl(0,0%,' + (Math.random() * (G.save.data.lessFlicker ? 15 : 60)) + '%)');
      R(180, 235, 600, 70, '#000'); T(G.t('hacked'), 480, 282, 34, '#ff6050'); return;
    }

    this.room(ctx, R, T, i);

    // Pencuri di ruangan ini
    const th = r.th;   // digambar di belakang manekin agar hitungan tidak tertutup
    if (th.copet.stage === 'walk' && r.levels.copet && th.copet.room === i) G.office.drawThief(ctx, th.copet.boss ? 'gembok' : 'copet', 700, 500, 0.85);
    if (th.congkel.stage === 'walk' && r.levels.congkel && th.congkel.room === i) G.office.drawThief(ctx, 'congkel', 280, 505, 0.85);
    if (th.vent.stage === 'walk' && r.levels.vent && th.vent.room === i) G.office.drawThief(ctx, 'vent', 500, 505, 0.65);

    // Manekin asli (posisinya berubah-ubah) + penyamar
    const m = r.th.mimic;
    let n = this.MANNEQUINS[i];
    const fake = m.active && m.room === i;
    if (fake) n++;
    for (let k = 0; k < n; k++) {
      // slot berbeda agar tidak saling menutupi
      const slot = (k * 3 + r.mannSeed + i) % 7;
      this.mannequin(ctx, 180 + slot * 100 + ((r.mannSeed * (k + 2) * 17) % 30), 430 + (slot % 2) * 45);
    }

    if (this.tapeVisible()) {
      const [x, y] = this.TAPE_POS[i];
      R(x - 30, y - 19, 60, 38, '#c9a24a'); R(x - 24, y - 12, 48, 14, '#332');
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(x - 12, y - 5, 5, 0, 7); ctx.arc(x + 12, y - 5, 5, 0, 7); ctx.fill();
    }

    // Efek CCTV: warna hijau, bintik, garis
    R(0, 0, 960, 540, 'rgba(10,45,30,0.38)');
    const vg = ctx.createRadialGradient(480, 290, 150, 480, 290, 580);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.88)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, 960, 540);
    if (this.flash > performance.now()) { ctx.globalAlpha = 0.85; G.office.drawFace(ctx, this.flashType, 480, 280, 230); ctx.globalAlpha = 1; }
    if (!G.save.data.lessFlicker && Math.random() < 0.04) {
      const y = Math.random() * 500;
      ctx.drawImage(c, 0, y, 960, 30, G.rand(-40, 40), y, 960, 30);
    }
    const grain = 900 - r.up.camera * 250;
    for (let k = 0; k < grain; k++) R(Math.random() * 960, Math.random() * 540, 2, 2, 'rgba(255,255,255,' + Math.random() * 0.25 + ')');
    for (let y = 0; y < 540; y += 4) R(0, y, 960, 1, 'rgba(0,0,0,0.25)');
    R(0, (performance.now() / 12) % 540, 960, 18, 'rgba(255,255,255,0.04)');
    R(590, 500, 370, 40, '#000b'); T(G.t('inventory', { n: this.MANNEQUINS[i] }), 775, 527, 22, '#b6ffcf');
    T(G.nights.clock(), 890, 34, 24, '#b6ffcf');
  },

  room(ctx, R, T, i) {
    R(0, 0, 960, 540, '#343038'); R(0, 340, 960, 200, '#1f1c22');
    ctx.strokeStyle = '#3a3540'; ctx.lineWidth = 2;
    for (let x = -600; x <= 1560; x += 160) { ctx.beginPath(); ctx.moveTo(480 + (x - 480) * 0.45, 340); ctx.lineTo(x, 540); ctx.stroke(); }
    const circle = (x, y, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };
    if (i === 1) { for (const x of [90, 310, 620, 840]) R(x, 40, 34, 320, '#565060'); circle(480, 390, 90, '#2b4450'); R(466, 250, 28, 130, '#6b6674'); T('PLAZA KENANGA', 480, 90, 36, '#c9a24a'); }
    if (i === 2) { for (let k = 0; k < 12; k++) { R(300 + k * 30, 400 - k * 28, 200, 22, '#6a6a72'); R(300 + k * 30, 422 - k * 28, 200, 6, '#2a2a30'); } R(60, 120, 180, 60, '#8a2d24'); T('OUT OF ORDER', 150, 158, 20, '#fff'); }
    if (i === 3) { R(40, 60, 880, 50, '#6b3550'); T('BUSANA INDAH', 480, 96, 32, '#fde'); for (let k = 0; k < 2; k++) { R(70 + k * 560, 180, 260, 6, '#aaa'); for (let j = 0; j < 8; j++) R(80 + k * 560 + j * 31, 186, 24, 110, 'hsl(' + j * 45 + ',35%,32%)'); } }
    if (i === 4) { for (let k = 0; k < 3; k++) { R(60 + k * 300, 120, 240, 130, '#4a3a2a'); R(60 + k * 300, 90, 240, 36, ['#8a2d24', '#2d6a4f', '#9a6a1c'][k]); T(['BAKSO', 'ES CAMPUR', 'SOTO'][k], 180 + k * 300, 116, 24, '#fff'); } for (const x of [200, 480, 760]) { R(x - 60, 370, 120, 14, '#8a6a4a'); R(x - 6, 384, 12, 70, '#5a4632'); } }
    if (i === 5) { for (let k = 0; k < 40; k++) circle(60 + (k * 53) % 320, 380 + (k * 29) % 90, 16, 'hsl(' + k * 67 + ',50%,42%)'); R(620, 170, 16, 220, '#a44'); R(820, 170, 16, 220, '#a44'); R(610, 165, 240, 16, '#cc5'); R(690, 180, 5, 140, '#999'); R(670, 320, 50, 12, '#48a'); T('DUNIA CERIA', 480, 80, 36, '#e8c050'); }
    if (i === 6) { for (let k = 0; k < 4; k++) { R(50 + k * 230, 90, 190, 270, '#27232b'); for (let j = 0; j < 9; j++) R(60 + k * 230 + (j % 3) * 60, 110 + Math.floor(j / 3) * 85, 52, 62, '#7a5c38'); } }
    if (i === 7) { R(0, 0, 960, 120, '#26232c'); for (const x of [120, 480, 840]) R(x, 60, 40, 300, '#6a6470'); for (const [x, c] of [[190, '#6b2a2a'], [610, '#2a466b']]) { R(x, 300, 220, 60, c); R(x + 45, 260, 120, 45, c); circle(x + 45, 365, 26, '#0a0a0a'); circle(x + 175, 365, 26, '#0a0a0a'); } T('P2', 320, 90, 40, '#e8c050'); }
    if (i === 8) { R(260, 80, 440, 290, '#2a2830'); for (const x of [300, 560]) { R(x, 130, 100, 240, '#4a5a66'); circle(x + 82, 250, 7, '#ccc'); } T('TOILET', 480, 115, 30, '#dde'); R(470, 40, 20, 14, '#ffe9a0'); R(120, 390, 70, 8, '#d8c040'); T('!', 155, 385, 34, '#d8c040'); }
  },

  speaker() {
    const r = G.run;
    if (r.speakerCd > 0 || r.reboot > 0 || r.th.hacker.active || r.outage || r.hidden) return;
    r.speakerCd = 8;
    r.power = Math.max(0, r.power - 1);
    G.audio.chime();
    G.enemies.onSpeaker(r.camId);
  },
};
