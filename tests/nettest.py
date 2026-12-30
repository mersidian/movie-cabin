import json, os, subprocess, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
CHROME = os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
from playwright.sync_api import sync_playwright
web = subprocess.Popen([sys.executable, '-m', 'http.server', '8766', '--directory', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
brk = subprocess.Popen(['node', os.path.join(HERE, 'broker.js'), '1884'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1.2); fails = []
def check(n, c, g=None):
    print(('ok   ' if c else 'FAIL ') + n + ('' if c else '  -> ' + repr(g)[:500]))
    if not c: fails.append(n)
try:
  with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--disable-background-networking'])
    errs = []
    def page():
        c = b.new_context(); pg = c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('console', lambda m: errs.append(m.text[:300]) if m.type == 'error' and 'favicon' not in m.text else None); pg.goto('http://localhost:8766/tests/nettest.html'); return c, pg
    ca, A = page(); cb, B = page(); cc, C = page()
    ida = A.evaluate("() => go('room-one')"); idb = B.evaluate("() => go('room-one')"); idc = C.evaluate("() => go('other-room')")
    A.wait_for_function("() => window.st && window.st.up"); B.wait_for_function("() => window.st && window.st.up"); C.wait_for_function("() => window.st && window.st.up")
    check('1 connected and relay named', A.evaluate("() => net.connected() && net.relay()") == 'localhost', A.evaluate("() => net.relay()"))
    A.evaluate("() => net.presence({ n: 'เอ', c: '#b5563a', p: [1, 2, 0.5], s: -1 })"); B.evaluate("() => net.presence({ n: 'บี', c: '#4f7f96', p: [3, 4, 1], s: 2 })")
    A.wait_for_function("() => (window.peersNow || []).length === 1 && window.peersNow[0].presence.n === 'บี'", timeout=6000)
    B.wait_for_function("() => (window.peersNow || []).length === 1 && window.peersNow[0].presence.n === 'เอ'", timeout=6000)
    pa = A.evaluate("() => window.peersNow[0]"); pb = B.evaluate("() => window.peersNow[0]")
    check('2 both see each other with pose and state', pa['peer'] == idb and pa['presence']['p'] == [3, 4, 1] and pa['presence']['s'] == 2 and pb['presence']['p'] == [1, 2, 0.5] and pb['presence']['c'] == '#b5563a', (pa, pb))
    check('2 another room sees nobody', C.evaluate("() => (window.peersNow || []).length") == 0 and C.evaluate("() => window.log.length") == 0)
    A.evaluate("() => { net.presence({ p: [9, 9, 0] }); net.presence({ say: { x: 'หวัดดี', t: 5 } }); }")
    B.wait_for_function("() => window.peersNow[0].presence.p[0] === 9 && window.peersNow[0].presence.say && window.peersNow[0].presence.say.x === 'หวัดดี'", timeout=4000)
    A.evaluate("() => net.presence({ say: null })"); B.wait_for_function("() => !window.peersNow[0].presence.say", timeout=4000)
    check('3 updates and field removal travel', B.evaluate("() => window.peersNow[0].presence.n") == 'เอ')
    # late joiner gets presence via hello
    cd, D = page(); D.evaluate("() => go('room-one')"); D.wait_for_function("() => (window.peersNow || []).length === 2 && window.peersNow.every(p => p.presence.n && p.presence.p)", timeout=6000)
    check('4 late joiner learns everyone quickly', sorted(x['presence']['n'] for x in D.evaluate("() => window.peersNow")) == sorted(['เอ', 'บี']))
    check('4 quiet joiner is not shown to others', A.evaluate("() => window.peersNow.length") == 1)
    # documents
    for P in (A, B, D): P.evaluate("() => { watch('movie'); watch('decor'); }")
    A.wait_for_function("() => window.snaps.movie.length >= 1", timeout=6000)
    s0 = A.evaluate("() => window.snaps.movie")
    check('5 empty doc reported as absent from the network', s0[-1]['e'] is False and s0[-1]['c'] is False, s0)
    A.evaluate("() => net.doc('movie').set({ k: 'yt', src: 'abcdefghijk', rev: 100 })")
    B.wait_for_function("() => window.snaps.movie.some(s => s.e && s.v.rev === 100)", timeout=4000)
    check('5 doc reaches others live', B.evaluate("() => window.snaps.movie.filter(s => s.e).pop()") == {'e': True, 'c': False, 'v': {'k': 'yt', 'src': 'abcdefghijk', 'rev': 100}})
    B.evaluate("() => net.doc('movie').set({ k: 'demo', rev: 50 })"); time.sleep(0.8)
    va = A.evaluate("() => window.snaps.movie.filter(s => s.e).pop().v")
    check('6 a write with an old rev is bumped past the current one', va['k'] == 'demo' and va['rev'] == 101, va)
    ce, E = page(); E.evaluate("() => go('room-one')"); E.evaluate("() => watch('movie')")
    E.wait_for_function("() => window.snaps.movie.some(s => s.e && !s.c)", timeout=6000)
    check('7 newcomer gets the stored doc', E.evaluate("() => window.snaps.movie.filter(s => s.e).pop().v") == {'k': 'demo', 'rev': 101})
    check('7 other room does not get it', C.evaluate("() => { watch('movie'); return new Promise(r => setTimeout(() => r(window.snaps.movie.filter(s => s.e).length), 2500)); }") == 0)
    # leave
    B.evaluate("() => net.close()"); A.wait_for_function("() => window.peersNow.length === 0", timeout=5000)
    check('8 leaving is seen at once', A.evaluate("() => window.log[window.log.length - 1].l.length") == 1)
    # a vanished tab times out through the broker's last-will
    ca2, F = page(); idf = F.evaluate("() => go('room-one')"); F.evaluate("() => net.presence({ n: 'เอฟ', c: '#5f7d57', p: [0, 0, 0], s: -1 })")
    A.wait_for_function("() => window.peersNow.some(p => p.presence.n === 'เอฟ')", timeout=5000)
    ca2.close(); A.wait_for_function("() => !window.peersNow.some(p => p.presence.n === 'เอฟ')", timeout=14000)
    check('9 closed tab disappears', True)
    # the relay loses its stored copy (restart): a returning member's device puts it back
    A.evaluate("() => net.doc('decor').set({ wall: 2, rev: 7 })"); time.sleep(0.5)
    brk.terminate(); brk.wait(); time.sleep(0.5)
    brk = subprocess.Popen(['node', os.path.join(HERE, 'broker.js'), '1884'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    A.wait_for_function("() => window.st && window.st.up", timeout=25000); D.wait_for_function("() => window.st && window.st.up", timeout=25000)
    A.evaluate("() => net.presence({ p: [5, 5, 0] })")
    D.wait_for_function("() => (window.peersNow || []).some(p => p.presence.p && p.presence.p[0] === 5)", timeout=12000)
    check('10 reconnects by itself after the relay restarts', True)
    cg, G = page(); G.evaluate("() => go('room-one')"); G.evaluate("() => { watch('decor'); watch('movie'); }")
    G.wait_for_function("() => window.snaps.decor.some(s => s.e) && window.snaps.movie.some(s => s.e)", timeout=12000)
    check('10 docs restored from the devices of members', G.evaluate("() => [window.snaps.decor.filter(s => s.e).pop().v, window.snaps.movie.filter(s => s.e).pop().v]") == [{'wall': 2, 'rev': 7}, {'k': 'demo', 'rev': 101}])
    # garbage and foreign messages are ignored
    A.evaluate("""async () => { const c = new Paho.Client('localhost', 1884, '/mqtt', 'evil' + Math.random()); await new Promise(r => c.connect({ onSuccess: r })); const base = 'mvcabin1/'; 
       window.evil = c; c.subscribe('mvcabin1/#'); c.onMessageArrived = m => { (window.sniff = window.sniff || []).push([m.destinationName, m.payloadBytes.length, new TextDecoder().decode(m.payloadBytes).includes('หวัดดี')]); }; }""")
    D.evaluate("() => net.presence({ n: 'ดี', c: '#7b6aa6', p: [1, 1, 1], s: -1, say: { x: 'หวัดดี ความลับ', t: 9 } })"); time.sleep(1.5)
    sn = A.evaluate("() => window.sniff || []")
    check('11 an outsider on the relay sees only unreadable bytes', len(sn) > 0 and not any(x[2] for x in sn) and all('room-one' not in x[0] for x in sn), sn[:3])
    topic = sn[0][0].rsplit('/', 2)[0]
    A.evaluate("([t]) => { const m = new Paho.Message('{\"k\":\"yt\",\"rev\":999999999999999}'); m.destinationName = t + '/d/movie'; m.retained = true; window.evil.send(m); const m2 = new Paho.Message(new Uint8Array(60)); m2.destinationName = t + '/p/zzzzzzzzzzzz'; window.evil.send(m2); }", [topic]); time.sleep(1.2)
    check('11 forged messages are dropped', G.evaluate("() => window.snaps.movie.filter(s => s.e).pop().v.rev") == 101 and not any(p['peer'] == 'zzzzzzzzzzzz' for p in G.evaluate("() => window.peersNow || []")))
    print('\n'.join(dict.fromkeys(errs)) or 'no page errors')
    b.close()
finally:
    web.terminate(); brk.terminate()
print('FAILS:', fails or 'none')
