/* เครื่องมือประกอบโมเดล: รวมชิ้นส่วนที่ใช้วัสดุเดียวกันเป็นเมชเดียว (ลดจำนวนการวาด)
   ใส่สีที่จุดยอดได้ทีละชิ้น ใช้ทำเฉดและเงาอับตามมุม กับรูปทรงที่ไม่ใช่กล่องเหลี่ยมคมล้วน ๆ */
(function () {
'use strict';
const CB = window.CB;
const W1 = [1, 1, 1];

class Batch {
  constructor() { this.g = new Map(); }
  _get(m) { let e = this.g.get(m); if (!e) { e = { p: [], n: [], u: [], c: [] }; this.g.set(m, e); } return e; }
  /* geo: BufferGeometry, mat: วัสดุ หรืออาร์เรย์ตามกลุ่มของ geo, mx: Matrix4
     o.tint [r,g,b] สีคูณทั้งชิ้น | o.wuv [su,sv,ou,ov] ฉาย UV ตามพิกัดโลก | o.uvs [su,sv,ou,ov] ปรับ UV เดิม
     o.swap สลับ u กับ v | o.ao(x,y,z,nx,ny,nz) ตัวคูณความสว่างต่อจุดยอด */
  add(geo, mat, mx, o) {
    o = o || {};
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); if (mx) g.applyMatrix4(mx);
    const P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv ? g.attributes.uv.array : null, C = g.attributes.color ? g.attributes.color.array : null;
    const n = P.length / 3, t = o.tint || W1, arr = Array.isArray(mat);
    const groups = arr && geo.groups.length ? geo.groups : [{ start: 0, count: n, materialIndex: 0 }];
    for (const gr of groups) {
      const m = arr ? mat[gr.materialIndex] : mat; if (!m) continue;
      const e = this._get(m), end = Math.min(n, gr.start + gr.count);
      for (let i = gr.start; i < end; i++) {
        const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2];
        e.p.push(x, y, z); e.n.push(nx, ny, nz);
        let u = 0, v = 0;
        if (o.wuv) {
          const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
          if (ay >= ax && ay >= az) { u = x; v = z; } else if (ax >= az) { u = z; v = y; } else { u = x; v = y; }
          if (o.swap) { const q = u; u = v; v = q; }
          u = u * o.wuv[0] + (o.wuv[2] || 0); v = v * o.wuv[1] + (o.wuv[3] || 0);
        } else if (U) {
          u = U[i * 2]; v = U[i * 2 + 1]; if (o.swap) { const q = u; u = v; v = q; }
          const sc = o.uv0 && gr.materialIndex === 0 ? o.uv0 : o.uvs; // uv0: ปรับเฉพาะผิวข้างของท่อนไม้ ไม่แตะหน้าตัด
          if (sc) { u = u * sc[0] + (sc[2] || 0); v = v * sc[1] + (sc[3] || 0); }
        }
        e.u.push(u, v);
        const k = o.ao ? o.ao(x, y, z, nx, ny, nz) : 1;
        if (C) e.c.push(t[0] * k * C[i * 3], t[1] * k * C[i * 3 + 1], t[2] * k * C[i * 3 + 2]); else e.c.push(t[0] * k, t[1] * k, t[2] * k);
      }
    }
    g.dispose(); return this;
  }
  build(parent, o) {
    o = o || {}; const out = [];
    for (const [mat, e] of this.g) {
      if (!e.p.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(e.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(e.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(e.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(e.c, 3));
      const m = new THREE.Mesh(g, mat);
      m.castShadow = o.cast !== false && !mat.userData.noCast; m.receiveShadow = o.receive !== false && !mat.userData.noReceive;
      if (mat.userData.depthMat) m.customDepthMaterial = mat.userData.depthMat;
      parent.add(m); out.push(m);
    }
    this.g.clear(); return out;
  }
}
CB.Batch = Batch;

const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
CB.T = function (x, y, z, rx, ry, rz, sx, sy, sz) {
  const m = new THREE.Matrix4(); _e.set(rx || 0, ry || 0, rz || 0, 'YXZ'); _q.setFromEuler(_e);
  if (sx === undefined) sx = 1; if (sy === undefined) sy = sx; if (sz === undefined) sz = sx;
  return m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
};
const h1 = (a, b, c) => { let h = Math.imul(Math.round(a * 73), 374761393) ^ Math.imul(Math.round(b * 73), 668265263) ^ Math.imul(Math.round(c * 73), 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

const G = CB.G = {
  box: (w, h, d, sx, sy, sz) => new THREE.BoxGeometry(w, h, d, sx || 1, sy || 1, sz || 1),
  cyl: (rt, rb, h, seg, open) => new THREE.CylinderGeometry(rt, rb, h, seg || 10, 1, !!open),
  cone: (r, h, seg, open) => new THREE.ConeGeometry(r, h, seg || 10, 1, !!open),
  sph: (r, ws, hs, p0, pl, t0, tl) => new THREE.SphereGeometry(r, ws || 10, hs || 7, p0 || 0, pl === undefined ? Math.PI * 2 : pl, t0 || 0, tl === undefined ? Math.PI : tl),
  plane: (w, h, sx, sy) => new THREE.PlaneGeometry(w, h, sx || 1, sy || 1),
  lathe: (pts, seg) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg || 12),
  torus: (r, t, rs, ts, arc) => new THREE.TorusGeometry(r, t, rs || 6, ts || 12, arc === undefined ? Math.PI * 2 : arc),
  /* กล่องขอบมน: ใช้กับเบาะ หมอน เฟอร์นิเจอร์ ให้ไม่เป็นเหลี่ยมคม */
  rbox(w, h, d, r) {
    const g = new THREE.BoxGeometry(w, h, d, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, hx = w / 2, hy = h / 2, hz = d / 2; r = Math.min(r, hx, hy, hz);
    const f = (c, H) => Math.abs(c) > H - 1e-6 ? Math.sign(c) * H : Math.sign(c) * (H - r), cl = (c, H) => Math.max(-(H - r), Math.min(H - r, c));
    for (let i = 0; i < p.count; i++) {
      const x = f(p.getX(i), hx), y = f(p.getY(i), hy), z = f(p.getZ(i), hz), ix = cl(x, hx), iy = cl(y, hy), iz = cl(z, hz);
      let dx = x - ix, dy = y - iy, dz = z - iz; const l = Math.hypot(dx, dy, dz);
      if (l > 1e-6) { dx /= l; dy /= l; dz /= l; p.setXYZ(i, ix + dx * r, iy + dy * r, iz + dz * r); n.setXYZ(i, dx, dy, dz); } else p.setXYZ(i, x, y, z);
    }
    return g;
  },
  /* กล่องสอบ: ฐานกับยอดกว้างไม่เท่ากัน */
  taper(w0, d0, w1, d1, h) {
    const g = new THREE.BoxGeometry(1, h, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const top = p.getY(i) > 0; p.setX(i, p.getX(i) * (top ? w1 : w0)); p.setZ(i, p.getZ(i) * (top ? d1 : d0)); }
    g.computeVertexNormals(); return g;
  },
  quad(a, b, c, d, uw, vh) {
    const g = new THREE.BufferGeometry(), ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    g.setAttribute('position', new THREE.Float32BufferAttribute([].concat(a, b, c, a, c, d), 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([nx, ny, nz, nx, ny, nz, nx, ny, nz, nx, ny, nz, nx, ny, nz, nx, ny, nz], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, uw, 0, uw, vh, 0, 0, uw, vh, 0, vh], 2)); return g;
  },
  prism(pts, depth) { const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])); s.lineTo(pts[0][0], pts[0][1]); return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }); },
  tube(pts, r, seg, rs) { return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2]))), seg || 16, r, rs || 5, false); },
  merge(list) {
    const p = [], n = [], u = [], c = [];
    for (const g0 of list) {
      const g = g0.index ? g0.toNonIndexed() : g0, P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv ? g.attributes.uv.array : null, C = g.attributes.color ? g.attributes.color.array : null, k = P.length / 3;
      for (let i = 0; i < k; i++) { p.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); n.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); if (U) u.push(U[i * 2], U[i * 2 + 1]); else u.push(0, 0); if (C) c.push(C[i * 3], C[i * 3 + 1], C[i * 3 + 2]); else c.push(1, 1, 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g;
  },
  paint(g, fn) { // ใส่สีที่จุดยอดด้วยฟังก์ชัน (x,y,z) -> [r,g,b] หรือค่าเดียว
    const P = g.attributes.position, c = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) { const v = fn(P.getX(i), P.getY(i), P.getZ(i), i); if (typeof v === 'number') { c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = v; } else { c[i * 3] = v[0]; c[i * 3 + 1] = v[1]; c[i * 3 + 2] = v[2]; } }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
  },
  xf(g, mx) { g.applyMatrix4(mx); return g; },
  uvScale(g, su, sv, ou, ov) { const U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * su + (ou || 0), U.getY(i) * sv + (ov || 0)); return g; },
  /* แผ่นไขว้สำหรับหญ้า เฟิร์น พุ่มไม้: นอร์มัลชี้ขึ้นเพื่อให้รับแสงเสมอกันทั้งพุ่ม */
  cross(w, h, n) {
    const list = [];
    for (let i = 0; i < n; i++) { const g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2, 0); g.rotateY(i * Math.PI / n); const N = g.attributes.normal; for (let k = 0; k < N.count; k++) N.setXYZ(k, 0, 1, 0); list.push(g); }
    return G.paint(G.merge(list), (x, y) => 0.55 + 0.45 * Math.min(1, y / (h * 0.6)));
  },
  /* ก้อนหิน: ทรงหลายหน้าที่ถูกบีบดึงไม่สม่ำเสมอ */
  rock(seed) {
    const g = new THREE.IcosahedronGeometry(1, 1), P = g.attributes.position, N = g.attributes.normal;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 0.72 + 0.56 * h1(x + seed, y, z); P.setXYZ(i, x * k, Math.max(-0.35, y * k * 0.72), z * k); }
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i) * 1.3 + 0.2, z = P.getZ(i), l = Math.hypot(x, y, z) || 1; N.setXYZ(i, x / l, y / l, z / l); }
    return G.paint(g, (x, y) => 0.6 + 0.4 * Math.min(1, (y + 0.35) / 0.8));
  },
  /* ต้นสน: ชั้นกิ่งเป็นกรวยเปิดก้น ขอบล่างโปร่งเป็นซี่ตามเท็กซ์เจอร์ แต่ละจุดขยับไม่เท่ากันให้ไม่เป็นกรวยเป๊ะ */
  pine(seed, tiers) {
    const list = []; tiers = tiers || 6;
    for (let k = 0; k < tiers; k++) {
      const f = k / tiers, r = 2.7 * (1 - f * 0.86), hgt = 2.7 - f * 0.9, y0 = 3.0 + k * (9.2 / tiers);
      const g = new THREE.ConeGeometry(r, hgt, 9, 1, true), P = g.attributes.position;
      for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), j = 0.84 + 0.34 * h1(x + seed + k, 0.5, z); P.setXYZ(i, x * j, y - (y < 0 ? 0.5 * h1(z + k, seed, x) : 0), z * j); }
      g.rotateY(h1(seed, k, 3) * 6.283); g.translate(0, y0 + hgt / 2, 0);
      G.uvScale(g, k < 2 ? 2 : 1, 1, h1(k, seed, 9), 0);
      list.push(G.paint(g, (x, y) => (0.62 + 0.38 * (1 - f)) * (y > y0 + hgt * 0.8 ? 0.55 : 1)));
    }
    const top = new THREE.ConeGeometry(0.34, 1.5, 6); top.translate(0, 12.9, 0); G.uvScale(top, 1, 0.5, 0, 0.5); list.push(G.paint(top, () => 0.6));
    return G.merge(list);
  },
  trunk() { const g = new THREE.CylinderGeometry(0.13, 0.36, 12.4, 7, 3); g.translate(0, 6.2, 0); G.uvScale(g, 1, 3); return G.paint(g, (x, y) => 0.55 + 0.45 * Math.min(1, y / 3)); },
  /* แถบตามแนวเส้นทาง ใช้ทำทางดินและชายฝั่ง */
  strip(pts, width, y, vTile, closed) {
    const n = pts.length, pos = [], uv = [], idx = [], nor = []; let d = 0;
    const wAt = typeof width === 'function' ? width : () => width, yAt = typeof y === 'function' ? y : () => y;
    for (let i = 0; i < n; i++) {
      const a = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], p = pts[i];
      let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
      if (i > 0) d += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
      const w = wAt(i / (n - 1)) / 2;
      pos.push(p[0] - tz * w, yAt(p[0] - tz * w, p[1] + tx * w), p[1] + tx * w, p[0] + tz * w, yAt(p[0] + tz * w, p[1] - tx * w), p[1] - tx * w);
      uv.push(0, d / vTile, 1, d / vTile); nor.push(0, 1, 0, 0, 1, 0);
      if (i < n - 1) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    }
    if (closed) { const i = n - 1; idx.push(i * 2, 0, i * 2 + 1, i * 2 + 1, 0, 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
  },
  smooth(pts, n) { return new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], 0, p[1]))).getPoints(n).map(v => [v.x, v.z]); },
  /* ผ้าพาด: ลากหน้าตัด [y,z] ไปตามแกน x มีรอยย่นเล็กน้อย */
  drape(profile, width, nx, wave) {
    const pos = [], uv = [], idx = [], m = profile.length; let len = 0; const acc = [0];
    for (let j = 1; j < m; j++) { len += Math.hypot(profile[j][0] - profile[j - 1][0], profile[j][1] - profile[j - 1][1]); acc.push(len); }
    for (let i = 0; i <= nx; i++) for (let j = 0; j < m; j++) { const x = (i / nx - 0.5) * width, w = (wave || 0) * Math.sin(i * 2.1 + j * 0.9); pos.push(x, profile[j][0] + w * 0.5, profile[j][1] + w); uv.push(i / nx * width * 1.6, acc[j] * 1.6); }
    for (let i = 0; i < nx; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + m; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
};
CB.h1 = h1;
})();
