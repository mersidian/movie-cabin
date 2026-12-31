/* ตัวเกม (เวอร์ชันเว็บ): การเดิน ที่นั่ง จอ YouTube ที่เล่นพร้อมกันทุกคน แชต อารมณ์ เกมเรียงสี่ แต่งบ้าน สมุดเยี่ยม และการเชื่อมกับเพื่อน */
(() => {
'use strict';
const CB = window.CB, $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), r2 = v => Math.round(v * 100) / 100, num = v => typeof v === 'number' && Number.isFinite(v);
const fmt = s => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, t = String(m).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); return h ? h + ':' + t : t; };
// นาฬิกากลาง: ทุกเครื่องนับเวลาหนังจากนาฬิกาของตัวเอง ถ้านาฬิกาเครื่องไหนเพี้ยนจากเวลาของเว็บเกินสองวินาทีจะชดเชยให้
let skew = 0; const tnow = () => Date.now() + skew;
function clockCheck() {
  const u = new URL(location.pathname + '?clock=' + Date.now().toString(36), location.href).href, t0 = performance.now();
  try { fetch(u, { method: 'HEAD', cache: 'no-store' }).then(r => {
    const d = Date.parse(r.headers.get('date') || ''), age = Math.max(0, +r.headers.get('age') || 0) * 1000; if (!d) return;
    // คำตอบมาถึงเมื่อกี่มิลลิวินาทีก่อน: ใช้บันทึกเวลาของเบราว์เซอร์ จึงไม่เพี้ยนแม้ตอนนั้นหน้านี้กำลังยุ่งสร้างฉากอยู่
    let ago = (performance.now() - t0) / 2, rtt = performance.now() - t0;
    try { const e = performance.getEntriesByName(u).pop(); if (e && e.responseStart > 0) { ago = performance.now() - e.responseStart; rtt = e.responseStart - (e.requestStart || e.fetchStart); } } catch (err) {}
    if (rtt > 3000) return;
    // หัวข้อ Date ละเอียดแค่ระดับวินาที จึงบวกครึ่งวินาที ถ้าคำตอบค้างอยู่ในแคชมาก่อน (Age) ลองทั้งสองแบบแล้วใช้ค่าที่ต่างจากนาฬิกาเครื่องน้อยกว่า
    const a = d + 500 - (Date.now() - ago), b = a + age, off = Math.abs(a) <= Math.abs(b) ? a : b;
    skew = Math.abs(off) > 2000 && Math.abs(off) < 3e10 ? Math.round(off) : 0;
  }).catch(() => {}); } catch (e) {}
}
clockCheck(); setTimeout(clockCheck, 15000);
{ let last = Date.now(); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - last > 300000) { last = Date.now(); clockCheck(); } }); } // กลับมาที่แท็บหลังหายไปนาน: เช็กนาฬิกาอีกรอบ
// รหัสห้องอยู่หลัง # ในลิงก์ (ไม่ถูกส่งไปที่เซิร์ฟเวอร์ไหน) คนที่เปิดลิงก์เดียวกันอยู่บ้านเดียวกัน ถ้าเปิดมาโดยไม่มีรหัสจะสร้างบ้านใหม่ให้
const QS = new URLSearchParams(location.search), DEV = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
/* ?nogl=1 คือโหมดตรวจระบบ: เกมทำงานครบทุกอย่างยกเว้นไม่วาดภาพ 3 มิติ และมีกรอบข้อความบอกสถานะการเชื่อมต่อกับตัวเล่น YouTube
   ใช้ตรวจบนเว็บจริงจากเครื่องที่เปิดภาพ 3 มิติไม่ได้ (เช่นเบราว์เซอร์อัตโนมัติ) ต่อด้วย &auto=ชื่อ,x,z,มุม เพื่อเข้าเกมและยืนตรงจุดที่กำหนดได้เลย */
const NOGL = QS.get('nogl') === '1', TEST = DEV || NOGL;
const roomIn = h => { const m = /[#&]r=([a-z0-9]{6,40})/i.exec(h); return m ? m[1].toLowerCase() : ''; };
const FROM_LINK = !!roomIn(location.hash);
const ROOM = (() => {
  let c = roomIn(location.hash); if (!c) { try { c = roomIn('#r=' + (localStorage.getItem('mc.room') || '')); } catch (e) {} }
  if (!c) c = CB.net.code();
  try { localStorage.setItem('mc.room', c); } catch (e) {}
  if (!FROM_LINK) { try { history.replaceState(null, '', location.pathname + location.search + '#r=' + c); } catch (e) { location.hash = 'r=' + c; } }
  return c;
})();
const NS = 'mc.' + ROOM.slice(0, 10) + '.'; // คีย์ของข้อมูลที่จำไว้ในเครื่อง แยกตามบ้าน
addEventListener('hashchange', () => { const c = roomIn(location.hash); if (c && c !== ROOM) location.reload(); });
// ลิงก์ YouTube: รับ youtu.be, watch?v=, shorts, live, embed และเวลาเริ่ม t= หรือ start=
function parseYT(s) {
  s = String(s).trim(); let id = '', t = 0;
  const m = s.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/|live\/|v\/))([A-Za-z0-9_-]{11})/);
  if (m) id = m[1];
  const tm = s.match(/[?&#](?:t|start)=(?:(\d+)h)?(?:(\d+)m)?(\d+)?s?/); if (tm) t = (+tm[1] || 0) * 3600 + (+tm[2] || 0) * 60 + (+tm[3] || 0);
  return id ? { id, t } : null;
}
const YT_NAME = 'คลิป YouTube';
/* true: ตัวเล่น YouTube ฉายบนจอในฉาก (ภาพเกมซ้อนอยู่ด้านบนโดยเจาะช่องตรงจอ)
   false: จอในฉากแสดงแค่การ์ดสถานะ ตัวเล่นจริงขึ้นมาเฉพาะตอนกดขยายจอ ไม่มีอะไรซ้อนทับตัวเล่นเลย (ตรงกับกติกาการฝังของ YouTube แบบเคร่งครัด) */
const YT_ON_SCREEN = !(DEV && QS.get('flat') === '1');
// ข้อความจากคนอื่นหรือจากที่วางมา: ตัดอักขระควบคุมกับอักขระล่องหน แล้วจำกัดความยาว ใช้แสดงเป็นตัวอักษรเท่านั้น
const cleanText = (s, n) => Array.from(String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, n).join('').trim();
const ago = t => { const d = Math.max(0, (Date.now() - t) / 1000); if (d < 90) return 'เมื่อครู่'; if (d < 3600) return Math.round(d / 60) + ' นาทีที่แล้ว'; if (d < 86400) return Math.round(d / 3600) + ' ชม.ที่แล้ว'; if (d < 172800) return 'เมื่อวาน'; return new Date(t).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' }); };
// เวลาแบบ 12:30 หรือ 1:05:00 คั่นด้วยจุดหรือเว้นวรรคก็ได้ ตัวเลขล้วนนับเป็นวินาที
function parseTime(s) { const p = String(s).trim().split(/[:.,\s]+/).map(x => (/^\d{1,6}$/.test(x) ? parseInt(x, 10) : NaN)); if (!p.length || p.length > 3 || p.some(x => !Number.isFinite(x))) return null; return p.reduce((a, x) => a * 60 + x, 0); }
const COLORS = ['#b5563a', '#c9a03e', '#5f7d57', '#4f7f96', '#7b6aa6', '#b0607a'];
const WALL_SW = ['#b98f5e', '#8a6040', '#8f8a82', '#cfc6b4'], RUG_SW = ['#8a3b2c', '#2c4a5e', '#55603a', '#6a2f3c'];
const EMO_N = 5;
const ITEM_NAMES = { plant: 'เฟิร์นกระถาง', lamp: 'โคมไฟ', chair: 'เก้าอี้นวม', table: 'โต๊ะป๊อปคอร์น', pine: 'ต้นสนประดับไฟ' };
const DEFAULT_DECOR = () => ({ items: { plant: [-5.3, -3.8, 0], lamp: [-5.35, 0.5, 0], chair: [3.9, -0.4, -2.2], table: [1.7, -0.45, 0], pine: [5.0, 0.9, 0] }, wall: 0, rug: 0, lights: true });
const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---------- ส่วนของหน้าจอที่ไม่ต้องรอฉาก ---------- */
let panel = null, onPanel = () => {};
let toastT = 0;
function toast(msg) { const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2800); }
function openPanel(id) { if (panel) $(panel).hidden = true; panel = id; $(id).hidden = false; onPanel(id); }
function closePanel() { if (panel) $(panel).hidden = true; panel = null; onPanel(null); }
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', closePanel));
document.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => openPanel(b.dataset.open)));
$('who').addEventListener('click', () => openPanel('pWho'));
function addChat(name, text, color) {
  const d = document.createElement('div'), b = document.createElement('b'); d.style.setProperty('--c', color);
  b.textContent = name + ' '; d.appendChild(b); d.appendChild(document.createTextNode(text));
  const log = $('log'); log.appendChild(d); while (log.children.length > 4) log.firstChild.remove();
  setTimeout(() => d.remove(), 14000);
}
const SVG = 'http://www.w3.org/2000/svg';
function flyIcon(i, name) {
  const d = document.createElement('div'), s = document.createElementNS(SVG, 'svg'), u = document.createElementNS(SVG, 'use'), n = document.createElement('small');
  d.className = 'fly'; s.setAttribute('class', 'ic'); u.setAttribute('href', '#i' + i); s.appendChild(u); n.textContent = name; d.appendChild(s); d.appendChild(n);
  d.style.left = (16 + Math.random() * 58) + '%'; document.body.appendChild(d); setTimeout(() => d.remove(), 2600);
}
function swatchRow(el, colors, cur, pick, label) {
  el.textContent = '';
  colors.forEach((c, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'sw'; b.style.background = c; b.setAttribute('aria-pressed', String(i === cur)); b.setAttribute('aria-label', label + ' ' + (i + 1)); b.addEventListener('click', () => pick(i)); el.appendChild(b); });
}
const me = { name: '', color: COLORS[0], joined: false, x: (Math.random() - 0.5) * 0.6, z: 21, yaw: 0, pitch: 0.03, seat: -1, gy: 0 };
function drawSwatches() { swatchRow($('swatches'), COLORS, COLORS.indexOf(me.color), i => { me.color = COLORS[i]; drawSwatches(); }, 'สีเสื้อ'); }
{ let saved = {}; try { saved = JSON.parse(localStorage.getItem('mc.me') || '{}') || {}; } catch (e) {}
  if (typeof saved.n === 'string') $('nick').value = saved.n.slice(0, 16); me.color = COLORS.includes(saved.c) ? saved.c : COLORS[Math.floor(Math.random() * COLORS.length)]; drawSwatches(); }
$('roomNote').textContent = FROM_LINK ? 'คุณกำลังเข้าบ้านจากลิงก์ที่ได้รับ เข้าไปแล้วจะเจอทุกคนที่ใช้ลิงก์เดียวกัน' : 'นี่คือบ้านของคุณ เข้าไปแล้วกดชวนเพื่อนเพื่อคัดลอกลิงก์ของบ้านส่งให้เพื่อน';

