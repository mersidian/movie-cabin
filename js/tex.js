/* เท็กซ์เจอร์ทั้งหมดวาดด้วยโค้ดตอนโหลด: ลายมีโครงสร้าง (เสี้ยนไม้ ก้อนหิน แผ่นหลังคา) ไม่ใช่จุดสุ่ม
   ทุกลายใช้ตัวสุ่มแบบกำหนดค่าเริ่ม ภาพจึงออกมาเหมือนกันทุกครั้ง */
(function () {
'use strict';
const CB = window.CB = window.CB || {};
const imul = Math.imul;
function h2(x, y, s) { let h = imul(x | 0, 374761393) ^ imul(y | 0, 668265263) ^ imul(s | 0, 1274126177); h = imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function rng(seed) { let a = seed | 0; return function () { a = a + 0x6D2B79F5 | 0; let t = imul(a ^ a >>> 15, 1 | a); t = t + imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const wr = (a, p) => ((a % p) + p) % p;
// value noise ที่ต่อขอบได้ (คาบ px, py)
function vn(x, y, s, px, py) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const x0 = wr(xi, px), x1 = wr(xi + 1, px), y0 = wr(yi, py), y1 = wr(yi + 1, py);
  const a = h2(x0, y0, s), b = h2(x1, y0, s), c = h2(x0, y1, s), d = h2(x1, y1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, s, o, px, py) { let f = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { f += a * vn(x, y, s + i * 31, px, py); n += a; x *= 2; y *= 2; px *= 2; py *= 2; a *= 0.5; } return f / n; }
// voronoi ต่อขอบได้: q = [ระยะใกล้สุด, ระยะรองลงมา, รหัสเซลล์, dx, dy]
function vor(x, y, s, px, py, q) {
  const xi = Math.floor(x), yi = Math.floor(y); let f1 = 9, f2 = 9, id = 0, dx = 0, dy = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = xi + i, cy = yi + j, wx = wr(cx, px), wy = wr(cy, py);
    const ox = cx + 0.15 + 0.7 * h2(wx, wy, s), oy = cy + 0.15 + 0.7 * h2(wx, wy, s + 7), ax = x - ox, ay = y - oy, d = Math.sqrt(ax * ax + ay * ay);
    if (d < f1) { f2 = f1; f1 = d; id = h2(wx, wy, s + 13); dx = ax; dy = ay; } else if (d < f2) f2 = d;
  }
  q[0] = f1; q[1] = f2; q[2] = id; q[3] = dx; q[4] = dy;
}
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function ramp(t, st, o) {
  if (t <= st[0]) { o[0] = st[1]; o[1] = st[2]; o[2] = st[3]; return; }
  for (let i = 4; i < st.length; i += 4) if (t <= st[i]) { const k = (t - st[i - 4]) / (st[i] - st[i - 4]); o[0] = st[i - 3] + (st[i + 1] - st[i - 3]) * k; o[1] = st[i - 2] + (st[i + 2] - st[i - 2]) * k; o[2] = st[i - 1] + (st[i + 3] - st[i - 1]) * k; return; }
  const n = st.length; o[0] = st[n - 3]; o[1] = st[n - 2]; o[2] = st[n - 1];
}
function mixTo(o, r, g, b, k) { o[0] += (r - o[0]) * k; o[1] += (g - o[1]) * k; o[2] += (b - o[2]) * k; }
function mul(o, k) { o[0] *= k; o[1] *= k; o[2] *= k; }
function C2(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h || w; return c; }
function paint(w, h, fn) {
  const c = C2(w, h), g = c.getContext('2d'), im = g.createImageData(w, h), d = im.data, o = [0, 0, 0, 255];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { o[3] = 255; fn(x, y, o); const i = (y * w + x) * 4; d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2]; d[i + 3] = o[3]; }
  g.putImageData(im, 0, 0); return c;
}
function blur(c, r) { // เบลอกล่องสองรอบ ใช้แทน ctx.filter ที่บางเบราว์เซอร์ไม่มี
  const g = c.getContext('2d'), w = c.width, h = c.height, im = g.getImageData(0, 0, w, h), a = im.data, b = new Uint8ClampedArray(a.length);
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let k = 0; k < 4; k++) { let s = 0, n = 0; for (let i = -r; i <= r; i++) { const xx = x + i; if (xx < 0 || xx >= w) continue; s += a[(y * w + xx) * 4 + k]; n++; } b[(y * w + x) * 4 + k] = s / n; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let k = 0; k < 4; k++) { let s = 0, n = 0; for (let i = -r; i <= r; i++) { const yy = y + i; if (yy < 0 || yy >= h) continue; s += b[(yy * w + x) * 4 + k]; n++; } a[(y * w + x) * 4 + k] = s / n; }
  }
  g.putImageData(im, 0, 0); return c;
}
const T = CB.tex = {};
CB.noise = { h2, rng, fbm, vn, sm, paint, C2, ramp, mul, mixTo, blur };

/* ผนังซุง: 4 ท่อนต่อแผ่น แรเงาโค้งตามท่อน มีร่องอุด เสี้ยนยาว ตาไม้ รอยต่อ */
T.logs = () => paint(256, 128, (x, y, o) => {
  const row = y >> 5, t = ((y & 31) + 0.5) / 32, off = Math.floor(h2(row, 3, 11) * 256), X = (x + off) & 255;
  let sh = 0.70 + 0.26 * Math.cos(Math.PI * t) + 0.08 * Math.sin(Math.PI * t);
  const edge = Math.min(t, 1 - t); if (edge < 0.10) sh *= 0.36 + 0.64 * (edge / 0.10);
  const g1 = fbm(X / 256 * 5, y / 128 * 44, 5, 4, 5, 44), g2 = fbm(X / 256 * 22, y / 128 * 7, 9, 3, 22, 7);
  let v = sh * (0.80 + 0.38 * (g1 - 0.5) + 0.14 * (g2 - 0.5));
  const cr = fbm(X / 256 * 4, row * 9.1 + t * 2.2, 33, 3, 4, 256); if (Math.abs(cr - 0.5) < 0.010 && edge > 0.16) v *= 0.64;
  const jx = 20 + Math.floor(h2(row, 7, 5) * 200), dj = Math.abs(X - jx); if (dj < 1.2) v *= 0.45; else if (dj < 3) v *= 1.07;
  const kx = 40 + Math.floor(h2(row, 9, 2) * 170), kd = Math.hypot((X - kx) / 9, (t - 0.5) * 32 / 5); if (kd < 1) v *= 0.60 + 0.40 * kd * (0.8 + 0.4 * Math.sin(kd * 9));
  ramp(v, [0.15, 52, 40, 30, 0.55, 146, 120, 94, 1.0, 214, 192, 162], o);
  const w = fbm(x / 256 * 3, y / 128 * 2, 21, 3, 3, 2); mixTo(o, 150, 148, 142, sm(0.52, 0.78, w) * 0.35);
});

/* ไม้กระดาน 5 แผ่น: เสี้ยนเส้นใย วงปี รอยต่อ หัวตะปู */
T.planks = () => paint(256, 256, (x, y, o) => {
  const bh = 256 / 5, b = Math.floor(y / bh), ty = (y - b * bh) / bh, off = Math.floor(h2(b, 2, 3) * 256), X = (x + off) & 255;
  const tone = 0.86 + 0.26 * h2(b, 1, 4);
  const g1 = fbm(X / 256 * 4, y / 256 * 100, 6, 4, 4, 100);
  const warp = fbm(X / 256 * 3, b * 3.7, 8, 3, 3, 64), late = Math.pow(0.5 + 0.5 * Math.sin((ty - 0.5 + (warp - 0.5) * 0.7) * 17), 5);
  let v = tone * (0.80 + 0.32 * (g1 - 0.5) - 0.08 * late);
  const e = Math.min(ty, 1 - ty) * bh; if (e < 1) v *= 0.34; else if (e < 2.4) v *= ty < 0.5 ? 1.08 : 0.82;
  const jx = Math.floor(h2(b, 5, 6) * 256), dj = Math.abs(X - jx);
  if (dj < 1) v *= 0.4; else if (dj > 5 && dj < 8 && (Math.abs(ty - 0.22) < 0.035 || Math.abs(ty - 0.78) < 0.035)) v *= 0.45;
  ramp(v, [0.2, 66, 50, 38, 0.6, 158, 128, 98, 1.05, 220, 196, 164], o);
});

T.wood = () => paint(128, 128, (x, y, o) => {
  const g1 = fbm(x / 128 * 3, y / 128 * 60, 12, 4, 3, 60), g2 = fbm(x / 128 * 2, y / 128 * 5, 14, 3, 2, 5);
  ramp(0.62 + 0.34 * (g1 - 0.5) + 0.2 * (g2 - 0.5), [0.3, 84, 64, 48, 0.62, 160, 130, 100, 0.95, 214, 190, 158], o);
});

/* หินก่อ: ก้อนไม่เท่ากัน มีร่องปูน แรเงานูน สีต่างกันทีละก้อน มีคราบตะไคร่ */
T.stone = () => { const q = [0, 0, 0, 0, 0]; return paint(256, 256, (x, y, o) => {
  vor(x / 256 * 5, y / 256 * 5, 3, 5, 5, q); const e = q[1] - q[0], id = q[2];
  const n = fbm(x / 256 * 32, y / 256 * 32, 7, 3, 32, 32), n2 = fbm(x / 256 * 6, y / 256 * 6, 19, 3, 6, 6);
  if (e < 0.05) { const k = 0.75 + 0.5 * n; o[0] = 52 * k; o[1] = 48 * k; o[2] = 44 * k; return; }
  const hue = h2(Math.floor(id * 997), 1, 5);
  if (hue < 0.4) { o[0] = 148; o[1] = 144; o[2] = 136; } else if (hue < 0.7) { o[0] = 150; o[1] = 138; o[2] = 122; } else if (hue < 0.88) { o[0] = 132; o[1] = 134; o[2] = 136; } else { o[0] = 114; o[1] = 108; o[2] = 100; }
  const bump = Math.max(-0.5, Math.min(0.5, -(q[3] * 0.55 + q[4] * 0.8)));
  mul(o, (0.76 + 0.24 * id) * (1 + 0.42 * bump) * (0.62 + 0.38 * sm(0.05, 0.26, e)) * (0.84 + 0.32 * n));
  mixTo(o, 104, 118, 84, sm(0.6, 0.8, n2) * 0.3);
}); };

/* หลังคาแผ่นไม้: แถวซ้อนกัน แผ่นกว้างไม่เท่ากัน ปลายล่างมีเงา มีคราบมอส */
T.shakes = () => paint(256, 256, (x, y, o) => {
  const r = y >> 5, ty = ((y & 31) + 0.5) / 32;
  let x0 = -Math.floor(h2(r, 0, 31) * 30), i = 0, w = 15 + Math.floor(h2(r, 1, 32) * 22);
  while (x >= x0 + w && i < 40) { x0 += w; i++; w = 15 + Math.floor(h2(r, i + 1, 32) * 22); }
  const tone = 0.66 + 0.5 * h2(r, i, 33), lx = x - x0, grain = fbm(x / 256 * 80, y / 256 * 5, 34, 3, 80, 5);
  let v = tone * (0.8 + 0.34 * (grain - 0.5)) * (0.88 + 0.22 * ty);
  if (lx < 1 || lx > w - 1.5) v *= 0.42;
  if (ty > 0.9) v *= 0.6; if (ty < 0.16) v *= 0.45 + 0.55 * ty / 0.16;
  ramp(v, [0.15, 38, 32, 28, 0.6, 106, 94, 82, 1.0, 156, 146, 132], o);
  const m = fbm(x / 256 * 5, y / 256 * 5, 35, 3, 5, 5); mixTo(o, 72, 88, 54, sm(0.58, 0.8, m) * 0.4);
});

T.bark = () => paint(128, 256, (x, y, o) => {
  const wp = fbm(x / 128 * 3, y / 256 * 5, 41, 3, 3, 5), n = fbm(x / 128 * 9 + wp * 1.4, y / 256 * 4, 42, 4, 9, 4);
  const furrow = Math.pow(1 - Math.abs(2 * n - 1), 2.2), fine = fbm(x / 128 * 30, y / 256 * 40, 43, 2, 30, 40);
  ramp(0.25 + 0.7 * (1 - furrow) * (0.8 + 0.4 * (fine - 0.5)), [0.2, 30, 25, 22, 0.6, 92, 78, 66, 1.0, 132, 116, 100], o);
});

/* ชายกิ่งสน (โปร่งที่ขอบล่างเป็นซี่ ๆ) ใช้ห่อรอบชั้นกิ่งของต้นสน */
T.needles = () => paint(256, 128, (x, y, o) => {
  const u = x / 256, v = 1 - (y + 0.5) / 128, tri = t => Math.abs((t - Math.floor(t)) * 2 - 1);
  const edge = 0.06 + 0.22 * tri(u * 13 + 0.3) + 0.10 * tri(u * 31 + 0.7) + 0.05 * tri(u * 77);
  const hole = fbm(x / 256 * 20, y / 128 * 8, 51, 3, 20, 8);
  if (v < edge || (v < 0.8 && v > edge + 0.05 && hole > 0.72)) { o[0] = 20; o[1] = 34; o[2] = 24; o[3] = 0; return; }
  const s = fbm(x / 256 * 70, y / 128 * 4, 52, 3, 70, 4), m = fbm(x / 256 * 8, y / 128 * 4, 53, 3, 8, 4);
  ramp((0.42 + 0.75 * s) * (0.5 + 0.6 * Math.pow(1 - v, 0.8)) * (0.8 + 0.4 * m), [0.15, 12, 22, 16, 0.5, 34, 58, 40, 0.95, 78, 108, 70], o);
});

T.grass = () => {
  const c = paint(256, 256, (x, y, o) => { const n1 = fbm(x / 256 * 3, y / 256 * 3, 61, 4, 3, 3), n2 = fbm(x / 256 * 28, y / 256 * 28, 62, 3, 28, 28); ramp(n1, [0.25, 44, 58, 34, 0.5, 66, 84, 46, 0.78, 92, 100, 56], o); mul(o, 0.82 + 0.36 * n2); });
  const g = c.getContext('2d'), R = rng(63), cols = ['#5d743c', '#3d5029', '#788046', '#2e3d22', '#6a7c42'];
  g.lineWidth = 1;
  for (let i = 0; i < 1500; i++) {
    const x = R() * 256, y = R() * 256, l = 4 + R() * 7, a = -Math.PI / 2 + (R() - 0.5) * 1.1; g.strokeStyle = cols[i % 5]; g.globalAlpha = 0.35 + R() * 0.5;
    for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { const X = x + ox, Y = y + oy; if (X < -12 || X > 268 || Y < -12 || Y > 268) continue; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + Math.cos(a) * l, Y + Math.sin(a) * l); g.stroke(); }
  }
  g.globalAlpha = 1; return c;
};

