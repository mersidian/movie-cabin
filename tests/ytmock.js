/* ตัวเล่น YouTube จำลองสำหรับทดสอบในเครื่อง (เครื่องทดสอบออกเน็ตไป YouTube ไม่ได้) เลียนแบบพฤติกรรมของ IFrame Player API เท่าที่เกมใช้
   window.__yt ใช้ตั้งสถานการณ์: block = '' | 'sound' (เล่นเองได้เฉพาะแบบปิดเสียง) | 'all' (ต้องให้คนแตะ), err = { id: code }, dur = { id: วินาที }, title = { id: ชื่อ } */
(() => {
  const cfg = window.__yt = Object.assign({ block: '', err: {}, dur: {}, title: {}, live: {}, adA: {}, adB: {}, tellBlocked: false, log: [], players: [], readyDelay: 150, bufferDelay: 180 }, window.__yt || {});
  // adA: โฆษณาก่อนคลิปแบบที่ตัวเล่นรายงานว่ากำลังเล่น (เวลาและความยาวเป็นของโฆษณา) adB: แบบที่ตัวเล่นรายงานว่ายังไม่เริ่มตลอดช่วงโฆษณา ทั้งสองแบบไม่รับคำสั่งเลื่อน
  const now = () => performance.now();
  class Player {
    constructor(el, o) {
      this.o = o; this.ev = o.events || {}; this.adSeen = {}; this.ad = ''; this.state = -1; this.id = ''; this.base = 0; this.t0 = 0; this.mutedV = false; this.vol = 100; this.metaOk = false; this.touched = false; this.gen = 0; this.w = o.width; this.h = o.height;
      const f = this.f = document.createElement('div'); f.id = 'ytMock'; f.style.cssText = 'position:relative;width:100%;height:100%;overflow:hidden;background:#10243a;color:#fff;font:700 40px monospace;';
      // ลายทดสอบ: ขอบสี่ด้านคนละสี มุมสี่มุมมีสี่เหลี่ยม ไว้เทียบตำแหน่งกับกรอบจอในฉาก
      f.innerHTML = '<div style="position:absolute;inset:0;border:10px solid;border-color:#ff2d2d #2dff5a #2d6bff #ffe32d"></div>'
        + '<div style="position:absolute;left:0;top:0;width:60px;height:60px;background:#ff00ff"></div><div style="position:absolute;right:0;top:0;width:60px;height:60px;background:#00ffff"></div>'
        + '<div style="position:absolute;right:0;bottom:0;width:60px;height:60px;background:#ffffff"></div><div style="position:absolute;left:0;bottom:0;width:60px;height:60px;background:#ff8800"></div>'
        + '<div id="ytMockTxt" style="position:absolute;left:0;right:0;top:38%;text-align:center"></div>'
        + '<button id="ytMockBtn" style="position:absolute;left:50%;top:70%;transform:translateX(-50%);font:700 22px monospace;padding:8px 16px">PLAY</button>';
      el.replaceWith(f); cfg.players.push(this);
      f.querySelector('#ytMockBtn').addEventListener('click', () => { this.touched = true; if (this.state === 1 || this.state === 3) this.pauseVideo(true); else { this.mutedV = false; this.playVideo(true); } });
      this.paint = setInterval(() => { const x = f.querySelector('#ytMockTxt'); if (x) x.textContent = this.id + ' ' + ['UNSTARTED', 'ENDED', 'PLAYING', 'PAUSED', 'BUFFERING', '', 'CUED'][this.state + 1] + ' ' + this.getCurrentTime().toFixed(1) + (this.mutedV ? ' MUTED' : ''); }, 100);
      setTimeout(() => { this.ready = true; cfg.log.push('ready'); this.ev.onReady && this.ev.onReady({ target: this }); if (o.videoId) this._load(o.videoId, (o.playerVars || {}).start || 0, !!(o.playerVars || {}).autoplay); }, cfg.readyDelay);
    }
    _set(s) { if (this.state === s) return; this.state = s; cfg.log.push('state ' + s); this.ev.onStateChange && this.ev.onStateChange({ data: s, target: this }); }
    _can() { return this.touched || cfg.block === '' || (cfg.block === 'sound' && this.mutedV); }
    _no() { if (cfg.tellBlocked) { cfg.log.push('blocked event'); setTimeout(() => this.ev.onAutoplayBlocked && this.ev.onAutoplayBlocked({ target: this }), 30); } } // tellBlocked: ตัวเล่นแจ้งเหตุการณ์ว่าถูกบล็อก
    _dur() { return cfg.dur[this.id] || 300; }
    _load(id, start, play) {
      const g = ++this.gen; this.id = id; this.base = start || 0; this.metaOk = false; cfg.log.push((play ? 'load ' : 'cue ') + id + ' @' + this.base);
      if (cfg.err[id]) { this._set(-1); setTimeout(() => { if (g === this.gen) { cfg.log.push('error ' + cfg.err[id]); this.ev.onError && this.ev.onError({ data: cfg.err[id], target: this }); } }, 120); return; }
      this._set(-1);
      if (play && this._can()) this._start(g); else { if (play) this._no(); setTimeout(() => { if (g === this.gen && this.state === -1) this._set(play ? -1 : 5); }, 60); }
    }
    _start(g) {
      g = g || this.gen;
      const L = (cfg.adA[this.id] || cfg.adB[this.id]) && !this.adSeen[this.id] ? (cfg.adA[this.id] || cfg.adB[this.id]) : 0;
      if (L) { // โฆษณาก่อนคลิป
        this.adSeen[this.id] = true; this.ad = cfg.adA[this.id] ? 'A' : 'B'; this.adT0 = now(); this.adLen = L; cfg.log.push('ad start ' + this.ad);
        if (this.ad === 'A') { this._set(3); this._set(1); } else this._set(-1);
        setTimeout(() => { if (g !== this.gen) { this.ad = ''; return; } cfg.log.push('ad end'); const a = this.ad; this.ad = ''; if (a === 'A') this._set(0); this._set(-1); this._start(g); }, L * 1000); return;
      }
      this._set(3); setTimeout(() => { if (g !== this.gen || this.state !== 3) return; this.metaOk = true; this.t0 = now(); this._set(1); this._watch(); }, cfg.bufferDelay);
    }
    _watch() { clearInterval(this.endT); this.endT = setInterval(() => { if (this.state !== 1 || this.ad) { clearInterval(this.endT); return; } if (!cfg.live[this.id] && this.getCurrentTime() >= this._dur()) { this.base = this._dur(); clearInterval(this.endT); this._set(0); } }, 100); }
    loadVideoById(a) { cfg.log.push('api loadVideoById'); this._load(a.videoId, a.startSeconds || 0, true); }
    cueVideoById(a) { cfg.log.push('api cueVideoById'); this._load(a.videoId, a.startSeconds || 0, false); }
    playVideo(user) { cfg.log.push('api playVideo' + (user ? ' (tap)' : '')); if (!this.id || cfg.err[this.id] || this.ad) return; if (this.state === 1 || this.state === 3) return; if (!user && !this._can()) { this._no(); return; } if (this.state === 0) this.base = 0; this._start(); }
    pauseVideo() { cfg.log.push('api pauseVideo'); if (this.ad) return; if (this.state === 1 || this.state === 3) { this.base = this.getCurrentTime(); this._set(2); } }
    stopVideo() { cfg.log.push('api stopVideo'); this.gen++; this.base = 0; this._set(5); }
    seekTo(t) {
      cfg.log.push('api seekTo ' + t.toFixed(1)); if (!this.id || cfg.err[this.id] || this.ad) return; t = Math.max(0, Math.min(t, cfg.live[this.id] ? 1e9 : this._dur())); if (cfg.live[this.id] && t > 1e5) t = 5000; // ถ่ายทอดสด: เลื่อนเกินท้าย = ไปที่ภาพล่าสุด
      if (this.state === 2) { this.base = t; return; }                       // หยุดอยู่: ยังหยุดต่อ
      if (this.state === 1 || this.state === 3) { this.base = t; this.gen++; this._start(); return; }
      this.base = t; if (this._can()) this._start();                           // ยังไม่เริ่มหรือคิวอยู่: ของจริงจะเริ่มเล่น
    }
    getCurrentTime() { if (this.ad) return this.ad === 'A' ? (now() - this.adT0) / 1000 : 0; return this.state === 1 ? Math.min(cfg.live[this.id] ? 1e9 : this._dur(), this.base + (now() - this.t0) / 1000) : this.base; }
    getDuration() { if (this.ad) return this.ad === 'A' ? this.adLen : 0; return this.metaOk ? (cfg.live[this.id] ? 6000 : this._dur()) : 0; }
    getVideoData() { return { video_id: this.id, title: this.metaOk || this.state === 5 || this.ad ? (cfg.title[this.id] !== undefined ? cfg.title[this.id] : 'ชื่อคลิป ' + this.id) : '', author: 'ช่องทดสอบ', isLive: !!cfg.live[this.id] }; }
    getPlayerState() { return this.state; }
    mute() { cfg.log.push('api mute'); this.mutedV = true; }
    unMute() { cfg.log.push('api unMute'); this.mutedV = false; if (cfg.block === 'sound' && !this.touched && (this.state === 1 || this.state === 3)) { this.base = this.getCurrentTime(); this._set(2); } } // เบราว์เซอร์หยุดคลิปที่ถูกเปิดเสียงโดยไม่มีการแตะ
    isMuted() { return this.mutedV; }
    setVolume(v) { this.vol = v; cfg.log.push('api setVolume ' + v); } getVolume() { return this.vol; }
    setSize(w, h) { this.w = w; this.h = h; cfg.log.push('api setSize ' + w + 'x' + h); }
    getIframe() { return this.f; } destroy() { clearInterval(this.paint); clearInterval(this.endT); this.f.remove(); }
  }
  window.YT = { Player, PlayerState: { UNSTARTED: -1, ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 } };
})();
