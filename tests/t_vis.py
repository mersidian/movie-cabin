import sys, time, io, math; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from h import *
from PIL import Image
E = Env()
PTS = "(() => { const b = document.getElementById('ytBox'), m = new DOMMatrix(getComputedStyle(b).transform), w = b.offsetWidth, h = b.offsetHeight, f = (x, y) => { const p = m.transformPoint(new DOMPoint(x, y, 0, 1)); return [p.x / p.w, p.y / p.w]; }; return { c: [f(30, 30), f(w - 30, 30), f(w - 30, h - 30), f(30, h - 30)], mid: f(w / 2, h * 0.2), box: [w, h], cls: document.getElementById('ytLayer').className }; })()"
COL = {'TL': (255, 0, 255), 'TR': (0, 255, 255), 'BR': (255, 255, 255), 'BL': (255, 136, 0)}
def near(a, b, tol=40): return all(abs(x - y) <= tol for x, y in zip(a[:3], b))
def shot(pg, name):
    png = pg.screenshot(path=__import__('os').path.join(SHOTS, name + '.png')); return Image.open(io.BytesIO(png)).convert('RGB')
def corners(pg, name):
    time.sleep(0.5); p = J(pg, PTS); im = shot(pg, name); W, H = im.size; out = {}
    for k, (x, y) in zip(('TL', 'TR', 'BR', 'BL'), p['c']):
        out[k] = im.getpixel((int(round(x)), int(round(y)))) if 0 <= x < W and 0 <= y < H else None
    mx, my = p['mid']; out['mid'] = im.getpixel((int(mx), int(my))) if 0 <= mx < W and 0 <= my < H else None
    return p, out
