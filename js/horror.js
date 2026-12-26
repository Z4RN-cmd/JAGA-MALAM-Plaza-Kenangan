/* Grafik horor: wajah dirender per piksel (tinggi + pencahayaan), sosok, manekin,
   tekstur ruangan, dan cahaya. Semua dibuat lewat Canvas, tanpa file gambar. */
'use strict';
G.horror = {
  cache: {},
  FW: 420, FH: 540,

  /* skin: warna kulit, eye: warna pupil, rim: cahaya tepi, wide: lebar kepala */
  LOOK: {
    copet:  { skin: [186, 160, 138], eye: [255, 245, 220], rim: [120, 20, 10], wide: 0.84, socket: 1.0, grin: 1.0,  teeth: 13, hood: [70, 18, 12] },
    congkel:{ skin: [150, 128, 112], eye: [255, 170, 40],  rim: [20, 50, 110], wide: 0.92, socket: 0.9, grin: 0.75, teeth: 9,  hood: null, stitch: true },
    vent:   { skin: [130, 148, 122], eye: [240, 255, 90],  rim: [20, 90, 40],  wide: 0.74, socket: 1.45, grin: 0.8, teeth: 17, hood: null, veins: 1.8 },
    hacker: { skin: [120, 126, 132], eye: [70, 255, 140],  rim: [0, 120, 70],  wide: 0.82, socket: 1.15, grin: 0.9, teeth: 15, hood: [12, 14, 18], scan: true },
    mimic:  { skin: [222, 214, 200], eye: [255, 30, 20],   rim: [70, 60, 90],  wide: 0.80, socket: 1.2, grin: 0.6,  teeth: 11, hood: null, crack: true },
    gembok: { skin: [160, 118, 104], eye: [255, 30, 10],   rim: [110, 0, 90],  wide: 1.02, socket: 1.1, grin: 1.15, teeth: 15, hood: [20, 10, 24], veins: 1.4, stitch: true },
  },

  /* ---------- noise ---------- */
  hash(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); },
  noise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = this.hash(xi, yi), b = this.hash(xi + 1, yi), c = this.hash(xi, yi + 1), d = this.hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  },
  fbm(x, y) { return this.noise(x, y) * 0.55 + this.noise(x * 2.1, y * 2.1) * 0.3 + this.noise(x * 4.3, y * 4.3) * 0.15; },

  face(type, rage) {
    const key = type + (rage ? '!' : '');
    return this.cache[key] || (this.cache[key] = this.renderFace(type, !!rage));
  },

  renderFace(type, rage) {
    const L = this.LOOK[type], W = this.FW, H = this.FH;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d'), img = ctx.createImageData(W, H), px = img.data;
    const height = new Float32Array(W * H), mask = new Float32Array(W * H);
    const g = (x, y, cx, cy, rx, ry) => Math.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));
    const U = i => (i / W) * 2.4 - 1.2, V = j => (j / H) * 3 - 1.5;
    const jaw = rage ? 0.34 : 0;                     // rahang turun saat menerkam
    const mouthY = 0.56 + jaw * 0.55, mouthRx = 0.40 * L.grin + (rage ? 0.08 : 0), mouthRy = rage ? 0.46 : 0.13;

    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const u = U(i), v = V(j), k = j * W + i;
      const taper = v > 0.25 ? 1 - (v - 0.25) * (rage ? 0.24 : 0.36) : 1;
      const d = (u / (L.wide * taper)) ** 2 + (v / (v > 0 ? 1.18 + jaw : 1.15)) ** 2;
      if (d >= 1) continue;
      mask[k] = Math.min(1, (1 - d) * 14);
      let h = Math.sqrt(1 - d) * 0.75;
      for (const s of [-1, 1]) {
        h += 0.17 * g(u, v, s * 0.33, -0.36 - s * 0.01, 0.27, 0.09);                 // alis menonjol
        h -= 0.42 * g(u, v, s * 0.33, -0.17, 0.19 * L.socket, 0.14 * L.socket);      // rongga mata
        h += 0.13 * g(u, v, s * 0.47, 0.11, 0.17, 0.12);                             // tulang pipi
        h -= 0.17 * g(u, v, s * 0.40, 0.42, 0.15, 0.24);                             // pipi cekung
      }
      h += 0.20 * g(u, v, 0, 0.02, 0.075, 0.30) + 0.12 * g(u, v, 0, 0.21, 0.13, 0.08);  // hidung
      h -= 0.14 * g(u, v, -0.075, 0.27, 0.04, 0.03) + 0.14 * g(u, v, 0.075, 0.27, 0.04, 0.03);
      h += (this.fbm(u * 14 + 3, v * 14) - 0.5) * 0.045;                              // pori & keriput
      h += Math.sin(v * 46 + this.fbm(u * 3, v * 3) * 8) * 0.012 * g(u, v, 0, -0.66, 0.6, 0.2);
      height[k] = h;
    }

    for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) {
      const k = j * W + i;
      if (!mask[k]) continue;
      const u = U(i), v = V(j);
      let nx = (height[k - 1] - height[k + 1]) * 62, ny = (height[k - W] - height[k + W]) * 62, nz = 1;
      const len = Math.hypot(nx, ny, nz); nx /= len; ny /= len; nz /= len;
      // cahaya utama dari bawah (seperti senter di dagu) + cahaya tepi berwarna
      const key = Math.max(0, nx * -0.22 + ny * 0.72 + nz * 0.66);
      const rim = Math.pow(Math.max(0, 1 - nz), 2) * (nx > 0 ? 1.5 : 0.7);
      const blot = this.fbm(u * 3.1 + 9, v * 3.1);
      let shade = 0.07 + Math.pow(key, 2.1) * 1.15;
      let cr = L.skin[0] * (0.7 + blot * 0.55), cg = L.skin[1] * (0.66 + blot * 0.6), cb = L.skin[2] * (0.68 + blot * 0.55);
      // urat
      const vein = 1 - Math.abs(this.fbm(u * 6 + 20, v * 6) - 0.5) * 2;
      if (vein > 0.93) { const a = (vein - 0.93) * 9 * (L.veins || 1); cr -= 70 * a; cg -= 60 * a; cb -= 20 * a; }
      // lebam di sekitar mata dan mulut
      let bruise = 0;
      for (const s of [-1, 1]) bruise += g(u, v, s * 0.33, -0.16, 0.24 * L.socket, 0.19 * L.socket);
      bruise += g(u, v, 0, mouthY, mouthRx * 1.15, mouthRy * 1.3) * 0.8;
      bruise = Math.min(1, bruise);
      cr *= 1 - bruise * 0.42; cg *= 1 - bruise * 0.66; cb *= 1 - bruise * 0.6;
      let r = cr * shade + L.rim[0] * rim, gr = cg * shade + L.rim[1] * rim, b = cb * shade + L.rim[2] * rim;

      // retakan porselen
      if (L.crack) {
        const q = Math.abs(this.fbm(u * 2.6 + 41, v * 2.6 + 7) - 0.5);
        if (q < 0.011) { r *= 0.12; gr *= 0.1; b *= 0.1; }
      }
      // jahitan melintang di pipi
      if (L.stitch) {
        const line = v - (0.02 + u * 0.55);
        if (u > 0.08 && u < 0.72 && (Math.abs(line) < 0.012 || (Math.abs(line) < 0.06 && Math.sin(u * 70) > 0.93))) { r *= 0.25; gr *= 0.18; b *= 0.18; }
      }

      // rongga mata hitam dengan bola mata kecil yang menyala
      for (const s of [-1, 1]) {
        const ex = s * 0.33, ey = -0.165;
        const rx = 0.165 * L.socket, ry = 0.105 * L.socket * (rage ? 1.35 : 1);
        const e = ((u - ex) / rx) ** 2 + ((v - ey - s * (u - ex) * 0.25) / ry) ** 2 + (this.noise(u * 30, v * 30) - 0.5) * 0.35;
        if (e < 1) { const f = Math.min(1, (1 - e) * 2.2); r *= 1 - f; gr *= 1 - f; b *= 1 - f; }
        const dist = Math.hypot(u - ex + s * 0.02, v - ey);
        const pr = rage ? 0.026 : 0.036;
        const glow = Math.exp(-((dist / (pr * 2.6)) ** 2)) * 0.55;
        r += L.eye[0] * glow; gr += L.eye[1] * glow; b += L.eye[2] * glow;
        if (dist < pr) { [r, gr, b] = L.eye; if (dist < pr * 0.3) { r = gr = b = 0; } }
      }

      // mulut menganga dan gigi tak rata
      const my = v - mouthY + (rage ? 0 : -((u / mouthRx) ** 2) * 0.17 * L.grin);   // senyum melengkung
      const m = (u / mouthRx) ** 2 + (my / mouthRy) ** 2;
      if (m < 1.25 && m >= 1) { r *= 0.55; gr *= 0.35; b *= 0.35; }                  // bibir pecah
      if (m < 1) {
        const deep = Math.max(0, 1 - m);
        r = 34 * (1 - deep) + 3; gr = 4 * (1 - deep); b = 5 * (1 - deep);
        const col = (u / mouthRx + 1) * L.teeth / 2, t = Math.floor(col), f = col - t;
        const edge = mouthRy * Math.sqrt(Math.max(0, 1 - (u / mouthRx) ** 2));
        for (const dir of [-1, 1]) {                                                  // -1 atas, 1 bawah
          const len = (rage ? 0.20 : 0.11) * (0.45 + this.hash(t, dir * 7.3));
          const inside = edge - my * dir;                                             // jarak dari gusi
          if (inside >= 0 && inside < len && Math.abs(f - 0.5) < 0.47 * (1 - (inside / len) * 0.8)) {
            const lit = (0.45 + 0.75 * (1 - Math.abs(f - 0.5) * 2)) * (dir > 0 ? 1.05 : 0.75) * (0.65 + 0.35 * (inside / len));
            const dirt = this.fbm(u * 40, v * 40);
            r = (170 + dirt * 60) * lit; gr = (150 + dirt * 50) * lit; b = (105 + dirt * 40) * lit;
          }
        }
      }

      if (L.scan && j % 6 < 2) { gr += 26; r *= 0.6; }
      // tudung / topi yang menutup dahi dan sisi wajah
      if (L.hood) {
        const hem = -0.64 + u * u * 0.42 + this.fbm(u * 5, 2) * 0.09;
        const side = Math.abs(u) - (L.wide * 0.86 - Math.max(0, v) * 0.2);
        if (v < hem || side > 0) {
          const fold = 0.25 + this.fbm(u * 9, v * 3) * 0.75 + rim * 1.4;
          r = L.hood[0] * fold; gr = L.hood[1] * fold; b = L.hood[2] * fold;
        } else {
          const sh = Math.min(1, Math.max(0.12, Math.min((v - hem) * 3.2, -side * 5)));
          if (!(Math.abs(v + 0.17) < 0.1 && Math.abs(Math.abs(u) - 0.33) < 0.1)) { r *= sh; gr *= sh; b *= sh; }
        }
      }
      const grain = (this.hash(i, j) - 0.5) * 16;
      const p = k * 4;
      px[p] = r + grain; px[p + 1] = gr + grain; px[p + 2] = b + grain; px[p + 3] = 255 * mask[k];
    }
    ctx.putImageData(img, 0, 0);
    return c;
  },

  /* Render di latar belakang agar tidak tersendat saat jumpscare pertama */
  preload() {
    if (this.queued) return;
    this.queued = true;
    const list = [];
    G.TYPES.forEach(t => list.push([t, false], [t, true]));
    const next = () => { const item = list.shift(); if (item) { this.face(item[0], item[1]); setTimeout(next, 60); } };
    setTimeout(next, 100);
  },

  /* ---------- tekstur dinding pos (dibuat sekali) ---------- */
  wall() {
    if (this._wall) return this._wall;
    const c = document.createElement('canvas'); c.width = 2200; c.height = 720;
    const x = c.getContext('2d');
    let seed = 7;
    const rnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); };
    const wg = x.createLinearGradient(0, 0, 0, 600);
    wg.addColorStop(0, '#242329'); wg.addColorStop(0.6, '#35312f'); wg.addColorStop(1, '#1d1917');
    x.fillStyle = wg; x.fillRect(0, 0, 2200, 600);
    x.fillStyle = '#100e10'; x.fillRect(0, 600, 2200, 120);
    for (let i = 0; i < 2200; i += 110) {                       // ubin lantai & panel
      x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(i, 0, 3, 600);
      x.strokeStyle = '#27222a'; x.beginPath(); x.moveTo(1100 + (i - 1100) * 0.8, 600); x.lineTo(1100 + (i - 1100) * 1.15, 720); x.stroke();
    }
    for (let i = 0; i < 260; i++) {                             // noda & jamur
      const px = rnd(0, 2200), py = rnd(0, 720), r = rnd(8, 90);
      const g = x.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, rnd(0, 1) < 0.7 ? 'rgba(8,8,4,0.45)' : 'rgba(70,52,30,0.28)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2);
    }
    for (let i = 0; i < 70; i++) {                              // rembesan air
      const px = rnd(0, 2200), len = rnd(40, 320);
      const g = x.createLinearGradient(0, 0, 0, len);
      g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.fillRect(px, 0, rnd(2, 9), len);
    }
    x.strokeStyle = 'rgba(0,0,0,0.75)';
    for (let i = 0; i < 26; i++) {                              // retakan
      let px = rnd(0, 2200), py = rnd(0, 480); x.lineWidth = rnd(1, 3); x.beginPath(); x.moveTo(px, py);
      for (let k = 0; k < 9; k++) { px += rnd(-26, 26); py += rnd(2, 30); x.lineTo(px, py); }
      x.stroke();
    }
    const scrawl = (t, px, py, size, rot) => {                  // coretan goresan
      x.save(); x.translate(px, py); x.rotate(rot); x.font = 'italic bold ' + size + 'px serif';
      x.fillStyle = 'rgba(205,195,170,0.38)';
      [...t].forEach((ch, i) => x.fillText(ch, i * size * 0.62, rnd(-5, 5)));
      x.restore();
    };
    scrawl('JANGAN TIDUR', 470, 300, 40, -0.07);
    scrawl('DIA DI BELAKANGMU', 1340, 270, 26, 0.05);
    scrawl('DARTO', 490, 440, 30, 0.1);
    for (let i = 0; i < 27; i++) { x.fillStyle = 'rgba(205,195,170,0.35)'; x.fillRect(500 + i * 9 + Math.floor(i / 5) * 14, 350 + rnd(-3, 3), 2, 30); }
    return (this._wall = c);
  },

  /* ---------- kegelapan + sumber cahaya ---------- */
  lighting(ctx, cw, ch, lights, dark) {
    const c = this.lc || (this.lc = document.createElement('canvas'));
    if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
    const x = c.getContext('2d');
    x.globalCompositeOperation = 'source-over';
    x.clearRect(0, 0, cw, ch);
    x.fillStyle = 'rgba(0,0,0,' + dark + ')'; x.fillRect(0, 0, cw, ch);
    x.globalCompositeOperation = 'destination-out';
    for (const l of lights) {
      const g = x.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r);
      g.addColorStop(0, 'rgba(0,0,0,' + l.a + ')'); g.addColorStop(0.55, 'rgba(0,0,0,' + l.a * 0.6 + ')'); g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
    }
    ctx.drawImage(c, 0, 0);
    const v = ctx.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.3, cw / 2, ch / 2, Math.max(cw, ch) * 0.72);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.85)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, cw, ch);
  },
};