function dirtPx(x, y, o, q) {
  const n = fbm(x / 256 * 5, y / 256 * 5, 71, 5, 5, 5), n2 = fbm(x / 256 * 40, y / 256 * 40, 72, 2, 40, 40);
  ramp(n, [0.2, 88, 70, 52, 0.5, 128, 106, 82, 0.85, 160, 140, 112], o); mul(o, 0.86 + 0.28 * n2);
  vor(x / 256 * 20, y / 256 * 20, 73, 20, 20, q);
  if (q[2] > 0.84 && q[0] < 0.24) { const k = (0.7 + 0.4 * h2(Math.floor(q[2] * 991), 2, 7)) * (1 + 0.7 * Math.max(-0.4, Math.min(0.4, -(q[3] * 0.6 + q[4] * 0.8)))); o[0] = 120 * k; o[1] = 114 * k; o[2] = 104 * k; }
}
T.dirt = () => { const q = [0, 0, 0, 0, 0]; return paint(256, 256, (x, y, o) => dirtPx(x, y, o, q)); };
/* แถบทางดิน: ขอบสองข้างค่อย ๆ จางเป็นโปร่ง จะได้กลืนกับหญ้า */
T.dirtStrip = () => { const q = [0, 0, 0, 0, 0]; return paint(128, 256, (x, y, o) => {
  dirtPx(x * 2, y, o, q); const u = (x + 0.5) / 128, e = Math.min(u, 1 - u), j = fbm(x / 128 * 4, y / 256 * 10, 74, 3, 64, 10);
  o[3] = 255 * sm(0.05, 0.22, e + (j - 0.5) * 0.16);
}); };

