/* ตัวละคร: สัดส่วนคน มีหน้าวาดเป็นเท็กซ์เจอร์ ผมหรือหมวก แจ็กเก็ตมีซิปและกระเป๋า กางเกงยีนส์ รองเท้า
   ข้อต่อ: สะโพก เข่า ไหล่ ศอก ใช้กับท่าเดิน ยืน และนั่ง */
(function () {
'use strict';
const CB = window.CB, G = CB.G, T = CB.T, NZ = CB.noise, PI = Math.PI;
const rgb = c => 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')';
const c01 = c => [c[0] / 255, c[1] / 255, c[2] / 255];
const hx = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const SKIN = [[238, 200, 166], [222, 176, 132], [186, 136, 96], [136, 94, 66]];
const HAIR = [[40, 30, 24], [86, 58, 36], [150, 114, 66], [26, 26, 32], [116, 50, 38], [70, 44, 30]];
const EYES = [[70, 46, 30], [60, 84, 110], [66, 96, 70], [46, 36, 30]];
const PANTS = [0x56688a, 0x46464e, 0x6e5c44, 0x3a4a62];
const HATS = [0xb5443a, 0x4a6a5a, 0xd8c9a8, 0x3a4e6a, 0xb8943e];
const mat = (map, o) => new THREE.MeshPhongMaterial(Object.assign({ map: map || null, vertexColors: true, shininess: 1, specular: 0x000000 }, o || {}));

function faceTex(skin, hair, eye, v) {
  const c = NZ.C2(64, 64), g = c.getContext('2d'); g.fillStyle = rgb(skin); g.fillRect(0, 0, 64, 64);
  const sh = g.createRadialGradient(32, 26, 12, 32, 30, 42); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(50,24,12,.42)'); g.fillStyle = sh; g.fillRect(0, 0, 64, 64);
  g.fillStyle = 'rgba(200,90,70,.15)'; for (const x of [17, 47]) { g.beginPath(); g.ellipse(x, 38, 7, 5, 0, 0, 7); g.fill(); }
  if ((v >> 5) & 1) { g.fillStyle = 'rgba(' + (hair[0] | 0) + ',' + (hair[1] | 0) + ',' + (hair[2] | 0) + ',.34)'; g.beginPath(); g.ellipse(32, 51, 17, 10, 0, 0, 7); g.fill(); }
  const brow = rgb([hair[0] * 0.7, hair[1] * 0.7, hair[2] * 0.7]), tilt = ((v & 3) - 1.5) * 0.8;
  g.lineCap = 'round';
  for (const sx of [-1, 1]) {
    const ex = 32 + sx * 10.5, px = ex + sx * 0.3;
    g.fillStyle = 'rgba(60,30,20,.22)'; g.beginPath(); g.ellipse(ex, 27, 7.5, 5, 0, 0, 7); g.fill();
    g.fillStyle = '#efeae0'; g.beginPath(); g.ellipse(ex, 28, 5, 2.7, 0, 0, 7); g.fill();
    g.fillStyle = rgb(eye); g.beginPath(); g.arc(px, 28, 2.5, 0, 7); g.fill();
    g.fillStyle = '#140e0c'; g.beginPath(); g.arc(px, 28, 1.15, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(px + 0.5, 26.6, 1.1, 1.1);
    g.strokeStyle = 'rgba(40,22,16,.9)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(ex - 5.6, 28.4); g.quadraticCurveTo(ex, 23.8, ex + 5.6, 28.4); g.stroke();
    g.strokeStyle = brow; g.lineWidth = 2.2; g.beginPath(); g.moveTo(ex - sx * 6, 21.4 - tilt * 0.6); g.lineTo(ex + sx * 5.5, 21.8 + tilt); g.stroke();
  }
  g.strokeStyle = 'rgba(70,36,22,.45)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(34, 29); g.quadraticCurveTo(35.5, 36, 34.6, 39.4); g.stroke();
  g.fillStyle = 'rgba(50,24,16,.6)'; g.fillRect(29.4, 39.6, 1.6, 1.2); g.fillRect(33.6, 39.6, 1.6, 1.2);
  g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(31.2, 30, 1.6, 8);
  const smile = ((v >> 2) & 3) * 0.7; g.strokeStyle = 'rgba(120,48,40,.9)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(25.5, 46 - smile * 0.4); g.quadraticCurveTo(32, 46.6 + smile, 38.5, 46 - smile * 0.4); g.stroke();
  g.fillStyle = 'rgba(255,220,200,.18)'; g.fillRect(28, 48.2, 8, 1.4);
  if ((v >> 4) & 1) { g.strokeStyle = 'rgba(28,28,32,.95)'; g.lineWidth = 1.3; for (const sx of [-1, 1]) g.strokeRect(32 + sx * 10.5 - 6.3, 23.4, 12.6, 9); g.beginPath(); g.moveTo(27.8, 26.5); g.lineTo(36.2, 26.5); g.stroke(); }
  return new THREE.CanvasTexture(c);
}
/* เสื้อแจ็กเก็ตวาดเป็นสีเทาอ่อน แล้วย้อมด้วยสีที่ผู้เล่นเลือก: 0 หน้า 1 หลัง 2 แขนและข้าง */
function jacketTex(kind) {
  const c = NZ.C2(64, 64), g = c.getContext('2d'); g.fillStyle = '#dcdcdc'; g.fillRect(0, 0, 64, 64);
  const im = g.getImageData(0, 0, 64, 64), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const x = (i >> 2) & 63, y = (i >> 2) >> 6, e = Math.abs(x - 31.5) / 32, k = (1 - 0.22 * e * e) * (0.92 + 0.14 * NZ.fbm(x / 64 * 3 + y * 0.02, y / 64 * 6, 301 + kind, 3, 64, 64)) * (((x ^ y) & 1) ? 1.02 : 0.98); d[i] *= k; d[i + 1] *= k; d[i + 2] *= k; }
  g.putImageData(im, 0, 0);
  const line = (x0, y0, x1, y1, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(0, 56, 64, 8); for (let x = 1; x < 64; x += 3) { g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(x, 56, 1, 8); }
  line(0, 56, 64, 56, 1, 'rgba(0,0,0,.35)');
  if (kind === 0) {
    line(32, 0, 32, 56, 2.2, 'rgba(40,40,44,.8)'); line(33.4, 0, 33.4, 56, 0.8, 'rgba(255,255,255,.35)'); g.fillStyle = '#b9b9c0'; g.fillRect(30.6, 12, 2.8, 4.5);
    g.fillStyle = 'rgba(0,0,0,.14)'; g.beginPath(); g.moveTo(14, 0); g.lineTo(32, 13); g.lineTo(50, 0); g.lineTo(44, 0); g.lineTo(32, 8); g.lineTo(20, 0); g.fill(); line(14, 0, 32, 13, 1, 'rgba(0,0,0,.4)'); line(50, 0, 32, 13, 1, 'rgba(0,0,0,.4)');
    line(40, 25, 52, 25, 1, 'rgba(0,0,0,.4)'); line(40, 26.2, 52, 26.2, 0.8, 'rgba(255,255,255,.25)'); line(10, 40, 21, 47, 1.2, 'rgba(0,0,0,.45)'); line(54, 40, 43, 47, 1.2, 'rgba(0,0,0,.45)');
  } else if (kind === 1) { g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 14); g.quadraticCurveTo(32, 20, 64, 14); g.stroke(); line(32, 17, 32, 56, 0.8, 'rgba(0,0,0,.14)'); }
  else { for (const x of [16, 40]) line(x, 6, x + 3, 50, 3, 'rgba(0,0,0,.07)'); }
  return new THREE.CanvasTexture(c);
}
function jeansTex() {
  const c = NZ.paint(32, 64, (x, y, o) => { const e = Math.abs(x - 15.5) / 16, k = (1 - 0.25 * e * e) * (0.9 + 0.16 * NZ.fbm(x / 32 * 6, y / 64 * 3, 311, 3, 6, 3)) * (((x + y) & 1) ? 1.03 : 0.96) * (1 + 0.1 * Math.exp(-Math.pow((y - 30) / 9, 2))); o[0] = 200 * k; o[1] = 206 * k; o[2] = 218 * k; });
  const g = c.getContext('2d'); g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(3, 0, 1, 64); g.fillRect(28, 0, 1, 64); g.fillStyle = 'rgba(255,220,150,.25)'; g.fillRect(4.5, 0, 0.6, 64); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 60, 32, 1);
  const t = new THREE.CanvasTexture(c); return t;
}
function headGeo() {
  const g = new THREE.SphereGeometry(1, 12, 9), P = g.attributes.position, U = g.attributes.uv;
  for (let i = 0; i < P.count; i++) {
    let x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    x *= (y < 0 ? 1 - 0.24 * Math.pow(-y, 1.4) : 1) * 0.105; z *= (y < 0 ? 1 - 0.1 * -y : 1) * 0.116; y *= 0.128;
    P.setXYZ(i, x, y, z); U.setXY(i, z > 0.02 ? (x < 0 ? 0.02 : 0.98) : 0.5 + x / 0.105 * 0.47, 0.5 + y / 0.128 * 0.47);
  }
  g.computeVertexNormals(); return G.paint(g, () => 1);
}
let SH = null;
function shared() {
  if (SH) return SH;
  SH = { flat: mat(null), jT: [jacketTex(0), jacketTex(1), jacketTex(2)], jeans: jeansTex(), head: headGeo(), blob: new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(CB.tex.blob()), transparent: true, depthWrite: false }), knit: (() => { const t = new THREE.CanvasTexture(CB.tex.cloth()); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })() };
  return SH;
}
function hashOf(s) { let h = 7; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) >>> 0; return h; }