try:
    A = E.page('A', room='visroom001', auto='เอ,-2,0.9,0', lite=False); E.online(A)
    A.click('[data-open=pTube]'); A.fill('#ytIn', 'https://youtu.be/AAAAAAAAAA1'); A.click('#ytForm button[type=submit]'); time.sleep(0.5); A.click('#mvPlay')
    wait(A, "window.__yt.players[0].state === 1", 15000); A.click('#pRemote [data-close]'); time.sleep(1.5)
    p, c = corners(A, 'v1_indoor')
    E.check('1 indoors: the player shows through the indoor screen, corners on target', p['cls'] == '' and J(A, "window.__dbg.hole()") == {'in': True, 'out': False} and all(c[k] and near(c[k], COL[k]) for k in ('TL', 'TR')) and near(c['mid'], (16, 36, 58), 30), (p, c))
    E.check('1 indoors: lower corners too (unless furniture covers them)', all(c[k] and near(c[k], COL[k]) for k in ('BR', 'BL')), c)
    # walk closer and to the side: the picture stays glued to the screen
    J(A, "window.__dbg.go(1.6, -1.2, 0.95, 0.12)"); p, c = corners(A, 'v2_indoor_side')
    E.check('2 from the side at an angle the corners still land on the screen', p['cls'] == '' and sum(1 for k in COL if c[k] and near(c[k], COL[k])) >= 3, (p, c))
    # look away: layer hidden, sound continues
    J(A, "window.__dbg.go(-2, 0.9, Math.PI, 0)"); time.sleep(0.8); im = shot(A, 'v3_away')
    E.check('3 looking away hides the layer but the clip keeps playing', J(A, "document.getElementById('ytLayer').className") == 'off' and J(A, "window.__dbg.hole()") == {'in': False, 'out': False} and pl(A)['s'] == 1 and getattr(A, 'x', 1), (J(A, "document.getElementById('ytLayer').className"), pl(A)))
    # outdoors at the lawn cinema
    J(A, "window.__dbg.go(-17.5, 8.5, Math.PI / 2, 0.16)"); p, c = corners(A, 'v4_outdoor')
    E.check('4 outdoors: the player moves to the outdoor sheet', p['cls'] == '' and J(A, "window.__dbg.hole()") == {'in': False, 'out': True} and all(c[k] and near(c[k], COL[k]) for k in ('TL', 'TR')) and near(c['mid'], (16, 36, 58), 30), (p, c))
    v_near = pl(A)['vol']; J(A, "window.__dbg.go(6, 14, Math.PI / 2, 0.05)"); time.sleep(1.6); v_far = pl(A)['vol']
    E.check('4 walking away from the outdoor screen lowers the volume', v_near == 100 and 14 <= v_far < 60, (v_near, v_far))
    p, c = corners(A, 'v5_outdoor_far')
    J(A, "window.__dbg.go(-2, 0.9, 0, 0)"); time.sleep(1.6)
    E.check('4 back inside the volume returns', pl(A)['vol'] == 100 and J(A, "window.__dbg.hole()") == {'in': True, 'out': False}, pl(A))
    # a friend standing in front of the screen covers part of the picture
    B = E.page('B', room='visroom001', auto='บี,-2,-2.6,3.14', lite=True); E.online(B, 2, 90000); A.bring_to_front(); wait(A, "window.__dbg.names().length === 1", 60000); time.sleep(4.0)
    im = shot(A, 'v6_friend_in_front')
    E.check('5 friend in the house', J(A, "window.__dbg.names()") == ['บี'])
    # enlarged player on a desktop window
    A.click('#ctxZoom'); time.sleep(0.8); r = J(A, "(() => { const b = document.getElementById('ytBox').getBoundingClientRect(), t = document.getElementById('tabs').getBoundingClientRect(), z = document.getElementById('ctxZoom').getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height, r: b.right, bt: b.bottom, tabsL: t.left, zoomT: z.top, vw: innerWidth, vh: innerHeight }; })()")
    shot(A, 'v7_front_desktop')
    E.check('6 enlarged on desktop: big, 16:9, clear of the menu and the button row', r['w'] > 800 and abs(r['w'] / r['h'] - 16 / 9) < 0.02 and r['r'] <= r['tabsL'] - 4 and r['bt'] <= r['zoomT'] and r['y'] >= 46 and J(A, "window.__dbg.hole()") == {'in': False, 'out': False}, r)
    el = J(A, "(() => { const b = document.getElementById('ytBox').getBoundingClientRect(), e = document.elementFromPoint(b.left + b.width / 2, b.top + b.height * 0.7); return e && (e.id || e.tagName); })()")
    E.check('6 the real player receives clicks when enlarged', el == 'ytMockBtn', el)
    A.click('#ctxZoom'); time.sleep(0.6)
    el = J(A, "(() => { const e = document.elementFromPoint(innerWidth / 2, innerHeight * 0.4); return e && (e.id || e.tagName); })()")
    E.check('6 back in the scene the game receives clicks, not the player', el == 'gl' and J(A, "document.getElementById('ytLayer').className") == '', el)
    A.cx.close(); B.cx.close()
    # phones
    for name, w, h in (('portrait', 390, 844), ('small', 360, 640), ('landscape', 844, 390)):
        M = E.page('M' + name, room='vis' + name + '01', auto='โมบาย,-2,%s,0' % ('3.4' if h > w else '0.9'), w=w, h=h, mobile=True, lite=False); E.online(M)
        M.click('[data-open=pTube]'); M.fill('#ytIn', 'https://youtu.be/AAAAAAAAAA1'); M.click('#ytForm button[type=submit]'); time.sleep(0.5); M.click('#mvPlay')
        wait(M, "window.__yt.players[0].state === 1", 15000); shot(M, 'm_' + name + '_remote'); M.click('#pRemote [data-close]'); time.sleep(1.2)
        p, c = corners(M, 'm_' + name + '_3d')
        E.check('7 %s phone: picture on the in-game screen' % name, p['cls'] == '' and sum(1 for k in COL if c[k] and near(c[k], COL[k])) >= 2 and near(c['mid'], (16, 36, 58), 30), (p, c))
        M.click('#ctxZoom'); time.sleep(0.8); shot(M, 'm_' + name + '_front')
        r = J(M, "(() => { const b = document.getElementById('ytBox').getBoundingClientRect(), t = document.getElementById('tabs').getBoundingClientRect(), z = document.getElementById('ctxZoom').getBoundingClientRect(), j = document.getElementById('joy'); return { x: b.left, y: b.top, w: b.width, h: b.height, r: b.right, bt: b.bottom, tabsL: t.left, tabsB: t.bottom, zoomT: z.top, joy: getComputedStyle(j).display, vw: innerWidth, vh: innerHeight }; })()")
        clear_tabs = r['r'] <= r['tabsL'] or r['y'] >= r['tabsB']
        E.check('7 %s phone enlarged: at least 200 px, on screen, clear of menu and buttons, joystick put away' % name, r['w'] >= 200 and r['h'] >= 200 and r['x'] >= -1 and r['r'] <= r['vw'] + 1 and clear_tabs and r['bt'] <= r['zoomT'] + 1 and r['joy'] == 'none', r)
        M.click('#ctxZoom'); time.sleep(0.5)
        E.check('7 %s phone: shrink restores the controls' % name, J(M, "getComputedStyle(document.getElementById('joy')).display") != 'none' and J(M, "document.getElementById('ytLayer').className") == '')
        M.cx.close()
finally:
    E.done()