T.water = () => paint(256, 256, (x, y, o) => {
  const n = fbm(x / 256 * 3, y / 256 * 14, 81, 4, 3, 14), m = fbm(x / 256 * 9, y / 256 * 36, 82, 3, 9, 36), k = Math.pow(n, 1.6);
  o[0] = 18 + 34 * k; o[1] = 28 + 42 * k; o[2] = 40 + 48 * k;
  if (m > 0.68) { const s = (m - 0.68) * 3; o[0] += 50 * s; o[1] += 58 * s; o[2] += 66 * s; }
});

/* ผ้าลายตาราง 0 แดงดำ 1 เขียวกรมท่า 2 ครีมแดง (ผ้าม่าน) */
T.plaid = kind => paint(64, 64, (x, y, o) => {
  const k = ((x >> 4) & 1) + ((y >> 4) & 1), tw = ((x + y) & 1) ? 1.05 : 0.93;
  if (kind === 0) { if (k === 0) { o[0] = 150; o[1] = 38; o[2] = 34; } else if (k === 1) { o[0] = 86; o[1] = 24; o[2] = 24; } else { o[0] = 30; o[1] = 22; o[2] = 24; } }
  else if (kind === 1) {
    if (k === 0) { o[0] = 44; o[1] = 78; o[2] = 58; } else if (k === 1) { o[0] = 30; o[1] = 52; o[2] = 52; } else { o[0] = 24; o[1] = 34; o[2] = 48; }
    if ((x & 15) === 7 || (y & 15) === 7) { o[0] = 176; o[1] = 150; o[2] = 70; } else if ((x & 15) === 3 || (y & 15) === 3) mul(o, 0.6);
  } else { if (k === 0) { o[0] = 226; o[1] = 216; o[2] = 198; } else if (k === 1) { o[0] = 190; o[1] = 110; o[2] = 100; } else { o[0] = 150; o[1] = 52; o[2] = 48; } }
  mul(o, tw * (0.94 + 0.12 * h2(x, y, 91)));
});

