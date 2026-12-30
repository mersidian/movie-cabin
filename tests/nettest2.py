import json, os, subprocess, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
CHROME = os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
from playwright.sync_api import sync_playwright
web = subprocess.Popen([sys.executable, '-m', 'http.server', '8766', '--directory', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
def broker(port): return subprocess.Popen(['node', os.path.join(HERE, 'broker.js'), str(port)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
b1, b2 = broker(1884), broker(1885); px = subprocess.Popen(['node', os.path.join(HERE, 'tcpproxy.js'), '1886', '1884'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1.3); fails = []
R1, R2 = 'ws://localhost:1884/mqtt', 'ws://localhost:1885/mqtt'
def check(n, c, g=None):
    print(('ok   ' if c else 'FAIL ') + n + ('' if c else '  -> ' + repr(g)[:600]), flush=True)
    if not c: fails.append(n)
try:
  with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--disable-background-networking'])
    errs = []
    def page(relays, name, room='dual-room'):
        c = b.new_context(); pg = c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.goto('http://localhost:8766/tests/nettest.html')
        pid = pg.evaluate("([room, relays]) => go(room, relays)", [room, relays]); pg.wait_for_function("() => window.st && window.st.up", timeout=15000)
        pg.evaluate("(n) => net.presence({ n, c: '#b5563a', p: [1, 2, 0], s: -1 })", name); return c, pg, pid
    names = lambda P: sorted(x['presence'].get('n', '?') for x in P.evaluate("() => window.peersNow || []"))
    def sees(P, want, timeout=8000):
        try: P.wait_for_function("(w) => JSON.stringify((window.peersNow || []).map(p => p.presence.n).sort()) === JSON.stringify(w)", arg=sorted(want), timeout=timeout); return True
        except Exception: return False
    ca, A, ida = page([R1, R2], 'A'); cb, B, idb = page(['ws://localhost:1886/mqtt', R2], 'B')     # B reaches relay 1 through the proxy
    check('1 two members on both relays meet, both relays named', sees(A, ['B']) and sees(B, ['A']) and A.evaluate("() => net.relay()") == 'localhost และ localhost', (names(A), A.evaluate("() => net.relay()")))
    cc, C, idc = page([R1, 'ws://localhost:1997/mqtt'], 'C'); cd, D, idd = page(['ws://localhost:1996/mqtt', R2], 'D')
    check('2 a member who reaches only one relay still meets everyone who is on it', sees(A, ['B', 'C', 'D']) and sees(C, ['A', 'B']) and sees(D, ['A', 'B']), (names(A), names(C), names(D)))
    check('2 status says connected even with one relay missing', C.evaluate("() => window.st.up && net.relay()") == 'localhost' and D.evaluate("() => net.connected()"))
    time.sleep(3.0); n0 = B.evaluate("() => window.log.length"); A.evaluate("() => net.presence({ say: { x: 'ครั้งเดียว', t: 1 } })"); time.sleep(0.7)
    ups = B.evaluate("(n) => window.log.slice(n)", n0)
    check('3 a message arriving through two relays is applied once', 1 <= len(ups) <= 2 and B.evaluate("() => window.peersNow.find(p => p.presence.n === 'A').presence.say.x") == 'ครั้งเดียว', ups)
    # one member's line to relay 1 breaks: relay 1 announces it, but the member is alive on relay 2
    n0 = A.evaluate("() => window.log.length"); px.terminate(); px.wait(); time.sleep(4.0)
    ev = A.evaluate("(n) => window.log.slice(n).filter(e => e.l.length || e.j.length)", n0)
    check('4 losing one of two lines does not make a member vanish for others', ev == [] and 'B' in names(A) and B.evaluate("() => net.connected() && net.relay()") == 'localhost', (ev, names(A)))
    check('4 the member on the other relay only loses sight of nobody', 'B' in names(D) and 'B' not in names(C) or sees(C, ['A'], 9000), (names(C), names(D)))
    # documents live on both relays
    for P in (A, B, C, D): P.evaluate("() => { watch('movie'); }")
    time.sleep(2.2); A.evaluate("() => net.doc('movie').set({ k: 'yt', src: 'abcdefghijk', rev: 10 })")
    okc = C.evaluate("() => new Promise(r => { const t0 = Date.now(), f = () => window.snaps.movie.some(s => s.e && s.v.rev === 10) ? r(true) : Date.now() - t0 > 4000 ? r(false) : setTimeout(f, 100); f(); })")
    okd = D.evaluate("() => new Promise(r => { const t0 = Date.now(), f = () => window.snaps.movie.some(s => s.e && s.v.rev === 10) ? r(true) : Date.now() - t0 > 4000 ? r(false) : setTimeout(f, 100); f(); })")
    check('5 a house document reaches members on either relay', okc and okd)
    # relay 1 dies completely
    n0 = A.evaluate("() => window.log.length"); b1.terminate(); b1.wait(); time.sleep(3.0)
    ev = A.evaluate("(n) => window.log.slice(n).filter(e => e.l.length || e.j.length)", n0)
    check('6 one relay going down: members on the other carry on without a blip', ev == [] and A.evaluate("() => net.connected() && net.relay()") == 'localhost' and 'B' in names(A) and 'D' in names(A), (ev, names(A)))
    check('6 the member who only had the dead relay times out', sees(A, ['B', 'D'], 12000) and C.evaluate("() => !net.connected()"), names(A))
    A.evaluate("() => net.doc('movie').set({ k: 'demo', rev: 20 })"); time.sleep(0.8)
    check('6 documents keep flowing on the surviving relay', B.evaluate("() => window.snaps.movie.filter(s => s.e).pop().v.rev") == 20 and D.evaluate("() => window.snaps.movie.filter(s => s.e).pop().v.rev") == 20)
    # relay 1 comes back empty: it is refilled, and the lone member returns
    b1 = broker(1884)
    check('7 the returning relay is rejoined and its member comes back', sees(A, ['B', 'C', 'D'], 45000) and A.evaluate("() => net.relay()") == 'localhost และ localhost', (names(A), A.evaluate("() => net.relay()")))
    okc = C.evaluate("() => new Promise(r => { const t0 = Date.now(), f = () => window.snaps.movie.some(s => s.e && s.v.rev === 20) ? r(true) : Date.now() - t0 > 9000 ? r(false) : setTimeout(f, 100); f(); })")
    check('7 the member who missed the change gets the newest document from the refilled relay', okc, C.evaluate("() => window.snaps.movie.slice(-3)"))
    ce, Ev, ide = page([R1], 'E', room='dual-room'); Ev.evaluate("() => { watch('movie'); }")
    oke = Ev.evaluate("() => new Promise(r => { const t0 = Date.now(), f = () => window.snaps.movie.some(s => s.e && !s.c && s.v.rev === 20) ? r(true) : Date.now() - t0 > 6000 ? r(false) : setTimeout(f, 100); f(); })")
    check('7 a newcomer on the refilled relay alone finds the document stored there', oke, Ev.evaluate("() => window.snaps.movie"))
    # leaving
    n0 = A.evaluate("() => window.log.length"); D.evaluate("() => net.close()"); ok = sees(A, ['B', 'C', 'E'], 3000)
    check('8 leaving is seen at once (member on one relay)', ok, names(A))
    t0 = time.time(); B.evaluate("() => net.close()"); ok = sees(A, ['C', 'E'], 3000)
    check('8 leaving is seen at once (member on two relays, one line already broken)', ok and time.time() - t0 < 3, names(A))
    ca2, F, idf = page([R1, R2], 'F'); sees(A, ['C', 'E', 'F']); t0 = time.time(); ca2.close(); ok = sees(A, ['C', 'E'], 6000)
    check('8 a closed tab on two relays disappears quickly', ok and time.time() - t0 < 6, (names(A), time.time() - t0))
    b.close()
    if errs: print('PAGE ERRORS', errs[:5])
finally:
    for x in (web, b1, b2, px):
        try: x.terminate()
        except Exception: pass
print('FAILS:', fails or 'none')