/* Wajah, pusat (x,y), r = setengah tinggi kira-kira */
G.office.drawFace = function (ctx, type, x, y, r, rage) {
  const img = G.horror.face(type, rage), h = r * 2.6, w = h * G.horror.FW / G.horror.FH;
  ctx.drawImage(img, x - w / 2, y - h / 2, w, h);
};

/* Sosok jangkung membungkuk dengan lengan panjang dan cakar; kaki di (x,y) */
G.office.drawThief = function (ctx, type, x, y, k) {
  const big = type === 'gembok' ? 1.3 : 1, t = performance.now() / 1000;
  const sway = Math.sin(t * 1.3 + x) * 5;
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = '#050407'; ctx.fillStyle = '#050407';
  ctx.lineWidth = 24;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 20, -130); ctx.lineTo(s * 34, -70); ctx.lineTo(s * 26, 0); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(-34 * big, -120);
  ctx.quadraticCurveTo(-90 * big, -255, -22 + sway, -262); ctx.lineTo(22 + sway, -262);
  ctx.quadraticCurveTo(90 * big, -255, 34 * big, -120); ctx.closePath(); ctx.fill();
  for (const s of [-1, 1]) {                                     // lengan menjuntai + jari panjang
    const hx = s * 92 * big + sway * s, hy = -52;
    ctx.lineWidth = 18; ctx.beginPath(); ctx.moveTo(s * 55 * big, -228); ctx.lineTo(s * 104 * big, -158); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.lineWidth = 4;
    for (let f = -2; f <= 2; f++) { ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + f * 9, hy + 30); ctx.lineTo(hx + f * 10 - s * 6, hy + 52 + (f % 2) * 6); ctx.stroke(); }
  }
  ctx.translate(sway, -272); ctx.rotate(Math.sin(t * 0.7 + x) * 0.16);
  G.office.drawFace(ctx, type, 0, 0, 56 * big);
  ctx.restore();
};