T.leather = () => { const q = [0, 0, 0, 0, 0]; return paint(128, 128, (x, y, o) => {
  const n = fbm(x / 128 * 4, y / 128 * 4, 101, 4, 4, 4), f = fbm(x / 128 * 40, y / 128 * 40, 102, 2, 40, 40);
  vor(x / 128 * 9, y / 128 * 9, 103, 9, 9, q);
  let v = 0.62 + 0.3 * (n - 0.5) + 0.1 * (f - 0.5); if (q[1] - q[0] < 0.05) v *= 0.86;
  ramp(v, [0.3, 96, 66, 48, 0.62, 150, 108, 80, 0.95, 190, 146, 112], o);
}); };

T.cloth = () => paint(64, 64, (x, y, o) => { const v = (0.9 + 0.14 * (fbm(x / 64 * 3, y / 64 * 3, 111, 3, 3, 3) - 0.5)) * (((x & 1) ^ (y & 1)) ? 1.03 : 0.96); o[0] = 228 * v; o[1] = 222 * v; o[2] = 208 * v; });

/* พรมทอลายเรขาคณิต 4 ชุดสี */
T.kilim = p => {
  const pal = [['#8a3b2c', '#d8c9a8', '#2f3f52', '#b98a3a', '#3a2a22'], ['#2c4a5e', '#d8c9a8', '#8a3b2c', '#b98a3a', '#1e2a36'], ['#55603a', '#d8c9a8', '#8a4a2c', '#c9a24a', '#2c3322'], ['#6a2f3c', '#d8c9a8', '#2f3f52', '#b98a3a', '#2e1c22']][p];
  const c = C2(256, 128), g = c.getContext('2d'); g.fillStyle = pal[0]; g.fillRect(0, 0, 256, 128);
  const dia = (cx, cy, w, h, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(cx, cy - h); g.lineTo(cx + w, cy); g.lineTo(cx, cy + h); g.lineTo(cx - w, cy); g.fill(); };
  for (const bx of [14, 226]) { g.fillStyle = pal[2]; g.fillRect(bx, 0, 16, 128); g.strokeStyle = pal[1]; g.lineWidth = 2.5; g.beginPath(); for (let y = -4; y <= 132; y += 8) g.lineTo(bx + ((y >> 3) & 1 ? 4 : 12), y); g.stroke(); g.fillStyle = pal[3]; g.fillRect(bx - 4, 0, 3, 128); g.fillRect(bx + 17, 0, 3, 128); }
  for (const cx of [72, 128, 184]) { dia(cx, 64, 27, 46, pal[4]); dia(cx, 64, 23, 40, pal[1]); dia(cx, 64, 17, 30, pal[2]); dia(cx, 64, 11, 19, pal[3]); dia(cx, 64, 5, 9, pal[0]); }
  for (const cx of [100, 156]) for (const cy of [18, 110]) { dia(cx, cy, 7, 10, pal[1]); dia(cx, cy, 3, 5, pal[2]); }
  for (const cx of [44, 212]) for (const cy of [32, 64, 96]) { dia(cx, cy, 5, 8, pal[3]); }
  g.fillStyle = pal[4]; g.fillRect(0, 0, 256, 5); g.fillRect(0, 123, 256, 5); g.fillRect(0, 0, 5, 128); g.fillRect(251, 0, 5, 128);
  g.fillStyle = pal[1]; for (let x = 8; x < 250; x += 10) { g.fillRect(x, 7, 5, 2); g.fillRect(x, 119, 5, 2); }
  const im = g.getImageData(0, 0, 256, 128), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const x = (i >> 2) & 255, y = (i >> 2) >> 8, k = (((x + y) & 1) ? 1.04 : 0.94) * (0.9 + 0.2 * h2(x, y, 121)) * (0.92 + 0.16 * vn(x / 20, y / 3, 122, 64, 64)); d[i] *= k; d[i + 1] *= k; d[i + 2] *= k; }
  g.putImageData(im, 0, 0); return c;
};