function init() {
  let renderer, W;
  try { renderer = NOGL ? { setPixelRatio() {}, setSize() {}, render() {}, shadowMap: {} } : new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, alpha: true, powerPreference: 'high-performance' }); renderer.setPixelRatio(1); W = CB.buildWorld(renderer, $('vid')); }
  catch (e) { $('glErr').hidden = false; $('enterBtn').textContent = 'เปิดฉากไม่ได้'; if (window.console) console.error(e); return; }
  const video = $('vid'), wrap = $('view'), { scene, camera, SCREEN, OUT, SEATS, OBST } = W;
  let zoom = false, room = null, db = null;
  let decor = DEFAULT_DECOR(), decorLoaded = false, decorSel = null, decorRev = 0;
  let movie = { k: 'demo', name: 'สัญญาณทดสอบ', dur: 600, p: false, pos: 0, at: Date.now(), rev: 0, src: '', by: '', sel: 0 };
  let game = { b: '.'.repeat(42), t: 'r', w: '', rev: 0 };
  let localFile = null, useVideo = false;
  onPanel = id => { if (id !== 'pDecor') decorSel = null; if (id === 'pWho') drawRoster(); if (id === 'pDecor') drawDecorUI(); if (id === 'pTube') { drawFeed(); drawTube(); } if (id === 'pBook') drawBook(); };

  function applyDecor(d) {
    const base = DEFAULT_DECOR(); if (!d || typeof d !== 'object') d = {};
    const src = d.items && typeof d.items === 'object' ? d.items : {};
    for (const id in base.items) { const v = src[id]; if (Array.isArray(v) && num(v[0]) && num(v[1]) && num(v[2]) && W.inWorld(v[0], v[1])) base.items[id] = [v[0], v[1], v[2]]; }
    if (Number.isInteger(d.wall) && WALL_SW[d.wall]) base.wall = d.wall;
    if (Number.isInteger(d.rug) && RUG_SW[d.rug]) base.rug = d.rug;
    if (typeof d.lights === 'boolean') base.lights = d.lights;
    decor = base;
    for (const id in decor.items) { const v = decor.items[id]; W.place(id, v[0], v[1], v[2]); }
    W.setWall(decor.wall); W.setRug(decor.rug); W.strings.visible = decor.lights; W.bake();
    if (panel === 'pDecor') drawDecorUI();
  }
  applyDecor(decor);

  /* ---------- เพื่อนในเกม ---------- */
  const avRoot = new THREE.Group(); scene.add(avRoot);
  const avatars = new Map();
  function makeAvatar(a, id) {
    a.person = CB.makePerson(id, a.color); avRoot.add(a.person.g);
    a.tag = document.createElement('div'); a.tag.className = 'tag'; a.tag.hidden = true; a.tag.style.setProperty('--c', a.color);
    a.tagSay = document.createElement('i'); a.tagSay.hidden = true; a.tagName = document.createElement('b'); a.tagName.textContent = a.name;
    a.tag.appendChild(a.tagSay); a.tag.appendChild(a.tagName); $('tags').appendChild(a.tag);
  }
  function dropAvatar(id) { const a = avatars.get(id); if (!a) return; avRoot.remove(a.person.g); a.person.dispose(); a.tag.remove(); avatars.delete(id); }
  function seatTaken(i) { for (const a of avatars.values()) if (a.seat === i) return true; return false; }
  function upsertPeer(p) {
    if (p.kind === 'agent') return;
    const pr = p.presence || {};
    if (!p.sameTab) readShared(pr);
    if (p.sameTab) return;
    const joined = typeof pr.n === 'string' && pr.n.trim() && Array.isArray(pr.p);
    let a = avatars.get(p.peer);
    if (!joined) { if (a) dropAvatar(p.peer); return; }
    const name = pr.n.trim().slice(0, 16), color = /^#[0-9a-f]{6}$/i.test(pr.c) ? pr.c : COLORS[3];
    const seat = Number.isInteger(pr.s) && SEATS[pr.s] ? pr.s : -1;
    const x = num(pr.p[0]) ? clamp(pr.p[0], -40, 40) : 0, z = num(pr.p[1]) ? clamp(pr.p[1], -40, 44) : 20, yaw = num(pr.p[2]) ? pr.p[2] : 0;
    const sayT = pr.say && num(pr.say.t) ? pr.say.t : 0, emT = pr.em && num(pr.em.t) ? pr.em.t : 0, pcT = num(pr.pc) ? pr.pc : 0;
    if (!a) { a = { name, color, tx: x, tz: z, tyaw: yaw, seat, sayT, emT, pcT, bubbleUntil: 0 }; makeAvatar(a, p.peer); avatars.set(p.peer, a); a.person.g.position.set(x, W.groundH(x, z), z); a.person.g.rotation.y = yaw; return; }
    if (a.name !== name || a.color !== color) { a.name = name; a.color = color; a.person.setColor(color); a.tagName.textContent = name; a.tag.style.setProperty('--c', color); }
    a.tx = x; a.tz = z; a.tyaw = yaw; a.seat = seat;
    if (sayT !== a.sayT) { a.sayT = sayT; const text = typeof pr.say.x === 'string' ? pr.say.x.slice(0, 120) : ''; if (text) { addChat(name, text, color); a.tagSay.textContent = text; a.tagSay.hidden = false; a.bubbleUntil = performance.now() + 6000; } }
    if (emT !== a.emT) { a.emT = emT; const e = pr.em.e; if (Number.isInteger(e) && e >= 0 && e < EMO_N) flyIcon(e, name); }
    if (pcT !== a.pcT) { a.pcT = pcT; const g = a.person.g.position; throwPopcorn(g.x, g.y + 1.35, g.z); }
  }

  /* ---------- ป๊อปคอร์น ---------- */
  const kernels = [], kG = new THREE.SphereGeometry(0.04, 6, 5), kM = new THREE.MeshBasicMaterial({ color: 0xf3e9c4 });
  function throwPopcorn(x, y, z) {
    const indoor = W.inHouse(x, z), S = indoor ? SCREEN : OUT;
    for (let i = 0; i < 7; i++) {
      const m = new THREE.Mesh(kG, kM); m.position.set(x, y, z); scene.add(m);
      const j = (Math.random() - 0.5) * S.w * 0.6, v = new THREE.Vector3((indoor ? S.x + j : S.x) - x, S.y + 0.3 - y, (indoor ? S.z : S.z + j) - z), dist = v.length();
      v.normalize().multiplyScalar(Math.min(11, 5 + dist * 0.5) + Math.random() * 1.5); v.y += 2 + dist * 0.12 + Math.random();
      kernels.push({ m, v, life: 0, indoor });
    }
  }

  /* ---------- หนัง: สถานะเดียวที่ทุกคนถือร่วมกัน ---------- */
  const YT_MAX = 86400, isId = v => typeof v === 'string' && /^[A-Za-z0-9_-]{11}$/.test(v);
  function moviePos() {
    let t = movie.p ? movie.pos + (tnow() - movie.at) / 1000 : movie.pos;
    if (movie.k === 'yt') t = Math.min(t, YT_MAX);          // นาฬิกาของ YouTube ไม่ผูกกับความยาวคลิป ความยาวที่ตัวเล่นบอกเป็นแค่ข้อมูลประกอบ (ตอนมีโฆษณาอาจผิด)
    else if (movie.dur > 0) t = movie.k === 'demo' ? t % movie.dur : Math.min(t, movie.dur);
    return Math.max(0, t);
  }
  function cleanMovie(m) {
    if (!m || typeof m !== 'object' || !['demo', 'file', 'yt'].includes(m.k)) return null;
    if (![m.rev, m.pos, m.at, m.dur].every(num)) return null;
    const src = typeof m.src === 'string' ? m.src : '', yt = m.k === 'yt';
    if (yt && !isId(src)) return null;
    // ชื่อคลิปกับชื่อคนเปิดเป็นข้อความจากคนอื่น ใช้แสดงเป็นตัวอักษรเท่านั้น
    return { k: m.k, name: m.k === 'demo' ? 'สัญญาณทดสอบ' : yt ? cleanText(m.name, 80) || YT_NAME : cleanText(m.name, 60), dur: clamp(m.dur, 0, 86400), p: !!m.p, pos: yt ? clamp(m.pos, 0, YT_MAX) : Math.max(0, m.pos), at: m.at, rev: m.rev, src: yt ? src : '', by: yt ? cleanText(m.by, 16) : '', sel: yt && num(m.sel) ? m.sel : 0 };
  }
  // เปลี่ยนเฉพาะชื่อหรือความยาวคลิปไม่นับว่าเป็นการสั่งเล่น หยุด หรือเลื่อน
  const timing = (a, b) => a.k !== b.k || a.src !== b.src || a.p !== b.p || a.pos !== b.pos || a.at !== b.at;
  function setMovie(patch) {
    const was = movie; movie = Object.assign({}, movie, patch, { rev: Math.max(Date.now(), movie.rev + 1) }); if (movie.k !== 'yt') { movie.by = ''; movie.sel = 0; }
    applyMovie(timing(was, movie)); pub({ mv: movie }); keepMovie(true); noteClip(true);
  }
  // รับสถานะหนังที่ใหม่กว่า live คือมาจากคนที่อยู่ในบ้านตอนนี้ ส่วนที่เก็บไว้ (ในเครื่องหรือในข้อมูลกลางของบ้าน) ใช้เฉพาะที่ยังไม่เก่าเกินไป
  const MV_FRESH = 6 * 3600000;
  function adoptMovie(raw, live) {
    if (!raw || typeof raw !== 'object' || !num(raw.rev) || raw.rev <= movie.rev) return false;
    const v = cleanMovie(raw); if (!v || (!live && Math.abs(Date.now() - v.rev) > MV_FRESH)) return false;
    const newClip = v.k === 'yt' && (movie.k !== 'yt' || movie.src !== v.src);
    const was = movie; movie = v; applyMovie(timing(was, movie)); pub({ mv: movie }); keepMovie(false); noteClip(false);
    if (me.joined && newClip) toast((v.by ? v.by + ' เปิดคลิป YouTube' : 'มีคลิป YouTube ใหม่') + (v.p ? '' : ' รอกดเล่นจากรีโมต'));
    return true;
  }
  /* จำสถานะหนังล่าสุดไว้สองที่ ในเครื่องนี้ เผื่อหน้าโหลดใหม่ และในข้อมูลกลางของบ้าน เผื่อเพื่อนที่เข้ามาตอนไม่มีใครอยู่
     คนที่กดเองบันทึกทันที คนที่รับต่อมารอสักครู่ ถ้ามีคนบันทึกไปแล้วก็ไม่เขียนซ้ำ */
  let mvSaved = 0, mvLoaded = false, mvBusy = false, mvTimer = 0, mvHold = 0;
  const canSave = true, markSaver = () => {}; // เวอร์ชันเว็บทุกคนในบ้านบันทึกได้เท่ากัน
  function keepMovie(mine) {
    try { localStorage.setItem(NS + 'mv', JSON.stringify(movie)); } catch (e) {}
    if (mine) saveMovieDb(400); else if (mvLoaded) saveMovieDb(1500 + Math.random() * 2500);
  }
  function saveMovieDb(wait) {
    if (!db) return; clearTimeout(mvTimer);
    mvTimer = setTimeout(async () => {
      if (!db || movie.rev <= mvSaved || Date.now() < mvHold) return;
      if (mvBusy) { saveMovieDb(600); return; }
      mvBusy = true; const m = movie;
      try { await db.doc('house/movie').set({ k: m.k, name: m.name, dur: m.dur, p: m.p, pos: m.pos, at: m.at, rev: m.rev, src: m.src, by: m.by || '', sel: m.sel || 0 }); mvSaved = Math.max(mvSaved, m.rev); }
      catch (e) { mvHold = Date.now() + 20000; }
      mvBusy = false; if (movie.rev > mvSaved && Date.now() >= mvHold) saveMovieDb(600);
    }, wait);
  }
  function restoreMovie() { try { adoptMovie(JSON.parse(localStorage.getItem(NS + 'mv') || 'null'), false); } catch (e) {} }

  /* ---------- คลิปล่าสุดของบ้าน: คลิป YouTube ที่เคยเปิดในบ้านนี้ ----------
     ทุกเครื่องจำรายการของตัวเองไว้ (feedMine) รายการกลางอยู่ในข้อมูลของบ้าน (feed) ชื่อคลิปได้จากตัวเล่น YouTube หรือที่คนพิมพ์เอง */
  const FEED_MAX = 30;
  let feedMine = [], feedHouse = [], feedGone = {}, feedRev = 0, feedLoaded = false, feedOps = [], feedBusy = false, feedTimer = 0, notedKey = '';
  const feedHide = new Set();
  function cleanFeed(list) {
    const out = [], seen = new Set();
    if (Array.isArray(list)) for (const x of list) { if (out.length >= FEED_MAX) break; if (!x || typeof x !== 'object' || !isId(x.i) || !num(x.a) || seen.has(x.i)) continue; seen.add(x.i); out.push({ i: x.i, t: cleanText(x.t, 80), n: cleanText(x.n, 16), a: x.a }); }
    return out;
  }
  function cleanGone(g) { const out = {}; if (g && typeof g === 'object') Object.keys(g).slice(0, 60).forEach(k => { if (isId(k) && num(g[k])) out[k] = g[k]; }); return out; }
  try { feedMine = cleanFeed(JSON.parse(localStorage.getItem(NS + 'feed') || '[]')); const h = JSON.parse(localStorage.getItem(NS + 'hide') || '[]'); if (Array.isArray(h)) h.slice(-200).forEach(i => { if (isId(i)) feedHide.add(i); }); } catch (e) {}
  function saveFeedMine() { try { localStorage.setItem(NS + 'feed', JSON.stringify(feedMine)); localStorage.setItem(NS + 'hide', JSON.stringify([...feedHide].slice(-200))); } catch (e) {} }
  // ใส่หรืออัปเดตคลิปในรายการ คืน true เมื่อมีอะไรเปลี่ยน
  function putClip(list, e) {
    const o = list.find(x => x.i === e.i);
    if (!o) { list.push({ i: e.i, t: e.t, n: e.n, a: e.a }); list.sort((p, q) => q.a - p.a); if (list.length > FEED_MAX) list.length = FEED_MAX; return true; }
    let ch = false;
    if (e.t && e.t !== o.t && (e.a >= o.a || !o.t)) { o.t = e.t; ch = true; }
    if (e.a > o.a) { o.a = e.a; if (e.n) o.n = e.n; list.sort((p, q) => q.a - p.a); ch = true; }
    return ch;
  }
  // เรียกทุกครั้งที่สถานะหนังเปลี่ยน จะจดก็ต่อเมื่อเป็นการเลือกคลิปครั้งใหม่หรือเพิ่งรู้ชื่อคลิป การกดเล่น หยุด หรือเลื่อนเวลาไม่นับ
  function noteClip(mine) {
    if (movie.k !== 'yt') { if (panel === 'pTube') drawFeed(); return; }
    const e = { i: movie.src, t: movie.name === YT_NAME ? '' : movie.name, n: movie.by || '', a: movie.sel || movie.rev }, key = e.i + '|' + e.a + '|' + e.t;
    if (key === notedKey) return; notedKey = key;
    if (!(feedGone[e.i] >= e.a)) {
      feedHide.delete(e.i); if (putClip(feedMine, e)) saveFeedMine();
      if (db) { feedOps = feedOps.filter(o => !(o.add && o.add.i === e.i)); feedOps.push({ add: e }); saveFeed(mine ? 900 : 1800 + Math.random() * 2500); }
    }
    drawFeed();
  }
  function saveFeed(wait) { clearTimeout(feedTimer); feedTimer = setTimeout(flushFeed, wait); }
  async function flushFeed() {
    // ยังอ่านรายการที่เก็บไว้ไม่จบก็ยังไม่เขียน จะได้ไม่ทับของเดิม พออ่านจบตัวอ่านจะเรียกซ้ำเอง
    if (feedOps.length > 40) feedOps = feedOps.slice(-40);
    if (!db || !feedOps.length || !feedLoaded || Date.now() < mvHold) return;
    if (feedBusy) { saveFeed(700); return; }
    const items = feedHouse.map(x => ({ i: x.i, t: x.t, n: x.n, a: x.a })), gone = Object.assign({}, feedGone), ops = feedOps; feedOps = []; let ch = false;
    for (const o of ops) {
      if (o.add) { if (!(gone[o.add.i] >= o.add.a)) ch = putClip(items, o.add) || ch; }
      else if (isId(o.del)) { const k = items.findIndex(x => x.i === o.del); if (k >= 0) { items.splice(k, 1); ch = true; } if (!(gone[o.del] >= o.at)) { gone[o.del] = o.at; ch = true; } }
    }
    if (!ch) return;
    const g2 = {}; Object.keys(gone).sort((p, q) => gone[q] - gone[p]).slice(0, 40).forEach(k => { g2[k] = gone[k]; });
    feedBusy = true; const rev = Math.max(Date.now(), feedRev + 1);
    try { await db.doc('house/feed').set({ items, gone: g2, rev }); if (rev > feedRev) { feedRev = rev; feedHouse = items; feedGone = g2; drawFeed(); } }
    catch (e) { mvHold = Date.now() + 20000; feedOps = ops.concat(feedOps); }
    feedBusy = false; if (feedOps.length && Date.now() >= mvHold) saveFeed(700);
  }
  function feedView() {
    const map = new Map();
    for (const x of feedHouse) map.set(x.i, { i: x.i, t: x.t, n: x.n, a: x.a, house: true });
    for (const x of feedMine) {
      if (feedGone[x.i] >= x.a) continue; const o = map.get(x.i);
      if (!o) map.set(x.i, { i: x.i, t: x.t, n: x.n, a: x.a, house: false }); else { if (x.a > o.a) { o.a = x.a; if (x.n) o.n = x.n; } if (!o.t && x.t) o.t = x.t; }
    }
    return [...map.values()].filter(x => !feedHide.has(x.i)).sort((p, q) => q.a - p.a).slice(0, FEED_MAX);
  }
  function removeClip(c) {
    feedMine = feedMine.filter(x => x.i !== c.i); feedHide.add(c.i); saveFeedMine();
    if (db && c.house) { feedOps = feedOps.filter(o => !(o.add && o.add.i === c.i)); feedOps.push({ del: c.i, at: Date.now() }); saveFeed(400); toast('ลบออกจากรายการของบ้านแล้ว'); }
    else toast('ซ่อนจากเครื่องนี้แล้ว');
    drawFeed();
  }
  // แถวคลิปหนึ่งแถว: รูปปก ชื่อ รายละเอียด และปุ่ม ข้อความทั้งหมดใส่แบบตัวอักษรล้วน
  function clipRow(c, meta, now, extra) {
    const el = document.createElement('article'), th = document.createElement('img'), b = document.createElement('b'), sm = document.createElement('small'), row = document.createElement('div'), go = document.createElement('button');
    el.className = 'clip' + (now ? ' now' : ''); th.alt = ''; th.loading = 'lazy'; th.decoding = 'async'; th.referrerPolicy = 'no-referrer'; th.src = 'https://i.ytimg.com/vi/' + c.i + '/mqdefault.jpg';
    b.textContent = c.t || 'คลิปยังไม่รู้ชื่อ'; sm.textContent = meta;
    go.type = 'button'; go.className = 'btn go'; go.textContent = now ? 'กำลังฉาย' : 'ดูด้วยกัน'; go.disabled = now; go.addEventListener('click', () => { chooseClip(c.i, c.t, 0); openPanel('pRemote'); });
    row.className = 'row'; row.appendChild(go); if (extra) extra(row); el.appendChild(th); el.appendChild(b); el.appendChild(sm); el.appendChild(row); return el;
  }
  function drawFeed() {
    if (panel !== 'pTube') return; const box = $('feed'), list = feedView(); box.textContent = '';
    if (!list.length) { const p = document.createElement('p'); p.className = 'note'; p.textContent = 'ยังไม่มีคลิป คลิป YouTube ที่เปิดในบ้านนี้จะมาอยู่ตรงนี้ กดดูซ้ำด้วยกันได้'; box.appendChild(p); return; }
    for (const c of list) {
      const now = movie.k === 'yt' && movie.src === c.i;
      box.appendChild(clipRow(c, (now ? 'กำลังฉาย · ' : '') + (c.n ? 'เปิดโดย ' + c.n + ' · ' : '') + ago(c.a), now, row => {
        const rm = document.createElement('button'); rm.type = 'button'; rm.className = 'btn'; rm.textContent = c.house ? 'ลบ' : 'ซ่อน'; rm.setAttribute('aria-label', (c.house ? 'ลบออกจากรายการของบ้าน ' : 'ซ่อนจากเครื่องนี้ ') + (c.t || c.i)); rm.addEventListener('click', () => removeClip(c)); row.appendChild(rm);
      }));
    }
  }
  let mySel = 0;
  function chooseClip(id, title, t) {
    mySel = Date.now();
    setMovie({ k: 'yt', src: id, name: cleanText(title, 80) || YT_NAME, by: cleanText(me.name, 16), sel: mySel, dur: 0, pos: Math.min(t || 0, YT_MAX), p: false, at: tnow() });
    $('mvNote').textContent = 'ตั้งคลิปแล้ว กดเล่นเมื่อทุกคนพร้อม คลิปจะขึ้นจอของทุกคนพร้อมกัน';
  }
  function applyMovie(changed) {
    let want = '';
    if (movie.k === 'file' && localFile && localFile.name === movie.name) want = localFile.url;
    if (want) { if (video.dataset.src !== want) { video.dataset.src = want; video.src = want; video.load(); } useVideo = true; }
    else { if (video.dataset.src) { video.pause(); video.removeAttribute('src'); video.dataset.src = ''; video.load(); } useVideo = false; $('unmute').hidden = true; }
    const map = useVideo ? W.videoTex : W.canvasTex; for (const m of [W.screenMat, W.screenMatOut]) if (m.map !== map) { m.map = map; m.needsUpdate = true; }
    if (movie.k === 'yt' && zoom) setZoom(false);
    syncVideo(); syncYt(!!changed); drawRemote();
  }
  function tryPlay() { const p = video.play(); if (p && p.catch) p.catch(() => { video.muted = true; $('unmute').hidden = false; const q = video.play(); if (q && q.catch) q.catch(() => {}); }); }
  function syncVideo() {
    if (!useVideo) return;
    const t = moviePos(), end = movie.dur > 0 ? movie.dur : 1e9;
    if (video.readyState >= 1 && Math.abs(video.currentTime - t) > 0.8) { try { video.currentTime = t; } catch (e) {} }
    if (movie.p && t < end - 0.05) { if (video.paused) tryPlay(); } else if (!video.paused) video.pause();
  }
  video.addEventListener('loadedmetadata', syncVideo);
  video.addEventListener('error', () => { if (useVideo) $('mvNote').textContent = 'เครื่องนี้เล่นไฟล์นี้ไม่ได้ ลองไฟล์ MP4 แบบ H.264'; });
  setInterval(syncVideo, 1000);
  $('unmute').addEventListener('click', () => { video.muted = false; $('unmute').hidden = true; if (movie.p) tryPlay(); });

  /* ---------- ตัวเล่น YouTube บนจอในเกม ----------
     ทุกเครื่องมีตัวเล่นของตัวเอง แล้วคอยปรับให้ตรงกับสถานะกลาง (คลิปไหน เล่นหรือหยุด ถึงวินาทีที่เท่าไร)
     รีโมตในเกมคือตัวสั่งของทั้งบ้าน ปุ่มบนตัวเล่น YouTube มีผลเฉพาะเครื่องนั้น: ถ้าใครหยุดเองจะมีปุ่มให้กลับมาดูต่อพร้อมเพื่อน
     เบราว์เซอร์บางตัวไม่ยอมให้คลิปเริ่มเล่นมีเสียงเองจนกว่าคนจะแตะที่ตัวเล่น จึงมีขั้นสำรอง: ลองเล่นแบบปิดเสียง แล้วค่อยขอให้แตะ */
  const YT = CB.yt, ytLayer = $('ytLayer'), ytBox = $('ytBox');
  // Safari และทุกเบราว์เซอร์บน iPhone กับ iPad ไม่ส่งต่อการแตะจากหน้าเกมไปให้ตัวเล่น จึงเริ่มเองได้เฉพาะแบบปิดเสียง
  const WEBKIT = (DEV && QS.get('webkit') === '1') || (/AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Edg\/|OPR\/|SamsungBrowser|Android/.test(navigator.userAgent));
  let ytErr = 0, ytErrFor = '', ytErrAt = 0, ytAsk = '', ytMake = 0, ytTries = 0, ytAskAt = 0, ytCueT = -1, ytStart = 0, ytNeedTap = false, ytMutedByRule = false, ytLocalPause = false, ytFront = false;
  let ytLead = 0.3, ytLoadLead = 0.8, ytPend = 0, ytPendAt = 0; // ระยะเผื่อเวลาที่ตัวเล่นใช้ตอนเลื่อนหรือโหลด ปรับตามที่วัดได้จริง
  let ytHold = false, ytSeenFrac = 0, ytLiveJump = false, ytBlockedN = 0;                  // ytHold: บ้านกำลังฉายแต่เครื่องนี้ยังไม่เริ่ม เพราะยังไม่ได้มองจอ
  let ytLastSeek = 0, ytSeekTries = 0, ytLastPd = 0, ytVol = -1, ytMetaAt = 0, ytShown = '', ytIsLive = false, ytEndT = 0, ytNagAt = 0, insideNow = true;
  const ytOn = () => movie.k === 'yt' && !ytErr && YT.ready() && YT.id() === movie.src;
  const ytErrText = c => (c === 101 || c === 150 ? 'คลิปนี้เล่นในเกมไม่ได้ เจ้าของอาจไม่เปิดให้เล่นนอก YouTube หรือ YouTube ไม่ยอมให้เครื่องนี้เล่น' : c === 100 ? 'ไม่พบคลิปนี้ อาจถูกลบหรือเป็นคลิปส่วนตัว' : c === 2 ? 'ลิงก์คลิปไม่ถูกต้อง' : c === 5 ? 'เครื่องนี้เล่นคลิปนี้ในเกมไม่ได้' : c === 153 ? 'YouTube ไม่รับการเล่นจากหน้านี้ ลองเปิดเกมจากที่อยู่เว็บจริง ไม่ใช่จากไฟล์ในเครื่อง' : c === -1 ? 'โหลดตัวเล่น YouTube ไม่ได้ ลองเช็กอินเทอร์เน็ตหรือปิดตัวบล็อกโฆษณา แล้วกดเล่นอีกครั้ง' : 'ตัวเล่น YouTube แจ้งข้อผิดพลาด ' + c);
  function ytFail(c) { ytErr = c || -2; ytErrFor = movie.src; ytErrAt = performance.now(); ytFront = false; if (me.joined && movie.k === 'yt') toast(ytErrText(ytErr)); drawRemote(); }
  function setFront(v) { v = !!v && ytOn(); if (ytFront === v) return; ytFront = v; if (v) closePanel(); drawRemote(); }
  function syncYt(changed) {
    const now = performance.now();
    if (movie.k !== 'yt') { if (ytAsk) { ytAsk = ''; YT.stop(); } ytErr = 0; ytNeedTap = ytLocalPause = ytIsLive = ytHold = false; ytFront = false; return; }
    if (!me.joined) return;                                  // โหลดตัวเล่นหลังกดเริ่มเกม เบราว์เซอร์จึงยอมให้เล่นมีเสียงได้ง่ายขึ้น
    if (ytErr && ytErrFor === movie.src) { if (ytErr === -1 && changed && movie.p && now - ytErrAt > 4000) { ytErr = 0; ytAsk = ''; ytMake = 0; } else return; } // โหลดตัวเล่นไม่ได้: กดเล่นอีกครั้งคือลองใหม่
    if (!YT.ready()) { // ยังไม่มีตัวเล่น: สร้างก่อน (โหลดสคริปต์ของ YouTube) พอพร้อมจะกลับมาที่นี่อีกครั้ง
      if (!ytMake || (ytErr && now - ytErrAt > 4000)) { ytMake = now; ytErr = 0; YT.ensure($('ytHost')); } else if (now - ytMake > 25000 && !ytErr) ytFail(-1);
      return;
    }
    // YouTube กำหนดว่าห้ามเริ่มเล่นเองจนกว่าจะเห็นตัวเล่นเกินครึ่ง จึงเริ่มเฉพาะตอนที่จอในเกมอยู่ในสายตาหรือขยายจออยู่ เริ่มแล้วหันไปทางอื่นได้ เสียงเล่นต่อ
    const t = moviePos(), seen = !document.hidden && ytSeenFrac > 0.5;
    if (ytAsk !== movie.src) { // คลิปใหม่: โหลดเข้าตัวเล่น ถ้าบ้านกำลังเล่นอยู่และมองจออยู่ ก็เริ่มที่เวลาปัจจุบัน บวกระยะเผื่อที่ตัวเล่นใช้โหลด
      const go = movie.p && seen;
      ytAsk = movie.src; ytErr = 0; ytTries = go ? 1 : 0; ytNeedTap = ytLocalPause = ytIsLive = false; ytHold = movie.p && !seen; ytLiveJump = false; ytSeekTries = 0; ytMetaAt = 0; ytCueT = ytStart = t; ytAskAt = now;
      ytPend = go ? 2 : 0; ytPendAt = now;
      YT.load(movie.src, go ? t + ytLoadLead : t, go); return;
    }
    if (YT.id() !== movie.src) return;
    const s = YT.state(), pd = YT.duration(), ended = s === 0 && ((pd > 0 && t >= pd - 2) || (movie.dur > 0 && t >= movie.dur - 2));
    if (!ytIsLive && s !== -1 && YT.meta().live) { ytIsLive = true; ytLiveJump = ytStart > 5; }
    if (ytLiveJump && s === 1) { ytLiveJump = false; YT.seek(Math.max(pd, ytStart) + 3600); } // ถ่ายทอดสด: ถ้าเข้ามากลางทางให้กระโดดไปที่ภาพล่าสุดหนึ่งครั้ง
    if (changed) { ytLocalPause = false; ytSeekTries = 0; if (movie.p) ytNeedTap = false; }
    if (pd > 0 && Math.abs(pd - ytLastPd) > 1.5) { ytLastPd = pd; ytSeekTries = 0; } // ความยาวที่ตัวเล่นบอกเปลี่ยนไป (เช่นโฆษณาจบ เข้าตัวคลิป): เริ่มนับการเลื่อนใหม่
    if (movie.p) {
      if (s === 1 || s === 3) {
        ytTries = 0; ytNeedTap = ytHold = false;
        if (ytIsLive) return;                                 // ถ่ายทอดสด: ซิงก์แค่เล่นกับหยุด ไม่เลื่อนเวลา
        const off = YT.time() - t;
        if (ytPend && s === 1 && now - ytPendAt > 250) {      // เพิ่งเลื่อนหรือโหลดเสร็จ: วัดว่าไปตกก่อนหรือหลังเป้าเท่าไร แล้วปรับระยะเผื่อของครั้งหน้า
          // นับเฉพาะผลที่มาถึงภายในห้าวินาทีและคลาดไม่มาก (ถ้านานหรือคลาดมากแปลว่ามีอย่างอื่นคั่น เช่นโฆษณา) และปรับทีละไม่เกินหนึ่งวินาที
          if (now - ytPendAt < 5000 && Math.abs(off) < 4) { const adj = clamp(off * 0.8, -1, 1); if (ytPend === 1) ytLead = clamp(ytLead - adj, 0, 6); else ytLoadLead = clamp(ytLoadLead - adj, 0, 8); }
          ytPend = 0;
        }
        // เวลาเพี้ยนเกินหนึ่งวินาทีครึ่งจึงเลื่อนให้ตรง ลองสามครั้งแล้วยังไม่ตรง (เช่นกำลังมีโฆษณา) ก็เว้นช่วงให้ห่างขึ้น
        if (Math.abs(off) > 1.5 && !(pd > 0 && t >= pd - 1)) { if (s === 1 && now - ytLastSeek > (ytSeekTries < 3 ? 2500 : 15000)) { YT.seek(t + ytLead); ytLastSeek = now; ytSeekTries++; ytPend = 1; ytPendAt = now; } }
        else if (s === 1) ytSeekTries = 0;
      } else if (ended) { ytHold = false; /* คลิปจบแล้ว รอคนกดเล่นใหม่ */ }
      else if (!seen && !ytLocalPause && !ytNeedTap) { ytHold = true; ytAskAt = now; ytTries = 0; } // ยังไม่ได้มองจอ: รอไว้ก่อน มีปุ่มบอกว่ากำลังฉาย
      else if (!ytLocalPause && !ytNeedTap && (changed || ytHold || now - ytAskAt > (WEBKIT ? 2500 : 4000))) {
        if (ytHold) { ytHold = false; changed = true; }
        // สั่งเล่นแล้วยังไม่ขึ้น: ลองอีกครั้ง (บน Safari ลองแบบปิดเสียง) ถ้ายังไม่ขึ้นอีกก็ขอให้คนแตะเอง
        ytTries = changed ? 1 : ytTries + 1; ytAskAt = now;
        if (WEBKIT && ytTries === 2) { YT.mute(); ytMutedByRule = true; }
        if (ytTries >= 3) ytNeedTap = true; else { if (!ytIsLive) { YT.seek(t + ytLead); ytPend = 1; ytPendAt = now; } YT.play(); }
      }
    } else {
      ytAskAt = now; ytTries = 0; ytHold = false;
      if (s === 1 || s === 3) {
        if (YT.cmdAge() > 900) { if (!changed && now - ytNagAt > 6000) { ytNagAt = now; toast('คลิปหยุดอยู่ กดเล่นในรีโมตเพื่อเริ่มพร้อมกันทั้งบ้าน'); } YT.pause(); }
      } else if (ytIsLive || ended) { /* ถ่ายทอดสดที่หยุดอยู่ หรือคลิปที่จบแล้ว ไม่ต้องเลื่อน */ }
      else if (s === 2) { if (Math.abs(YT.time() - t) > 1 && now - ytLastSeek > 1500) { ytLastSeek = now; YT.seek(t); } }
      else if (Math.abs(t - ytCueT) > 1 && now - ytLastSeek > 1500) { ytLastSeek = now; ytCueT = t; YT.load(movie.src, t, false); } // ยังไม่เคยเล่น: ตั้งจุดเริ่มใหม่ (สั่งเลื่อนตรงนี้ไม่ได้ เพราะตัวเล่นจะเริ่มเล่นเอง)
    }
  }
  /* ชื่อกับความยาวคลิปได้จากตัวเล่น คนที่เลือกคลิปเป็นคนเติมให้ทั้งบ้าน และแก้ได้ถ้าตัวเล่นบอกค่าใหม่ (เช่นโฆษณาจบแล้ว)
     คนอื่นเติมให้เฉพาะตอนยังไม่มีใครเติม หรือเมื่อพบว่าคลิปยาวกว่าที่จดไว้ ต้องเห็นค่าเดิมค้างอยู่สักครู่ก่อนถึงจะส่ง กันค่าชั่ววูบ */
  function grabMeta() {
    if (!ytOn() || YT.state() !== 1) { ytMetaAt = 0; return; }
    const m = YT.meta(); if (m.id && m.id !== movie.src) { ytMetaAt = 0; return; }
    const d = ytIsLive ? 0 : Math.floor(YT.duration()), title = cleanText(m.title, 80), mine = !!mySel && mySel === movie.sel, now = performance.now();
    const needDur = d > 0 && (!movie.dur || (Math.abs(d - movie.dur) > 1.5 && (mine || d > movie.dur))), needName = movie.name === YT_NAME && !!title;
    if (!needDur && !needName) { ytMetaAt = 0; return; }
    if (!ytMetaAt) { ytMetaAt = now + (mine ? (movie.dur ? 4000 : 500) : 3000 + Math.random() * 4000); return; }
    if (now < ytMetaAt) return;
    ytMetaAt = 0; const patch = {}; if (needDur) patch.dur = Math.min(d, 86400); if (needName) patch.name = title; setMovie(patch);
  }
  // คลิปจบจริง (ไม่ใช่แค่โฆษณาจบ): หยุดนาฬิกากลางไว้ที่ท้ายคลิป คนเลือกคลิปเป็นคนทำก่อน คนอื่นรออีกหน่อยเผื่อเขาไม่อยู่
  function endCheck(src) {
    if (movie.k !== 'yt' || movie.src !== src || !movie.p || !ytOn() || YT.state() !== 0) return;
    const pd = YT.duration(), t = moviePos(); if (pd > 0 && t < pd - 3) return;            // เครื่องนี้ไปถึงท้ายก่อนเพื่อน ปล่อยให้ระบบดึงกลับ
    setMovie({ p: false, pos: pd > 0 ? Math.floor(pd) : t, at: tnow() });
  }
  YT.on('ready', () => { syncYt(true); });
  YT.on('state', s => {
    if (movie.k !== 'yt') return;
    if (s === 1) { ytLocalPause = false; ytNeedTap = false; ytTries = 0; if (ytMutedByRule && !YT.muted()) ytMutedByRule = false; }
    else if (s === 2 && movie.p && YT.cmdAge() > 1200) ytLocalPause = true;       // คนในเครื่องนี้กดหยุดเองบนตัวเล่น (หรือเบราว์เซอร์หยุดให้ตอนสลับแอป)
    else if (s === 0) { clearTimeout(ytEndT); const src = movie.src; ytEndT = setTimeout(() => endCheck(src), mySel && mySel === movie.sel ? 1500 : 3000 + Math.random() * 3000); }
    syncYt(false); grabMeta(); drawYtCtx();
  });
  YT.on('error', c => { if (movie.k === 'yt') ytFail(c); });
  // ตัวเล่นแจ้งเองว่าเบราว์เซอร์ไม่ยอมให้เริ่มเล่น: ไม่ต้องรอจับเวลา ลองแบบปิดเสียงทันที ถ้าปิดเสียงแล้วยังไม่ยอมก็ขอให้คนแตะ
  YT.on('blocked', () => {
    if (movie.k !== 'yt' || !movie.p || !ytOn() || ytLocalPause || ytNeedTap) return;
    if (!ytMutedByRule && !YT.muted()) { ytMutedByRule = true; ytTries = 2; ytAskAt = performance.now(); YT.mute(); if (!ytIsLive) YT.seek(moviePos() + ytLead); YT.play(); }
    else ytNeedTap = true;
    ytBlockedN++; drawYtCtx();
  });
  setInterval(() => {
    if (movie.k !== 'yt') return; syncYt(false); grabMeta();
    if (!ytOn() || !YT.playing()) return;
    if (ytMutedByRule) { if (!YT.muted()) ytMutedByRule = false; return; }              // คนเปิดเสียงเองจากปุ่มของ YouTube แล้ว
    // เดินห่างจากจอกลางแจ้งแล้วเสียงเบาลง
    const v = ytFront || insideNow ? 100 : Math.round(clamp(100 - (Math.hypot(camera.position.x - OUT.x, camera.position.z - OUT.z) - 7) * 3.2, 14, 100));
    if (Math.abs(v - ytVol) >= 4 || (v === 100 && ytVol !== 100)) { ytVol = v; YT.volume(v); }
  }, 500);
  $('ctxPlay').addEventListener('click', () => {
    if (movie.k !== 'yt') return; const t = moviePos(), src = movie.src;
    if (ytHold && !ytNeedTap && !ytLocalPause) { setFront(true); return; }      // ยังไม่ได้มองจอ: ยกตัวเล่นขึ้นมาให้เห็น แล้วระบบจะเริ่มเล่นเอง
    // ลองสั่งจากหน้าเกมก่อน ถ้าเบราว์เซอร์ไม่ยอม ก็ยกตัวเล่นขึ้นมาให้แตะเองหนึ่งครั้ง
    const later = (ms, msg) => setTimeout(() => {
      if (movie.k !== 'yt' || movie.src !== src || !movie.p || !ytOn() || (YT.playing() && !YT.muted())) return;
      ytMutedByRule = YT.playing() && YT.muted(); if (!YT.playing()) ytNeedTap = true; setFront(true); toast(msg);
    }, ms);
    if (ytMutedByRule && YT.playing() && !ytNeedTap && !ytLocalPause) { YT.unMute(); YT.volume(100); ytVol = 100; ytMutedByRule = false; later(900, 'แตะที่ตัวเล่น YouTube หนึ่งครั้งเพื่อเปิดเสียง'); }
    else { ytLocalPause = false; ytNeedTap = false; ytMutedByRule = false; ytTries = 1; ytAskAt = performance.now(); YT.unMute(); if (!ytIsLive) YT.seek(t + ytLead); YT.play(); later(1700, 'แตะปุ่มเล่นบนตัวเล่น YouTube หนึ่งครั้ง'); }
    drawYtCtx();
  });
  // ช่องมองสถานะสำหรับการทดสอบในเครื่องเท่านั้น (เปิดเฉพาะเมื่อรันที่ localhost)
  if (TEST) window.__dbg = { movie: () => movie, pos: moviePos, me, skew: () => skew, names: () => [...avatars.values()].map(a => a.name), open: openPanel, decor: () => decor, game: () => game,
    yt: () => ({ err: ytErr, needTap: ytNeedTap, muted: ytMutedByRule, localPause: ytLocalPause, front: ytFront, shown: ytShown, hold: ytHold, seen: ytSeenFrac, live: ytIsLive, tries: ytTries, seekTries: ytSeekTries, lead: ytLead, loadLead: ytLoadLead }),
    hole: () => ({ in: W.screens.in.material === W.holeMat, out: W.screens.out.material === W.holeMat }),
    go: (x, z, yaw, pitch) => { if (me.seat >= 0) stand(); me.x = x; me.z = z; me.yaw = yaw; me.pitch = pitch || 0; me.gy = W.groundH(x, z); } };
  if (NOGL) { // กรอบสถานะของโหมดตรวจระบบ
    const pre = document.createElement('pre'); pre.id = 'dbg'; pre.setAttribute('aria-label', 'สถานะสำหรับตรวจระบบ');
    pre.style.cssText = 'position:fixed;left:6px;bottom:6px;z-index:20;margin:0;padding:6px 8px;max-width:calc(100vw - 12px);white-space:pre-wrap;word-break:break-all;font:11px/1.35 ui-monospace,monospace;color:#9fe3a1;background:rgba(0,0,0,.78);pointer-events:none';
    document.body.appendChild(pre);
    setInterval(() => {
      const rdy = YT.ready();
      pre.textContent = JSON.stringify({ net: { up: online(), relay: netSt.relay, fails: netSt.fails, links: (netSt.links || []).map(l => l.host + (l.up ? ' ok' : ' x')), peers: [...avatars.values()].map(a => a.name) },
        movie: { k: movie.k, src: movie.src, p: movie.p, pos: +moviePos().toFixed(1), dur: movie.dur, name: movie.name, by: movie.by },
        yt: { ready: rdy, state: rdy ? YT.state() : null, time: +YT.time().toFixed(1), off: rdy ? +(YT.time() - moviePos()).toFixed(2) : null, dur: +YT.duration().toFixed(1), muted: YT.muted(), err: ytErr, hold: ytHold, needTap: ytNeedTap, localPause: ytLocalPause, mutedByRule: ytMutedByRule, front: ytFront, shown: ytShown, seen: +ytSeenFrac.toFixed(2), live: ytIsLive, lead: +ytLead.toFixed(2), loadLead: +ytLoadLead.toFixed(2), blocked: ytBlockedN, title: YT.meta().title },
        skew, hidden: document.hidden, joined: me.joined });
    }, 500);
  }
  /* วางกรอบตัวเล่นให้ทับจอในฉาก: หามุมทั้งสี่ของจอบนหน้าจอ แล้วบิดกรอบให้ตรง ถ้ามองไม่เห็นหน้าจอ (อยู่หลังกล้องหรือหันหลังให้) ก็ซ่อน */
  const yc = [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()], vpm = new THREE.Matrix4();
  let ytW = 0, ytH = 0, ytTf = '';
  const setBox = t => { if (t !== ytTf) { ytTf = t; ytBox.style.transform = t; } };
  function ytSize(w, h) { w = Math.round(w); h = Math.round(h); if (w === ytW && h === ytH) return; ytW = w; ytH = h; ytBox.style.width = w + 'px'; ytBox.style.height = h + 'px'; YT.size(w, h); }
  function placeYt(inside) {
    insideNow = inside; let mode = '', frac = 0;
    if (me.joined) { // วัดทุกเฟรมแม้ยังไม่มีคลิป พอมีคนเปิดคลิปจะรู้ทันทีว่าเครื่องนี้มองจออยู่หรือเปล่า
      const on = ytOn();
      if (ytFront && on) {
        mode = 'front'; frac = 1;
        // จอกว้าง: วางใต้แถบบนตรงกลาง จอแคบ: ตัวเล่นกว้างเต็มจอ จึงเลื่อนลงมาอยู่ใต้ปุ่มเมนูด้านขวา
        const tb = $('tabs').getBoundingClientRect(), low = vh - 112, fit = (top, maxW) => { const w = Math.max(200, Math.min(maxW, (low - top) * 16 / 9)); return { top, w, h: Math.max(200, w * 9 / 16) }; }; // YouTube กำหนดให้ตัวเล่นไม่เล็กกว่า 200 x 200
        let f = fit(50, vw);
        if ((vw + f.w) / 2 > tb.left - 6) { const a = fit(50, Math.max(0, 2 * (tb.left - 6) - vw)), b = fit(Math.round(tb.bottom) + 8, vw); f = a.w >= b.w && (vw + a.w) / 2 <= tb.left - 6 ? a : b; }
        ytSize(f.w, f.h); setBox('translate(' + Math.round((vw - Math.round(f.w)) / 2) + 'px,' + f.top + 'px)');
      } else if (!zoom && YT_ON_SCREEN) {
        const S = inside ? SCREEN : OUT, hw = S.w / 2 * 1.012, hh = S.h / 2 * 1.012;
        if (inside) { yc[0].set(S.x - hw, S.y + hh, S.z, 1); yc[1].set(S.x + hw, S.y + hh, S.z, 1); yc[2].set(S.x + hw, S.y - hh, S.z, 1); yc[3].set(S.x - hw, S.y - hh, S.z, 1); }
        else { yc[0].set(S.x, S.y + hh, S.z + hw, 1); yc[1].set(S.x, S.y + hh, S.z - hw, 1); yc[2].set(S.x, S.y - hh, S.z - hw, 1); yc[3].set(S.x, S.y - hh, S.z + hw, 1); }
        vpm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        const pts = []; let ok = true;
        for (const v of yc) { v.applyMatrix4(vpm); if (v.w < 0.15) { ok = false; break; } pts.push([(v.x / v.w * 0.5 + 0.5) * vw, (0.5 - v.y / v.w * 0.5) * vh]); }
        if (ok && YT.area(pts) > 60) {
          // เห็นจอกี่ส่วน: สุ่มจุดบนจอ 25 จุดแล้วนับที่อยู่ในกรอบหน้าจอ จอที่ไกลจนเล็กมากไม่นับว่าเห็น (ใช้ตัดสินว่าเริ่มเล่นเองได้หรือยัง)
          let n = 0; for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) { const u = (a + 0.5) / 5, v = (b + 0.5) / 5, x = (pts[0][0] * (1 - u) + pts[1][0] * u) * (1 - v) + (pts[3][0] * (1 - u) + pts[2][0] * u) * v, y = (pts[0][1] * (1 - u) + pts[1][1] * u) * (1 - v) + (pts[3][1] * (1 - u) + pts[2][1] * u) * v; if (x >= 0 && x <= vw && y >= 0 && y <= vh) n++; }
          frac = YT.area(pts) > vw * vh * 0.012 ? n / 25 : 0;
          if (on) { const m = YT.matrix(pts, YT.BW, YT.BH); if (m) { ytSize(YT.BW, YT.BH); setBox('matrix3d(' + m.map(x => +x.toFixed(6)).join(',') + ')'); mode = inside ? 'in' : 'out'; } }
        }
      }
    }
    ytSeenFrac = frac;
    if (mode !== ytShown) {
      ytShown = mode; ytLayer.classList.toggle('off', !mode); ytLayer.classList.toggle('front', mode === 'front'); document.body.classList.toggle('ytfront', mode === 'front'); // ซ่อนแบบยังเล่นต่อ เสียงจึงไม่หายตอนหันไปทางอื่น
      W.screens.in.material = mode === 'in' ? W.holeMat : W.screenMat; W.screens.out.material = mode === 'out' ? W.holeMat : W.screenMatOut;
    }
  }

  const FONT = '"Chakra Petch", "Leelawadee UI", "Thonburi", sans-serif';
  function wrapText(g, text, maxW, maxL) {
    const out = []; let line = '';
    for (const ch of Array.from(text)) { if (g.measureText(line + ch).width > maxW && line) { out.push(line); line = ch; if (out.length === maxL) { out[maxL - 1] = out[maxL - 1].slice(0, -1) + '…'; return out; } } else line += ch; }
    if (line) out.push(line); return out;
  }
  function drawScreen() {
    const g = W.sg, w = 960, h = 540, t = movie.k === 'yt' && movie.dur ? Math.min(moviePos(), movie.dur) : moviePos(); g.textAlign = 'center';
    if (movie.k === 'demo') { // แถบสีทดสอบสัญญาณ เส้นกวาดกับตัวเลขเวลาใช้เช็กว่าทุกคนเห็นตรงกัน
      g.fillStyle = '#0b0c10'; g.fillRect(0, 0, w, h);
      ['#b4b4ac', '#b4ac58', '#56aaa8', '#58a85a', '#a8589e', '#a85a56', '#5458a8'].forEach((c, i) => { g.fillStyle = c; g.fillRect(Math.round(i * w / 7), 0, Math.ceil(w / 7), 330); });
      ['#5458a8', '#16171c', '#a8589e', '#16171c', '#56aaa8', '#16171c', '#b4b4ac'].forEach((c, i) => { g.fillStyle = c; g.fillRect(Math.round(i * w / 7), 330, Math.ceil(w / 7), 36); });
      for (let i = 0; i < 12; i++) { const v = Math.round(i / 11 * 200) + 16; g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.fillRect(Math.round(i * w / 12), 366, Math.ceil(w / 12), 40); }
      g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect((t % 4) / 4 * w - 2, 0, 4, 330);
      g.fillStyle = 'rgba(8,9,12,.92)'; g.fillRect(w / 2 - 230, 96, 460, 160); g.strokeStyle = '#ece7da'; g.lineWidth = 3; g.strokeRect(w / 2 - 230, 96, 460, 160);
      g.fillStyle = '#ece7da'; g.font = '700 100px ' + FONT; g.fillText(fmt(t), w / 2, 198); g.font = '500 26px ' + FONT; g.fillText(movie.p ? 'สัญญาณทดสอบ' : 'หยุดชั่วคราว', w / 2, 238);
      g.fillStyle = '#9ea8b4'; g.font = '500 26px ' + FONT; g.fillText('ทุกคนในเกมควรเห็นเวลาเดียวกัน', w / 2, 458); g.fillText('แตะจอเพื่อเปิดรีโมต แล้วเลือกคลิป YouTube', w / 2, 500);
    } else if (movie.k === 'yt') { // การ์ดนี้เห็นตอนตัวเล่นยังไม่พร้อม เล่นในเกมไม่ได้ หรือเป็นจออีกฝั่งที่ไม่ได้ดูอยู่
      const named = movie.name && movie.name !== YT_NAME;
      g.fillStyle = '#0b0c10'; g.fillRect(0, 0, w, h); g.fillStyle = '#e9a23b'; g.font = '700 46px ' + FONT; g.fillText('ดู YouTube ด้วยกัน', w / 2, named ? 82 : 112);
      if (named) { g.fillStyle = '#ece7da'; g.font = '500 30px ' + FONT; g.fillText(wrapText(g, movie.name, 860, 1)[0] || '', w / 2, 132); }
      g.fillStyle = '#ece7da'; g.font = '700 150px ' + FONT; g.fillText(fmt(t), w / 2, 286); g.font = '500 32px ' + FONT; g.fillText(movie.p ? 'กำลังเล่น' : t < 0.5 ? 'ยังไม่เริ่ม' : 'หยุดชั่วคราว', w / 2, 344);
      for (let i = 0; i < 16; i++) { g.fillStyle = movie.p && i === Math.floor(t * 4) % 16 ? '#e9a23b' : 'rgba(236,231,218,.22)'; g.fillRect(w / 2 - 316 + i * 40, 376, 32, 8); }
      g.fillStyle = '#9ea8b4'; g.font = '500 30px ' + FONT;
      g.fillText(ytErr ? 'คลิปนี้เล่นในเกมไม่ได้ กดปุ่มเปิดในแอป YouTube แทน' : !me.joined ? '' : !YT.ready() ? 'กำลังโหลดตัวเล่น YouTube' : movie.p ? '' : 'กดเล่นจากรีโมตเพื่อเริ่มพร้อมกัน', w / 2, 468);
    } else {
      g.fillStyle = '#0b0c10'; g.fillRect(0, 0, w, h); g.fillStyle = '#e9a23b'; g.font = '700 44px ' + FONT; g.fillText('กำลังฉาย', w / 2, 170);
      g.fillStyle = '#ece7da'; g.font = '500 32px ' + FONT; wrapText(g, movie.name || 'ไฟล์หนัง', 820, 2).forEach((l, i) => g.fillText(l, w / 2, 232 + i * 44));
      g.fillStyle = '#9ea8b4'; g.font = '400 26px ' + FONT; g.fillText('เปิดรีโมต แล้วเลือกไฟล์ชื่อเดียวกันในเครื่องเพื่อดูพร้อมกัน', w / 2, 360); g.fillText(fmt(t) + (movie.p ? '  กำลังเล่น' : '  หยุดอยู่'), w / 2, 410);
    }
    W.canvasTex.needsUpdate = true;
  }
  let seeking = false;
  function drawRemote() {
    const D = movie.dur || (useVideo && Number.isFinite(video.duration) ? video.duration : 0), yt = movie.k === 'yt', t = D ? Math.min(moviePos(), D) : moviePos();
    $('mvTitle').textContent = movie.name || 'ไฟล์หนัง'; $('mvTime').textContent = yt && ytIsLive ? 'ถ่ายทอดสด' : fmt(t) + (D ? ' / ' + fmt(D) : ''); $('mvPlay').textContent = movie.p ? 'หยุด' : 'เล่น';
    const s = $('mvSeek'); s.max = yt && !D ? Math.max(600, (Math.floor(t / 600) + 2) * 600) : Math.max(1, Math.floor(D)); if (!seeking) s.value = Math.floor(t);
    $('ytRow').hidden = !yt; $('ytAtForm').hidden = !yt; $('mvZoom').hidden = yt && !ytOn(); if (yt) setYtLink($('ytOpen')); else $('ytUrl').hidden = true; drawYtCtx();
    const hint = !yt ? 'กดเล่น หยุด หรือเลื่อนเวลา ทุกคนในเกมจะเปลี่ยนตามพร้อมกัน ทั้งจอในบ้านและจอกลางแจ้ง'
      : ytErr ? ytErrText(ytErr) + ' ใช้ปุ่มเปิดในแอป YouTube แทนได้ เวลาจะตรงกับเพื่อน'
      : 'กดเล่น หยุด หรือเลื่อนเวลา จอของทุกคนในบ้านจะเปลี่ยนตามพร้อมกัน ถ้าภาพไม่ขึ้นหรือไม่มีเสียง กดขยายจอแล้วแตะที่ตัวเล่นหนึ่งครั้ง';
    if ($('mvHint').textContent !== hint) $('mvHint').textContent = hint;
    const zl = (yt ? ytFront : zoom) ? 'ย่อจอ' : 'ขยายจอ'; $('mvZoom').textContent = zl; $('ctxZoom').textContent = zl;
  }
  setInterval(drawRemote, 500);
  // ทางสำรอง: เปิดคลิปในแอปหรือแท็บ YouTube ที่เวลาเดียวกับเพื่อน เผื่อเวลาโหลดราวสองวินาทีตอนที่เวลากำลังเดิน
  function ytHref() { return 'https://www.youtube.com/watch?v=' + movie.src + '&t=' + Math.max(0, Math.floor(moviePos() + (movie.p ? 2 : 0))) + 's'; }
  function setYtLink(a) { const l = 'เปิดในแอป YouTube ที่ ' + fmt(moviePos()); a.href = ytHref(); if (a.textContent !== l) a.textContent = l; a.classList.toggle('go', !!ytErr); }
  function drawYtCtx() {
    const yt = movie.k === 'yt' && me.joined && !panel, cy = $('ctxYt'), ext = yt && !!ytErr && movie.p; if (cy.hidden === ext) cy.hidden = !ext; if (ext) setYtLink(cy);
    let label = ''; if (yt && !ytErr && movie.p && !ytFront) label = ytNeedTap ? 'แตะเพื่อเริ่มดู' : ytLocalPause ? 'ดูต่อพร้อมเพื่อน' : ytHold ? 'กำลังฉายอยู่ กดเพื่อดู' : ytMutedByRule && YT.playing() ? 'แตะเพื่อเปิดเสียง' : '';
    const cp = $('ctxPlay'); cp.hidden = !label; if (label && cp.textContent !== label) cp.textContent = label;
  }
  ['ytOpen', 'ctxYt'].forEach(id => ['pointerdown', 'keydown', 'click'].forEach(ev => $(id).addEventListener(ev, e => {
    if (movie.k !== 'yt') { if (ev === 'click') e.preventDefault(); return; }
    e.currentTarget.href = ytHref();
  }, true)));
  // บางแอปเปิดลิงก์ออกนอกหน้าให้ไม่ได้ จึงมีปุ่มคัดลอกไว้วางในแอป YouTube หรือเบราว์เซอร์เอง
  function copyText(text, box, okMsg) {
    const show = () => { box.value = text; box.hidden = false; box.focus(); box.select(); toast('คัดลอกอัตโนมัติไม่ได้ กดค้างที่ลิงก์เพื่อคัดลอก'); };
    try { navigator.clipboard.writeText(text).then(() => toast(okMsg), show); } catch (e) { show(); }
  }
  $('ytCopy').addEventListener('click', () => { if (movie.k === 'yt') copyText(ytHref(), $('ytUrl'), 'คัดลอกลิงก์แล้ว วางในแอป YouTube หรือเบราว์เซอร์'); });
  $('ytForm').addEventListener('submit', e => {
    e.preventDefault(); const y = parseYT($('ytIn').value);
    if (!y) { $('ytNote').textContent = 'อ่านลิงก์นี้ไม่ได้ ใน YouTube ให้กดแชร์ เลือกคัดลอกลิงก์ แล้วมาวางใหม่'; return; }
    chooseClip(y.id, $('ytName').value, y.t); $('ytIn').value = ''; $('ytName').value = ''; $('ytNote').textContent = ''; openPanel('pRemote');
  });
  $('srcTube').addEventListener('click', () => openPanel('pTube'));

  /* ---------- ค้นหาในเกม ----------
     ใช้คีย์ YouTube Data API ของเจ้าของบ้าน (เก็บในเครื่อง หรือแชร์ให้เพื่อนในบ้านถ้าเจ้าของเลือก) ถ้าไม่มีคีย์ ปุ่มค้นจะพาไปค้นใน YouTube แทน */
  let ytKey = '', cfg = { key: '', rev: 0 }, cfgLoaded = false, findSeq = 0;
  try { ytKey = localStorage.getItem('mc.ytkey') || ''; } catch (e) {}
  const keyOk = k => typeof k === 'string' && /^[A-Za-z0-9_-]{30,80}$/.test(k), apiKey = () => (keyOk(ytKey) ? ytKey : keyOk(cfg.key) ? cfg.key : '');
  const decodeEnt = s => { try { return new DOMParser().parseFromString(String(s), 'text/html').documentElement.textContent || ''; } catch (e) { return String(s); } };
  const apiCache = new Map(), lang = (navigator.language || 'th-TH').split('-'), REGION = /^[A-Za-z]{2}$/.test(lang[1] || '') ? lang[1].toUpperCase() : 'TH';
  async function ytApi(path, params, ttl) {
    const key = apiKey(), u = new URL('https://www.googleapis.com/youtube/v3/' + path); for (const k in params) u.searchParams.set(k, params[k]);
    const ck = u.toString(), hit = apiCache.get(ck); if (hit && Date.now() - hit.at < ttl) return hit.v;
    u.searchParams.set('key', key);
    const r = await fetch(u.toString(), { referrerPolicy: 'strict-origin-when-cross-origin' }), j = await r.json().catch(() => ({}));
    if (!r.ok) { const er = j && j.error || {}, e = new Error('http ' + r.status); e.reason = [er.errors && er.errors[0] && er.errors[0].reason, er.status, er.message].concat(Array.isArray(er.details) ? er.details.map(d => d && d.reason) : []).filter(x => typeof x === 'string').join(' ').slice(0, 600) || 'http ' + r.status; throw e; }
    apiCache.set(ck, { at: Date.now(), v: j }); if (apiCache.size > 40) apiCache.delete(apiCache.keys().next().value); return j;
  }
  const toClip = it => { const id = it && (typeof it.id === 'string' ? it.id : it.id && it.id.videoId), sn = it && it.snippet || {}; return isId(id) ? { i: id, t: cleanText(decodeEnt(sn.title || ''), 80), ch: cleanText(decodeEnt(sn.channelTitle || ''), 40) } : null; };
  const apiErrText = e => { const r = String(e && e.reason || '');
    return /quota|dailyLimit|rateLimit/i.test(r) ? 'โควตาค้นหาของวันนี้หมดแล้ว พรุ่งนี้ค้นได้ใหม่ ตอนนี้วางลิงก์แทนได้'
      : /keyInvalid|API_KEY_INVALID|API key not valid/i.test(r) ? 'คีย์ไม่ถูกต้อง ลองคัดลอกคีย์มาวางใหม่ในตั้งค่า'
      : /accessNotConfigured|SERVICE_DISABLED|has not been used|is disabled/i.test(r) ? 'คีย์นี้ยังไม่ได้เปิดใช้ YouTube Data API v3'
      : /referer|referrer|REFERRER_BLOCKED/i.test(r) ? 'คีย์นี้จำกัดเว็บไว้ไม่ตรงกับที่อยู่ของหน้านี้'
      : 'ค้นไม่สำเร็จ ลองใหม่อีกครั้ง หรือวางลิงก์แทน'; };
  const tqHref = () => { const q = cleanText($('tqIn').value, 120); return q ? 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q) : 'https://www.youtube.com/'; };
  function showClips(list, empty) {
    const box = $('tRes'); box.textContent = ''; box.hidden = false;
    if (!list.length) { const p = document.createElement('p'); p.className = 'note'; p.textContent = empty; box.appendChild(p); return; }
    for (const c of list) box.appendChild(clipRow(c, c.ch || '', movie.k === 'yt' && movie.src === c.i, null));
  }
  async function findClips(q) {
    const seq = ++findSeq, note = $('tqNote'); note.textContent = q ? 'กำลังค้น' : 'กำลังโหลดคลิปยอดนิยม';
    try {
      const j = q ? await ytApi('search', { part: 'snippet', type: 'video', videoEmbeddable: 'true', maxResults: '12', q, regionCode: REGION, relevanceLanguage: lang[0] || 'th', safeSearch: 'moderate' }, 600000)
        : await ytApi('videos', { part: 'snippet', chart: 'mostPopular', regionCode: REGION, maxResults: '12' }, 1800000);
      if (seq !== findSeq) return; const list = (j.items || []).map(toClip).filter(Boolean);
      note.textContent = q ? 'ผลค้นหา ' + q : list.length ? 'ยอดนิยมตอนนี้' : ''; showClips(list, q ? 'ไม่พบคลิปที่เล่นในเกมได้ ลองคำอื่น' : ''); if (!q && !list.length) $('tRes').hidden = true;
    } catch (e) { if (seq !== findSeq) return; note.textContent = q || (e && e.reason) ? apiErrText(e) : ''; $('tRes').hidden = true; } // รายการยอดนิยมโหลดไม่ได้เพราะเน็ต: เงียบไว้ ไม่ต้องขึ้นข้อความ
  }
  function drawTube() { // ปรับหน้า YouTube ตามว่ามีคีย์ค้นหาหรือยัง
    const has = !!apiKey(); $('tqFind').hidden = !has; $('tqGo').classList.toggle('go', !has); $('tqGo').href = tqHref();
    if (!has) { $('tRes').hidden = true; if (!$('tqNote').textContent || $('tqNote').dataset.auto) { $('tqNote').textContent = 'ปุ่มนี้พาไปค้นใน YouTube เจอคลิปแล้วคัดลอกลิงก์กลับมาวาง อยากค้นในเกมพร้อมรูปปก ดูตั้งค่าด้านล่าง'; $('tqNote').dataset.auto = '1'; } }
    else { if ($('tqNote').dataset.auto) { delete $('tqNote').dataset.auto; $('tqNote').textContent = ''; } if ($('tRes').hidden && !cleanText($('tqIn').value, 120)) findClips(''); }
    $('keyShare').checked = keyOk(cfg.key) && cfg.key === ytKey; $('keyClear').hidden = !keyOk(ytKey);
    if (!$('keyNote').textContent) $('keyNote').textContent = keyOk(ytKey) ? 'เครื่องนี้มีคีย์อยู่แล้ว' : keyOk(cfg.key) ? 'ใช้คีย์ที่เจ้าของบ้านแชร์ไว้' : '';
  }
  $('tqIn').addEventListener('input', () => { $('tqGo').href = tqHref(); });
  $('tqForm').addEventListener('submit', e => { e.preventDefault(); const q = cleanText($('tqIn').value, 120); if (apiKey()) findClips(q); else { $('tqGo').href = tqHref(); $('tqGo').click(); } });
  $('keyForm').addEventListener('submit', async e => {
    e.preventDefault(); const k = $('keyIn').value.trim(), note = $('keyNote');
    if (k && !keyOk(k)) { note.textContent = 'รูปแบบคีย์ไม่ถูกต้อง คีย์เป็นตัวอักษรและตัวเลขยาวราว 39 ตัว'; return; }
    if (k) { ytKey = k; try { localStorage.setItem('mc.ytkey', k); } catch (err) {} $('keyIn').value = ''; }
    if (!keyOk(ytKey)) { note.textContent = 'วางคีย์ก่อน แล้วค่อยกดบันทึก'; return; }
    const share = $('keyShare').checked, want = share ? ytKey : '';
    note.textContent = 'บันทึกคีย์ในเครื่องนี้แล้ว';
    if (want !== (cfg.key || '')) {
      if (!db || !cfgLoaded) note.textContent += ' ส่วนการแชร์ให้เพื่อนยังทำไม่ได้ตอนนี้ เพราะยังไม่ได้เชื่อมกับบ้าน';
      else { try { const rev = Math.max(Date.now(), cfg.rev + 1); await db.doc('house/cfg').set({ key: want, rev }); cfg = { key: want, rev }; note.textContent += share ? ' และแชร์ให้เพื่อนในบ้านแล้ว' : ' และเลิกแชร์แล้ว'; } catch (err) { note.textContent += ' แต่แชร์ให้เพื่อนไม่สำเร็จ ลองใหม่อีกครั้ง'; } }
    }
    apiCache.clear(); drawTube(); findClips(cleanText($('tqIn').value, 120));
  });
  $('keyClear').addEventListener('click', async () => {
    const was = ytKey; ytKey = ''; try { localStorage.removeItem('mc.ytkey'); } catch (e) {}
    if (was && cfg.key === was && db && cfgLoaded) { try { const rev = Math.max(Date.now(), cfg.rev + 1); await db.doc('house/cfg').set({ key: '', rev }); cfg = { key: '', rev }; } catch (e) {} }
    $('keyNote').textContent = 'ลบคีย์ออกจากเครื่องนี้แล้ว'; $('tqNote').textContent = ''; apiCache.clear(); drawTube();
  });
  // ออกไปเลือกคลิปใน YouTube แล้วกลับมา: เปิดช่องวางลิงก์รอไว้ให้ ถ้าหน้านี้ถูกโหลดใหม่ระหว่างนั้นก็ทำตอนเข้าเกมอีกครั้ง (จำไว้ในเครื่อง)
  let outAt = 0, wasHidden = false;
  const setOut = t => { outAt = t; try { if (t) localStorage.setItem('mc.out', String(t)); else localStorage.removeItem('mc.out'); } catch (e) {} };
  function askPaste() { if (panel !== 'pTube') openPanel('pTube'); try { $('ytIn').focus(); } catch (e) {} toast('วางลิงก์ที่คัดลอกมาได้เลย'); }
  ['tqGo', 'tHome', 'tSubs'].forEach(id => $(id).addEventListener('click', () => { if (id === 'tqGo') $('tqGo').href = tqHref(); setOut(Date.now()); wasHidden = false; $('ytNote').textContent = 'เจอคลิปแล้วกดแชร์ เลือกคัดลอกลิงก์ แล้วกลับมาวางในช่องด้านบนนี้'; }));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { if (outAt) wasHidden = true; return; }
    const ok = outAt && wasHidden && Date.now() - outAt < 3600000 && me.joined; if (wasHidden) { setOut(0); wasHidden = false; }
    if (ok) askPaste();
  });
  function resumeOut() { let t = 0; try { t = +localStorage.getItem('mc.out') || 0; localStorage.removeItem('mc.out'); } catch (e) {} if (t && Date.now() - t < 3600000 && Date.now() >= t) askPaste(); }
  // วางข้อความที่มีลิงก์ YouTube: เก็บลิงก์ลงช่อง ถ้ามีข้อความอื่นติดมาด้วยใช้เป็นชื่อคลิป
  function takePaste(text) {
    const y = parseYT(text); if (!y) return false;
    $('ytIn').value = 'https://youtu.be/' + y.id + (y.t ? '?t=' + y.t : '');
    const t = cleanText(String(text).replace(/\S*(?:youtu\.be|youtube(?:-nocookie)?\.com)\S*/gi, ' '), 80); if (t && !$('ytName').value) $('ytName').value = t;
    $('ytNote').textContent = 'ได้ลิงก์แล้ว กดดูด้วยกันได้เลย'; return true;
  }
  $('ytIn').addEventListener('paste', e => { const text = e.clipboardData && e.clipboardData.getData('text'); if (text && takePaste(text)) e.preventDefault(); });
  addEventListener('paste', e => { if (typing(e) || !me.joined) return; const text = e.clipboardData && e.clipboardData.getData('text'); if (text && parseYT(text)) { if (panel !== 'pTube') openPanel('pTube'); takePaste(text); } });
  $('ytAtForm').addEventListener('submit', e => { e.preventDefault(); const v = parseTime($('ytAt').value); if (v === null) { toast('พิมพ์เวลาแบบ 12:30 หรือ 1:05:00'); return; } $('ytAt').value = ''; setMovie({ pos: clamp(v, 0, mvDur()), at: tnow() }); });
  const mvDur = () => movie.dur || (movie.k === 'yt' ? YT_MAX : (Number.isFinite(video.duration) ? video.duration : 0) || 1e9);
  $('mvPlay').addEventListener('click', () => {
    let pos = moviePos(); if (!movie.p && movie.dur > 0 && pos >= movie.dur - 0.2) pos = 0; setMovie({ p: !movie.p, pos, at: tnow() });
    if (movie.k === 'yt') $('mvNote').textContent = movie.p ? 'กำลังเล่นให้ทุกคนในบ้าน' : 'หยุดให้ทุกคนในบ้านแล้ว';
  });
  $('mvBack').addEventListener('click', () => setMovie({ pos: clamp(moviePos() - 10, 0, mvDur()), at: tnow() }));
  $('mvFwd').addEventListener('click', () => setMovie({ pos: clamp(moviePos() + 10, 0, mvDur()), at: tnow() }));
  $('mvSeek').addEventListener('input', () => { seeking = true; });
  $('mvSeek').addEventListener('change', e => { seeking = false; setMovie({ pos: clamp(+e.target.value || 0, 0, mvDur()), at: tnow() }); });
  $('srcDemo').addEventListener('click', () => { setMovie({ k: 'demo', name: 'สัญญาณทดสอบ', dur: 600, src: '', pos: 0, p: true, at: tnow() }); $('mvNote').textContent = 'กำลังฉายสัญญาณทดสอบ ใช้เช็กว่าเวลาของทุกคนตรงกัน'; });
  $('srcFile').addEventListener('click', () => $('fileIn').click());
  function probe(f) { return new Promise(res => { const v = document.createElement('video'), u = URL.createObjectURL(f); v.preload = 'metadata'; v.onloadedmetadata = () => { const d = Number.isFinite(v.duration) ? v.duration : 0; URL.revokeObjectURL(u); res(d); }; v.onerror = () => { URL.revokeObjectURL(u); res(0); }; v.src = u; }); }
  $('fileIn').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    if (localFile) URL.revokeObjectURL(localFile.url);
    localFile = { name: cleanText(f.name, 60), url: URL.createObjectURL(f) };
    if (movie.k === 'file' && movie.name === localFile.name) { applyMovie(true); $('mvNote').textContent = 'เข้าร่วมดูแล้ว เวลาตรงกับเพื่อน'; return; }
    const dur = await probe(f);
    setMovie({ k: 'file', src: '', name: localFile.name, dur, pos: 0, p: false, at: tnow() });
    $('mvNote').textContent = 'เพื่อนต้องเปิดรีโมตแล้วเลือกไฟล์ชื่อ ' + localFile.name + ' ในเครื่องตัวเองด้วย';
  });

  /* ---------- เกมเรียงสี่ ---------- */
  function cleanGame(g) { if (!g || typeof g !== 'object' || !num(g.rev) || typeof g.b !== 'string' || !/^[.ry]{42}$/.test(g.b)) return null; return { b: g.b, t: g.t === 'y' ? 'y' : 'r', w: ['r', 'y', 'd'].includes(g.w) ? g.w : '', rev: g.rev }; }
  function setGame(patch) { game = Object.assign({}, game, patch, { rev: Math.max(Date.now(), game.rev + 1) }); drawGame(); pub({ g: game }); }
  function winner(b, r, c) {
    const p = b[r * 7 + c];
    for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) { let n = 1; for (const s of [1, -1]) { let rr = r + dr * s, cc = c + dc * s; while (rr >= 0 && rr < 6 && cc >= 0 && cc < 7 && b[rr * 7 + cc] === p) { n++; rr += dr * s; cc += dc * s; } } if (n >= 4) return p; }
    return b.includes('.') ? '' : 'd';
  }
  function dropDisc(col) { if (game.w) return; const b = game.b.split(''); for (let r = 5; r >= 0; r--) if (b[r * 7 + col] === '.') { b[r * 7 + col] = game.t; setGame({ b: b.join(''), t: game.t === 'r' ? 'y' : 'r', w: winner(b, r, col) }); return; } }
  const g4 = $('g4');
  for (let i = 0; i < 42; i++) { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', 'แถว ' + (Math.floor(i / 7) + 1) + ' ช่อง ' + (i % 7 + 1)); b.addEventListener('click', () => dropDisc(i % 7)); g4.appendChild(b); }
  $('gReset').addEventListener('click', () => setGame({ b: '.'.repeat(42), t: 'r', w: '' }));
  function drawGame() {
    const cells = g4.children; for (let i = 0; i < 42; i++) cells[i].className = game.b[i] === '.' ? '' : game.b[i];
    $('gStatus').textContent = game.w === 'r' ? 'สีแดงอิฐชนะ' : game.w === 'y' ? 'สีเหลืองชนะ' : game.w === 'd' ? 'เสมอ กระดานเต็มแล้ว' : game.t === 'r' ? 'ตาสีแดงอิฐ' : 'ตาสีเหลือง';
    const g = W.gcv.getContext('2d'); g.fillStyle = '#2a5560'; g.fillRect(0, 0, 224, 192);
    for (let i = 0; i < 42; i++) { g.fillStyle = game.b[i] === 'r' ? '#c0562f' : game.b[i] === 'y' ? '#d9b24a' : '#0b0f16'; g.beginPath(); g.arc(16 + (i % 7) * 32, 16 + Math.floor(i / 7) * 32, 12, 0, 7); g.fill(); }
    W.gTex.needsUpdate = true;
  }
  drawGame();
  function readShared(pr) {
    if (pr.mv) adoptMovie(pr.mv, true);
    if (pr.g && num(pr.g.rev) && pr.g.rev > game.rev) { const v = cleanGame(pr.g); if (v) { game = v; drawGame(); pub({ g: game }); } }
  }

  /* ---------- เชื่อมกับเพื่อน ---------- */
  function pub(patch) { if (room && me.joined) room.presence(patch).catch(() => {}); }
  let lastPose = '';
  function pubPose() { if (!room || !me.joined) return; const p = [r2(me.x), r2(me.z), r2(me.yaw)], s = JSON.stringify(p) + me.seat; if (s !== lastPose) { lastPose = s; pub({ p, s: me.seat }); } }
  setInterval(pubPose, 100);
  function pubAll() { lastPose = ''; const patch = { n: me.name, c: me.color, p: [r2(me.x), r2(me.z), r2(me.yaw)], s: me.seat }; if (movie.rev) patch.mv = movie; if (game.rev) patch.g = game; pub(patch); }
  let netSt = { up: false, relay: '', fails: 0, links: [] }, netDead = false;
  const online = () => !!(room && room.connected());
  function drawWho() { $('who').textContent = online() ? 'ผู้เล่น ' + ((me.joined ? 1 : 0) + avatars.size) : netDead || netSt.fails > 1 ? 'ออฟไลน์' : 'กำลังเชื่อม'; if (panel === 'pWho') drawRoster(); }
  function drawRoster() {
    const box = $('roster'); box.textContent = '';
    const row = (name, color, you) => { const d = document.createElement('div'), dot = document.createElement('span'); dot.className = 'dot'; dot.style.background = color; d.appendChild(dot); d.appendChild(document.createTextNode(name + (you ? ' (คุณ)' : ''))); box.appendChild(d); };
    if (me.joined) row(me.name, me.color, true);
    for (const a of avatars.values()) row(a.name, a.color, false);
    // บอกด้วยว่าตัวกลางตัวไหนต่อไม่ติด เวลาเพื่อนมองไม่เห็นกันจะได้รู้ว่าเครือข่ายของใครบล็อกอะไร
    const down = (netSt.links || []).filter(l => !l.up).map(l => l.host), miss = down.length ? ' (ต่อไม่ติด: ' + down.join(', ') + ')' : '';
    $('whoNote').textContent = netDead ? 'เบราว์เซอร์นี้เชื่อมกับเพื่อนไม่ได้ ลองเปิดด้วยเบราว์เซอร์รุ่นใหม่ เดินเล่นคนเดียวได้ตามปกติ'
      : online() ? 'เชื่อมแล้วผ่าน ' + netSt.relay + miss + ' ข้อความในบ้านเข้ารหัสด้วยรหัสในลิงก์ คนที่ไม่มีลิงก์อ่านไม่ได้'
      : 'ยังเชื่อมกับเพื่อนไม่ได้ ระบบจะลองใหม่เอง ระหว่างนี้เดินเล่นคนเดียวได้ เครือข่ายนี้อาจบล็อกการเชื่อมต่อ ลองสลับระหว่าง Wi-Fi กับเน็ตมือถือดู';
  }
  // ลิงก์ของบ้านหลังนี้: ที่อยู่ของหน้าเว็บตามด้วยรหัสห้อง ใครมีลิงก์ก็เข้าบ้านเดียวกันได้
  const inviteLink = () => location.origin + location.pathname + '#r=' + ROOM;
  function invite() { if (panel !== 'pWho') openPanel('pWho'); copyText(inviteLink(), $('inviteUrl'), 'คัดลอกลิงก์ของบ้านแล้ว ส่งให้เพื่อนได้เลย'); }
  $('invite').addEventListener('click', invite); $('invite2').addEventListener('click', invite);
  // สร้างบ้านหลังใหม่: ต้องกดสองครั้ง กันกดพลาด แล้วโหลดหน้าใหม่ด้วยรหัสใหม่
  let newArmed = 0;
  $('newRoom').addEventListener('click', () => {
    if (Date.now() - newArmed > 8000) { newArmed = Date.now(); $('newNote').hidden = false; $('newRoom').textContent = 'ยืนยันสร้างบ้านใหม่'; setTimeout(() => { if (Date.now() - newArmed >= 8000) { $('newNote').hidden = true; $('newRoom').textContent = 'สร้างบ้านหลังใหม่'; } }, 8100); return; }
    const c = CB.net.code(); try { localStorage.setItem('mc.room', c); } catch (e) {} location.hash = 'r=' + c;
  });
  function connect() {
    const relay = DEV && QS.get('relay');
    CB.net.open({ room: ROOM, relays: relay ? relay.split(',') : null, onStatus: s => { netSt = s; drawWho(); } }).then(n => {
      room = n; db = { doc: p => n.doc(p.replace('house/', '')) };
      n.onPeers(ch => { ch.left.forEach(p => dropAvatar(p.peer)); ch.joined.forEach(upsertPeer); ch.updated.forEach(upsertPeer); drawWho(); });
      if (me.joined) pubAll(); subscribeDb(); drawWho();
    }).catch(e => { netDead = true; drawWho(); if (window.console) console.error(e); });
  }

  /* ---------- ข้อมูลกลางของบ้าน: สมุดเยี่ยม การแต่งบ้าน สถานะหนัง รายการคลิป และคีย์ค้นหาที่เจ้าของเลือกแชร์ ---------- */
  let book = { items: [], rev: 0 }, bookLoaded = false, gbBusy = false;
  function cleanBook(d) { const out = []; if (d && Array.isArray(d.items)) for (const x of d.items.slice(0, 40)) if (x && typeof x === 'object' && num(x.at)) out.push({ name: cleanText(x.name, 16) || 'เพื่อน', text: cleanText(x.text, 140), at: x.at }); return out; }
  function drawBook() {
    const list = $('gbList'); list.textContent = '';
    if (!book.items.length) { const p = document.createElement('p'); p.className = 'note'; p.textContent = 'ยังไม่มีใครเขียน เป็นคนแรกได้เลย'; list.appendChild(p); return; }
    for (const v of book.items) {
      const a = document.createElement('article'), b = document.createElement('b'), tm = document.createElement('time'), p = document.createElement('div');
      b.textContent = v.name; tm.textContent = new Date(v.at).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' }); p.textContent = v.text; a.appendChild(b); a.appendChild(tm); a.appendChild(p); list.appendChild(a);
    }
  }
  function subscribeDb() {
    const fresh = snap => !(snap.metadata && snap.metadata.fromCache);
    db.doc('house/book').onSnapshot(snap => {
      if (snap.exists) { const d = snap.data() || {}; if (num(d.rev) && d.rev >= book.rev) { book = { items: cleanBook(d), rev: d.rev }; drawBook(); } }
      if (fresh(snap) && !bookLoaded) { bookLoaded = true; if ($('gbNote').textContent.startsWith('กำลังโหลด')) $('gbNote').textContent = ''; }
    });
    db.doc('house/decor').onSnapshot(snap => {
      if (snap.exists) { const d = snap.data() || {}; if (num(d.rev) && d.rev >= decorRev) { decorRev = d.rev; applyDecor(d); } }
      if (fresh(snap) && !decorLoaded) { decorLoaded = true; $('dNote').textContent = 'ย้ายของแล้วทุกคนจะเห็นเหมือนกัน'; }
    });
    db.doc('house/movie').onSnapshot(snap => {
      if (snap.exists) { const d = snap.data() || {}; if (num(d.rev)) mvSaved = Math.max(mvSaved, d.rev); adoptMovie(d, false); }
      if (fresh(snap) && !mvLoaded) { mvLoaded = true; if (movie.rev > mvSaved) saveMovieDb(1500 + Math.random() * 2500); }
    });
    db.doc('house/feed').onSnapshot(snap => {
      if (snap.exists) {
        const d = snap.data() || {};
        if (num(d.rev) && d.rev >= feedRev) { feedRev = d.rev; feedHouse = cleanFeed(d.items); feedGone = cleanGone(d.gone); const n = feedMine.length; feedMine = feedMine.filter(x => !(feedGone[x.i] >= x.a)); if (feedMine.length !== n) saveFeedMine(); drawFeed(); }
      }
      if (fresh(snap) && !feedLoaded) { feedLoaded = true; if (feedOps.length) saveFeed(600); }
    });
    db.doc('house/cfg').onSnapshot(snap => {
      if (snap.exists) { const d = snap.data() || {}; if (num(d.rev) && d.rev >= cfg.rev) { cfg = { key: keyOk(d.key) ? d.key : '', rev: d.rev }; if (panel === 'pTube') drawTube(); } }
      if (fresh(snap)) cfgLoaded = true;
    });
  }
  $('gbForm').addEventListener('submit', async e => {
    e.preventDefault(); const text = cleanText($('gbText').value, 140); if (!text || gbBusy) return;
    if (!db || !bookLoaded) { $('gbNote').textContent = online() ? 'กำลังโหลดสมุด รอสักครู่แล้วกดอีกครั้ง' : 'ยังไม่ได้เชื่อมกับบ้าน ลงชื่อไม่ได้ตอนนี้'; return; }
    gbBusy = true; $('gbNote').textContent = 'กำลังบันทึก';
    const items = [{ name: me.name, text, at: Date.now() }].concat(book.items).slice(0, 40), rev = Math.max(Date.now(), book.rev + 1);
    try { await db.doc('house/book').set({ items, rev }); book = { items, rev }; drawBook(); $('gbText').value = ''; $('gbNote').textContent = 'ลงชื่อแล้ว'; }
    catch (err) { $('gbNote').textContent = 'บันทึกไม่ได้ตอนนี้ ลองใหม่อีกครั้ง'; }
    gbBusy = false;
  });
  let saving = false, dirty = false;
  async function saveDecor() {
    if (!db) { $('dNote').textContent = 'ยังไม่ได้เชื่อมกับบ้าน การแต่งบ้านจะอยู่เฉพาะเครื่องนี้ไปก่อน'; return; }
    if (saving) { dirty = true; return; }
    saving = true;
    try { const d = JSON.parse(JSON.stringify(decor)); d.rev = decorRev = Math.max(Date.now(), decorRev + 1); await db.doc('house/decor').set(d); $('dNote').textContent = 'บันทึกแล้ว ทุกคนเห็นเหมือนกัน'; }
    catch (err) { $('dNote').textContent = 'บันทึกไม่ได้ตอนนี้ ตอนนี้เห็นเฉพาะเครื่องนี้'; }
    saving = false; if (dirty) { dirty = false; saveDecor(); }
  }
  function changeDecor(fn) { if (db && !decorLoaded) { toast('กำลังโหลดบ้านที่บันทึกไว้ รอสักครู่'); return; } fn(); applyDecor(decor); saveDecor(); }
  function drawDecorUI() {
    const row = $('dItems'); row.textContent = '';
    for (const id in ITEM_NAMES) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn chip'; b.textContent = ITEM_NAMES[id]; b.setAttribute('aria-pressed', String(decorSel === id)); b.addEventListener('click', () => { decorSel = decorSel === id ? null : id; drawDecorUI(); }); row.appendChild(b); }
    swatchRow($('dWall'), WALL_SW, decor.wall, i => changeDecor(() => { decor.wall = i; }), 'สีย้อมผนัง');
    swatchRow($('dRug'), RUG_SW, decor.rug, i => changeDecor(() => { decor.rug = i; }), 'ลายพรม');
    $('dLights').setAttribute('aria-pressed', String(decor.lights));
  }
  $('dRot').addEventListener('click', () => { if (!decorSel) { toast('เลือกของก่อน แล้วค่อยหมุน'); return; } changeDecor(() => { decor.items[decorSel][2] = r2((decor.items[decorSel][2] + Math.PI / 4) % (Math.PI * 2)); }); });
  $('dLights').addEventListener('click', () => changeDecor(() => { decor.lights = !decor.lights; }));

  /* ---------- เดิน นั่ง มอง ---------- */
  function lookAt(tx, ty, tz, ey) { const dx = tx - me.x, dz = tz - me.z; me.yaw = Math.atan2(-dx, -dz); me.pitch = clamp(Math.atan2(ty - ey, Math.hypot(dx, dz)), -1.1, 1.1); }
  function sit(i) {
    if (seatTaken(i)) { toast('ที่นี้มีคนนั่งแล้ว ลองที่ข้าง ๆ'); return; }
    const s = SEATS[i], L = s.look === 'in' ? [SCREEN.x, SCREEN.y, SCREEN.z] : s.look === 'out' ? [OUT.x, OUT.y, OUT.z] : s.look;
    me.seat = i; me.x = s.x; me.z = s.z; lookAt(L[0], L[1], L[2], s.eye); closePanel(); pubPose();
  }
  function stand() { if (me.seat < 0) return; const s = SEATS[me.seat]; me.seat = -1; if (s.out) { me.x = s.out[0]; me.z = s.out[1]; } setZoom(false); pubPose(); }
  function setFov() {
    const a = camera.aspect;
    if (zoom) { const d = 3.2, half = Math.max(SCREEN.h * 0.54 / d, SCREEN.w * 0.52 / (d * a)); camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(half)); } else camera.fov = a < 1 ? 78 : 66;
    camera.updateProjectionMatrix();
  }
  function setZoom(v) { if (zoom === v) return; zoom = v; avRoot.visible = !v; resize(); drawRemote(); }
  // ขยายจอ: หนังไฟล์ขยายภาพในเกม ส่วน YouTube ยกตัวเล่นจริงขึ้นมาไว้หน้าเกมให้แตะปุ่มของ YouTube ได้
  $('mvZoom').addEventListener('click', () => { if (movie.k === 'yt') { setFront(!ytFront); return; } setZoom(!zoom); if (zoom) closePanel(); });
  $('ctxZoom').addEventListener('click', () => { if (movie.k === 'yt') setFront(!ytFront); else setZoom(!zoom); });
  function collide() {
    const dx = me.x, dz = me.z - 3, rr = Math.hypot(dx, dz); if (rr > 35.3) { me.x = dx / rr * 35.3; me.z = 3 + dz / rr * 35.3; }
    const r = 0.3;
    for (const o of OBST) if (me.x > o[0] - r && me.x < o[1] + r && me.z > o[2] - r && me.z < o[3] + r) {
      const dl = me.x - (o[0] - r), dr = (o[1] + r) - me.x, dn = me.z - (o[2] - r), df = (o[3] + r) - me.z, m = Math.min(dl, dr, dn, df);
      if (m === dl) me.x = o[0] - r; else if (m === dr) me.x = o[1] + r; else if (m === dn) me.z = o[2] - r; else me.z = o[3] + r;
    }
  }
  function act(a) { if (a.t === 'seat') sit(a.i); else if (a.t === 'remote') openPanel('pRemote'); else if (a.t === 'game') openPanel('pGame'); else if (a.t === 'book') openPanel('pBook'); }
  let near = null, touchy = matchMedia('(pointer:coarse)').matches;
  function findNear() {
    if (me.seat >= 0) return { label: 'ลุกขึ้น', run: stand };
    let best = null, bd = 1.4;
    SEATS.forEach((s, i) => { const d = Math.hypot(s.x - me.x, s.z - me.z); if (d < bd && !seatTaken(i)) { bd = d; best = { label: 'นั่งตรงนี้', run: () => sit(i) }; } });
    if (best) return best;
    for (const s of W.spots) if (Math.hypot(s.x - me.x, s.z - me.z) < s.r) return { label: s.label, run: () => act(s.act) };
    return null;
  }
  setInterval(() => {
    if (!me.joined) return; near = findNear();
    const b = $('ctxA'); b.hidden = !near || !!panel || (zoom && me.seat < 0);
    if (near) { b.textContent = ''; if (!touchy) { const k = document.createElement('span'); k.className = 'key'; k.textContent = 'E'; b.appendChild(k); } b.appendChild(document.createTextNode(near.label)); }
    $('ctxZoom').hidden = !!panel || (movie.k === 'yt' ? !ytOn() : !(me.seat >= 0 || zoom));
    drawYtCtx();
  }, 250);
  $('ctxA').addEventListener('click', () => { if (near) near.run(); });

  const keys = {}, joy = { x: 0, y: 0 };
  const typing = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
  addEventListener('keydown', e => { if (typing(e)) return; keys[e.code] = true; if (e.code === 'KeyE' && me.joined && near && !panel) near.run(); if (e.code === 'Escape') closePanel(); });
  addEventListener('keyup', e => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  const glEl = $('gl'), ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), pt = new THREE.Vector3();
  let drag = null;
  glEl.addEventListener('pointerdown', e => { if (drag) return; try { glEl.setPointerCapture(e.pointerId); } catch (err) {} drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 }; });
  glEl.addEventListener('pointermove', e => {
    if (!drag || drag.id !== e.pointerId) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
    if (me.joined && !zoom) { me.yaw -= dx * 0.0045; me.pitch = clamp(me.pitch - dy * 0.0045, -1.1, 1.1); }
  });
  function endDrag(e) { if (!drag || drag.id !== e.pointerId) return; const tapped = drag.moved < 9; drag = null; if (tapped && me.joined && e.type === 'pointerup') tap(e.clientX, e.clientY); }
  glEl.addEventListener('pointerup', endDrag); glEl.addEventListener('pointercancel', endDrag);
  function tap(cx, cy) {
    const r = glEl.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), camera);
    if (panel === 'pDecor' && decorSel) {
      plane.constant = 0; if (!ray.ray.intersectPlane(plane, pt)) return;
      const gh = W.groundH(pt.x, pt.z); if (gh > 0.01) { plane.constant = -gh; if (!ray.ray.intersectPlane(plane, pt)) return; }
      if (!W.inWorld(pt.x, pt.z) || W.blocked(pt.x, pt.z)) { toast('วางตรงนั้นไม่ได้'); return; }
      const x = r2(pt.x), z = r2(pt.z); changeDecor(() => { decor.items[decorSel][0] = x; decor.items[decorSel][1] = z; }); return;
    }
    if (zoom) { setZoom(false); return; }
    const h = ray.intersectObjects(W.hits, false)[0]; if (h && h.distance < 9) act(h.object.userData.act);
  }
  const joyEl = $('joy'), knob = $('knob'); let joyId = null;
  function joyMove(e) { const r = joyEl.getBoundingClientRect(); let x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2); const m = Math.hypot(x, y), R = 40; if (m > R) { x *= R / m; y *= R / m; } joy.x = x / R; joy.y = y / R; knob.style.transform = 'translate(' + x + 'px,' + y + 'px)'; }
  joyEl.addEventListener('pointerdown', e => { joyId = e.pointerId; try { joyEl.setPointerCapture(e.pointerId); } catch (err) {} joyMove(e); });
  joyEl.addEventListener('pointermove', e => { if (e.pointerId === joyId) joyMove(e); });
  function joyEnd(e) { if (e.pointerId !== joyId) return; joyId = null; joy.x = joy.y = 0; knob.style.transform = ''; }
  joyEl.addEventListener('pointerup', joyEnd); joyEl.addEventListener('pointercancel', joyEnd);
  addEventListener('touchstart', () => { touchy = true; if (me.joined) joyEl.hidden = false; }, { passive: true, once: true });

  /* ---------- แชต อารมณ์ ---------- */
  let lastFx = 0;
  $('chatForm').addEventListener('submit', e => { e.preventDefault(); const i = $('chatIn'), text = i.value.trim().slice(0, 120); if (!text) return; i.value = ''; addChat(me.name, text, me.color); pub({ say: { x: text, t: Date.now() } }); if (touchy) i.blur(); });
  $('react').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const now = Date.now(); if (now - lastFx < 250) return; lastFx = now;
    if (b.id === 'popBtn') { if (zoom) throwPopcorn(SCREEN.x, SCREEN.y - 0.7, SCREEN.z + 3.0); else throwPopcorn(me.x, (me.seat >= 0 ? SEATS[me.seat].eye : 1.62 + me.gy) - 0.25, me.z); pub({ pc: now }); }
    else { const i = +b.dataset.e; flyIcon(i, me.name); pub({ em: { e: i, t: now } }); }
  });

  /* ---------- เข้าเกม ---------- */
  function enter() {
    me.name = ($('nick').value.trim() || 'เพื่อน').slice(0, 16); me.joined = true;
    try { localStorage.setItem('mc.me', JSON.stringify({ n: me.name, c: me.color })); } catch (e) {}
    $('entry').hidden = true; $('hud').hidden = false; $('tabs').hidden = false; $('who').hidden = false; if (touchy) joyEl.hidden = false;
    $('invite').hidden = false; pubAll(); drawWho(); syncYt(true); resumeOut();
  }
  $('entryForm').addEventListener('submit', e => { e.preventDefault(); if (!$('enterBtn').disabled) enter(); });

  /* ---------- วนภาพ ---------- */
  let vw = 1, vh = 1; const tv = new THREE.Vector3();
  function resize() {
    const w = wrap.clientWidth, h = wrap.clientHeight; if (!w || !h) return; vw = w; vh = h; camera.aspect = w / h;
    const dpr = window.devicePixelRatio || 1, k = zoom ? Math.min(dpr, 2) : Math.min(dpr, 480 / Math.min(w, h)); // ภาพในเกมความละเอียดต่ำแบบเกมเก่า โหมดขยายจอคมชัดเต็มที่
    renderer.setSize(Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k)), false); setFov();
  }
  if (window.ResizeObserver) new ResizeObserver(resize).observe(wrap); else addEventListener('resize', resize);
  resize();
  let last = performance.now(), lastDraw = 0, walk = 0, lastLite = 0;
  const LITE = DEV && QS.get('lite') === '1'; // ใช้ตอนทดสอบในเครื่อง: วาดภาพนาน ๆ ครั้ง เพราะเครื่องทดสอบไม่มีการ์ดจอ
  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; let moving = false;
    if (me.joined) {
      let f = -joy.y, s = joy.x;
      if (keys.KeyW || keys.ArrowUp) f += 1; if (keys.KeyS || keys.ArrowDown) f -= 1; if (keys.KeyD) s += 1; if (keys.KeyA) s -= 1;
      if (keys.ArrowLeft) me.yaw += 1.9 * dt; if (keys.ArrowRight) me.yaw -= 1.9 * dt;
      const mag = Math.hypot(f, s);
      if (mag > 0.15) {
        if (me.seat >= 0) { if (mag > 0.6) stand(); }
        else if (zoom) setZoom(false);
        else { const sp = 2.9 * dt / Math.max(1, mag), sn = Math.sin(me.yaw), cs = Math.cos(me.yaw), mx = (-sn * f + cs * s) * sp, mz = (-cs * f - sn * s) * sp;
          if (!W.blocked(me.x + mx, me.z)) me.x += mx; if (!W.blocked(me.x, me.z + mz)) me.z += mz; collide(); moving = true; walk += dt * 9; }
      }
    }
    me.gy += (W.groundH(me.x, me.z) - me.gy) * Math.min(1, dt * 10);
    if (!me.joined) { const a = Math.sin(now / 11000) * 0.55; camera.position.set(Math.sin(a) * 19, 2.3, 7 + Math.cos(a) * 17); camera.lookAt(0, 2.7, 3); }
    else if (zoom) { camera.position.set(SCREEN.x, SCREEN.y, SCREEN.z + 3.2); camera.rotation.set(0, 0, 0); }
    else { const st = me.seat >= 0 ? SEATS[me.seat] : null; camera.position.set(me.x, st ? st.eye : 1.62 + me.gy + (moving && !reduced ? Math.sin(walk) * 0.022 : 0), me.z); camera.rotation.set(me.pitch, me.yaw, 0); }
    camera.updateMatrixWorld();
    const k = 1 - Math.pow(0.001, dt);
    for (const a of avatars.values()) {
      const seated = a.seat >= 0, st = seated ? SEATS[a.seat] : null, tx = seated ? st.x : a.tx, tz = seated ? st.z : a.tz, g = a.person.g;
      const mv = !seated && Math.hypot(tx - g.position.x, tz - g.position.z) > 0.05;
      g.position.x += (tx - g.position.x) * k; g.position.z += (tz - g.position.z) * k;
      const gh = W.groundH(g.position.x, g.position.z), ty = seated ? st.sit - 0.82 : gh; g.position.y += (ty - g.position.y) * Math.min(1, dt * 10);
      let d = (seated ? st.yaw : a.tyaw) - g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); g.rotation.y += d * k;
      a.person.blob.visible = !seated; a.person.update(dt, now, { moving: mv, seated, low: seated && st.sit - W.groundH(st.x, st.z) > 0.05 && st.sit - W.groundH(st.x, st.z) < 0.42 });
      if (!a.tagSay.hidden && now > a.bubbleUntil) a.tagSay.hidden = true;
      tv.set(g.position.x, g.position.y + 1.95, g.position.z).project(camera);
      const show = me.joined && !zoom && tv.z > -1 && tv.z < 1 && Math.abs(tv.x) < 1.2 && Math.abs(tv.y) < 1.3 && Math.hypot(g.position.x - camera.position.x, g.position.z - camera.position.z) < 30;
      a.tag.hidden = !show; if (show) a.tag.style.transform = 'translate(' + ((tv.x + 1) / 2 * vw).toFixed(1) + 'px,' + ((1 - tv.y) / 2 * vh).toFixed(1) + 'px) translate(-50%,-100%)';
    }
    for (let i = kernels.length - 1; i >= 0; i--) {
      const o = kernels[i], p = o.m.position; o.life += dt; o.v.y -= 9.8 * dt; p.addScaledVector(o.v, dt);
      if (o.indoor) { if (p.z < SCREEN.z + 0.05) { p.z = SCREEN.z + 0.05; o.v.z *= -0.25; o.v.x *= 0.4; } }
      else if (p.x < OUT.x + 0.08 && Math.abs(p.z - OUT.z) < OUT.w / 2 && Math.abs(p.y - OUT.y) < OUT.h / 2 && o.v.x < 0) { p.x = OUT.x + 0.08; o.v.x *= -0.25; o.v.z *= 0.4; }
      const gy = W.groundH(p.x, p.z) + 0.04; if (p.y < gy) { p.y = gy; o.v.set(0, 0, 0); }
      if (o.life > 3.2) { scene.remove(o.m); kernels.splice(i, 1); }
    }
    if (!useVideo && now - lastDraw > 100) { lastDraw = now; drawScreen(); } // การ์ดบนจอวาดใหม่วินาทีละ 10 ครั้งก็พอ
    const inside = zoom || W.inHouse(camera.position.x, camera.position.z);
    placeYt(inside);
    W.update(dt, now, { playing: movie.p, inside, outdoorScreen: !inside && Math.hypot(camera.position.x - OUT.x, camera.position.z - OUT.z) < 30 });
    if (!LITE || now - lastLite > 2500) { lastLite = now; renderer.render(scene, camera); }
    requestAnimationFrame(tick);
  }

  function start() {
    restoreMovie();
    $('enterBtn').disabled = false; $('enterBtn').textContent = 'เริ่มเกม';
    const auto = TEST && QS.get('auto'); // ใช้ตอนทดสอบเท่านั้น: เข้าเกมเองตามชื่อและตำแหน่งที่กำหนด
    if (auto) { const a = auto.split(','); $('nick').value = a[0] || 'ทดสอบ'; if (a.length > 3 && W.inWorld(+a[1], +a[2])) { me.x = +a[1]; me.z = +a[2]; me.yaw = +a[3] || 0; collide(); me.gy = W.groundH(me.x, me.z); } enter(); }
    connect();
    if (document.fonts && document.fonts.load) document.fonts.load('600 38px "Chakra Petch"').then(() => W.drawSigns()).catch(() => {});
    requestAnimationFrame(tick);
  }
  start();
}
// ให้หน้าเริ่มเกมขึ้นจอก่อน แล้วค่อยสร้างฉาก (ใช้เวลาราวหนึ่งถึงสองวินาทีบนมือถือ)
requestAnimationFrame(() => setTimeout(init, 30));
})();