CB.makePerson = function (id, color) {
  const S = shared(), h = hashOf(String(id)), skin = SKIN[h % 4], hair = HAIR[(h >>> 2) % 6], sk = c01(skin), hr = c01(hair), hat = (h >>> 5) % 5, style = (h >>> 8) % 3;
  const mFace = mat(faceTex(skin, hair, EYES[(h >>> 10) % 4], (h >>> 12) & 63));
  const mJ = S.jT.map(t => mat(t, { color })), mPants = mat(S.jeans, { color: PANTS[(h >>> 18) % 4] }), mKnit = mat(S.knit);
  const root = new THREE.Group(), J = {};
  const joint = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const part = (parent, fn) => { const b = new CB.Batch(), add = (geo, m, x, y, z, o) => b.add(geo, m, T(x, y, z, o && o.rx, o && o.ry, o && o.rz, o && o.s, o && o.sy, o && o.sz), o); fn(add); b.build(parent, { cast: false }); };
  const shoe = [0.16, 0.14, 0.13], sole = [0.07, 0.07, 0.07];
  J.hips = joint(root, 0, 0.91, 0);
  part(J.hips, add => { add(G.rbox(0.34, 0.2, 0.2, 0.05), mPants, 0, 0.02, 0, { uvs: [2, 0.3] }); add(G.cyl(0.165, 0.17, 0.045, 10), S.flat, 0, 0.115, 0, { sz: 0.6, tint: [0.2, 0.15, 0.11] }); });
  J.chest = joint(J.hips, 0, 0.1, 0);
  part(J.chest, add => {
    add(G.taper(0.31, 0.19, 0.39, 0.235, 0.3), [mJ[2], mJ[2], mJ[2], mJ[2], mJ[1], mJ[0]], 0, 0.15, 0, { uvs: [1, 0.64, 0, 0] });
    add(G.taper(0.39, 0.235, 0.36, 0.2, 0.15), [mJ[2], mJ[2], mJ[2], mJ[2], mJ[1], mJ[0]], 0, 0.375, 0, { uvs: [1, 0.36, 0, 0.64] });
    add(G.cyl(0.062, 0.085, 0.055, 9), mJ[2], 0, 0.465, 0.005); add(G.cyl(0.046, 0.05, 0.1, 8), S.flat, 0, 0.5, 0, { tint: sk });
  });
  J.head = joint(J.chest, 0, 0.62, -0.005);
  { const m = new THREE.Mesh(S.head, mFace); m.receiveShadow = true; J.head.add(m); }
  part(J.head, add => {
    for (const sx of [-1, 1]) add(G.rbox(0.025, 0.05, 0.03, 0.01), S.flat, sx * 0.103, -0.005, 0.01, { tint: [sk[0] * 0.9, sk[1] * 0.86, sk[2] * 0.84] });
    const hairG = () => { const g = G.sph(1, 12, 6, 0, PI * 2, 0, PI * 0.58); g.scale(0.113, 0.134, 0.126); g.rotateX(0.32); g.translate(0, 0.008, 0.012); return G.paint(g, (x, y) => 0.7 + 0.5 * Math.max(0, y) / 0.13); };
    if (hat === 1 || hat === 2) { const hc = hx(HATS[(h >>> 14) % 5]);
      if (hat === 1) { const g = G.sph(1, 12, 6, 0, PI * 2, 0, PI * 0.5); g.scale(0.117, 0.125, 0.128); add(g, mKnit, 0, 0.035, 0.006, { tint: hc, uvs: [6, 3] }); add(G.cyl(0.119, 0.119, 0.05, 12), mKnit, 0, 0.05, 0.006, { sz: 1.08, tint: [hc[0] * 0.8, hc[1] * 0.8, hc[2] * 0.8], uvs: [8, 1] }); add(G.sph(0.03, 6, 5), mKnit, 0, 0.165, 0.006, { tint: hc });
        add(hairG(), S.flat, 0, -0.03, 0.012, { tint: hr, s: 0.97 }); }
      else { const g = G.sph(1, 12, 6, 0, PI * 2, 0, PI * 0.5); g.scale(0.114, 0.105, 0.124); add(g, mKnit, 0, 0.045, 0.006, { tint: hc, uvs: [5, 2] }); add(G.rbox(0.17, 0.014, 0.12, 0.006), mKnit, 0, 0.052, -0.15, { rx: 0.14, tint: [hc[0] * 0.85, hc[1] * 0.85, hc[2] * 0.85] }); add(hairG(), S.flat, 0, -0.035, 0.014, { tint: hr, s: 0.96 }); }
    } else { add(hairG(), S.flat, 0, 0, 0, { tint: hr });
      if (style === 1) add(G.rbox(0.215, 0.27, 0.09, 0.04), S.flat, 0, -0.09, 0.088, { tint: [hr[0] * 0.85, hr[1] * 0.85, hr[2] * 0.85] });
      if (style === 2) { add(G.rbox(0.07, 0.07, 0.07, 0.03), S.flat, 0, 0.03, 0.135, { tint: hr }); add(G.rbox(0.055, 0.2, 0.055, 0.025), S.flat, 0, -0.07, 0.16, { rx: -0.2, tint: [hr[0] * 0.85, hr[1] * 0.85, hr[2] * 0.85] }); } }
  });
  for (const sx of [-1, 1]) {
    const k = sx < 0 ? 'L' : 'R';
    J['a' + k] = joint(J.chest, sx * 0.206, 0.4, 0);
    part(J['a' + k], add => { add(G.sph(0.057, 8, 6), mJ[2], 0, 0, 0); add(G.cyl(0.054, 0.047, 0.29, 8), mJ[2], 0, -0.145, 0, { uvs: [1, 0.6, 0, 0.4] }); });
    J['e' + k] = joint(J['a' + k], 0, -0.29, 0);
    part(J['e' + k], add => { add(G.cyl(0.047, 0.04, 0.26, 8), mJ[2], 0, -0.13, 0, { uvs: [1, 0.7, 0, 0] }); add(G.rbox(0.07, 0.095, 0.045, 0.02), S.flat, 0, -0.3, -0.005, { tint: sk }); });
    J['t' + k] = joint(J.hips, sx * 0.092, -0.02, 0);
    part(J['t' + k], add => add(G.cyl(0.086, 0.064, 0.42, 8), mPants, 0, -0.21, 0, { uvs: [1, 0.5, 0, 0.5] }));
    J['k' + k] = joint(J['t' + k], 0, -0.42, 0);
    part(J['k' + k], add => { add(G.cyl(0.063, 0.05, 0.4, 8), mPants, 0, -0.2, 0, { uvs: [1, 0.5, 0, 0] }); add(G.rbox(0.1, 0.075, 0.26, 0.03), S.flat, 0, -0.432, -0.045, { tint: shoe }); add(G.box(0.1, 0.02, 0.26), S.flat, 0, -0.468, -0.045, { tint: sole }); });
  }
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), S.blob); blob.rotation.x = -PI / 2; blob.position.y = 0.03; root.add(blob);
  let ph = 0; const seed = (h % 628) / 100, cur = { tl: 0, tr: 0, kl: 0, kr: 0, al: 0, ar: 0, el: 0.12, er: 0.12, bob: 0, lean: 0 };
  return {
    g: root, blob,
    setColor(c) { for (const m of mJ) m.color.set(c); },
    /* s: { moving, seated, low } */
    update(dt, now, s) {
      const t = { tl: 0, tr: 0, kl: 0, kr: 0, al: 0, ar: 0, el: 0.12, er: 0.12, bob: 0, lean: 0 };
      if (s.seated) { t.tl = t.tr = 1.45; t.kl = t.kr = s.low ? -0.25 : -1.38; t.al = t.ar = 0.55; t.el = t.er = 0.9; }
      else if (s.moving) { ph += dt * 9.2; const sw = Math.sin(ph); t.tl = sw * 0.6; t.tr = -sw * 0.6; t.kl = -Math.max(0, -sw) * 1.0 - 0.1; t.kr = -Math.max(0, sw) * 1.0 - 0.1; t.al = -sw * 0.55; t.ar = sw * 0.55; t.el = 0.35 + Math.max(0, -sw) * 0.3; t.er = 0.35 + Math.max(0, sw) * 0.3; t.bob = Math.abs(Math.cos(ph)) * 0.028; t.lean = 0.07; }
      const k = Math.min(1, dt * 11); for (const n in cur) cur[n] += (t[n] - cur[n]) * k;
      J.tL.rotation.x = cur.tl; J.tR.rotation.x = cur.tr; J.kL.rotation.x = cur.kl; J.kR.rotation.x = cur.kr; J.aL.rotation.x = cur.al; J.aR.rotation.x = cur.ar; J.eL.rotation.x = cur.el; J.eR.rotation.x = cur.er;
      J.aL.rotation.z = -0.07; J.aR.rotation.z = 0.07; J.hips.position.y = 0.91 + cur.bob; J.chest.rotation.x = -cur.lean + (s.seated ? 0.06 : 0);
      J.chest.scale.y = 1 + 0.012 * Math.sin(now * 0.0017 + seed); J.head.rotation.y = s.moving ? 0 : 0.18 * Math.sin(now * 0.0005 + seed * 3); J.head.rotation.x = cur.lean * 0.6;
    },
    dispose() { mFace.map.dispose(); mFace.dispose(); mJ.forEach(m => m.dispose()); mPants.dispose(); mKnit.dispose(); root.traverse(o => { if (o.geometry && o.geometry !== S.head && o !== blob) o.geometry.dispose(); }); }
  };
};
})();