T.rings = () => paint(64, 64, (x, y, o) => {
  const dx = (x - 31.5) / 31, dy = (y - 31.5) / 31, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx), wob = fbm((a + Math.PI) / (2 * Math.PI) * 6, r * 3, 131, 3, 6, 64);
  if (r > 0.94) { o[0] = 58; o[1] = 46; o[2] = 38; return; }
  let v = 0.72 + 0.2 * (0.5 + 0.5 * Math.sin(r * 30 + wob * 5)) - 0.25 * r * r; if (Math.abs(Math.sin(a * 3.5 + wob * 2)) < 0.03 && r > 0.15) v *= 0.6;
  ramp(v, [0.3, 110, 84, 60, 0.7, 184, 152, 116, 1, 220, 196, 160], o);
});

T.books = seed => {
  const c = C2(128, 64), g = c.getContext('2d'), R = rng(141 + (seed || 0)); g.fillStyle = '#17120e'; g.fillRect(0, 0, 128, 64);
  const cols = ['#6a2a2a', '#2c3e56', '#3c5440', '#8a6a34', '#c9bfa6', '#5a4636', '#44485a', '#7a3e2a', '#2f4a4a'];
  let x = 1;
  while (x < 126) {
    const w = 4 + Math.floor(R() * 7), h = 36 + Math.floor(R() * 22), col = cols[Math.floor(R() * cols.length)];
    if (R() < 0.08) { x += w; continue; }
    g.fillStyle = col; g.fillRect(x, 64 - h, w, h); g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(x, 64 - h, 1, h); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x + w - 1, 64 - h, 1, h);
    g.fillStyle = R() < 0.5 ? 'rgba(214,190,120,.8)' : 'rgba(230,224,206,.7)'; if (w > 5) { g.fillRect(x + 1, 64 - h + 5, w - 2, 2); if (R() < 0.6) g.fillRect(x + 1, 64 - h + Math.floor(h * 0.6), w - 2, 1); }
    x += w;
  }
  return c;
};