/* Manekin retak tanpa wajah; kepalanya miring ke arah berbeda */
G.cameras.mannequin = function (ctx, x, y) {
  const tilt = (G.horror.hash(x, y) - 0.5) * 0.9;
  const g = ctx.createLinearGradient(x - 40, 0, x + 40, 0);
  g.addColorStop(0, '#4d463c'); g.addColorStop(0.4, '#e6dac2'); g.addColorStop(1, '#3a342d');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(x - 30, y - 138); ctx.quadraticCurveTo(x, y - 148, x + 30, y - 138); ctx.lineTo(x + 12, y - 100); ctx.lineTo(x + 18, y - 65); ctx.lineTo(x - 18, y - 65); ctx.lineTo(x - 12, y - 100); ctx.fill();
  ctx.fillRect(x - 40, y - 134, 8, 74); ctx.fillRect(x + 32, y - 134, 8, 62);
  ctx.fillRect(x - 3, y - 65, 6, 58); ctx.fillRect(x - 24, y - 8, 48, 8); ctx.fillRect(x - 5, y - 152, 10, 14);
  ctx.save(); ctx.translate(x, y - 168); ctx.rotate(tilt);
  ctx.beginPath(); ctx.ellipse(0, 0, 17, 25, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#0b0807';
  ctx.beginPath(); ctx.ellipse(-6, -4, 4, 6, 0, 0, 7); ctx.ellipse(6, -4, 4, 6, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#1c140f'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(3, -25); ctx.lineTo(-1, -12); ctx.lineTo(5, -7); ctx.moveTo(-8, 10); ctx.lineTo(0, 13); ctx.lineTo(9, 9); ctx.stroke();
  ctx.restore();
};
