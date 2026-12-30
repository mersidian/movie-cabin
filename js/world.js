/* ฉาก: กระท่อมซุงริมทะเลสาบตอนพลบค่ำ
   แสงจันทร์จากเหนือทะเลสาบ (ตะวันออก) มีเงาจริงอบไว้ครั้งเดียว แสงอุ่นจากเตาผิง โคม และกองไฟ หมอกสีฟ้าเทา */
(function () {
'use strict';
const CB = window.CB, G = CB.G, T = CB.T, TX = CB.tex, NZ = CB.noise, sm = NZ.sm, fb = NZ.fbm, h1 = CB.h1, PI = Math.PI;
const C = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

CB.buildWorld = function (renderer, video) {
  const FL = 0.3, WT = 3.55, WALLS = [0xdab88e, 0xa87850, 0xb9b3aa, 0xf2ece0];
  const FOG = 0x4f6480, scene = new THREE.Scene();
  scene.background = new THREE.Color(FOG); scene.fog = new THREE.Fog(FOG, 16, 118);
  const camera = new THREE.PerspectiveCamera(66, 1, 0.2, 320); camera.rotation.order = 'YXZ';
  const R = NZ.rng(2026);
  const SEATS = [], OBST = [], hits = [], spots = [], dyn = [];
  const MOON = new THREE.Vector3(0.80, 0.42, 0.42).normalize(), moonAz = Math.atan2(MOON.z, MOON.x);

  /* ---------- เท็กซ์เจอร์ วัสดุ ---------- */
  const tex = (c, rx, ry) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rx) t.repeat.set(rx, ry || rx); t.anisotropy = 2; return t; };
  const mat = (map, o) => new THREE.MeshPhongMaterial(Object.assign({ map: map || null, vertexColors: true, shininess: 1, specular: 0x000000 }, o || {}));
  const cut = (map, o) => { const m = mat(map, Object.assign({ alphaTest: 0.5, side: THREE.DoubleSide }, o || {})); m.userData.depthMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.5 }); return m; };
  const tLogs = tex(TX.logs()), tPlank = tex(TX.planks()), tWood = tex(TX.wood()), tStone = tex(TX.stone()), tShake = tex(TX.shakes()), tBark = tex(TX.bark()), tRings = tex(TX.rings());
  tBark.repeat.set(2, 1); const tGrass = tex(TX.grass()), tDirt = tex(TX.dirtStrip()), tBlob = new THREE.CanvasTexture(TX.blob()), tGlow = new THREE.CanvasTexture(TX.glow());
  const mLogOut = mat(tLogs, { color: 0xa89884 }), mLogIn = mat(tLogs, { color: WALLS[0] });
  const mPlank = mat(tPlank), mWood = mat(tWood), mStone = mat(tStone, { color: 0xc4beb4 }), mShake = mat(tShake), mBark = mat(tBark), mRings = mat(tRings), mFlat = mat(null);
  const mLeather = mat(tex(TX.leather())), mCloth = mat(tex(TX.cloth()), { side: THREE.DoubleSide });
  const mPlaidR = mat(tex(TX.plaid(0)), { side: THREE.DoubleSide }), mPlaidG = mat(tex(TX.plaid(1)), { side: THREE.DoubleSide }), mCurt = mat(tex(TX.plaid(2)), { side: THREE.DoubleSide });
  const mBooks = [0, 1, 2].map(i => mat(new THREE.CanvasTexture(TX.books(i)))), mPaint = mat(new THREE.CanvasTexture(TX.painting()));
  const mGlass = new THREE.MeshBasicMaterial({ color: 0x9fc2d8, transparent: true, opacity: 0.15, depthWrite: false, vertexColors: true }); mGlass.userData.noCast = mGlass.userData.noReceive = true;
  const mLit = new THREE.MeshBasicMaterial({ vertexColors: true }); mLit.userData.noCast = mLit.userData.noReceive = true;
  const mBlob = new THREE.MeshBasicMaterial({ map: tBlob, transparent: true, depthWrite: false, vertexColors: true }); mBlob.userData.noCast = mBlob.userData.noReceive = true;
  const cDark = C(0x6e5038), cMid = C(0xa88462), cTrim = C(0x556a5c), cIron = C(0x34363c), cSoot = C(0x2c2724), cExt = C(0x93826e), cDeck = C(0x8f8272), cFloor = C(0xc09a74);

  const S = new CB.Batch(); let Y0 = 0;
  const put = (geo, m, x, y, z, o) => S.add(geo, m, T(x, y + Y0, z, o && o.rx, o && o.ry, o && o.rz, o && o.s, o && o.sy, o && o.sz), o);
  const at = (base, geo, m, x, y, z, o) => S.add(geo, m, base.clone().multiply(T(x, y, z, o && o.rx, o && o.ry, o && o.rz, o && o.s, o && o.sy, o && o.sz)), o);
  const bx = (m, w, h, d, x, y, z, o) => put(G.box(w, h, d), m, x, y, z, o);
  const rb = (m, w, h, d, r, x, y, z, o) => put(G.rbox(w, h, d, r), m, x, y, z, o);
  const cy = (m, rt, rb2, h, x, y, z, o) => put(G.cyl(rt, rb2, h, (o && o.seg) || 10), m, x, y, z, o);
  const blob = (x, z, w, d, y) => put(G.plane(w, d), mBlob, x, y === undefined ? 0.02 : y, z, { rx: -PI / 2 });
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const proxy = (w, h, d, x, y, z, act, ry) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), hitMat); m.position.set(x, y, z); if (ry) m.rotation.y = ry; m.userData.act = act; scene.add(m); hits.push(m); return m; };
  const seat = (x, z, sit, yaw, look, eye, out) => { SEATS.push({ x, z, sit, eye: eye || sit + 0.64, yaw: yaw || 0, look: look || 'in', out: out || null }); proxy(0.8, 0.5, 0.8, x, sit + 0.15, z, { t: 'seat', i: SEATS.length - 1 }); };
  const glows = [];
  const glow = (x, y, z, size, color, opacity) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tGlow, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, opacity: opacity === undefined ? 1 : opacity })); s.position.set(x, y, z); s.scale.set(size, size, 1); scene.add(s); glows.push(s); return s; };

  /* ---------- พื้นดิน น้ำ ทางดิน ---------- */
  const lake = { x: 24, z: 8, rx: 11.2, rz: 8.7 };
  const lakeE = (x, z) => Math.hypot((x - lake.x) / lake.rx, (z - lake.z) / lake.rz);
  const hill = (x, z) => { const r = Math.hypot(x, z - 3); if (r <= 38) return 0; const t = r - 38; return t * 0.13 + 5 * (fb(x * 0.035 + 40, z * 0.035 + 40, 301, 3, 256, 256) - 0.35) * Math.min(1, t / 16); };
  {
    const g = G.plane(280, 280, 112, 112); g.rotateX(-PI / 2);
    const P = g.attributes.position, U = g.attributes.uv, col = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), z = P.getZ(i), r = Math.hypot(x, z - 3), n = fb(x * 0.06 + 20, z * 0.06 + 20, 302, 3, 256, 256), f = sm(29, 38, r), k = (0.80 + 0.36 * n) * (1 - 0.25 * f);
      P.setY(i, hill(x, z)); U.setXY(i, x / 3.2, z / 3.2); col[i * 3] = k * (1 - 0.26 * f); col[i * 3 + 1] = k * (1 - 0.32 * f); col[i * 3 + 2] = k * (1 - 0.38 * f);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat(tGrass)); m.receiveShadow = true; scene.add(m);
  }
  const tWater = tex(TX.water());
  {
    const pos = [lake.x, 0.03, lake.z], uv = [lake.x / 7, lake.z / 7], nor = [0, 1, 0], idx = [], n = 56;
    for (let i = 0; i < n; i++) { const a = i / n * PI * 2, x = lake.x + Math.cos(a) * lake.rx * 1.01, z = lake.z + Math.sin(a) * lake.rz * 1.01; pos.push(x, 0.03, z); uv.push(x / 7, z / 7); nor.push(0, 1, 0); idx.push(0, 1 + (i + 1) % n, 1 + i); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshPhongMaterial({ map: tWater, color: 0x8c9298, specular: 0x141a24, shininess: 110 })); m.receiveShadow = true; scene.add(m);
  }
  const mPath = new THREE.MeshPhongMaterial({ map: tDirt, transparent: true, depthWrite: false, shininess: 1, specular: 0x000000, color: 0xfff2dc });
  const mShore = new THREE.MeshPhongMaterial({ map: tDirt, transparent: true, depthWrite: false, shininess: 1, specular: 0x000000, color: 0xfff6e2 });
  const strip = (g, m) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.renderOrder = 1; scene.add(o); };
  { const pts = []; for (let i = 0; i < 64; i++) { const a = i / 64 * PI * 2; pts.push([lake.x + Math.cos(a) * lake.rx * 1.03, lake.z + Math.sin(a) * lake.rz * 1.03]); } strip(G.strip(pts, 3.6, 0.018, 3.0, true), mShore); }
  const pathPts = [];
  [[[0, 8.4], [0, 11], [0.3, 13.5]], [[0.3, 13.5], [4, 14.6], [8.5, 12.6], [11.2, 9.4], [12.6, 8.1]], [[0.3, 13.5], [-4, 14.2], [-9, 12.6], [-13.5, 10.4], [-17.2, 8.8], 1], [[-13.5, 10.4], [-13.4, 12.8], [-12.8, 15.2], 1], [[0.3, 13.5], [0.2, 17], [-0.5, 21], [0, 27], 1]]
    .forEach(p => { const taper = p[p.length - 1] === 1; if (taper) p = p.slice(0, -1); const s = G.smooth(p, p.length * 8); for (const q of s) pathPts.push(q); strip(G.strip(s, taper ? t => 1.9 * Math.min(1, 0.15 + (1 - t) * 5) : 1.9, 0.022, 3.2), mPath); });
  const nearPath = (x, z, d) => { for (const q of pathPts) if (Math.abs(q[0] - x) < d && Math.abs(q[1] - z) < d) return true; return false; };

  /* ---------- ตัวบ้าน ---------- */
  const logUV = [1 / 2.6, 1 / 1.444, 0, -0.3 / 1.444];
  const wallAO = (x, y) => (1 - 0.30 * (1 - sm(FL, FL + 0.7, y))) * (1 - 0.20 * sm(FL + 2.5, FL + 3.25, y));
  function seg(x0, x1, y0, y1, z0, z1, inner) {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0, m = [mLogOut, mLogOut, mLogOut, mLogOut, mLogOut, mLogOut]; m[inner] = mLogIn;
    S.add(G.box(w, h, d, Math.max(1, Math.round(w / 1.5)), Math.max(1, Math.round(h / 0.45)), Math.max(1, Math.round(d / 1.5))), m, T((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), { wuv: logUV, ao: wallAO });
  }
  function windowAt(ax, a, b, y0, y1, c, ins) {
    const w = b - a, hh = y1 - y0, mid = (a + b) / 2, y = (y0 + y1) / 2, tr = { tint: cTrim };
    const P = (al, yy, ac, la, h, lc, m, o) => ax === 'x' ? bx(m, la, h, lc, al, yy, ac, o) : bx(m, lc, h, la, ac, yy, al, o);
    P(a - 0.02, y, c, 0.1, hh + 0.2, 0.26, mWood, tr); P(b + 0.02, y, c, 0.1, hh + 0.2, 0.26, mWood, tr); P(mid, y1 + 0.03, c, w + 0.14, 0.1, 0.26, mWood, tr); P(mid, y0 - 0.03, c, w + 0.14, 0.1, 0.26, mWood, tr);
    P(mid, y0 - 0.09, c - ins * 0.17, w + 0.3, 0.05, 0.14, mWood, tr);
    P(mid, y, c, 0.05, hh, 0.05, mWood, tr); P(mid, y, c, w, 0.05, 0.05, mWood, tr); P(mid, y, c, w, hh, 0.012, mGlass);
    for (const sgn of [-1, 1]) { // ผ้าม่านจับจีบสองข้าง กับระบายผ้าด้านบน
      const g = G.plane(0.34, hh + 0.16, 10, 2), Pp = g.attributes.position; for (let i = 0; i < Pp.count; i++) Pp.setZ(i, 0.04 * Math.sin(Pp.getX(i) * 58)); g.computeVertexNormals();
      const al = mid + sgn * (w / 2 - 0.12), ac = c + ins * 0.165; S.add(g, mCurt, ax === 'x' ? T(al, y - 0.02, ac) : T(ac, y - 0.02, al, 0, PI / 2, 0), { uvs: [1.6, 2.6] });
    }
    P(mid, y1 + 0.02, c + ins * 0.175, w + 0.3, 0.24, 0.05, mCurt, { uvs: [3.4, 0.5] });
    P(mid, y1 + 0.16, c + ins * 0.16, w + 0.42, 0.03, 0.03, mWood, { tint: cDark });
  }
  function wall(ax, lo, hi, c0, c1, inner, ins, holes) {
    const putS = (a, b, y0, y1) => { if (b - a < 0.01 || y1 - y0 < 0.01) return; if (ax === 'x') seg(a, b, y0, y1, c0, c1, inner); else seg(c0, c1, y0, y1, a, b, inner); };
    let p = lo; const c = (c0 + c1) / 2;
    for (const h of holes) { putS(p, h.a, 0.3, WT); putS(h.a, h.b, 0.3, h.y0); putS(h.a, h.b, h.y1, WT); p = h.b; if (h.win) windowAt(ax, h.a, h.b, h.y0, h.y1, c, ins); }
    putS(p, hi, 0.3, WT);
  }
  const W0 = FL + 1.05, W1 = FL + 2.3;
  wall('x', -6.2, 6.2, -4.7, -4.5, 4, 1, []);
  wall('z', -4.5, 4.5, 6, 6.2, 1, -1, []);
  wall('z', -4.5, 4.5, -6.2, -6, 0, 1, [{ a: -2.65, b: -0.95, y0: W0, y1: W1, win: 1 }, { a: 0.75, b: 2.45, y0: W0, y1: W1, win: 1 }]);
  wall('x', -6.2, 6.2, 4.5, 4.7, 5, -1, [{ a: -3.45, b: -1.75, y0: W0, y1: W1, win: 1 }, { a: -0.8, b: 0.8, y0: FL, y1: FL + 2.2 }, { a: 2.35, b: 4.05, y0: W0, y1: W1, win: 1 }]);
  // หัวซุงยื่นที่มุมบ้าน สลับแนวกันทีละชั้น
  for (let i = 0; i < 9; i++) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const y = 0.3 + 0.18 + i * 0.361, o = { tint: cExt };
    if (i % 2) S.add(G.cyl(0.17, 0.17, 0.5, 9), [mWood, mRings, mRings], T(sx * 6.1, y, sz * 4.84, PI / 2, 0, 0), o); else S.add(G.cyl(0.17, 0.17, 0.5, 9), [mWood, mRings, mRings], T(sx * 6.34, y, sz * 4.6, 0, 0, PI / 2), o);
  }
  // ฐานหิน
  const stUV = [1 / 1.5, 1 / 1.5];
  [[0, -4.75, 12.66, 0.16], [0, 4.75, 12.66, 0.16], [-6.25, 0, 0.16, 9.34], [6.25, 0, 0.16, 9.34]].forEach(([x, z, w, d]) => bx(mStone, w, 0.56, d, x, 0.06, z, { wuv: stUV }));
  // หน้าจั่วไม้กระดานตั้ง หน้าต่างห้องใต้หลังคามีไฟ
  const gab = [[-6.2, 0], [6.2, 0], [0, 3.4]];
  S.add(G.prism(gab, 0.2), mPlank, T(0, WT, 4.5), { wuv: [1 / 2.4, 1 / 0.9], swap: true, tint: cExt });
  S.add(G.prism(gab, 0.2), mPlank, T(0, WT, -4.7), { wuv: [1 / 2.4, 1 / 0.9], swap: true, tint: cExt });
  bx(mWood, 0.86, 0.86, 0.06, 0, WT + 1.3, 4.72, { tint: cTrim }); bx(mLit, 0.66, 0.66, 0.07, 0, WT + 1.3, 4.722, { tint: [1.0, 0.72, 0.42] });
  bx(mWood, 0.05, 0.66, 0.08, 0, WT + 1.3, 4.725, { tint: cTrim }); bx(mWood, 0.66, 0.05, 0.08, 0, WT + 1.3, 4.725, { tint: cTrim });
  glow(0, WT + 1.3, 4.85, 2.2, 0xffa860, 0.35);
  // หลังคา
  const RY = WT + 3.4, EX = 7.05, EY = RY - EX * (3.4 / 6.2), RZ = 5.45, SL = Math.hypot(EX, RY - EY), ang = Math.atan2(RY - EY, EX);
  for (const sx of [-1, 1]) {
    const a = [sx * EX, EY, sx * RZ], b = [sx * EX, EY, -sx * RZ], c = [0, RY, -sx * RZ], d = [0, RY, sx * RZ], nrm = [sx * (RY - EY) / SL, EX / SL], dn = p => [p[0] - nrm[0] * 0.13, p[1] - nrm[1] * 0.13, p[2]];
    S.add(G.quad(a, b, c, d, 2 * RZ / 2.56, SL / 2.56), mShake);
    S.add(G.quad(dn(b), dn(a), dn(d), dn(c), 2 * RZ / 2.4, SL / 0.9), mPlank, null, { tint: cDark });
    bx(mWood, 0.07, 0.2, 2 * RZ, sx * EX, EY - 0.07, 0, { tint: cDark });
    for (const sz of [-1, 1]) bx(mWood, SL, 0.24, 0.06, sx * EX / 2, (RY + EY) / 2 - 0.07, sz * (RZ - 0.03), { rz: -sx * ang, tint: cDark });
    for (const px of [2.3, 4.6, 6.7]) cy(mWood, 0.09, 0.09, 2 * RZ - 0.2, sx * px, RY - px * (3.4 / 6.2) - 0.22, 0, { rx: PI / 2, tint: cDark, seg: 7 });
  }
  cy(mWood, 0.11, 0.11, 2 * RZ + 0.1, 0, RY + 0.02, 0, { rx: PI / 2, tint: cDark, seg: 8 });
  // ปล่องไฟหิน
  S.add(G.taper(0.75, 1.75, 0.62, 1.2, 3.7), mStone, T(6.55, 1.75, -2), { wuv: stUV });
  bx(mStone, 0.62, 3.9, 1.2, 6.55, 5.55, -2, { wuv: stUV }); bx(mStone, 0.8, 0.14, 1.4, 6.55, 7.55, -2, { wuv: stUV }); bx(mFlat, 0.3, 0.3, 0.5, 6.55, 7.75, -2, { tint: cSoot });
  OBST.push([6.1, 7.0, -2.95, -1.05]);
  // ชานหน้าบ้าน: พื้นไม้ เสา ราว บันได หลังคาเพิง
  bx(mPlank, 12.4, 0.08, 2.84, 0, FL - 0.04, 6.1, { wuv: [1 / 2.4, 1 / 0.9], tint: cDeck });
  bx(mWood, 12.4, 0.2, 0.05, 0, FL - 0.14, 7.52, { tint: cDark });
  for (const x of [-5.9, -3, 0, 3, 5.9]) bx(mStone, 0.42, 0.26, 0.42, x, 0.11, 7.3, { wuv: stUV });
  const postX = [-6.05, -3.05, -1.05, 1.05, 3.05, 6.05];
  for (const x of postX) { bx(mWood, 0.14, 2.42, 0.14, x, FL + 1.21, 7.38, { tint: cDark, uvs: [0.3, 2.4] }); bx(mWood, 0.2, 0.1, 0.2, x, FL + 0.05, 7.38, { tint: cDark }); bx(mWood, 0.2, 0.08, 0.2, x, FL + 2.38, 7.38, { tint: cDark }); OBST.push([x - 0.09, x + 0.09, 7.29, 7.47]); }
  bx(mWood, 12.4, 0.18, 0.16, 0, FL + 2.51, 7.38, { tint: cDark, uvs: [5, 0.3] });
  const rail = (x0, x1, z0, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    bx(mWood, alongX ? len : 0.07, 0.06, alongX ? 0.07 : len, mx, FL + 0.92, mz, { tint: cDark }); bx(mWood, alongX ? len : 0.05, 0.05, alongX ? 0.05 : len, mx, FL + 0.14, mz, { tint: cDark });
    const n = Math.round(len / 0.19); for (let i = 1; i < n; i++) { const t = i / n; bx(mWood, 0.04, 0.74, 0.04, x0 + (x1 - x0) * t, FL + 0.53, z0 + (z1 - z0) * t, { tint: cMid }); }
    OBST.push([Math.min(x0, x1) - 0.05, Math.max(x0, x1) + 0.05, Math.min(z0, z1) - 0.05, Math.max(z0, z1) + 0.05]);
  };
  rail(-6.05, -3.05, 7.38, 7.38); rail(-3.05, -1.05, 7.38, 7.38); rail(1.05, 3.05, 7.38, 7.38); rail(3.05, 6.05, 7.38, 7.38); rail(-6.05, -6.05, 4.78, 7.38); rail(6.05, 6.05, 4.78, 7.38);
  bx(mPlank, 2.1, 0.06, 0.42, 0, 0.17, 7.72, { wuv: [1 / 2.4, 1 / 0.9], tint: cDeck }); bx(mPlank, 2.1, 0.06, 0.42, 0, 0.07, 8.12, { wuv: [1 / 2.4, 1 / 0.9], tint: cDeck });
  bx(mWood, 0.06, 0.2, 0.84, -1.05, 0.1, 7.92, { tint: cDark }); bx(mWood, 0.06, 0.2, 0.84, 1.05, 0.1, 7.92, { tint: cDark });
  { const y0 = FL + 2.98, y1 = FL + 2.62, z0 = 4.72, z1 = 7.85, x = 6.55, sl = Math.hypot(z1 - z0, y0 - y1);
    S.add(G.quad([-x, y1, z1], [x, y1, z1], [x, y0, z0], [-x, y0, z0], 2 * x / 2.56, sl / 2.56), mShake);
    S.add(G.quad([x, y1 - 0.1, z1], [-x, y1 - 0.1, z1], [-x, y0 - 0.1, z0], [x, y0 - 0.1, z0], 2 * x / 2.4, sl / 0.9), mPlank, null, { tint: cDark });
    bx(mWood, 2 * x, 0.16, 0.06, 0, y1 - 0.04, z1, { tint: cDark });
    for (let i = 0; i < 9; i++) bx(mWood, 0.07, 0.1, sl, -6.2 + i * 1.55, (y0 + y1) / 2 - 0.16, (z0 + z1) / 2, { rx: Math.atan2(y0 - y1, z1 - z0), tint: cDark }); }
  // ประตูไม้กระดานเปิดค้าง วงกบ
  for (const x of [-0.84, 0.84]) bx(mWood, 0.1, 2.26, 0.26, x, FL + 1.13, 4.6, { tint: cTrim }); bx(mWood, 1.78, 0.1, 0.26, 0, FL + 2.25, 4.6, { tint: cTrim });
  { const door = T(0.78, FL, 4.76, 0, 1.85, 0), cD = C(0x9a7a5a);
    at(door, G.box(1.5, 2.1, 0.05), mPlank, -0.75, 1.07, 0, { swap: true, uvs: [0.9, 1.7], tint: cD });
    for (const y of [0.42, 1.72]) for (const z of [-0.04, 0.04]) at(door, G.box(1.42, 0.15, 0.03), mWood, -0.75, y, z, { tint: cDark });
    for (const z of [-0.04, 0.04]) at(door, G.box(1.86, 0.14, 0.03), mWood, -0.75, 1.07, z, { rz: 0.775, tint: cDark });
    for (const z of [-0.07, 0.07]) at(door, G.cyl(0.016, 0.016, 0.24, 6), mFlat, -1.36, 1.05, z, { tint: cIron });
    OBST.push([0.72, 1.28, 4.74, 6.28]); }
  bx(mFlat, 0.9, 0.02, 0.52, 0, FL + 0.012, 5.1, { tint: C(0x6b5a44) });
  // โคมหน้าบ้าน ม้านั่ง กองฟืน เก้าอี้โยก
  { const x = -1.3, y = FL + 1.98, z = 4.98;
    bx(mFlat, 0.03, 0.03, 0.32, x, y + 0.3, 4.85, { tint: cIron }); bx(mFlat, 0.015, 0.14, 0.015, x, y + 0.22, z, { tint: cIron });
    cy(mFlat, 0.02, 0.1, 0.07, x, y + 0.13, z, { tint: cIron, seg: 6 }); cy(mLit, 0.075, 0.075, 0.2, x, y, z, { tint: [1.0, 0.82, 0.52], seg: 6 }); cy(mFlat, 0.1, 0.1, 0.03, x, y - 0.11, z, { tint: cIron, seg: 6 });
    for (let i = 0; i < 4; i++) bx(mFlat, 0.012, 0.2, 0.012, x + Math.cos(i * PI / 2 + 0.78) * 0.085, y, z + Math.sin(i * PI / 2 + 0.78) * 0.085, { tint: cIron }); }
  { const b = T(-2.6, FL, 5.12);
    at(b, G.box(1.7, 0.06, 0.44), mPlank, 0, 0.46, 0, { uvs: [0.8, 0.5], tint: cMid }); at(b, G.box(1.7, 0.36, 0.05), mPlank, 0, 0.84, -0.2, { uvs: [0.8, 0.4], tint: cMid, rx: -0.12 });
    for (const sx of [-0.78, 0.78]) { at(b, G.box(0.07, 0.46, 0.42), mWood, sx, 0.23, 0, { tint: cDark }); at(b, G.box(0.06, 0.62, 0.06), mWood, sx, 0.75, -0.2, { tint: cDark, rx: -0.12 }); }
    seat(-3.0, 5.14, FL + 0.48, PI, [-3, 1.4, 30], 0, [-3.0, 5.9]); seat(-2.2, 5.14, FL + 0.48, PI, [-2.2, 1.4, 30], 0, [-2.2, 5.9]); OBST.push([-3.5, -1.7, 4.7, 5.36]); }
  for (let r = 0; r < 4; r++) for (let i = 0; i < 8 - (r % 2); i++) { const rr = 0.12 + h1(r, i, 3) * 0.04; S.add(G.cyl(rr, rr, 0.5, 8), [mBark, mRings, mRings], T(3.45 + i * 0.3 + (r % 2) * 0.15 + h1(i, r, 5) * 0.03, FL + 0.14 + r * 0.255, 5.08 + h1(r, i, 8) * 0.06, PI / 2, 0, 0)); }
  bx(mWood, 0.07, 1.2, 0.07, 3.26, FL + 0.6, 5.08, { tint: cDark }); bx(mWood, 0.07, 1.2, 0.07, 5.86, FL + 0.6, 5.08, { tint: cDark }); OBST.push([3.2, 5.95, 4.7, 5.42]);
  { const c = T(2.45, FL, 6.35, 0, PI - 0.5, 0), w = { tint: cMid };
    at(c, G.rbox(0.52, 0.05, 0.48, 0.02), mWood, 0, 0.43, 0, w); at(c, G.box(0.52, 0.06, 0.04), mWood, 0, 1.2, 0.33, w);
    for (const sx of [-0.23, 0.23]) { at(c, G.cyl(0.022, 0.022, 0.82, 6), mWood, sx, 0.84, 0.28, { rx: 0.13, tint: cMid.slice() }); at(c, G.cyl(0.022, 0.022, 0.42, 6), mWood, sx, 0.22, -0.2, w); at(c, G.cyl(0.022, 0.022, 0.42, 6), mWood, sx, 0.22, 0.2, w); at(c, G.box(0.05, 0.03, 0.5), mWood, sx * 1.12, 0.66, 0, w); at(c, G.cyl(0.018, 0.018, 0.24, 6), mWood, sx * 1.12, 0.54, -0.2, w);
      at(c, G.torus(0.95, 0.022, 5, 10, 0.86), mWood, sx, 0.972, 0, { ry: PI / 2, rz: -PI / 2 - 0.43, tint: cDark }); }
    for (let i = 0; i < 5; i++) at(c, G.box(0.035, 0.7, 0.015), mWood, -0.16 + i * 0.08, 0.84, 0.285, { rx: 0.13, tint: cMid }); }

  /* ---------- ในบ้าน (ทุกความสูงนับจากพื้นบ้าน) ---------- */
  Y0 = FL;
  const SCREEN = { x: -2, y: FL + 1.72, z: -4.36, w: 4.4, h: 2.475 };
  // พื้น ฝ้า คาน
  put(G.plane(12, 9, 24, 18), mPlank, 0, 0, 0, { rx: -PI / 2, wuv: [1 / 2.4, 1 / 0.9], tint: cFloor, ao: (x, y, z) => 1 - 0.36 * Math.max(sm(5.0, 6.0, Math.abs(x)), sm(3.6, 4.5, Math.abs(z))) });
  put(G.plane(12, 9, 12, 9), mPlank, 0, 3.2, 0, { rx: PI / 2, wuv: [1 / 2.4, 1 / 0.9], swap: true, tint: C(0x8a7258), ao: (x, y, z) => 1 - 0.3 * Math.max(sm(4.8, 6.0, Math.abs(x)), sm(3.4, 4.5, Math.abs(z))) });
  for (const x of [-4.5, -1.5, 1.5, 4.5]) cy(mWood, 0.11, 0.11, 9, x, 3.09, 0, { rx: PI / 2, tint: cDark, seg: 8, uvs: [1, 4] });
  // จอฉายแบบดึงลง เครื่องฉายแขวนเพดาน
  cy(mFlat, 0.055, 0.055, 4.7, SCREEN.x, 3.03, -4.36, { rz: PI / 2, tint: C(0x3a3d42), seg: 8 });
  bx(mFlat, 4.52, 2.6, 0.012, SCREEN.x, 1.72, -4.372, { tint: C(0x0e0f12) }); cy(mFlat, 0.022, 0.022, 4.52, SCREEN.x, 0.44, -4.365, { rz: PI / 2, tint: C(0x3a3d42), seg: 6 });
  for (const sx of [-2.2, 2.2]) bx(mFlat, 0.012, 0.14, 0.012, SCREEN.x + sx, 3.13, -4.36, { tint: cIron });
  bx(mFlat, 0.05, 0.22, 0.05, -2, 3.08, 2.25, { tint: cIron }); rb(mFlat, 0.36, 0.13, 0.3, 0.03, -2, 2.92, 2.25, { tint: C(0x44474d) }); cy(mFlat, 0.05, 0.055, 0.06, -2, 2.92, 2.08, { rx: PI / 2, tint: C(0x1a1b1e), seg: 8 }); cy(mLit, 0.035, 0.035, 0.01, -2, 2.92, 2.045, { rx: PI / 2, tint: [0.75, 0.85, 1], seg: 8 });
  // ตู้วางเครื่องเล่น แผ่นหนัง ลำโพงไม้
  bx(mPlank, 4.4, 0.05, 0.5, -2, 0.4, -4.17, { wuv: [1 / 2.4, 1 / 0.9], tint: cDark }); bx(mPlank, 4.3, 0.04, 0.46, -2, 0.16, -4.17, { wuv: [1 / 2.4, 1 / 0.9], tint: cDark });
  for (const x of [-4.15, -2, 0.15]) bx(mWood, 0.05, 0.4, 0.46, x, 0.2, -4.17, { tint: cDark });
  rb(mFlat, 0.44, 0.07, 0.3, 0.012, -3.1, 0.48, -4.17, { tint: C(0x26282c) }); bx(mFlat, 0.4, 0.012, 0.01, -3.1, 0.475, -4.015, { tint: C(0x6c7078) }); bx(mLit, 0.02, 0.01, 0.01, -2.95, 0.492, -4.014, { tint: [0.3, 1, 0.45] });
  ['#7a2a2a', '#2c3e56', '#c9bfa6', '#3c5440', '#8a6a34', '#44485a', '#6a2f3c'].forEach((c, i) => bx(mFlat, 0.2, 0.016, 0.14, -1.35 + h1(i, 1, 2) * 0.03, 0.455 + i * 0.017, -4.15 + h1(i, 3, 4) * 0.03, { ry: (h1(i, 5, 6) - 0.5) * 0.5, tint: C(c) }));
  rb(mFlat, 0.05, 0.02, 0.17, 0.008, -0.75, 0.455, -4.05, { ry: 0.5, tint: C(0x1c1d20) });
  for (const x of [-3.55, -0.45]) { put(G.lathe([[0, 0], [0.19, 0], [0.22, 0.08], [0.2, 0.2], [0.21, 0.22], [0, 0.22]], 12), mCloth, x, 0.18, -4.17, { tint: C(0x9a7a52) }); }
  for (const sx of [-2.72, 2.72]) { const x = SCREEN.x + sx; rb(mWood, 0.34, 1.02, 0.3, 0.02, x, 0.51, -4.17, { tint: C(0x5a3e2a), uvs: [0.5, 1.5] }); bx(mFlat, 0.28, 0.8, 0.012, x, 0.56, -4.016, { tint: C(0x17181a) });
    cy(mFlat, 0.1, 0.1, 0.012, x, 0.4, -4.008, { rx: PI / 2, tint: C(0x2e3035), seg: 12 }); cy(mFlat, 0.05, 0.05, 0.014, x, 0.4, -4.006, { rx: PI / 2, tint: C(0x4a4d54), seg: 10 }); cy(mFlat, 0.045, 0.045, 0.012, x, 0.78, -4.008, { rx: PI / 2, tint: C(0x2e3035), seg: 10 }); }
  blob(-2, -4.1, 6.6, 1.1);
  OBST.push([-4.7, 0.9, -4.5, -3.85]);
  // โซฟาหนัง 5 ที่ ผ้าห่มลายตารางพาดพนัก หมอน
  { const sofa = T(-2, FL, -0.2), cL = C(0x8a5c40), cL2 = C(0x9c6a4a);
    blob(-2, -0.15, 6.6, 2.0);
    at(sofa, G.rbox(5.7, 0.34, 1.04, 0.07), mLeather, 0, 0.29, 0, { tint: cL, uvs: [4, 1] }); at(sofa, G.rbox(5.7, 0.7, 0.24, 0.09), mLeather, 0, 0.74, 0.44, { tint: cL, uvs: [4, 1] });
    for (const sx of [-1, 1]) at(sofa, G.rbox(0.36, 0.66, 1.1, 0.14), mLeather, sx * 3.02, 0.47, 0, { tint: cL });
    for (let i = 0; i < 5; i++) { at(sofa, G.rbox(1.02, 0.22, 0.76, 0.08), mLeather, -2 + i, 0.56, -0.1, { tint: cL2 }); at(sofa, G.rbox(1.0, 0.52, 0.22, 0.09), mLeather, -2 + i, 0.93, 0.27, { tint: cL2, rx: 0.16 }); seat(-4 + i, -0.3, FL + 0.62, 0, 'in', 0, [-4 + i, -1.35]); }
    for (const sx of [-2.6, 0, 2.6]) for (const sz of [-0.4, 0.42]) at(sofa, G.cyl(0.05, 0.035, 0.12, 8), mWood, sx, 0.06, sz, { tint: cDark });
    at(sofa, G.drape([[0.42, 0.585], [1.0, 0.585], [1.115, 0.52], [1.12, 0.36], [1.02, 0.19], [0.74, 0.13], [0.7, 0.0], [0.69, -0.28]], 0.95, 7, 0.012), mPlaidR, 2.25, 0, 0);
    at(sofa, G.rbox(0.44, 0.44, 0.16, 0.07), mPlaidG, -2.5, 0.88, 0.06, { rx: 0.3, ry: 0.35, rz: 0.12, uvs: [2, 2] }); }
  // เบาะนั่งพื้น
  [[-3, 0xa85a36], [-1, 0xb8943e]].forEach(([x, col], k) => { blob(x, -2.3, 1.4, 1.4); put(G.lathe([[0, 0], [0.36, 0], [0.45, 0.09], [0.46, 0.22], [0.38, 0.33], [0, 0.34]], 14), mCloth, x, 0, -2.3, { tint: C(col), uvs: [6, 2] }); cy(mFlat, 0.03, 0.03, 0.012, x, 0.343, -2.3, { tint: cDark, seg: 6 }); seat(x, -2.3, FL + 0.3, 0, 'in'); });
  // พรมทอ (เปลี่ยนลายได้)
  const rugTex = [0, 1, 2, 3].map(i => new THREE.CanvasTexture(TX.kilim(i)));
  const rugMat = new THREE.MeshPhongMaterial({ map: rugTex[0], shininess: 1, specular: 0x000000 });
  { const rug = new THREE.Mesh(G.plane(6.0, 3.3, 6, 3), rugMat); rug.rotation.x = -PI / 2; rug.position.set(-2, FL + 0.012, -1.85); rug.receiveShadow = true; scene.add(rug); }
  // เตาผิงหิน คานหิ้ง ภาพวาด ฟืน
  rb(mStone, 1.35, 0.12, 3.0, 0.03, 5.38, 0.06, -2, { wuv: stUV, tint: [1.1, 1.08, 1.05] });
  bx(mStone, 0.8, 1.55, 0.6, 5.6, 0.775, -2.95, { wuv: stUV }); bx(mStone, 0.8, 1.55, 0.6, 5.6, 0.775, -1.05, { wuv: stUV }); bx(mStone, 0.8, 0.5, 1.3, 5.6, 1.3, -2, { wuv: stUV });
  bx(mStone, 0.56, 1.48, 1.7, 5.72, 2.46, -2, { wuv: stUV });
  bx(mFlat, 0.06, 0.95, 1.3, 5.96, 0.58, -2, { tint: cSoot }); bx(mFlat, 0.72, 0.93, 0.03, 5.6, 0.585, -2.635, { tint: cSoot }); bx(mFlat, 0.72, 0.93, 0.03, 5.6, 0.585, -1.365, { tint: cSoot }); bx(mFlat, 0.72, 0.03, 1.3, 5.6, 1.04, -2, { tint: cSoot });
  rb(mWood, 0.52, 0.17, 2.9, 0.03, 5.36, 1.64, -2, { tint: cDark, swap: true, uvs: [3, 0.5] });
  bx(mWood, 0.04, 0.8, 1.1, 5.425, 2.5, -2, { tint: cDark }); put(G.plane(0.98, 0.68), mPaint, 5.4, 2.5, -2, { ry: -PI / 2 });
  for (let i = 0; i < 6; i++) bx(mFlat, 0.5, 0.025, 0.025, 5.52, 0.2, -2.45 + i * 0.18, { tint: cIron }); for (const z of [-2.5, -1.5]) { bx(mFlat, 0.03, 0.34, 0.03, 5.27, 0.29, z, { tint: cIron }); put(G.sph(0.035, 6, 5), mFlat, 5.27, 0.48, z, { tint: cIron }); }
  S.add(G.cyl(0.075, 0.075, 0.62, 8), [mBark, mRings, mRings], T(5.55, FL + 0.29, -2.12, PI / 2, 0.3, 0)); S.add(G.cyl(0.07, 0.07, 0.6, 8), [mBark, mRings, mRings], T(5.5, FL + 0.29, -1.86, PI / 2, -0.25, 0)); S.add(G.cyl(0.065, 0.065, 0.55, 8), [mBark, mRings, mRings], T(5.55, FL + 0.4, -2.0, PI / 2 + 0.2, 0.9, 0));
  bx(mLit, 0.4, 0.03, 0.8, 5.55, 0.225, -2, { tint: [0.85, 0.28, 0.06] });
  // ของบนหิ้ง: นาฬิกา เชิงเทียน กรอบรูป
  rb(mWood, 0.14, 0.3, 0.26, 0.03, 5.38, 1.88, -2, { tint: C(0x7a5a3e) }); cy(mFlat, 0.085, 0.085, 0.01, 5.305, 1.9, -2, { rz: PI / 2, tint: C(0xe9e2cf), seg: 12 }); bx(mFlat, 0.012, 0.06, 0.01, 5.298, 1.92, -2, { tint: cIron }); bx(mFlat, 0.012, 0.01, 0.045, 5.298, 1.9, -1.98, { tint: cIron });
  for (const z of [-3.1, -0.95]) { put(G.lathe([[0, 0], [0.05, 0], [0.012, 0.03], [0.012, 0.11], [0.03, 0.13], [0, 0.13]], 8), mFlat, 5.36, 1.725, z, { tint: C(0xa8863a) }); cy(mFlat, 0.014, 0.014, 0.13, 5.36, 1.92, z, { tint: C(0xece6d6), seg: 6 }); put(G.sph(0.016, 5, 4), mLit, 5.36, 2.0, z, { tint: [1, 0.85, 0.5], sy: 1.6 }); }
  bx(mWood, 0.03, 0.22, 0.17, 5.4, 1.84, -2.55, { rz: -0.12, tint: cDark }); bx(mFlat, 0.01, 0.16, 0.11, 5.385, 1.84, -2.55, { rz: -0.12, tint: C(0x9fb6c4) });
  // ตะกร้าฟืน อุปกรณ์เตาผิง
  put(G.lathe([[0, 0], [0.24, 0], [0.3, 0.3], [0.28, 0.32], [0.22, 0.04], [0, 0.04]], 12), mCloth, 5.3, 0, -3.9, { tint: C(0x7a5c3a), uvs: [8, 4] });
  for (let i = 0; i < 5; i++) S.add(G.cyl(0.055, 0.055, 0.55, 7), [mBark, mRings, mRings], T(5.3 + (h1(i, 2, 1) - 0.5) * 0.24, FL + 0.38, -3.9 + (h1(i, 4, 3) - 0.5) * 0.24, (h1(i, 6, 5) - 0.5) * 0.5, 0, (h1(i, 8, 7) - 0.5) * 0.5));
  cy(mFlat, 0.11, 0.13, 0.025, 5.0, 0.012, -0.35, { tint: cIron }); cy(mFlat, 0.012, 0.012, 0.8, 5.0, 0.42, -0.35, { tint: cIron, seg: 6 }); bx(mFlat, 0.2, 0.015, 0.015, 5.0, 0.78, -0.35, { tint: cIron });
  for (const dx of [-0.08, 0.08]) cy(mFlat, 0.008, 0.008, 0.6, 5.0 + dx, 0.47, -0.35, { tint: cIron, seg: 5 }); bx(mFlat, 0.07, 0.1, 0.012, 4.92, 0.17, -0.35, { tint: cIron });
  OBST.push([4.72, 6, -3.55, -0.1], [4.95, 5.65, -4.3, -3.55]);
  // โต๊ะเกม เก้าอี้ โคมแขวน
  blob(3.2, 2.2, 2.4, 2.4);
  put(G.lathe([[0, 0.72], [0.74, 0.72], [0.78, 0.745], [0.78, 0.775], [0.74, 0.79], [0, 0.79]], 28), mWood, 3.2, 0, 2.2, { tint: C(0x8a6644), uvs: [3, 1] });
  put(G.lathe([[0.4, 0], [0.42, 0.03], [0.12, 0.07], [0.07, 0.2], [0.11, 0.36], [0.06, 0.5], [0.1, 0.66], [0.16, 0.72]], 12), mWood, 3.2, 0, 2.2, { tint: cDark });
  function chair(x, z, ry) {
    const c = T(x, FL, z, 0, ry, 0), w = { tint: cDark };
    at(c, G.rbox(0.44, 0.05, 0.44, 0.02), mWood, 0, 0.455, 0, w); at(c, G.rbox(0.38, 0.05, 0.38, 0.025), mPlaidG, 0, 0.5, 0, { uvs: [2, 2] });
    for (const lx of [-0.18, 0.18]) { at(c, G.cyl(0.024, 0.018, 0.44, 6), mWood, lx, 0.22, -0.18, w); at(c, G.cyl(0.024, 0.018, 0.44, 6), mWood, lx, 0.22, 0.18, w); at(c, G.cyl(0.022, 0.022, 0.56, 6), mWood, lx, 0.75, 0.2, { rx: 0.1, tint: cDark }); }
    at(c, G.rbox(0.44, 0.1, 0.03, 0.012), mWood, 0, 1.0, 0.227, { rx: 0.1, tint: cDark }); for (const lx of [-0.09, 0, 0.09]) at(c, G.cyl(0.012, 0.012, 0.46, 5), mWood, lx, 0.73, 0.2, { rx: 0.1, tint: cDark });
    blob(x, z, 0.8, 0.8);
  }
  chair(3.2, 1.18, PI); chair(3.2, 3.22, 0);
  const gcv = NZ.C2(224, 192), gTex = new THREE.CanvasTexture(gcv); gTex.minFilter = THREE.LinearFilter; gTex.generateMipmaps = false;
  { const gm = new THREE.MeshBasicMaterial({ map: gTex });
    rb(mFlat, 0.76, 0.64, 0.05, 0.015, 3.2, 1.13, 2.2, { tint: C(0x2a5560) }); for (const sx of [-0.34, 0.34]) bx(mFlat, 0.06, 0.035, 0.3, 3.2 + sx, 0.805, 2.2, { tint: C(0x2a5560) });
    for (const [z, ry] of [[2.232, 0], [2.168, PI]]) { const p = new THREE.Mesh(G.plane(0.7, 0.6), gm); p.position.set(3.2, FL + 1.13, z); p.rotation.y = ry; scene.add(p); }
    proxy(0.9, 0.9, 0.5, 3.2, FL + 1.1, 2.2, { t: 'game' }); spots.push({ x: 3.2, z: 2.2, r: 2.1, label: 'เล่นเรียงสี่', act: { t: 'game' } }); }
  bx(mFlat, 0.012, 0.7, 0.012, 3.2, 2.85, 2.2, { tint: cIron }); put(G.lathe([[0.03, 0.24], [0.08, 0.2], [0.26, 0.02], [0.27, 0], [0.25, 0.0], [0.07, 0.17], [0.03, 0.2]], 16), mFlat, 3.2, 2.3, 2.2, { tint: C(0x3f5a4c) }); put(G.sph(0.055, 8, 6), mLit, 3.2, 2.36, 2.2, { tint: [1, 0.9, 0.66] });
  OBST.push([2.5, 3.9, 0.85, 3.55]);
  // ชั้นหนังสือ
  for (const x of [4.3, 5.8]) bx(mWood, 0.05, 2.1, 0.34, x, 1.05, 4.31, { tint: cDark }); bx(mWood, 1.5, 2.1, 0.03, 5.05, 1.05, 4.47, { tint: C(0x4a3626) });
  for (let r = 0; r < 5; r++) { bx(mWood, 1.5, 0.04, 0.34, 5.05, 0.06 + r * 0.5, 4.31, { tint: cDark }); if (r < 4 && r !== 1) { bx(mFlat, 1.4, 0.34, 0.2, 5.05, 0.25 + r * 0.5, 4.36, { tint: C(0x15110d) }); put(G.plane(1.4, 0.34), mBooks[r % 3], 5.05, 0.25 + r * 0.5, 4.255, { ry: PI }); } }
  put(G.sph(0.11, 10, 8), mFlat, 4.7, 0.76, 4.3, { tint: C(0x4a7a8a) }); cy(mWood, 0.02, 0.06, 0.07, 4.7, 0.615, 4.3, { tint: cDark, seg: 8 });
  ['#7a2a2a', '#2f4a4a', '#b99a4a'].forEach((c, i) => bx(mFlat, 0.4 - i * 0.04, 0.055, 0.26, 5.3, 0.61 + i * 0.056, 4.3, { ry: (i - 1) * 0.12, tint: C(c) }));
  blob(5.05, 4.2, 1.9, 0.8); OBST.push([4.2, 5.9, 4.0, 4.5]);
  // ราวแขวนเสื้อข้างประตู รองเท้าบูต
  bx(mWood, 1.2, 0.1, 0.03, 1.6, 1.72, 4.47, { tint: cDark }); for (let i = 0; i < 4; i++) cy(mWood, 0.014, 0.018, 0.09, 1.15 + i * 0.3, 1.72, 4.42, { rx: PI / 2 - 0.3, tint: cDark, seg: 6 });
  rb(mPlaidR, 0.44, 0.62, 0.12, 0.05, 1.15, 1.36, 4.38, { uvs: [2, 3] }); for (const sx of [-1, 1]) rb(mPlaidR, 0.13, 0.5, 0.11, 0.045, 1.15 + sx * 0.26, 1.38, 4.38, { rz: sx * 0.12, uvs: [1, 3] });
  put(G.sph(0.11, 10, 6, 0, PI * 2, 0, PI / 2), mCloth, 1.75, 1.66, 4.37, { tint: C(0x3f5a4c), uvs: [4, 2] }); cy(mCloth, 0.115, 0.115, 0.04, 1.75, 1.66, 4.37, { tint: C(0x334a3e), uvs: [4, 1] });
  rb(mCloth, 0.09, 0.74, 0.03, 0.012, 2.05, 1.32, 4.42, { tint: C(0xb8943e), uvs: [1, 6] }); rb(mCloth, 0.09, 0.5, 0.03, 0.012, 2.15, 1.44, 4.42, { tint: C(0xb8943e), uvs: [1, 4] });
  for (const dx of [0, 0.19]) { rb(mLeather, 0.12, 0.1, 0.28, 0.03, 1.5 + dx, 0.05, 4.22, { tint: C(0x5a4030) }); cy(mLeather, 0.058, 0.062, 0.26, 1.5 + dx, 0.2, 4.31, { tint: C(0x5a4030), seg: 8 }); }
  // โต๊ะสมุดเยี่ยม ตะเกียง
  bx(mPlank, 1.25, 0.04, 0.56, -5.25, 0.76, 4.16, { wuv: [1 / 2.4, 1 / 0.9], tint: C(0x8a6a4a) }); bx(mWood, 1.15, 0.12, 0.03, -5.25, 0.68, 3.9, { tint: cDark });
  for (const [x, z] of [[-5.82, 3.93], [-4.68, 3.93], [-5.82, 4.4], [-4.68, 4.4]]) S.add(G.taper(0.035, 0.035, 0.055, 0.055, 0.74), mWood, T(x, FL + 0.37, z), { tint: cDark });
  { const b = T(-5.2, FL + 0.782, 4.1, 0, 0.12, 0); at(b, G.rbox(0.56, 0.02, 0.38, 0.008), mFlat, 0, 0.01, 0, { tint: C(0x6a2a2a) }); at(b, G.box(0.26, 0.018, 0.34), mFlat, -0.135, 0.03, 0, { rz: 0.05, tint: C(0xf0e8d6) }); at(b, G.box(0.26, 0.018, 0.34), mFlat, 0.135, 0.03, 0, { rz: -0.05, tint: C(0xe8dfca) });
    for (let i = 0; i < 5; i++) at(b, G.box(0.18, 0.003, 0.008), mFlat, -0.135, 0.042, -0.1 + i * 0.045, { rz: 0.05, tint: C(0x6a6a76) }); at(b, G.cyl(0.006, 0.006, 0.16, 5), mFlat, 0.34, 0.012, 0.05, { rx: PI / 2, ry: 0.5, tint: C(0xc9a23a) }); }
  put(G.lathe([[0, 0], [0.06, 0], [0.07, 0.03], [0.03, 0.06], [0.045, 0.09], [0.03, 0.11], [0, 0.11]], 10), mFlat, -5.68, 0.78, 4.25, { tint: C(0xa8863a) }); put(G.lathe([[0.03, 0], [0.05, 0.05], [0.035, 0.13], [0.02, 0.2]], 8), mLit, -5.68, 0.89, 4.25, { tint: [1, 0.78, 0.45] });
  glow(-5.68, FL + 0.99, 4.25, 0.9, 0xffa050, 0.6);
  cy(mWood, 0.17, 0.17, 0.04, -5.2, 0.45, 3.45, { tint: cMid, seg: 12 }); for (let i = 0; i < 3; i++) cy(mWood, 0.02, 0.016, 0.45, -5.2 + Math.cos(i * 2.09) * 0.11, 0.22, 3.45 + Math.sin(i * 2.09) * 0.11, { tint: cDark, seg: 6 });
  proxy(1.2, 0.5, 0.7, -5.25, FL + 0.9, 4.1, { t: 'book' }); spots.push({ x: -5.2, z: 3.4, r: 1.7, label: 'เปิดสมุดเยี่ยมบ้าน', act: { t: 'book' } });
  blob(-5.25, 4.1, 1.6, 0.9); OBST.push([-5.95, -4.55, 3.82, 4.5]);
  // ตู้ข้างจอ: กาต้มน้ำ แก้ว ชั้นวางโหล วิทยุ
  bx(mPlank, 2.8, 0.86, 0.5, 3.0, 0.43, -4.2, { wuv: [1 / 2.4, 1 / 0.9], tint: C(0x7a5c40) }); bx(mPlank, 2.9, 0.045, 0.56, 3.0, 0.885, -4.18, { wuv: [1 / 2.4, 1 / 0.9], tint: C(0x9a7a58) });
  for (let i = 0; i < 3; i++) { bx(mWood, 0.82, 0.66, 0.015, 2.1 + i * 0.9, 0.44, -3.945, { tint: C(0x6a4e36) }); put(G.sph(0.022, 6, 5), mFlat, 2.1 + i * 0.9 + 0.3, 0.5, -3.93, { tint: cIron }); }
  put(G.lathe([[0, 0], [0.1, 0], [0.13, 0.05], [0.12, 0.15], [0.07, 0.2], [0.035, 0.21], [0, 0.21]], 12), mFlat, 2.3, 0.908, -4.2, { tint: C(0x2f4f5a) }); put(G.torus(0.07, 0.012, 5, 8, PI), mFlat, 2.3, 1.11, -4.2, { tint: cIron }); cy(mFlat, 0.015, 0.03, 0.12, 2.42, 1.03, -4.2, { rz: -0.9, tint: C(0x2f4f5a), seg: 6 });
  [[2.85, 0x9a3a32], [3.05, 0xe2dccb], [3.22, 0x3f5a6c]].forEach(([x, c]) => put(G.lathe([[0, 0], [0.04, 0], [0.045, 0.09], [0.038, 0.09], [0.034, 0.012], [0, 0.012]], 10), mFlat, x, 0.908, -4.12 - (x % 0.2), { tint: C(c) }));
  rb(mWood, 0.4, 0.025, 0.26, 0.01, 3.75, 0.92, -4.15, { ry: 0.2, tint: cMid }); put(G.sph(0.09, 8, 6), mFlat, 3.75, 0.98, -4.15, { sy: 0.7, tint: C(0xb98a52) });
  bx(mWood, 2.2, 0.04, 0.22, 3.0, 1.7, -4.38, { tint: cDark }); for (const x of [2.1, 3.9]) bx(mWood, 0.04, 0.16, 0.18, x, 1.61, -4.4, { tint: cDark });
  [[2.2, 0x8a5a30, 0.2], [2.42, 0xb8a060, 0.16], [2.62, 0x6a7a4a, 0.22], [2.84, 0xa04a3a, 0.15]].forEach(([x, c, h]) => { cy(mFlat, 0.055, 0.055, h, x, 1.72 + h / 2, -4.38, { tint: C(c), seg: 8 }); cy(mFlat, 0.058, 0.058, 0.02, x, 1.73 + h, -4.38, { tint: C(0xb8b8b0), seg: 8 }); });
  rb(mWood, 0.34, 0.2, 0.12, 0.02, 3.5, 1.82, -4.38, { tint: C(0x7a5a3e) }); bx(mFlat, 0.16, 0.12, 0.01, 3.43, 1.82, -4.318, { tint: C(0x24262a) }); cy(mFlat, 0.03, 0.03, 0.012, 3.6, 1.84, -4.316, { rx: PI / 2, tint: C(0xc9bfa6), seg: 8 }); cy(mFlat, 0.004, 0.004, 0.3, 3.64, 2.05, -4.4, { rz: -0.3, tint: C(0xb8b8b0), seg: 4 });
  blob(3.0, -4.1, 3.3, 1.0); OBST.push([1.5, 4.5, -4.5, -3.85]);
  // ไม้พายไขว้บนผนังตะวันตก
  for (const sgn of [-1, 1]) { const p = T(-5.93, FL + 1.75, -0.1, sgn * 0.62, 0, 0); at(p, G.cyl(0.018, 0.018, 1.25, 6), mWood, 0, 0.1, 0, { tint: cMid }); at(p, G.rbox(0.025, 0.5, 0.16, 0.012), mWood, 0, -0.72, 0, { tint: C(0x9a4a3a) }); at(p, G.box(0.03, 0.04, 0.1), mWood, 0, 0.74, 0, { tint: cMid }); }
  // ไฟประดับ (เปิดปิดได้)
  const strings = new THREE.Group(); scene.add(strings);
  { const sb = new CB.Batch(), bulbs = [];
    for (const z of [-1.6, 2.6]) { const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16, p = [-5.9 + t * 11.8, FL + 3.0 - Math.sin(PI * t) * 0.34 - (i % 4 === 0 ? 0 : 0.03), z]; pts.push(p); if (i % 1 === 0 && i > 0 && i < 16) bulbs.push(p); }
      sb.add(G.tube(pts, 0.008, 32, 4), mFlat, null, { tint: cIron }); }
    const cols = [[1, 0.82, 0.5], [1, 0.55, 0.3], [1, 0.95, 0.78], [0.95, 0.5, 0.55]];
    bulbs.forEach((p, i) => sb.add(G.sph(0.04, 7, 5), mLit, T(p[0], p[1] - 0.05, p[2]), { tint: cols[i % 4] }));
    sb.build(strings, { cast: false, receive: false }); }
  Y0 = 0;

  /* ---------- ของที่ย้ายได้ ---------- */
  const items = {}; let lampLight = null;
  function item(id, build) { const g = new THREE.Group(), b = new CB.Batch(), add = (geo, m, x, y, z, o) => b.add(geo, m, T(x, y, z, o && o.rx, o && o.ry, o && o.rz, o && o.s, o && o.sy, o && o.sz), o); build(add, g); add(G.plane(1.3, 1.3), mBlob, 0, 0.022, 0, { rx: -PI / 2 }); b.build(g); scene.add(g); items[id] = g; }
  const mFern = cut(new THREE.CanvasTexture(TX.fern()));
  item('plant', add => { add(G.lathe([[0, 0], [0.17, 0], [0.24, 0.3], [0.26, 0.31], [0.26, 0.36], [0.22, 0.36], [0.2, 0.3], [0, 0.3]], 14), mFlat, 0, 0, 0, { tint: C(0x9a5a3a) }); add(G.cyl(0.2, 0.2, 0.02, 12), mFlat, 0, 0.31, 0, { tint: C(0x2c2018) }); add(G.cross(1.1, 1.0, 4), mFern, 0, 0.28, 0); add(G.cross(0.8, 0.8, 3), mFern, 0, 0.3, 0, { ry: 0.5 }); });
  item('lamp', (add, g) => { for (let i = 0; i < 3; i++) add(G.cyl(0.018, 0.022, 1.5, 6), mWood, Math.cos(i * 2.094) * 0.17, 0.72, Math.sin(i * 2.094) * 0.17, { rx: -Math.sin(i * 2.094) * 0.23, rz: Math.cos(i * 2.094) * 0.23, tint: cDark });
    add(G.cyl(0.05, 0.05, 0.05, 8), mWood, 0, 1.44, 0, { tint: cDark }); add(G.lathe([[0.15, 0.32], [0.27, 0]], 16), new THREE.MeshBasicMaterial({ map: tex(TX.cloth()), vertexColors: true, side: THREE.DoubleSide }), 0, 1.48, 0, { tint: [1, 0.86, 0.62], uvs: [5, 2] }); add(G.sph(0.05, 6, 5), mLit, 0, 1.6, 0, { tint: [1, 0.95, 0.8] });
    lampLight = new THREE.PointLight(0xffb866, 0.95, 8, 2); lampLight.position.set(0, 1.6, 0); g.add(lampLight); });
  item('chair', add => { const cL = C(0x7a4a34), cL2 = C(0x8a583e);
    add(G.rbox(0.88, 0.3, 0.84, 0.06), mLeather, 0, 0.27, 0, { tint: cL }); add(G.rbox(0.62, 0.16, 0.64, 0.06), mLeather, 0, 0.47, -0.05, { tint: cL2 }); add(G.rbox(0.84, 0.82, 0.2, 0.09), mLeather, 0, 0.8, 0.34, { rx: 0.14, tint: cL });
    for (const sx of [-1, 1]) { add(G.rbox(0.17, 0.5, 0.82, 0.08), mLeather, sx * 0.38, 0.5, 0, { tint: cL }); add(G.rbox(0.14, 0.34, 0.22, 0.06), mLeather, sx * 0.36, 1.02, 0.26, { rx: 0.14, tint: cL }); add(G.cyl(0.04, 0.03, 0.12, 6), mWood, sx * 0.34, 0.06, -0.32, { tint: cDark }); add(G.cyl(0.04, 0.03, 0.12, 6), mWood, sx * 0.34, 0.06, 0.32, { tint: cDark }); }
    add(G.rbox(0.4, 0.4, 0.14, 0.06), mPlaidR, 0, 0.72, 0.2, { rx: 0.25, uvs: [2, 2] }); });
  item('table', add => { add(G.lathe([[0, 0.5], [0.31, 0.5], [0.33, 0.52], [0.31, 0.54], [0, 0.54]], 18), mWood, 0, 0, 0, { tint: C(0x8a6644), uvs: [2, 1] }); for (let i = 0; i < 3; i++) add(G.cyl(0.022, 0.016, 0.54, 6), mWood, Math.cos(i * 2.094) * 0.19, 0.25, Math.sin(i * 2.094) * 0.19, { rx: -Math.sin(i * 2.094) * 0.2, rz: Math.cos(i * 2.094) * 0.2, tint: cDark });
    add(G.lathe([[0, 0], [0.095, 0], [0.14, 0.24], [0.13, 0.24], [0.09, 0.012], [0, 0.012]], 14), mFlat, 0, 0.54, 0, { tint: C(0xb23a30) }); for (let i = 0; i < 7; i++) add(G.box(0.03, 0.238, 0.008), mFlat, Math.sin(i * 0.897) * 0.119, 0.66, Math.cos(i * 0.897) * 0.119, { ry: i * 0.897, rx: 0.185, tint: C(0xece6d6) });
    for (let i = 0; i < 16; i++) add(G.rock(i * 3.1), mFlat, Math.sin(i * 2.4) * 0.03 * (i % 4), 0.775 + (i % 3) * 0.014, Math.cos(i * 2.4) * 0.03 * (i % 4), { s: 0.03, tint: [1, 0.96, 0.8] }); });
  const tNeedle = new THREE.CanvasTexture(TX.needles()); tNeedle.wrapS = tNeedle.wrapT = THREE.RepeatWrapping;
  const mNeedle = cut(tNeedle), pineGeo = G.pine(1.7), trunkGeo = G.trunk();
  item('pine', add => { add(G.lathe([[0, 0], [0.17, 0], [0.22, 0.24], [0.2, 0.24], [0.16, 0.02], [0, 0.02]], 12), mFlat, 0, 0, 0, { tint: C(0x8a3a30) });
    add(G.pine(5.1, 5), mNeedle, 0, -0.26, 0, { s: 0.145 }); add(G.cyl(0.03, 0.05, 0.5, 6), mBark, 0, 0.3, 0);
    const cols = [[1, 0.82, 0.5], [1, 0.5, 0.3], [0.9, 0.95, 1], [0.95, 0.45, 0.5]]; for (let i = 0; i < 20; i++) { const t = i / 20, a = i * 2.4, r = 0.36 * (1 - t * 0.82); add(G.sph(0.028, 6, 4), mLit, Math.cos(a) * r, 0.42 + t * 1.2, Math.sin(a) * r, { tint: cols[i % 4] }); }
    add(new THREE.OctahedronGeometry(0.07), mLit, 0, 1.73, 0, { tint: [1, 0.85, 0.45] }); });

  /* ---------- ข้างนอก ---------- */
  // กองฟืนข้างบ้าน ขอนผ่าฟืนกับขวาน
  for (let r = 0; r < 5; r++) for (let i = 0; i < 9 - (r % 2); i++) { const rr = 0.13 + h1(r, i, 13) * 0.04; S.add(G.cyl(rr, rr, 0.6 + h1(i, r, 14) * 0.08, 8), [mBark, mRings, mRings], T(6.82 + h1(r, i, 15) * 0.05, 0.15 + r * 0.275, 0.75 + i * 0.31 + (r % 2) * 0.155, 0, 0, PI / 2)); }
  for (const z of [0.5, 3.48]) bx(mWood, 0.08, 1.5, 0.08, 6.82, 0.75, z, { tint: cDark }); OBST.push([6.3, 7.25, 0.35, 3.62]);
  S.add(G.cyl(0.33, 0.36, 0.46, 11), [mBark, mRings, mRings], T(9.3, 0.23, 2.7)); cy(mWood, 0.02, 0.024, 0.75, 9.42, 0.78, 2.7, { rz: -0.55, tint: cMid, seg: 6 }); S.add(G.taper(0.03, 0.14, 0.012, 0.18, 0.17), mFlat, T(9.25, 0.54, 2.7, 0, 0, -0.55), { tint: C(0x565a62) });
  for (const [x, z, ry] of [[9.9, 3.3, 0.4], [8.7, 3.4, -0.7], [10.0, 2.2, 1.9]]) S.add(G.cyl(0.11, 0.11, 0.42, 7, false), [mBark, mRings, mRings], T(x, 0.09, z, 0, ry, PI / 2));
  OBST.push([8.95, 9.65, 2.35, 3.05]);
  // ป้ายบอกทาง
  const signs = [];
  { const x = 1.7, z = 13.1; cy(mWood, 0.06, 0.075, 2.3, x, 1.15, z, { tint: cDark, seg: 7 });
    [['ท่าน้ำ', 1.95, 0.3, 1], ['ลานดูหนัง', 1.62, PI - 0.3, -1], ['กระท่อม', 1.29, PI / 2 + 0.1, 1]].forEach(([txt, y, ry, dir]) => {
      const c = NZ.C2(256, 64), t = new THREE.CanvasTexture(c), m = new THREE.MeshPhongMaterial({ map: t, shininess: 1, specular: 0x000000 });
      const b = T(x, y, z, 0, ry, 0); at(b, G.box(1.0, 0.22, 0.04), mWood, 0.42, 0, 0, { tint: cMid }); at(b, G.cyl(0.11, 0.11, 0.04, 3), mWood, 0.955, 0, 0, { rx: PI / 2, rz: -PI / 2, sy: 1, tint: cMid });
      for (const s of [1, -1]) { const p = new THREE.Mesh(G.plane(0.96, 0.2), m); p.position.set(x + Math.cos(-ry) * 0.42 + Math.sin(ry) * 0.022 * s, y, z + Math.sin(-ry) * 0.42 + Math.cos(ry) * 0.022 * s); p.rotation.y = ry + (s < 0 ? PI : 0); scene.add(p); }
      signs.push({ c, t, txt, dir }); });
    OBST.push([x - 0.15, x + 0.15, z - 0.15, z + 0.15]); }
  function drawSigns() { for (const s of signs) { const g = s.c.getContext('2d'); g.drawImage(tWood.image, 0, 0, 256, 64); g.fillStyle = 'rgba(120,92,66,.55)'; g.fillRect(0, 0, 256, 64); g.fillStyle = 'rgba(30,20,12,.9)'; g.font = '600 38px "Chakra Petch", "Leelawadee UI", "Thonburi", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s.txt, 128, 34); s.t.needsUpdate = true; } }
  drawSigns();
  // ท่าน้ำ
  const DK = 0.28, cDock = C(0x8a8478);
  bx(mPlank, 8.3, 0.07, 1.7, 17.15, DK - 0.035, 8, { wuv: [1 / 2.4, 1 / 0.9], swap: true, tint: cDock }); bx(mPlank, 2.3, 0.07, 2.9, 22.4, DK - 0.035, 8, { wuv: [1 / 2.4, 1 / 0.9], swap: true, tint: cDock });
  put(G.box(1.5, 0.07, 1.7), mPlank, 12.3, DK / 2 - 0.02, 8, { rz: Math.atan2(DK - 0.02, 1.48), wuv: [1 / 2.4, 1 / 0.9], swap: true, tint: cDock });
  for (let x = 13.6; x <= 21.5; x += 2.6) for (const sz of [-1, 1]) { cy(mBark, 0.1, 0.11, 1.3, x, 0.12, 8 + sz * 0.82, { seg: 7, uvs: [1, 0.5] }); bx(mWood, 0.1, 0.1, 1.9, x, DK - 0.12, 8, { tint: cDark }); }
  for (const [x, z, h] of [[23.45, 6.65, 1.5], [23.45, 9.35, 1.1], [21.35, 9.35, 1.3], [21.35, 6.65, 1.2]]) S.add(G.cyl(0.11, 0.12, h + 0.6, 7), [mBark, mRings, mRings], T(x, h / 2 - 0.3 + 0.2, z));
  for (const sz of [-1, 1]) bx(mWood, 8.3, 0.12, 0.08, 17.15, DK - 0.1, 8 + sz * 0.8, { tint: cDark });
  put(G.torus(0.14, 0.03, 5, 10), mCloth, 22.9, DK + 0.03, 9.0, { rx: PI / 2, tint: C(0xb8a888) }); put(G.torus(0.11, 0.03, 5, 10), mCloth, 22.9, DK + 0.08, 9.0, { rx: PI / 2, tint: C(0xb8a888) });
  seat(23.3, 7.45, DK, -PI / 2, [60, 15, 27], DK + 0.66, [22.6, 7.45]); seat(23.3, 8.55, DK, -PI / 2, [60, 15, 27], DK + 0.66, [22.6, 8.55]);
  // เรือพาย
  { const pos = [], uv = [], idx = [], NS = 11, L = 3.5;
    for (let i = 0; i < NS; i++) { const s = i / (NS - 1) * 2 - 1, w = 0.66 * Math.pow(1 - Math.pow(Math.abs(s), 2.3), 0.62) + 0.02, d = 0.44 * (1 - Math.pow(Math.abs(s), 3) * 0.45), rise = 0.16 * s * s;
      [[-w, rise], [-w * 0.86, -d * 0.62 + rise], [0, -d + rise * 1.6], [w * 0.86, -d * 0.62 + rise], [w, rise]].forEach((q, j) => { pos.push(s * L / 2, q[1], q[0]); uv.push(i / (NS - 1) * 2, j / 4); });
      if (i < NS - 1) for (let j = 0; j < 4; j++) { const a = i * 5 + j, b = a + 5; idx.push(a, b, a + 1, b, b + 1, a + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const b = T(16.9, 0.3, 10.25, 0, 0.3, 0.03), mHull = mat(tPlank, { side: THREE.DoubleSide });
    S.add(g, mHull, b, { tint: C(0x6f8a84) });
    for (const sx of [-0.55, 0.5]) at(b, G.box(0.24, 0.035, 1.1), mPlank, sx, -0.1, 0, { tint: cMid, uvs: [0.3, 0.5] });
    for (const sz of [-1, 1]) { at(b, G.cyl(0.02, 0.02, 2.2, 6), mWood, 0.15, 0.0, sz * 0.3, { rz: PI / 2, ry: sz * 0.12, tint: cMid }); at(b, G.rbox(0.5, 0.02, 0.13, 0.008), mWood, 1.3, 0.0, sz * 0.44, { ry: sz * 0.12, tint: C(0x9a4a3a) }); }
    S.add(G.tube([[17.5, 0.32, 9.6], [17.3, 0.12, 9.3], [16.9, 0.3, 8.95], [16.2, DK + 0.3, 8.82]], 0.014, 10, 4), mCloth, null, { tint: C(0xb8a888) }); }
  // ลานดูหนังกลางแจ้ง: ผ้าขึงระหว่างเสา ขอนนั่ง เครื่องฉาย ไฟราว
  const OUT = { x: -24, y: 2.75, z: 8.5, w: 5.6, h: 3.15 };
  for (const sz of [-1, 1]) { S.add(G.cyl(0.1, 0.14, 5.4, 8), [mWood, mRings, mRings], T(OUT.x - 0.1, 2.7, OUT.z + sz * 3.25), { tint: cMid, uvs: [1, 4] }); OBST.push([OUT.x - 0.3, OUT.x + 0.1, OUT.z + sz * 3.25 - 0.2, OUT.z + sz * 3.25 + 0.2]);
    for (const y of [OUT.y + OUT.h / 2 - 0.05, OUT.y - OUT.h / 2 + 0.05]) S.add(G.tube([[OUT.x, y, OUT.z + sz * OUT.w / 2], [OUT.x - 0.05, y + 0.03, OUT.z + sz * 3.2]], 0.012, 2, 4), mCloth, null, { tint: C(0xb8a888) }); }
  cy(mCloth, 0.016, 0.016, 6.5, OUT.x - 0.02, OUT.y + OUT.h / 2 + 0.03, OUT.z, { rx: PI / 2, tint: C(0xb8a888), seg: 5 });
  for (const z of [7.5, 9.8]) { const b = T(-18.6, 0, z, 0, PI / 2 + (z < 8 ? 0.06 : -0.05), 0); at(b, G.cyl(0.2, 0.2, 1.9, 9), [mBark, mRings, mRings], 0, 0.36, 0, { rz: PI / 2, uv0: [1, 2.2] }); at(b, G.cyl(0.16, 0.17, 0.26, 8), [mBark, mRings, mRings], -0.6, 0.13, 0); at(b, G.cyl(0.16, 0.17, 0.26, 8), [mBark, mRings, mRings], 0.6, 0.13, 0); }
  for (const z of [7.05, 7.95, 9.35, 10.25]) seat(-18.6, z, 0.5, PI / 2, 'out');
  { const b = T(-16.9, 0, 8.55, 0, 0.1, 0); at(b, G.box(0.6, 0.5, 0.5), mPlank, 0, 0.25, 0, { tint: cMid, uvs: [0.5, 0.5] }); for (const y of [0.04, 0.46]) at(b, G.box(0.64, 0.05, 0.54), mWood, 0, y, 0, { tint: cDark });
    at(b, G.rbox(0.34, 0.14, 0.26, 0.03), mFlat, 0, 0.58, 0, { tint: C(0x3c3f45) }); at(b, G.cyl(0.05, 0.055, 0.08, 8), mFlat, -0.2, 0.6, 0, { rz: PI / 2, tint: C(0x1a1b1e) }); at(b, G.cyl(0.035, 0.035, 0.012, 8), mLit, -0.245, 0.6, 0, { rz: PI / 2, tint: [0.75, 0.85, 1] });
    OBST.push([-17.3, -16.5, 8.2, 8.9]); }
  { const sb = [], poles = [[-16.3, 4.4, 4.6], [-16.3, 4.4, 12.4]];
    for (const p of poles) { cy(mWood, 0.055, 0.075, p[1] + 0.2, p[0], p[1] / 2, p[2], { tint: cDark, seg: 6 }); OBST.push([p[0] - 0.14, p[0] + 0.14, p[2] - 0.14, p[2] + 0.14]); }
    for (const sz of [-1, 1]) { const a = [OUT.x - 0.1, 5.3, OUT.z + sz * 3.25], b = sz < 0 ? poles[0] : poles[1], pts = [];
      for (let i = 0; i <= 12; i++) { const t = i / 12, p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(PI * t) * 0.55, a[2] + (b[2] - a[2]) * t]; pts.push(p); if (i > 0 && i < 12) sb.push(p); }
      S.add(G.tube(pts, 0.01, 24, 4), mFlat, null, { tint: cIron }); }
    sb.forEach((p, i) => { put(G.sph(0.05, 7, 5), mLit, p[0], p[1] - 0.07, p[2], { tint: [1, 0.84, 0.55] }); if (i % 3 === 1) glow(p[0], p[1] - 0.07, p[2], 0.9, 0xffa860, 0.5); }); }
  // กองไฟ ขอนนั่ง เต็นท์ ตะเกียงแคมป์
  const FIRE = { x: -12, z: 17.6 };
  for (let i = 0; i < 10; i++) { const a = i * 0.628 + 0.2, r = 0.72 + h1(i, 21, 0) * 0.08; put(G.rock(i * 1.7), mStone, FIRE.x + Math.cos(a) * r, 0.1, FIRE.z + Math.sin(a) * r, { s: 0.2 + h1(i, 22, 0) * 0.08, ry: a, wuv: [1.2, 1.2] }); }
  put(G.plane(2.4, 2.4), mBlob, FIRE.x, 0.026, FIRE.z, { rx: -PI / 2 });
  for (let i = 0; i < 4; i++) S.add(G.cyl(0.06, 0.07, 0.95, 7), [mBark, mRings, mRings], T(FIRE.x + Math.cos(i * 1.571) * 0.2, 0.34, FIRE.z + Math.sin(i * 1.571) * 0.2, 0, -i * 1.571, 0.62));
  bx(mLit, 0.5, 0.03, 0.5, FIRE.x, 0.05, FIRE.z, { tint: [0.8, 0.26, 0.05] });
  [-0.35, 1.75, 3.85].forEach(a => { const x = FIRE.x + Math.cos(a) * 2.1, z = FIRE.z + Math.sin(a) * 2.1; S.add(G.cyl(0.23, 0.24, 1.7, 9), [mBark, mRings, mRings], T(x, 0.23, z, 0, -a - PI / 2, PI / 2), { uv0: [1, 2] }); seat(x, z, 0.46, Math.atan2(-(FIRE.x - x), -(FIRE.z - z)), [FIRE.x, 0.5, FIRE.z]); });
  OBST.push([FIRE.x - 0.85, FIRE.x + 0.85, FIRE.z - 0.85, FIRE.z + 0.85]);
  { const b = T(-7.6, 0, 21.2, 0, -0.75, 0), tent = [[-1.45, 0], [1.45, 0], [0, 1.8]];
    at(b, G.prism(tent, 3.0), [mFlat, mCloth], 0, 0, -1.5, { tint: C(0x7d8660), wuv: [1.5, 1.5] });
    at(b, G.prism([[-0.5, 0], [0.5, 0], [0, 1.25]], 0.02), mFlat, 0, 0, -1.515, { tint: C(0x1c1f18) });
    for (const sx of [-1, 1]) for (const z of [-0.5, 0.5]) at(b, G.box(0.012, 2.3, 0.05), mFlat, sx * 0.725, 0.9, z, { rz: sx * 0.68, tint: C(0x4f5a3e) });
    at(b, G.cyl(0.035, 0.035, 3.1, 6), mFlat, 0, 1.8, 0, { rx: PI / 2, tint: C(0x4f5a3e) });
    at(b, G.cyl(0.03, 0.03, 1.86, 6), mWood, 0, 0.93, -1.52, { tint: cDark }); at(b, G.cyl(0.03, 0.03, 1.86, 6), mWood, 0, 0.93, 1.52, { tint: cDark });
    for (const sx of [-1, 1]) for (const sz of [-1.5, 1.5]) at(b, G.cyl(0.006, 0.006, 1.3, 4), mCloth, sx * 1.95, 0.42, sz, { rz: sx * 0.9, tint: C(0xb8a888) });
    OBST.push([-9.6, -5.6, 19.4, 23.0]); }
  S.add(G.cyl(0.26, 0.29, 0.4, 10), [mBark, mRings, mRings], T(-9.9, 0.2, 18.9));
  { const x = -9.9, y = 0.4, z = 18.9; cy(mFlat, 0.07, 0.08, 0.03, x, y + 0.015, z, { tint: C(0x8a3a30), seg: 8 }); cy(mLit, 0.05, 0.05, 0.13, x, y + 0.1, z, { tint: [1, 0.84, 0.55], seg: 8 }); cy(mFlat, 0.07, 0.03, 0.05, x, y + 0.19, z, { tint: C(0x8a3a30), seg: 8 }); put(G.torus(0.06, 0.006, 4, 8, PI), mFlat, x, y + 0.2, z, { tint: cIron }); glow(x, y + 0.1, z, 1.3, 0xffa860, 0.7); }
  // หินตามทางและริมน้ำ
  [[13.2, 4.2, 0.9], [12.4, 12.6, 0.6], [14.5, 14.9, 1.1], [15.4, 14.2, 0.5], [-4.6, 12.3, 0.5], [3.8, 17.2, 0.7], [-20.5, 14.5, 0.9], [8.4, -7.5, 0.8], [-9.2, 5.6, 0.45], [20, 16.6, 0.8]].forEach(([x, z, s], i) => { put(G.rock(i * 2.3 + 9), mStone, x, s * 0.2, z, { s, sy: s * 0.8, ry: i * 1.3, wuv: [0.7, 0.7] }); if (s > 0.6) OBST.push([x - s * 0.6, x + s * 0.6, z - s * 0.6, z + s * 0.6]); });

  /* ---------- ต้นไม้ พุ่มไม้ ---------- */
  const inWorld = (x, z) => Math.hypot(x, z - 3) < 35.6;
  function inst(geo, m, list, cast) {
    const im = new THREE.InstancedMesh(geo, m, list.length), d = new THREE.Object3D(), col = new THREE.Color();
    list.forEach((t, i) => { d.position.set(t[0], t[1], t[2]); d.scale.set(t[3], t[4], t[3]); d.rotation.set(0, t[5], 0); d.updateMatrix(); im.setMatrixAt(i, d.matrix); const k = t[6] === undefined ? 1 : t[6]; col.setRGB(k * (t[7] || 1), k, k * (t[8] || 1)); im.setColorAt(i, col); });
    im.frustumCulled = false; im.castShadow = !!cast; im.receiveShadow = true; if (cast && m.userData.depthMat) im.customDepthMaterial = m.userData.depthMat; scene.add(im); return im;
  }
  const near = [[-9.5, -8.6, 1.0], [9.2, -9.2, 1.18], [-13.2, 1.2, 0.9], [10.8, -4.6, 0.85], [-28, 0.5, 1.1], [-27, 16.5, 1.0], [-6.2, 25.5, 0.95], [7.4, 27, 1.08], [15.5, 23.5, 0.9], [-18, 25, 1.12], [26, -11, 1.0], [-20.5, -12.5, 1.16], [4.2, -16.5, 1.0], [-4.4, -19.5, 0.92], [17.8, -17.5, 1.1], [-29.5, -7, 0.95], [-17, -2.5, 0.8]];
  const treeIn = [], treeOut = [], trees = [];
  near.forEach(([x, z, s], i) => { treeIn.push([x, -0.2, z, s, s * (0.92 + h1(i, 31, 0) * 0.2), h1(i, 32, 0) * 6.28, 0.86 + h1(i, 33, 0) * 0.2, 0.96, 1.0]); trees.push([x, z]); OBST.push([x - 0.32 * s, x + 0.32 * s, z - 0.32 * s, z + 0.32 * s]); });
  for (let k = 0; k < 1500 && treeOut.length < 250; k++) {
    const r = 38.6 + R() * R() * 34, a = R() * PI * 2, x = Math.cos(a) * r, z = 3 + Math.sin(a) * r; if (lakeE(x, z) < 1.22) continue;
    if (Math.abs(Math.atan2(z - lake.z, x - lake.x) - moonAz) < 0.34) continue;
    let ok = true; for (const t of trees) if (Math.abs(t[0] - x) < 3.1 && Math.abs(t[1] - z) < 3.1) { ok = false; break; } if (!ok) continue;
    const s = 0.82 + R() * 0.6; treeOut.push([x, hill(x, z) - 0.4, z, s, s * (0.9 + R() * 0.3), R() * 6.28, 0.66 + R() * 0.3, 0.94 + R() * 0.08, 0.98 + R() * 0.1]); trees.push([x, z]);
  }
  inst(trunkGeo, mBark, treeIn, true); inst(pineGeo, mNeedle, treeIn, true); inst(trunkGeo, mBark, treeOut, false); inst(pineGeo, mNeedle, treeOut, false);
  const free = (x, z) => inWorld(x, z) && lakeE(x, z) > 1.1 && !(Math.abs(x) < 7.4 && z > -5.6 && z < 8.9) && !nearPath(x, z, 1.5) && Math.hypot(x - FIRE.x, z - FIRE.z) > 2.9 && !(x < -15.5 && x > -25 && z > 4 && z < 13);
  const mTuft = cut(new THREE.CanvasTexture(TX.tuft())), mShrub = cut(new THREE.CanvasTexture(TX.shrub())), mReed = cut(new THREE.CanvasTexture(TX.reeds()));
  { const tuft = [], fern = [], shrub = [], reed = [];
    for (let k = 0; k < 2400 && tuft.length < 340; k++) { const a = R() * PI * 2, r = Math.sqrt(R()) * 35, x = Math.cos(a) * r, z = 3 + Math.sin(a) * r; if (!free(x, z)) continue; const s = 0.45 + R() * 0.5; tuft.push([x, 0, z, s, s * (0.8 + R() * 0.5), R() * 3.14, 0.7 + R() * 0.4, 0.95 + R() * 0.15, 0.9]); }
    for (let k = 0; k < 900 && fern.length < 110; k++) { const a = R() * PI * 2, r = 30 + R() * 9, x = Math.cos(a) * r, z = 3 + Math.sin(a) * r; if (lakeE(x, z) < 1.12 || nearPath(x, z, 1.5)) continue; const s = 0.7 + R() * 0.7; fern.push([x, hill(x, z) - 0.05, z, s, s, R() * 3.14, 0.7 + R() * 0.35]); }
    near.forEach(([x, z, s], i) => { for (let j = 0; j < 2; j++) { const a = h1(i, j, 41) * 6.28; fern.push([x + Math.cos(a) * 1.1 * s, -0.04, z + Math.sin(a) * 1.1 * s, 0.8, 0.8, a, 0.8]); } });
    [[-6.9, -5.4, 1.3], [6.9, 5.6, 1.1], [-6.9, 5.4, 1.0], [-2.5, -5.6, 1.2], [2.8, -5.5, 1.0], [7.6, -4.4, 0.9], [-7.3, -0.5, 1.0], [-7.2, 2.6, 0.8]].forEach(([x, z, s], i) => shrub.push([x, -0.12 * s, z, s, s * 0.85, i * 1.1, 0.8 + h1(i, 42, 0) * 0.25]));
    for (let k = 0; k < 500 && shrub.length < 44; k++) { const a = R() * PI * 2, r = 33 + R() * 6, x = Math.cos(a) * r, z = 3 + Math.sin(a) * r; if (lakeE(x, z) < 1.15 || nearPath(x, z, 2)) continue; const s = 1.0 + R() * 0.9; shrub.push([x, hill(x, z) - 0.15 * s, z, s, s * 0.8, R() * 3.14, 0.6 + R() * 0.35]); }
    for (let k = 0; k < 900 && reed.length < 80; k++) { const a = R() * PI * 2; if (Math.abs(a - PI) < 0.45) continue; const e = 0.955 + R() * 0.09, n = fb(a * 3, 0.5, 44, 2, 64, 64); if (n < 0.48) continue; const x = lake.x + Math.cos(a) * lake.rx * e, z = lake.z + Math.sin(a) * lake.rz * e; if (!inWorld(x, z) && R() < 0.5) continue; const s = 0.8 + R() * 0.7; reed.push([x, 0, z, s * 0.9, s * 1.25, R() * 3.14, 0.75 + R() * 0.3]); }
    inst(G.cross(1.0, 0.8, 2), mTuft, tuft); inst(G.cross(1.5, 1.4, 3), mFern, fern); inst(G.cross(1.9, 1.5, 3), mShrub, shrub); inst(G.cross(0.8, 1.7, 2), mReed, reed); }

  S.build(scene).forEach(m => { m.matrixAutoUpdate = false; });

  /* ---------- จอหนัง ลำแสงเครื่องฉาย ---------- */
  const scv = NZ.C2(960, 540), sg = scv.getContext('2d'), canvasTex = new THREE.CanvasTexture(scv), videoTex = new THREE.VideoTexture(video);
  canvasTex.minFilter = THREE.LinearFilter; canvasTex.generateMipmaps = false; // วาดใหม่ทุกเฟรม ไม่ต้องสร้าง mipmap
  const screenMat = new THREE.MeshBasicMaterial({ map: canvasTex }), screenMatOut = new THREE.MeshBasicMaterial({ map: canvasTex }), screens = {};
  // วัสดุช่องโหว่: เขียนสีใสลงผืนผ้าใบของเกมตรง ๆ ทำให้ผ้าใบโปร่งเฉพาะบริเวณจอ ตัวเล่น YouTube ที่วางอยู่หลังผ้าใบจึงโผล่มาให้เห็น และของที่อยู่หน้าจอยังบังได้ตามจริง
  const holeMat = new THREE.MeshBasicMaterial({ color: 0x000000, opacity: 0, blending: THREE.NoBlending, fog: false });
  { const s1 = new THREE.Mesh(G.plane(SCREEN.w, SCREEN.h), screenMat); screens.in = s1; s1.position.set(SCREEN.x, SCREEN.y, SCREEN.z); s1.userData.act = { t: 'remote' }; scene.add(s1); hits.push(s1);
    const g = G.plane(OUT.w, OUT.h, 10, 5), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i); P.setZ(i, 0.05 * Math.sin(x * 1.4) * (0.4 + 0.6 * Math.abs(y) / (OUT.h / 2)) + 0.03 * Math.sin(y * 2.3 + x)); }
    const s2 = new THREE.Mesh(g, screenMatOut); screens.out = s2; s2.position.set(OUT.x, OUT.y, OUT.z); s2.rotation.y = PI / 2; s2.userData.act = { t: 'remote' }; scene.add(s2); hits.push(s2);
    const back = new THREE.Mesh(g, new THREE.MeshPhongMaterial({ map: tex(TX.cloth()), color: 0xa8b0bc, side: THREE.BackSide, shininess: 1, specular: 0x000000 })); back.position.copy(s2.position); back.rotation.y = PI / 2; scene.add(back); }
  const beamMat = new THREE.MeshBasicMaterial({ color: 0x8fb0e0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const beam = (ap, c) => { const pos = []; for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4]; pos.push(ap[0], ap[1], ap[2], a[0], a[1], a[2], b[0], b[1], b[2]); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const m = new THREE.Mesh(g, beamMat); m.frustumCulled = false; scene.add(m); };
  { const x0 = SCREEN.x - SCREEN.w / 2, x1 = SCREEN.x + SCREEN.w / 2, y0 = SCREEN.y - SCREEN.h / 2, y1 = SCREEN.y + SCREEN.h / 2, z = SCREEN.z + 0.02; beam([-2, FL + 2.92, 2.04], [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]]);
    const z0 = OUT.z - OUT.w / 2, z1 = OUT.z + OUT.w / 2, v0 = OUT.y - OUT.h / 2, v1 = OUT.y + OUT.h / 2, x = OUT.x + 0.06; beam([-17.15, 0.6, 8.57], [[x, v0, z0], [x, v0, z1], [x, v1, z1], [x, v1, z0]]); }

  /* ---------- ไฟ ควัน หิ่งห้อย ---------- */
  const tFlame = new THREE.CanvasTexture(TX.flame()), flames = [];
  function fire(x, y, z, s) { for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(G.plane(0.5 * s, 1.0 * s), new THREE.MeshBasicMaterial({ map: tFlame, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.geometry.translate(0, 0.5 * s, 0); m.position.set(x + (i - 1) * 0.12 * s, y, z + (i === 1 ? 0.06 : -0.05) * s); m.rotation.y = i * 1.05; scene.add(m); flames.push({ m, p: i * 2.1 + x }); } }
  fire(5.5, FL + 0.28, -2.0, 0.62); fire(FIRE.x, 0.2, FIRE.z, 1.0);
  const gFire = glow(5.35, FL + 0.55, -2.0, 2.4, 0xff7a28, 0.55), gCamp = glow(FIRE.x, 0.7, FIRE.z, 4.2, 0xff7a28, 0.6), gPorch = glow(-1.3, FL + 1.98, 5.0, 1.9, 0xffa860, 0.85);
  glow(3.2, FL + 2.36, 2.2, 1.1, 0xffc080, 0.5);
  const tPuff = new THREE.CanvasTexture(TX.puff()), smoke = [];
  for (let i = 0; i < 7; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tPuff, color: 0x8a94a6, transparent: true, depthWrite: false, opacity: 0.5 })); scene.add(s); smoke.push({ s, t: i / 7 }); }
  const embers = (() => { const n = 26, pos = new Float32Array(n * 3), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const p = new THREE.Points(g, new THREE.PointsMaterial({ map: tGlow, color: 0xff9a40, size: 0.09, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); p.frustumCulled = false; scene.add(p); return { pos, g, n }; })();
  const flies = (() => { const n = 46, pos = new Float32Array(n * 3), base = [], g = new THREE.BufferGeometry();
    for (let i = 0; i < n; i++) { let x, z; for (let k = 0; k < 30; k++) { const a = R() * PI * 2, r = i % 2 ? 22 + R() * 14 : 0; x = i % 2 ? Math.cos(a) * r : lake.x + Math.cos(a) * lake.rx * (1.02 + R() * 0.2); z = i % 2 ? 3 + Math.sin(a) * r : lake.z + Math.sin(a) * lake.rz * (1.02 + R() * 0.2); if (inWorld(x, z) || k > 25) break; } base.push([x, 0.5 + R() * 1.6, z, R() * 6.28]); }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const p = new THREE.Points(g, new THREE.PointsMaterial({ map: tGlow, color: 0xd8f08a, size: 0.16, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); p.frustumCulled = false; scene.add(p); return { pos, g, base, n }; })();

  /* ---------- ท้องฟ้า แสง เงา ---------- */
  { const az = Math.atan2(MOON.z, -MOON.x) / (PI * 2), el = Math.asin(MOON.y); const sky = new THREE.Mesh(new THREE.SphereGeometry(260, 32, 16), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(TX.sky((az + 1) % 1, 0.5 - el / PI)), side: THREE.BackSide, fog: false, depthWrite: false })); sky.renderOrder = -1; scene.add(sky);
    const ms = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(TX.moon()), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); ms.scale.set(30, 30, 1); scene.add(ms);
    dyn.push(() => { sky.position.copy(camera.position); ms.position.copy(MOON).multiplyScalar(225).add(camera.position); }); }
  const hemi = new THREE.HemisphereLight(0x7088b4, 0x2e2a28, 0.62); scene.add(hemi);
  const amb = new THREE.AmbientLight(0x5a6884, 0.3); scene.add(amb);
  const moon = new THREE.DirectionalLight(0xaec2ea, 0.85); moon.position.copy(MOON).multiplyScalar(130); moon.position.z += 3; moon.target.position.set(0, 0, 3); scene.add(moon); scene.add(moon.target);
  moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); { const c = moon.shadow.camera; c.left = -50; c.right = 50; c.top = 50; c.bottom = -50; c.near = 30; c.far = 260; } moon.shadow.bias = -0.0008; moon.shadow.normalBias = 0.06;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  const P = (c, i, d, x, y, z) => { const l = new THREE.PointLight(c, i, d, 2); l.position.set(x, y, z); scene.add(l); return l; };
  const fireLight = P(0xff9a50, 1.3, 10, 4.7, FL + 0.8, -2), pendant = P(0xffd09a, 1.05, 10, 3.2, FL + 2.2, 2.2), porchLight = P(0xffb060, 1.25, 9, -1.3, FL + 1.9, 5.25), campLight = P(0xff8a3c, 1.7, 13, FIRE.x, 0.95, FIRE.z), cineLight = P(0xffb070, 0.75, 11, -20, 3.4, 8.5), screenLight = P(0x9cc4ff, 0, 9, SCREEN.x, FL + 1.8, -3.2);

  /* ---------- กติกาพื้นที่ ---------- */
  OBST.push([-4.8, 0.82, -0.82, 0.62], [-6.2, 6.2, -4.7, -4.5], [-6.2, -6, -4.7, 4.7], [6, 6.2, -4.7, 4.7], [-6.2, -0.8, 4.5, 4.7], [0.8, 6.2, 4.5, 4.7]);
  const onDock = (x, z) => (x > 11.5 && x < 21.4 && Math.abs(z - 8) < 0.8) || (x >= 21.2 && x < 23.5 && Math.abs(z - 8) < 1.4);
  const blocked = (x, z) => lakeE(x, z) < 0.985 && !onDock(x, z);
  const groundH = (x, z) => {
    if (Math.abs(x) < 6.2 && z > -4.7 && z < 7.5) return FL;
    if (Math.abs(x) < 1.05 && z >= 7.5 && z < 8.35) return FL * (1 - (z - 7.5) / 0.85);
    if (onDock(x, z)) return x < 13 ? DK * sm(11.5, 13, x) : DK;
    return 0;
  };
  const inHouse = (x, z) => Math.abs(x) < 6.2 && Math.abs(z) < 4.7;

  function setWall(i) { mLogIn.color.setHex(WALLS[i] || WALLS[0]); }
  function setRug(i) { rugMat.map = rugTex[i] || rugTex[0]; rugMat.needsUpdate = true; }
  function place(id, x, z, r) { const g = items[id]; if (!g) return; g.position.set(x, groundH(x, z), z); g.rotation.y = r; }
  const bake = () => { renderer.shadowMap.needsUpdate = true; };

  const carry = P(0xfff0d8, 0.42, 8, 0, 2, 20);
  let beamK = 0;
  function update(dt, now, st) {
    for (const f of dyn) f(); carry.position.copy(camera.position);
    tWater.offset.set(now * 0.000012, now * 0.000022);
    for (const f of flames) { const t = now * 0.006 + f.p; f.m.scale.set(0.85 + 0.2 * Math.sin(t * 1.7), 0.8 + 0.3 * Math.abs(Math.sin(t)) + 0.1 * Math.sin(t * 3.1), 1); f.m.rotation.z = 0.07 * Math.sin(t * 2.3); f.m.material.opacity = 0.75 + 0.25 * Math.sin(t * 2.9); }
    const fl = 1 + 0.13 * Math.sin(now * 0.013) + 0.09 * Math.sin(now * 0.031) + 0.05 * Math.sin(now * 0.071);
    fireLight.intensity = 1.3 * fl; campLight.intensity = 1.7 * (2 - fl); gFire.material.opacity = 0.5 * fl; gCamp.material.opacity = 0.55 * (2 - fl); gPorch.material.opacity = 0.8 + 0.05 * Math.sin(now * 0.004);
    for (const s of smoke) { s.t = (s.t + dt * 0.07) % 1; const t = s.t; s.s.position.set(6.55 + t * t * 2.2 + Math.sin(t * 9 + s.t) * 0.15, 7.9 + t * 5.5, -2 - t * 1.2); const k = 0.5 + t * 2.4; s.s.scale.set(k, k, 1); s.s.material.opacity = 0.5 * Math.sin(Math.min(1, t * 1.02) * PI); }
    for (let i = 0; i < embers.n; i++) { const t = ((now * 0.00035 + i * 0.137) % 1), a = i * 2.4; embers.pos[i * 3] = FIRE.x + Math.cos(a + t * 3) * (0.15 + t * 0.5); embers.pos[i * 3 + 1] = 0.5 + t * 2.6; embers.pos[i * 3 + 2] = FIRE.z + Math.sin(a + t * 3) * (0.15 + t * 0.5); }
    embers.g.attributes.position.needsUpdate = true;
    for (let i = 0; i < flies.n; i++) { const b = flies.base[i], t = now * 0.0004 + b[3]; flies.pos[i * 3] = b[0] + Math.sin(t * 1.3) * 1.2 + Math.sin(t * 3.1) * 0.3; flies.pos[i * 3 + 1] = b[1] + Math.sin(t * 1.9 + b[3]) * 0.4; flies.pos[i * 3 + 2] = b[2] + Math.cos(t * 1.1) * 1.2; }
    flies.g.attributes.position.needsUpdate = true;
    beamK += ((st.playing ? 1 : 0) - beamK) * Math.min(1, dt * 3); beamMat.opacity = 0.075 * beamK;
    const dimIn = st.playing && st.inside ? 0.3 : 1;
    pendant.intensity += (1.05 * dimIn - pendant.intensity) * Math.min(1, dt * 2); if (lampLight) lampLight.intensity += (0.95 * dimIn - lampLight.intensity) * Math.min(1, dt * 2);
    const out = st.outdoorScreen; screenLight.position.set(out ? OUT.x + 3 : SCREEN.x, out ? 2.6 : FL + 1.8, out ? OUT.z : -3.2);
    screenLight.intensity += ((st.playing ? (out ? 1.1 : 0.9) : 0.2) - screenLight.intensity) * Math.min(1, dt * 2);
    cineLight.intensity += ((st.playing ? 0.3 : 0.75) - cineLight.intensity) * Math.min(1, dt * 2);
  }

  return { scene, camera, FL, SCREEN, OUT, SEATS, OBST, hits, spots, items, strings, sg, canvasTex, videoTex, screenMat, screenMatOut, holeMat, screens, gcv, gTex, groundH, blocked, inHouse, inWorld, setWall, setRug, place, bake, update, drawSigns, mats: { mFlat, mLit, mCloth, mLeather, tBlob } };
};
})();