/* ภาพวาดบนผนัง: ทะเลสาบกับภูเขาตอนเย็น */
T.painting = () => {
  const c = C2(128, 96), g = c.getContext('2d'), s = g.createLinearGradient(0, 0, 0, 60); s.addColorStop(0, '#6d84a8'); s.addColorStop(0.6, '#d9b08a'); s.addColorStop(1, '#f0d8a8'); g.fillStyle = s; g.fillRect(0, 0, 128, 96);
  const ridge = (col, base, amp, f, sd) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, 96); for (let x = 0; x <= 128; x += 2) g.lineTo(x, base - amp * fbm(x / 128 * f, sd, 151, 3, 64, 64)); g.lineTo(128, 96); g.fill(); };
  ridge('#7c8aa6', 52, 30, 4, 0.3); ridge('#56677f', 58, 22, 6, 1.7); g.fillStyle = '#8fa2b4'; g.fillRect(0, 60, 128, 36);
  const w = g.createLinearGradient(0, 60, 0, 96); w.addColorStop(0, 'rgba(240,216,168,.55)'); w.addColorStop(1, 'rgba(70,90,110,.7)'); g.fillStyle = w; g.fillRect(0, 60, 128, 36);
  g.fillStyle = '#26352e'; for (let i = 0; i < 9; i++) { const x = 4 + i * 5 + (i % 3) * 3, h = 16 + (i * 7) % 13; g.beginPath(); g.moveTo(x - 5, 74); g.lineTo(x, 74 - h); g.lineTo(x + 5, 74); g.fill(); }
  for (let i = 0; i < 6; i++) { const x = 100 + i * 5, h = 12 + (i * 5) % 11; g.beginPath(); g.moveTo(x - 4, 70); g.lineTo(x, 70 - h); g.lineTo(x + 4, 70); g.fill(); }
  g.fillStyle = '#2c3a34'; g.fillRect(0, 72, 40, 3); g.fillRect(96, 68, 32, 3);
  const im = g.getImageData(0, 0, 128, 96), d = im.data; for (let i = 0; i < d.length; i += 4) { const k = 0.9 + 0.2 * vn(((i >> 2) % 128) / 3, Math.floor((i >> 2) / 128) / 1.5, 152, 64, 64); d[i] *= k; d[i + 1] *= k; d[i + 2] *= k; } g.putImageData(im, 0, 0);
  return c;
};

/* พุ่มหญ้า เฟิร์น ต้นกก พุ่มไม้: แผ่นโปร่ง ใช้ไขว้กันสองสามแผ่น */
function card(w, h, draw) { const c = C2(w, h), g = c.getContext('2d'); g.fillStyle = 'rgba(40,58,34,0)'; g.clearRect(0, 0, w, h); draw(g); return c; }
T.tuft = () => card(64, 64, g => { const R = rng(161); g.lineCap = 'round';
  for (let i = 0; i < 34; i++) { const x0 = 22 + R() * 20, lean = (R() - 0.5) * 46, hgt = 26 + R() * 34, gr = g.createLinearGradient(0, 64, 0, 64 - hgt); gr.addColorStop(0, '#26361f'); gr.addColorStop(1, ['#6c8046', '#56703a', '#869050'][i % 3]);
    g.strokeStyle = gr; g.lineWidth = 1.4 + R() * 1.4; g.beginPath(); g.moveTo(x0, 64); g.quadraticCurveTo(x0 + lean * 0.2, 64 - hgt * 0.6, x0 + lean, 64 - hgt); g.stroke(); } });
