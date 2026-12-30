/* ตัวเล่น YouTube แบบฝัง ใช้ IFrame Player API ของ YouTube เอง
   ไฟล์นี้ดูแลเฉพาะตัวเล่น: โหลด เปลี่ยนคลิป สั่งเล่น หยุด เลื่อน และคำนวณการบิดกรอบตัวเล่นให้ทับจอในฉาก 3 มิติ
   ส่วนการตัดสินใจว่าเมื่อไรควรเล่นหรือหยุดให้ตรงกับเพื่อนอยู่ใน app.js */
(() => {
'use strict';
const CB = window.CB = window.CB || {};
const BW = 854, BH = 480;                  // ขนาดกรอบตัวเล่นตอนฉายบนจอในฉาก (16:9)
let api = null, player = null, making = false, ready = false, curId = '', state = -1, lastCmd = 0, lastErr = 0;
const cbs = { ready: [], state: [], error: [], blocked: [] };
const fire = (n, v) => { for (const f of cbs[n]) { try { f(v); } catch (e) { if (window.console) console.error(e); } } };
const call = (fn, ...a) => { try { if (player && ready && typeof player[fn] === 'function') return player[fn](...a); } catch (e) {} return undefined; };

function loadApi() {
  if (api) return api;
  api = new Promise((res, rej) => {
    if (window.YT && window.YT.Player) { res(); return; }
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { try { if (prev) prev(); } catch (e) {} res(); };
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.async = true;
    s.onerror = () => { api = null; rej(new Error('iframe_api')); };
    document.head.appendChild(s);
    setTimeout(() => { if (!(window.YT && window.YT.Player)) { api = null; rej(new Error('iframe_api timeout')); } }, 15000);
  });
  return api;
}
/* สร้างตัวเล่นเปล่า (ยังไม่มีคลิป) พอพร้อมแล้ว app.js จะสั่งโหลดคลิปด้วยเวลาปัจจุบัน */
function ensure(host) {
  if (ready || making) return; making = true;
  loadApi().then(() => {
    const el = document.createElement('div'); host.textContent = ''; host.appendChild(el);
    player = new YT.Player(el, {
      width: BW, height: BH,
      playerVars: { playsinline: 1, rel: 0, controls: 1, fs: 1, iv_load_policy: 3, enablejsapi: 1, origin: location.origin },
      events: {
        onReady: () => { ready = true; fire('ready'); },
        onStateChange: e => { state = e.data; fire('state', e.data); },
        onError: e => { lastErr = e.data || -2; fire('error', lastErr); },
        onAutoplayBlocked: () => { fire('blocked'); }                 // เบราว์เซอร์ไม่ยอมให้เริ่มเล่นเอง (ตัวเล่นรุ่นปลายปี 2023 ขึ้นไปแจ้งให้)
      }
    });
  }).catch(() => { making = false; lastErr = -1; fire('error', -1); });
}
// โหลดคลิป: play = true เริ่มเล่นเลย ไม่อย่างนั้นตั้งคิวไว้ที่เวลา start
function load(id, start, play) {
  if (!ready) return; curId = id; lastErr = 0; lastCmd = Date.now(); state = -1;
  const arg = { videoId: id, startSeconds: Math.max(0, +start || 0) };
  if (play) call('loadVideoById', arg); else call('cueVideoById', arg);
}
/* เมทริกซ์ที่บิดกรอบสี่เหลี่ยมกว้าง w สูง h ให้มุมทั้งสี่ไปตกที่จุด p (ซ้ายบน ขวาบน ขวาล่าง ซ้ายล่าง หน่วยพิกเซลบนหน้าจอ) */
function matrix(p, w, h) {
  const x0 = p[0][0], y0 = p[0][1], x1 = p[1][0], y1 = p[1][1], x2 = p[2][0], y2 = p[2][1], x3 = p[3][0], y3 = p[3][1];
  const dx1 = x1 - x2, dx2 = x3 - x2, sx = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, sy = y0 - y1 + y2 - y3, den = dx1 * dy2 - dy1 * dx2;
  if (Math.abs(den) < 1e-7) return null;
  const g = (sx * dy2 - dx2 * sy) / den, k = (dx1 * sy - dy1 * sx) / den;
  const a = x1 - x0 + g * x1, b = x3 - x0 + k * x3, d = y1 - y0 + g * y1, e = y3 - y0 + k * y3;
  return [a / w, d / w, 0, g / w, b / h, e / h, 0, k / h, 0, 0, 1, 0, x0, y0, 0, 1];
}
const area = p => { let s = 0; for (let i = 0; i < 4; i++) { const a = p[i], b = p[(i + 1) % 4]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };

CB.yt = {
  BW, BH, ensure, load, matrix, area,
  ready: () => ready, id: () => curId, state: () => state, error: () => lastErr,
  playing: () => state === 1 || state === 3,
  time: () => { const t = call('getCurrentTime'); return typeof t === 'number' && isFinite(t) ? t : 0; },
  duration: () => { const t = call('getDuration'); return typeof t === 'number' && isFinite(t) ? t : 0; },
  meta: () => { const m = call('getVideoData') || {}; return { id: typeof m.video_id === 'string' ? m.video_id : '', title: typeof m.title === 'string' ? m.title : '', author: typeof m.author === 'string' ? m.author : '', live: m.isLive === true }; },
  play: () => { lastCmd = Date.now(); call('playVideo'); },
  pause: () => { lastCmd = Date.now(); call('pauseVideo'); },
  stop: () => { lastCmd = Date.now(); call('stopVideo'); },
  seek: t => { lastCmd = Date.now(); call('seekTo', Math.max(0, t), true); },
  mute: () => call('mute'), unMute: () => call('unMute'), muted: () => !!call('isMuted'),
  volume: v => call('setVolume', Math.max(0, Math.min(100, Math.round(v)))),
  size: (w, h) => call('setSize', Math.round(w), Math.round(h)),
  cmdAge: () => Date.now() - lastCmd,
  on: (n, f) => { if (cbs[n]) cbs[n].push(f); } // ready, state, error, blocked
};
})();
