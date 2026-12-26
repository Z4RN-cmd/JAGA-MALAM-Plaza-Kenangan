/* Pos satpam: gambar panorama, karakter, alat, dan titik klik. */
'use strict';
G.office = {
  W: 2200, H: 720,
  look: 1100,          // pusat pandangan (koordinat dunia)
  target: 1100,
  view: { s: 1, ox: 0, oy: 0 },
  dust: [],

  /* Area yang bisa diklik (koordinat dunia) */
  spots: [
    { id: 'door',   x: 100,  y: 180, w: 340, h: 440 },
    { id: 'ventL',  x: 560,  y: 90,  w: 220, h: 100 },
    { id: 'ventR',  x: 1420, y: 90,  w: 220, h: 100 },
    { id: 'alarm',  x: 1660, y: 330, w: 90,  h: 90 },
    { id: 'cam',    x: 900,  y: 310, w: 400, h: 230 },
    { id: 'reboot', x: 1340, y: 470, w: 110, h: 70 },
    { id: 'hide',   x: 860,  y: 610, w: 480, h: 100 },
  ],

  spotAt(px, py) {
    const v = this.view, x = (px - v.ox) / v.s, y = (py - v.oy) / v.s;
    return this.spots.find(s => x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h);
  },

  pan(dx) { this.target = G.clamp(this.target + dx, 0, this.W); },

  draw(ctx, cw, ch, dt) {
    const r = G.run, W = this.W, H = this.H;
    // Skala mengikuti tinggi; di layar sempit sebagian panorama terlihat.
    let s = ch / H;
    if (cw / s > W) s = cw / W;
    if (cw / s < 620) s = cw / 620;
    const vw = cw / s;
    this.target = G.clamp(this.target, vw / 2, W - vw / 2);
    this.look += (this.target - this.look) * Math.min(1, dt * 8);
    const ox = cw / 2 - this.look * s, oy = (ch - H * s) / 2;
    this.view = { s, ox, oy };

    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cw, ch);
    ctx.save(); ctx.translate(ox, oy); ctx.scale(s, s);

    if (r.hidden) { this.drawHidden(ctx); ctx.restore(); return; }

    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
    const T = (t, x, y, size, c) => { ctx.fillStyle = c || '#998'; ctx.font = 'bold ' + (size || 22) + 'px monospace'; ctx.textAlign = 'center'; ctx.fillText(t, x, y); };

    ctx.drawImage(G.horror.wall(), 0, 0);             // dinding & lantai kotor
    const bulbOn = !(r.flickerT > 0 && !G.save.data.lessFlicker && Math.random() < 0.5) && r.blackoutT <= 0 && !r.outage;
    R(1096, 0, 6, 40, '#111'); R(1070, 36, 58, 14, bulbOn ? '#d8d2a0' : '#333');

    // Jendela hujan
    R(780, 70, 560, 190, '#0b1524');
    ctx.strokeStyle = '#5a7aa055'; ctx.lineWidth = 2; ctx.beginPath();
    const tm = performance.now() / 1000;
    for (let i = 0; i < 50; i++) {
      const x = 790 + (i * 97) % 535, y = 75 + (tm * 320 + i * 53) % 165;
      ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 16);
    }
    ctx.stroke();
    // sesekali ada sosok melintas di luar jendela (hanya suasana)
    const phase = tm % 37;
    if (!G.save.data.lessScare && phase < 2.4) {
      ctx.save(); ctx.beginPath(); ctx.rect(780, 70, 560, 190); ctx.clip();
      const sx = 760 + phase * 250;
      ctx.fillStyle = '#000'; ctx.fillRect(sx - 34, 170, 68, 100);
      this.drawFace(ctx, 'mimic', sx, 150, 34);
      ctx.fillStyle = 'rgba(8,14,28,0.55)'; ctx.fillRect(780, 70, 560, 190);
      ctx.restore();
    }
    R(1056, 70, 8, 190, '#3a3542');

    // Lorong kiri + pintu besi
    R(90, 170, 360, 450, '#544c5e');
    R(100, 180, 340, 440, r.light ? '#57503c' : '#030204');
    const atDoor = r.th.copet.stage === 'door';
    if (atDoor && r.light) this.drawThief(ctx, r.th.copet.boss ? 'gembok' : 'copet', 270, 610, 1.25);
    else if (atDoor && !r.door) {                     // dalam gelap: wajah samar dan sepasang mata
      ctx.globalAlpha = 0.22; this.drawFace(ctx, r.th.copet.boss ? 'gembok' : 'copet', 270, 300, 75); ctx.globalAlpha = 1;
      R(243, 288, 7, 5, '#fff6d8'); R(290, 288, 7, 5, '#fff6d8');
    }
    if (r.door) {
      R(100, 180, 340, 440, atDoor && r.light ? '#6d717a99' : '#6d717a');
      for (let y = 190; y < 620; y += 44) R(100, y, 340, 6, '#4b4f57');
      R(200, 300, 140, 70, r.light && atDoor ? '#0000' : '#20232a');
    }
    T(G.t('signLeft'), 270, 160);

    // Ventilasi kiri & kanan
    [['ventL', 560, 'L'], ['ventR', 1420, 'R']].forEach(([k, x, side]) => {
      R(x, 90, 220, 100, '#101014');
      const v = r.th.vent, here = v.stage === 'duct' && v.side === side;
      if (here && r.light && !r[k]) { R(x + 70, 130, 26, 12, '#e8e060'); R(x + 125, 130, 26, 12, '#e8e060'); }
      if (r[k]) { R(x, 90, 220, 100, '#7b7f88'); for (let i = 1; i < 6; i++) R(x + i * 36, 90, 5, 100, '#555a63'); }
      else for (let i = 1; i < 5; i++) R(x, 90 + i * 20, 220, 5, '#4a4753');
      T(G.t(k === 'ventL' ? 'cVentL' : 'cVentR'), x + 110, 215, 18);
      if (here && Math.random() < 0.5) this.dust.push({ x: x + G.rand(10, 210), y: 190, v: G.rand(80, 200), life: 2.4 });
    });

    // Pintu belakang (Si Congkel)
    const c = r.th.congkel;
    R(1780, 190, 300, 430, '#4d3b2c'); R(1795, 205, 270, 415, '#3a2b20'); R(2025, 410, 24, 24, '#b99a55');
    if (c.stage === 'door') {
      const gap = 4 + c.progress * 70;
      R(1795, 205, gap, 415, r.light ? '#4a4436' : '#050406');
      if (r.light) this.drawThief(ctx, c.boss ? 'gembok' : 'congkel', 1850, 610, 1.1);
      ctx.strokeStyle = '#c8ccd4'; ctx.lineWidth = 9; ctx.beginPath();
      ctx.moveTo(1795 + gap, 420); ctx.lineTo(1795 + gap + 90, 380 + Math.sin(tm * 14) * 14); ctx.stroke();
    }
    T(G.t('signBack'), 1930, 175);
    R(1660, 330, 90, 90, '#222'); ctx.fillStyle = r.alarm ? '#ff3b2f' : '#8a201a';
    ctx.beginPath(); ctx.arc(1705, 375, 32, 0, 7); ctx.fill(); T(G.t('signAlarm'), 1705, 450, 18);

    // Meja, monitor, panel
    R(820, 540, 700, 40, '#5b4330'); R(840, 580, 30, 120, '#3d2d20'); R(1470, 580, 30, 120, '#3d2d20');
    R(870, 580, 600, 120, '#0c0a0f');
    R(900, 310, 400, 230, '#14161a'); R(918, 326, 364, 196, r.reboot > 0 ? '#000' : r.th.hacker.active ? '#556' : '#123d2c');
    if (r.th.hacker.active && r.reboot <= 0) for (let i = 0; i < 160; i++) R(918 + Math.random() * 356, 326 + Math.random() * 190, 8, 4, Math.random() < 0.5 ? '#ddd' : '#111');
    else if (r.reboot <= 0) for (let y = 330; y < 520; y += 12) R(918, y, 364, 2, '#2a7a55');
    T(G.t('cCam'), 1100, 432, 30, '#cfe');
    R(1340, 470, 110, 70, '#2c2f36'); R(1372, 488, 46, 18, r.th.hacker.active ? '#ff5040' : '#3c8f55'); T(G.t('cReboot'), 1395, 530, 16);
    T('▼ ' + G.t('cHide') + ' ▼', 1100, 660, 24, '#887');
    R(640, 470, 70, 75, '#7a5a3a'); R(710, 488, 18, 34, '#7a5a3a');    // cangkir
    R(1655, 150, 110, 150, '#d8d0b8'); T('PLAZA', 1710, 190, 18, '#432'); T('KENANGA', 1710, 215, 18, '#432'); T('DARTO?', 1710, 270, 18, '#a22');

    // Debu
    this.dust = this.dust.filter(p => p.life > 0);
    this.dust.forEach(p => { p.y += p.v * dt; p.life -= dt; R(p.x, p.y, 5, 5, '#c9bd9a'); });
    ctx.restore();

    // Gelap pekat; hanya lampu, monitor, dan senter yang menerangi
    let dark = 0.81;
    if (!G.save.data.lessFlicker && r.flickerT > 0 && Math.random() < 0.5) dark = 0.95;
    const at = (wx, wy, rad, a) => ({ x: ox + wx * s, y: oy + wy * s, r: rad * s, a });
    const lights = [];
    if (bulbOn) lights.push(at(1100, 80, 620, 0.62));
    if (r.reboot <= 0) lights.push(at(1100, 420, 330, 0.75));
    if (r.alarm) lights.push(at(1705, 375, 420, 0.7));
    if (r.light) {
      const lx = this.aim === null || this.aim === undefined ? cw / 2 : this.aim;
      lights.push({ x: lx, y: oy + 330 * s, r: 520 * s, a: 1 }, { x: lx, y: oy + 330 * s, r: 260 * s, a: 0.9 });
    }
    if (r.blackoutT > 0 && !r.light) { dark = 0.97; lights.length = 0; }
    if (r.outage) { dark = 0.98; lights.length = 0; }
    G.horror.lighting(ctx, cw, ch, lights, dark);
    if (r.alarm) { ctx.fillStyle = 'rgba(160,0,0,' + (G.save.data.lessFlicker ? 0.12 : 0.1 + 0.12 * Math.sin(tm * 9)) + ')'; ctx.fillRect(0, 0, cw, ch); }
  },

  drawHidden(ctx) {
    ctx.fillStyle = '#060509'; ctx.fillRect(0, 0, this.W, this.H);
    ctx.fillStyle = '#2a1d14'; ctx.fillRect(0, 0, this.W, 170);
    const g = G.run.th.gembok;
    if (g.invade === 'walk') {                       // sepatu bot Juragan Gembok
      const x = 800 + Math.sin(performance.now() / 700) * 320;
      ctx.fillStyle = '#4a3526';
      ctx.fillRect(x, 420, 90, 190); ctx.fillRect(x - 40, 580, 150, 50);
      ctx.fillRect(x + 170, 400, 90, 190); ctx.fillRect(x + 150, 560, 150, 50);
    }
    ctx.fillStyle = '#887'; ctx.font = 'bold 28px monospace'; ctx.textAlign = 'center';
    ctx.fillText(G.t('underDesk'), this.look, 260);
  },

};