T.fern = () => card(128, 128, g => { const R = rng(171);
  for (let i = 0; i < 9; i++) {
    const ang = -Math.PI / 2 + (i - 4) * 0.21 + (R() - 0.5) * 0.1, len = (82 + R() * 34) * (1 - 0.05 * Math.abs(i - 4)), droop = 16 + Math.abs(i - 4) * 8 + R() * 10, col = ['#3d6238', '#4f7a44', '#2f4f30'][i % 3];
    const P = t => [64 + Math.cos(ang) * len * t, 124 + Math.sin(ang) * len * t + droop * t * t];
    for (let k = 1; k <= 24; k++) { const t = k / 24, p = P(t), th = Math.atan2(Math.sin(ang) * len + 2 * droop * t, Math.cos(ang) * len), w = (1 - t) * 13 + 2;
      g.fillStyle = k % 2 ? col : '#5c8a4c'; g.save(); g.translate(p[0], p[1]); g.rotate(th);
      for (const sgn of [-1, 1]) { g.beginPath(); g.ellipse(-1.5, sgn * w / 2, 2.3, w / 2, 0, 0, 7); g.fill(); } g.restore(); }
    g.strokeStyle = '#2a4428'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(64, 124); for (let k = 1; k <= 24; k++) { const p = P(k / 24); g.lineTo(p[0], p[1]); } g.stroke();
  } });
T.reeds = () => card(64, 128, g => { const R = rng(181); g.lineCap = 'round';
  for (let i = 0; i < 16; i++) { const x0 = 14 + R() * 36, lean = (R() - 0.5) * 22, hgt = 60 + R() * 62; g.strokeStyle = ['#5d6a3c', '#75804a', '#48562f', '#8a8a56'][i % 4]; g.lineWidth = 1.5 + R(); g.beginPath(); g.moveTo(x0, 128); g.quadraticCurveTo(x0, 128 - hgt * 0.6, x0 + lean, 128 - hgt); g.stroke();
    if (i % 5 === 0) { g.fillStyle = '#4a3324'; g.beginPath(); g.ellipse(x0 + lean * 0.85, 128 - hgt * 0.9, 2.6, 9, lean * 0.01, 0, 7); g.fill(); } } });
T.shrub = () => card(128, 128, g => { const R = rng(191), cols = ['#1f3323', '#2c4a30', '#3d6240', '#557a4c', '#6f8f58'];
  for (let i = 0; i < 520; i++) { const t = i / 520, a = R() * 6.283, rr = Math.sqrt(R()) * (50 + 8 * Math.sin(a * 5)), x = 64 + Math.cos(a) * rr * 1.1, y = 82 + Math.sin(a) * rr * 0.78; if (y > 126) continue;
    g.fillStyle = cols[Math.min(4, Math.floor(t * 3 + R() * 2.2))]; g.save(); g.translate(x, y); g.rotate(R() * 3.14); g.beginPath(); g.ellipse(0, 0, 3 + R() * 3.5, 1.8 + R() * 1.6, 0, 0, 7); g.fill(); g.restore(); } });

T.flame = () => { const c = C2(64, 128), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 64, 128);
  const sh = (s, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(32, 122); g.bezierCurveTo(32 - 30 * s, 108, 32 - 16 * s, 112 - 70 * s, 32 + 3 * s, 122 - 116 * s); g.bezierCurveTo(32 + 12 * s, 112 - 60 * s, 32 + 30 * s, 108, 32, 122); g.fill(); };
  sh(1, '#5a1404'); sh(0.86, '#b8380a'); sh(0.7, '#f07a18'); sh(0.5, '#ffb840'); sh(0.3, '#ffe9a8'); return blur(c, 2); };
