# ตัวช่วยร่วมของชุดทดสอบ: เปิดเว็บในเครื่อง ตัวกลางจำลอง และเบราว์เซอร์ (ดูวิธีรันใน README หัวข้อทดสอบ)
import json, os, subprocess, sys, time, base64
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); SHOTS = os.path.join(HERE, 'shots'); os.makedirs(SHOTS, exist_ok=True)
CHROME = os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
from playwright.sync_api import sync_playwright
MOCK = open(os.path.join(HERE, 'ytmock.js'), encoding='utf-8').read()
PNG = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==')
class Env:
    def __init__(self, web_port=8766, relay_port=1884):
        self.wp, self.rp = web_port, relay_port
        self.web = subprocess.Popen([sys.executable, '-m', 'http.server', str(web_port), '--directory', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        self.brk = subprocess.Popen(['node', os.path.join(HERE, 'broker.js'), str(relay_port)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        time.sleep(1.3); self.fails = []; self.errs = []; self.n = 0
        self.pw = sync_playwright().start()
        self.b = self.pw.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--disable-background-networking', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'])
    def check(self, name, cond, got=None):
        self.n += 1; print(('ok   ' if cond else 'FAIL ') + name + ('' if cond else '  -> ' + repr(got)[:700]), flush=True)
        if not cond: self.fails.append(name)
    def page(self, name, room='testroom01', auto='', w=1280, h=720, mobile=False, yt=None, mock=True, relay=None, extra='', init='', api=None, hash_=True, clockoff=0, lite=True):
        c = self.b.new_context(viewport={'width': w, 'height': h}, has_touch=mobile, is_mobile=mobile)
        apilog = []
        def route(r):
            u = r.request.url
            if 'localhost' in u: return r.continue_()
            if 'i.ytimg.com' in u: return r.fulfill(status=200, content_type='image/png', body=PNG)
            if 'googleapis.com/youtube/v3' in u and api is not None:
                apilog.append(u); st, body = api(u); return r.fulfill(status=st, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(body))
            return r.abort()
        c.route('**/*', route)
        pg = c.new_page(); pg.apilog = apilog
        if clockoff: pg.add_init_script("(() => { const D = Date, off = %d, now = () => D.now() + off; class F extends D { constructor(...a) { if (a.length) super(...a); else super(now()); } static now() { return now(); } } window.Date = F; })();" % clockoff)
        if init: pg.add_init_script(init)
        if mock:
            if yt: pg.add_init_script('window.__yt = ' + json.dumps(yt) + ';')
            pg.add_init_script(MOCK)
        def onerr(e): self.errs.append(name + ' PAGEERR ' + str(e)[:400])
        def oncon(m):
            if m.type == 'error' and not any(k in m.text for k in ('ERR_FAILED', 'favicon', 'ERR_CONNECTION_REFUSED', 'ERR_BLOCKED_BY_CLIENT', 'net::ERR_ABORTED', 'status of 403', 'status of 400')): self.errs.append(name + ' CONSOLE ' + m.text[:400])
        pg.on('pageerror', onerr); pg.on('console', oncon)
        url = 'http://localhost:%d/index.html?relay=%s' % (self.wp, relay or 'ws://localhost:%d/mqtt' % self.rp)
        if auto: url += '&auto=' + auto
        if extra: url += '&' + extra
        if lite: url += '&lite=1'
        if hash_: url += '#r=' + room
        pg.goto(url); pg.cx = c
        if auto:
            pg.wait_for_function("() => window.__dbg && !document.getElementById('hud').hidden", timeout=40000)
        return pg
    def online(self, pg, n=None, timeout=15000):
        pg.wait_for_function("() => document.getElementById('who').textContent.startsWith('ผู้เล่น')" if n is None else "() => document.getElementById('who').textContent === 'ผู้เล่น %d'" % n, timeout=timeout)
    def restart_relay(self):
        self.brk.terminate(); self.brk.wait(); time.sleep(0.4)
        self.brk = subprocess.Popen(['node', os.path.join(HERE, 'broker.js'), str(self.rp)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1.0)
    def done(self):
        try: self.b.close(); self.pw.stop()
        finally: self.web.terminate(); self.brk.terminate()
        for e in self.errs[:30]: print('PAGE-ERROR ' + e)
        print('checks %d  FAILS: %s  page errors: %d' % (self.n, self.fails or 'none', len(self.errs)))
def J(pg, expr): return pg.evaluate('() => (' + expr + ')')
def mv(pg): return J(pg, "(() => { const m = window.__dbg.movie(); return Object.assign({}, m, { now: window.__dbg.pos() }); })()")
def pl(pg): return J(pg, "(() => { const p = window.__yt.players[0]; return p ? { id: p.id, s: p.state, t: p.getCurrentTime(), muted: p.mutedV, vol: p.vol } : null; })()")
def off(pg): return J(pg, "(() => { const p = window.__yt.players[0]; return p ? p.getCurrentTime() - window.__dbg.pos() : null; })()")  # ตัวเล่นนำหรือตามนาฬิกากลางกี่วินาที (อ่านพร้อมกันในจังหวะเดียว)
def ytst(pg): return J(pg, "window.__dbg.yt()")
def log(pg): return J(pg, "window.__yt.log")
def txt(pg, id_): return J(pg, "document.getElementById('%s').textContent" % id_)
def hid(pg, id_): return J(pg, "document.getElementById('%s').hidden" % id_)
def wait(pg, expr, timeout=8000):
    try: pg.wait_for_function('() => (' + expr + ')', timeout=timeout); return True
    except Exception: return False
