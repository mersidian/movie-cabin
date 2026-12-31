import sys, time, json; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from h import *
E = Env()
NO_GL = "(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/i.test(t) ? null : g.call(this, t, ...a); }; })();"
def dbg(pg): return json.loads(txt(pg, 'dbg'))
try:
    # โหมดตรวจระบบ: เครื่องที่เปิดภาพ 3 มิติไม่ได้ ยังเข้าเกม เชื่อมเพื่อน และเล่นคลิปได้ครบ
    X = E.page('X', room='noglroom001', init=NO_GL, lite=False)
    X.wait_for_function("() => document.getElementById('enterBtn').textContent === 'เปิดฉากไม่ได้'", timeout=30000)
    E.check('1 without 3D support the normal page says so and does not start', not hid(X, 'glErr') and J(X, "document.getElementById('enterBtn').disabled"))
    X.cx.close(); E.errs[:] = [e for e in E.errs if 'WebGL' not in e and 'three.min.js' not in e]   # ข้อความแจ้งว่าเปิด 3 มิติไม่ได้เป็นสิ่งที่คาดไว้
    A = E.page('A', room='noglroom001', init=NO_GL, auto='เอ,-2,0.9,0', extra='nogl=1', lite=False); E.online(A)
    B = E.page('B', room='noglroom001', init=NO_GL, auto='บี,-1,1.2,0', extra='nogl=1', lite=False, w=390, h=844, mobile=True); E.online(B, 2)
    A.bring_to_front(); wait(A, "JSON.parse(document.getElementById('dbg').textContent).net.peers.length === 1", 6000); d = dbg(A)
    E.check('2 system-check mode runs without 3D and shows a status readout', d['net']['up'] and d['net']['peers'] == ['บี'] and d['joined'] and d['movie']['k'] == 'demo', d)
    A.click('[data-open=pTube]'); A.fill('#ytIn', 'https://youtu.be/AAAAAAAAAA1'); A.click('#ytForm button[type=submit]'); time.sleep(0.5); A.click('#mvPlay')
    ok = wait(A, "JSON.parse(document.getElementById('dbg').textContent).yt.state === 1", 8000); A.click('#pRemote [data-close]'); time.sleep(1.2); d = dbg(A)
    E.check('2 a clip plays and the readout reports player state, timing and placement', ok and d['yt']['ready'] and abs(d['yt']['off']) < 1.5 and d['yt']['shown'] == 'in' and d['yt']['seen'] > 0.5 and d['movie']['src'] == 'AAAAAAAAAA1' and d['yt']['title'] == 'ชื่อคลิป AAAAAAAAAA1', d)
    B.bring_to_front(); ok = wait(B, "JSON.parse(document.getElementById('dbg').textContent).yt.state === 1", 8000); d = dbg(B)
    E.check('2 the second device follows', ok and abs(d['yt']['off']) < 1.5 and d['net']['peers'] == ['เอ'], d)
    A.bring_to_front(); A.click('#ctxZoom'); ok = wait(A, "JSON.parse(document.getElementById('dbg').textContent).yt.shown === 'front'", 4000)
    E.check('2 enlarge works in this mode too', ok)
finally:
    E.done()