T.glow = () => { const c = C2(64, 64), g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#ffffff'); q.addColorStop(0.12, '#bdbdbd'); q.addColorStop(0.4, '#3c3c3c'); q.addColorStop(1, '#000000'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return c; };
T.puff = () => paint(64, 64, (x, y, o) => { const r = Math.hypot(x - 31.5, y - 31.5) / 31, n = fbm(x / 64 * 4, y / 64 * 4, 211, 3, 4, 4); o[0] = o[1] = o[2] = 190; o[3] = 255 * Math.max(0, 1 - r) * Math.max(0, 1 - r) * (0.5 + 0.9 * n) * 0.55; });
/* พระจันทร์: จานคมมีรอยคล้ำจาง ๆ กับแสงเรืองรอบนอก ใช้เป็นแผ่นเรืองแสงแยกจากท้องฟ้า */
T.moon = () => paint(128, 128, (x, y, o) => {
  const dx = x - 63.5, dy = y - 63.5, r = Math.hypot(dx, dy), n = fbm(x / 128 * 5 + 3, y / 128 * 5, 221, 4, 64, 64), n2 = fbm(x / 128 * 14, y / 128 * 14, 222, 2, 64, 64);
  const halo = Math.pow(Math.max(0, 1 - r / 63), 2.6) * 0.34, disc = sm(30, 28.6, r);
  const k = (0.92 - 0.26 * sm(0.5, 0.68, n) - 0.08 * n2) * (1 - 0.18 * Math.pow(r / 29, 3));
  o[0] = 255 * Math.min(1, disc * k * 0.93 + halo * 0.8); o[1] = 255 * Math.min(1, disc * k * 0.95 + halo * 0.88); o[2] = 255 * Math.min(1, disc * k + halo);
});
T.blob = () => { const c = C2(64, 64), g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 2, 32, 32, 31); q.addColorStop(0, 'rgba(0,0,0,.6)'); q.addColorStop(0.6, 'rgba(0,0,0,.32)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return c; };

/* ท้องฟ้าพลบค่ำ: ไล่สีครามถึงเทาฟ้า แสงสุดท้ายทางตะวันตก ดาว เมฆเส้นบาง เงาเขา พระจันทร์เหนือทะเลสาบ
   แกน x ของภาพ = ทิศ (0 ตะวันตก .25 ใต้ .5 ตะวันออก .75 เหนือ) ครึ่งบนคือเหนือขอบฟ้า */
T.sky = (moonU, moonV) => {
  const W = 1024, H = 512, hz = H / 2, c = C2(W, H), g = c.getContext('2d');
  const s = g.createLinearGradient(0, 0, 0, hz); s.addColorStop(0, '#0d1429'); s.addColorStop(0.42, '#1a2947'); s.addColorStop(0.76, '#34506f'); s.addColorStop(1, '#5d728c');
  g.fillStyle = s; g.fillRect(0, 0, W, hz); g.fillStyle = '#4f6480'; g.fillRect(0, hz, W, hz);
  for (const cx of [0, W]) { g.save(); g.translate(cx, hz + 6); g.scale(1.15, 0.34); const q = g.createRadialGradient(0, 0, 0, 0, 0, 300); q.addColorStop(0, 'rgba(232,156,98,.9)'); q.addColorStop(0.22, 'rgba(200,126,98,.55)'); q.addColorStop(0.55, 'rgba(128,100,124,.2)'); q.addColorStop(1, 'rgba(80,90,120,0)'); g.fillStyle = q; g.fillRect(-300, -300, 600, 600); g.restore(); }
  const R = rng(7);
  for (let i = 0; i < 620; i++) { const x = R() * W, y = R() * R() * hz * 0.92, west = Math.min(x, W - x); let a = (0.25 + R() * 0.75) * Math.pow(1 - y / hz, 0.7); if (west < 230 && y > 110) a *= 0.25; g.fillStyle = 'rgba(' + (220 + R() * 35 | 0) + ',' + (225 + R() * 30 | 0) + ',255,' + a.toFixed(3) + ')'; const z = R() < 0.07 ? 2 : 1; g.fillRect(x, y, z, z); }
  for (let i = 0; i < 12; i++) { const x = R() * W, y = hz - 16 - R() * 96, w = 100 + R() * 240, h = 3 + R() * 6, west = Math.min(x, W - x), warm = Math.max(0, 1 - west / 260);
    for (const ox of [-W, 0, W]) { g.save(); g.translate(x + ox, y); g.scale(w / 2, h); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, 'rgba(' + Math.round(56 + 170 * warm) + ',' + Math.round(70 + 70 * warm) + ',' + Math.round(96 + 10 * warm) + ',' + (0.5 + 0.3 * warm) + ')'); q.addColorStop(1, 'rgba(56,70,96,0)'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); } }
  const ridge = (col, base, amp, f, sd) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, hz + 2); for (let x = 0; x <= W; x += 4) { const t = x / W; g.lineTo(x, hz - base - amp * fbm(t * f, sd, 201, 4, f, 8) - amp * 0.3 * fbm(t * f * 4, sd + 2, 202, 2, f * 4, 8)); } g.lineTo(W, hz + 2); g.fill(); };
  ridge('#465a75', 6, 34, 8, 0.5); ridge('#40536c', 2, 18, 14, 3.5);
  const mx = moonU * W, my = moonV * H, q = g.createRadialGradient(mx, my, 0, mx, my, 84); q.addColorStop(0, 'rgba(214,226,255,.55)'); q.addColorStop(0.2, 'rgba(170,190,235,.22)'); q.addColorStop(1, 'rgba(120,150,210,0)'); g.fillStyle = q; g.fillRect(mx - 84, my - 84, 168, 168);
  return c;
};
})();
