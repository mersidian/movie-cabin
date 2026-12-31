/* ชั้นเชื่อมผู้เล่น
   ข้อความวิ่งผ่านตัวกลาง MQTT สาธารณะ (ไม่ต้องสมัครอะไร) ทุกข้อความเข้ารหัสด้วยกุญแจที่ได้จากรหัสห้องในลิงก์
   ตัวกลางและคนที่ไม่มีลิงก์ห้องจึงอ่านชื่อ แชต หรือสิ่งที่ดูอยู่ไม่ได้ และปลอมข้อความเข้ามาไม่ได้
   เชื่อมกับตัวกลางทุกตัวในรายการพร้อมกัน แล้วส่งทุกข้อความไปทุกทาง ตัวไหนล่มหรือถูกบล็อก อีกตัวยังพาเพื่อนมาเจอกันได้ (ข้อความซ้ำถูกคัดทิ้งด้วยเลขลำดับ)
   มีสองส่วน: สถานะของผู้เล่นแต่ละคน (ตำแหน่งส่งถี่ ข้อมูลอื่นส่งเมื่อเปลี่ยน) กับเอกสารกลางของบ้านที่ตัวกลางเก็บฉบับล่าสุดไว้ให้คนมาทีหลัง */
(() => {
'use strict';
const CB = window.CB = window.CB || {};
const enc = new TextEncoder(), dec = new TextDecoder();
// ตัวที่สามใช้พอร์ต 443 เผื่อเครือข่ายที่บล็อกพอร์ตอื่น (เช่น Wi-Fi ที่ทำงานหรือโรงเรียน) ตัวไหนต่อไม่ติดก็ไม่เป็นไร ระบบใช้ตัวที่ต่อได้
const RELAYS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://mqtt.eclipseprojects.io:443/mqtt'];
const ABC = 'abcdefghijkmnpqrstuvwxyz23456789';
const rid = n => { const a = crypto.getRandomValues(new Uint8Array(n)); let s = ''; for (const x of a) s += ABC[x % 32]; return s; };
const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
const num = v => typeof v === 'number' && Number.isFinite(v);
const POSE_KEYS = { p: 1, s: 1 };

async function open(opt) {
  const room = String(opt.room), relays = opt.relays && opt.relays.length ? opt.relays : RELAYS, onStatus = opt.onStatus || (() => {});
  if (!window.Paho || !window.crypto || !crypto.subtle) throw new Error('unsupported');
  // กุญแจเข้ารหัสกับชื่อช่องบนตัวกลางได้มาจากรหัสห้อง ชื่อช่องเดาย้อนกลับเป็นรหัสห้องไม่ได้
  const km = await crypto.subtle.importKey('raw', enc.encode(room), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode('movie-cabin/room/v1'), iterations: 80000, hash: 'SHA-256' }, km, 384));
  const key = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const tid = hex(bits.slice(32, 48)), base = 'mvcabin1/' + tid, peer = rid(12);
  const seal = async (obj, aad) => {
    const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(aad) }, key, enc.encode(JSON.stringify(obj))));
    const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12); return out;
  };
  const unseal = async (bytes, aad) => {
    if (!bytes || bytes.length < 29) return null;
    try { return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12), additionalData: enc.encode(aad) }, key, bytes.slice(12)))); } catch (e) { return null; }
  };

  let closed = false, subAt = 0, byeBytes = null;
  let my = {}, q = 0, poseDirty = false, stateDirty = false, lastPose = 0, lastState = 0, helloAt = 0;
  const links = [], anyUp = () => links.some(l => l.up);
  const peers = new Map(), docs = new Map(), peerCbs = [];
  const snapshot = () => { const l = []; for (const p of peers.values()) if (p.pub) l.push(p.pub); return l; }; // คนที่ยังไม่ประกาศตัวไม่นับ
  const emit = (joined, left, updated) => { const ch = { peers: snapshot(), joined, left, updated }; for (const cb of peerCbs) { try { cb(ch); } catch (e) { if (window.console) console.error(e); } } };
  const relayNames = () => links.filter(l => l.up).map(l => l.host).join(' และ ');
  const status = () => { const up = anyUp(); try { onStatus({ up, relay: relayNames(), peers: snapshot().length, fails: up ? 0 : Math.min(...links.map(l => l.fails)), links: links.map(l => ({ host: l.host, up: l.up })) }); } catch (e) {} };
  const put = (l, suffix, bytes, retained) => { try { const m = new Paho.Message(bytes); m.destinationName = base + '/' + suffix; m.qos = 0; m.retained = !!retained; l.client.send(m); return true; } catch (e) { return false; } };
  // ส่งไปทุกตัวกลางที่ต่ออยู่ (หรือเฉพาะตัวที่ระบุ) เข้ารหัสครั้งเดียว
  async function send(suffix, obj, retained, only) {
    if (!anyUp()) throw new Error('offline');
    const bytes = await seal(obj, suffix); let sent = 0;
    for (const l of links) if (l.up && (!only || only === l) && put(l, suffix, bytes, retained)) sent++;
    if (!sent) throw new Error('offline');
  }
  const quiet = p => { p.catch(() => {}); };

  /* ---------- ผู้เล่น ---------- */
  function touch(id, l) {
    let p = peers.get(id), fresh = false;
    if (!p) { p = { id, pres: {}, qp: -1, qs: -1, last: 0, pub: null, seen: new Map(), dead: new Set() }; peers.set(id, p); fresh = true; }
    p.last = Date.now(); if (l) { p.seen.set(l, p.last); p.dead.delete(l); } return { p, fresh };
  }
  // ตัวกลางตัวหนึ่งแจ้งว่าคนนี้หลุด: ถ้าเพิ่งได้ยินเขาจากตัวกลางอื่นที่ยังไม่แจ้งหลุด แปลว่าเขายังอยู่ แค่ทางนั้นขาด
  function gone(id, l) {
    const p = peers.get(id); if (!p) return; p.dead.add(l); const now = Date.now();
    for (const [k, t] of p.seen) if (k.up && !p.dead.has(k) && now - t < 6000) return;
    drop(id);
  }
  const publish = (p, fresh) => { p.pub = Object.freeze({ peer: p.id, presence: Object.freeze(Object.assign({}, p.pres)), isMe: false, sameTab: false, kind: 'viewer', guest: false }); if (fresh) { emit([p.pub], [], []); status(); } else emit([], [], [p.pub]); };
  function drop(id) { const p = peers.get(id); if (!p) return; peers.delete(id); if (p.pub) emit([], [p.pub], []); status(); }
  function onPose(id, v, l) {
    if (!Array.isArray(v) || !num(v[0])) return; const { p, fresh } = touch(id, l); if (v[0] <= p.qp) return; p.qp = v[0];
    p.pres.p = [v[1], v[2], v[3]]; p.pres.s = v[4]; publish(p, fresh || !p.pub);
  }
  function onState(id, v, l) {
    if (!v || typeof v !== 'object' || !num(v.q)) return; const { p, fresh } = touch(id, l); if (v.q <= p.qs) return; p.qs = v.q;
    const pose = { p: p.pres.p, s: p.pres.s }; p.pres = {}; for (const k in v) if (k !== 'q' && !POSE_KEYS[k]) p.pres[k] = v[k];
    if (pose.p) { p.pres.p = pose.p; p.pres.s = pose.s; } publish(p, fresh || !p.pub);
  }
  function sendPose() { if (!my.p) return; lastPose = Date.now(); poseDirty = false; quiet(send('p/' + peer, [++q, my.p[0], my.p[1], my.p[2], num(my.s) ? my.s : -1], false)); }
  function sendState() { const o = { q: ++q }; let any = false; for (const k in my) if (!POSE_KEYS[k]) { o[k] = my[k]; any = true; } if (!any) return; lastState = Date.now(); stateDirty = false; quiet(send('s/' + peer, o, false)); }
  function presence(patch) {
    for (const k in patch) { if (patch[k] === null) delete my[k]; else my[k] = patch[k]; if (POSE_KEYS[k]) poseDirty = true; else stateDirty = true; }
    return Promise.resolve();
  }
  const pump = setInterval(() => { // ตำแหน่งส่งไม่เกินราว 7 ครั้งต่อวินาทีตอนเดิน หยุดนิ่งก็ส่งเป็นระยะให้รู้ว่ายังอยู่
    if (!anyUp()) return; const now = Date.now();
    if (helloAt && now >= helloAt) { helloAt = 0; sendState(); sendPose(); }
    if (stateDirty ? now - lastState > 150 : now - lastState > 6000) sendState();
    if (poseDirty ? now - lastPose >= 135 : now - lastPose > 2500) sendPose();
  }, 70);
  const sweep = setInterval(() => { const now = Date.now(); for (const p of [...peers.values()]) if (now - p.last > 9000) drop(p.id); }, 2000);

  /* ---------- เอกสารกลางของบ้าน: ฉบับที่ rev สูงกว่าชนะ และจำสำเนาไว้ในเครื่องเผื่อตัวกลางทำหาย ---------- */
  const lsKey = name => 'mc.doc.' + tid.slice(0, 12) + '.' + name;
  function docOf(name) {
    let d = docs.get(name);
    if (!d) {
      d = { name, value: undefined, rev: -1, cbs: [], net: false, timer: 0 };
      try { const v = JSON.parse(localStorage.getItem(lsKey(name)) || 'null'); if (v && typeof v === 'object' && num(v.rev)) { d.value = v; d.rev = v.rev; } } catch (e) {}
      docs.set(name, d);
    }
    return d;
  }
  const snapOf = (d, cache) => ({ exists: d.value !== undefined, data: () => (d.value === undefined ? undefined : JSON.parse(JSON.stringify(d.value))), metadata: { fromCache: cache } });
  const tell = (d, cache) => { for (const cb of d.cbs) { try { cb(snapOf(d, cache)); } catch (e) { if (window.console) console.error(e); } } };
  const keep = d => { try { localStorage.setItem(lsKey(d.name), JSON.stringify(d.value)); } catch (e) {} };
  function onDoc(name, v, l) {
    if (!v || typeof v !== 'object' || !num(v.rev)) return; const d = docOf(name);
    if (l) l.docRev.set(name, Math.max(l.docRev.get(name) || -1, v.rev));               // จำว่าตัวกลางตัวนี้ถือฉบับไหนอยู่
    if (v.rev > d.rev) { d.value = v; d.rev = v.rev; keep(d); d.net = true; tell(d, false); }
    else if (v.rev < d.rev) { if (!d.net) { d.net = true; tell(d, false); } heal(d); } // ตัวกลางถือฉบับเก่ากว่า ส่งฉบับใหม่กลับไปแทน
    else if (!d.net) { d.net = true; tell(d, false); }
  }
  function heal(d) { clearTimeout(d.timer); d.timer = setTimeout(() => { if (anyUp() && d.value !== undefined) quiet(send('d/' + d.name, d.value, true)); }, 400 + Math.random() * 1600); }
  // ตัวกลางส่งฉบับที่เก็บไว้มาทันทีหลังสมัครรับ ถ้าเงียบแปลว่าไม่มี: บอกผู้ใช้ว่าโหลดจบ แล้วเติมฉบับในเครื่องให้ตัวกลางที่ยังไม่มีหรือมีฉบับเก่ากว่า
  function settle(l) {
    for (const d of docs.values()) {
      if (!d.net) { d.net = true; tell(d, false); }
      if (d.value !== undefined && l.up && (l.docRev.get(d.name) || -1) < d.rev) setTimeout(() => { if (l.up && d.value !== undefined && (l.docRev.get(d.name) || -1) < d.rev) quiet(send('d/' + d.name, d.value, true, l)); }, 300 + Math.random() * 1500);
    }
  }
  function doc(name) {
    if (!/^[a-z]{1,16}$/.test(name)) throw new Error('bad doc name'); const d = docOf(name);
    return {
      onSnapshot(cb) {
        d.cbs.push(cb);
        setTimeout(() => { if (!d.cbs.includes(cb)) return; if (d.net) cb(snapOf(d, false)); else if (d.value !== undefined) cb(snapOf(d, true)); }, 0);
        if (subAt && !d.net) setTimeout(() => { if (!d.net && anyUp()) { d.net = true; tell(d, false); } }, Math.max(50, 1800 - (Date.now() - subAt)));
        return () => { const i = d.cbs.indexOf(cb); if (i >= 0) d.cbs.splice(i, 1); };
      },
      async set(value) {
        if (!value || typeof value !== 'object' || !num(value.rev)) throw new Error('doc needs rev');
        const v = JSON.parse(JSON.stringify(value)); if (v.rev <= d.rev && d.value !== undefined) v.rev = d.rev + 1;
        await send('d/' + name, v, true); if (v.rev > d.rev) { d.value = v; d.rev = v.rev; keep(d); }
      }
    };
  }

  /* ---------- การเชื่อมต่อ: หนึ่งสายต่อหนึ่งตัวกลาง ---------- */
  async function onMessage(m, l) {
    const t = m.destinationName; if (t.slice(0, base.length + 1) !== base + '/') return;
    const suffix = t.slice(base.length + 1), i = suffix.indexOf('/'); if (i < 1) return; const kind = suffix.slice(0, i), id = suffix.slice(i + 1);
    if (kind !== 'd' && id === peer) return;
    const v = await unseal(m.payloadBytes, suffix); if (v === null || closed) return;
    if (kind === 'p') onPose(id, v, l); else if (kind === 's') onState(id, v, l); else if (kind === 'd') onDoc(id, v, l);
    else if (kind === 'h') { touch(id, l); if (!helloAt) helloAt = Date.now() + 60 + Math.random() * 240; }
    else if (kind === 'x') gone(id, l);
  }
  function linkDown(l) { // สายหนึ่งขาด: คนที่ได้ยินผ่านสายนี้ทางเดียวจะหมดเวลาเองในไม่กี่วินาที
    l.up = false; l.docRev.clear(); status();
  }
  function dial(l) {
    if (closed) return; clearTimeout(l.retryT);
    // ข้อความลา เข้ารหัสเตรียมไว้ก่อน ใช้ทั้งตอนออกเอง และฝากตัวกลางส่งแทนเมื่อหน้านี้หลุดไปเฉย ๆ
    const will = new Paho.Message(byeBytes); will.destinationName = base + '/x/' + peer; will.qos = 0; will.retained = false;
    const old = l.client; if (old) { try { old.disconnect(); } catch (e) {} }       // ตัวเชื่อมรุ่นก่อนของสายนี้เลิกใช้แล้ว
    const c = l.client = new Paho.Client(l.host, l.port, l.path, 'mc-' + peer + '-' + rid(4));
    c.onMessageArrived = m => { if (l.client === c) onMessage(m, l).catch(() => {}); };
    c.onConnectionLost = () => { if (l.client === c) linkDown(l); };
    c.onConnected = () => {
      if (l.client !== c) { try { c.disconnect(); } catch (e) {} return; }
      const wasDown = !anyUp(); l.up = true; l.fails = 0; l.docRev.clear();
      if (wasDown) for (const d of docs.values()) d.net = false;           // กลับมาออนไลน์: รอฟังฉบับล่าสุดจากตัวกลางก่อนค่อยถือว่าโหลดจบ
      status();
      c.subscribe(base + '/#', { qos: 0, onSuccess: () => { if (!subAt || wasDown) subAt = Date.now(); if (byeBytes) put(l, 'h/' + peer, l.hello, false); helloAt = Date.now() + 30; setTimeout(() => { if (l.up) settle(l); }, 1800); status(); } });
    };
    const fail = () => { if (l.client !== c || closed) return; linkDown(l); l.fails++; status(); clearTimeout(l.retryT); l.retryT = setTimeout(() => dial(l), Math.min(30000, 4000 * l.fails)); };
    try { c.connect({ useSSL: l.ssl, timeout: 9, keepAliveInterval: 25, cleanSession: true, reconnect: true, mqttVersion: 4, willMessage: will, onFailure: fail }); }
    catch (e) { fail(); }
  }
  byeBytes = await seal({ bye: 1 }, 'x/' + peer);
  const helloBytes = await seal({ hi: 1 }, 'h/' + peer);
  for (const u of relays) {
    const m = /^(wss?):\/\/([^/:]+)(?::(\d+))?(\/.*)?$/.exec(u); if (!m) continue;
    links.push({ host: m[2], port: +(m[3] || (m[1] === 'wss' ? 443 : 80)), path: m[4] || '/mqtt', ssl: m[1] === 'wss', client: null, up: false, fails: 0, retryT: 0, docRev: new Map(), hello: helloBytes });
  }
  if (!links.length) throw new Error('no relay');
  const bye = () => { if (!byeBytes) return; for (const l of links) if (l.up) put(l, 'x/' + peer, byeBytes, false); };
  addEventListener('pagehide', bye);
  for (const l of links) dial(l);

  return {
    peer, room: tid.slice(0, 6), presence, doc,
    connected: anyUp, relay: relayNames, peers: snapshot,
    onPeers(cb) { peerCbs.push(cb); setTimeout(() => { const l = snapshot(); if (l.length) cb({ peers: l, joined: l, left: [], updated: [] }); }, 0); return () => { const i = peerCbs.indexOf(cb); if (i >= 0) peerCbs.splice(i, 1); }; },
    close() { closed = true; clearInterval(pump); clearInterval(sweep); removeEventListener('pagehide', bye); bye(); for (const l of links) { clearTimeout(l.retryT); try { l.client.disconnect(); } catch (e) {} l.up = false; } }
  };
}
CB.net = { open, code: () => rid(14), RELAYS };
})();
