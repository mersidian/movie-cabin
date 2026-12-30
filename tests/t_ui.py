import sys, time, json, urllib.parse; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from h import *
E = Env()
KEY = 'TESTONLY_' + 'k' * 30          # not a real key: a made-up value for this local test
def api(u):
    q = urllib.parse.parse_qs(urllib.parse.urlparse(u).query); term = (q.get('q') or [''])[0]
    if q.get('key') != [KEY]: return 400, {'error': {'code': 400, 'message': 'API key not valid. Please pass a valid API key.', 'errors': [{'reason': 'badRequest'}], 'status': 'INVALID_ARGUMENT', 'details': [{'reason': 'API_KEY_INVALID'}]}}
    if '/videos' in u:
        return 200, {'items': [{'id': 'POPULAR0001', 'snippet': {'title': 'เพลงฮิตประจำสัปดาห์', 'channelTitle': 'ช่องเพลง'}}, {'id': 'POPULAR0002', 'snippet': {'title': 'Tom &amp; Jerry&#39;s &lt;img src=x onerror=&quot;window.__pwn=1&quot;&gt; day', 'channelTitle': '&lt;b&gt;bold&lt;/b&gt; channel'}}, {'id': 'POPULAR0003', 'snippet': {'title': 'raw <img src=x onerror="window.__pwn=7"><script>window.__pwn=8</script> tags', 'channelTitle': 'x'}}, {'id': 'bad id', 'snippet': {'title': 'broken'}}]}
    if term == 'quota': return 403, {'error': {'code': 403, 'message': 'The request cannot be completed because you have exceeded your quota.', 'errors': [{'reason': 'quotaExceeded', 'domain': 'youtube.quota'}]}}
    if term == 'referer': return 403, {'error': {'code': 403, 'message': 'Requests from referer http://localhost:8766/ are blocked.', 'errors': [{'reason': 'forbidden'}], 'status': 'PERMISSION_DENIED', 'details': [{'reason': 'API_KEY_HTTP_REFERRER_BLOCKED'}]}}
    if term == 'disabled': return 403, {'error': {'code': 403, 'message': 'YouTube Data API v3 has not been used in project 1 before or it is disabled.', 'errors': [{'reason': 'accessNotConfigured'}], 'status': 'PERMISSION_DENIED'}}
    if term == 'ว่าง': return 200, {'items': []}
    return 200, {'items': [{'id': {'kind': 'youtube#video', 'videoId': 'SEARCHRES01'}, 'snippet': {'title': 'ผลค้น ' + term + ' ตัวที่หนึ่ง', 'channelTitle': 'ช่องแมว'}}, {'id': {'videoId': 'SEARCHRES02'}, 'snippet': {'title': 'ผลค้นที่สอง', 'channelTitle': 'ช่องสอง'}}]}
try:
    # ---------- entry screen, house code, coming back
    X = E.page('X', hash_=False); X.wait_for_function("() => !document.getElementById('enterBtn').disabled", timeout=40000)
    code = J(X, "location.hash")
    E.check('1 opening without a code makes a house and puts its code in the address', len(code) == 17 and code.startswith('#r=') and 'นี่คือบ้านของคุณ' in txt(X, 'roomNote') and J(X, "localStorage.getItem('mc.room')") == code[3:], (code, txt(X, 'roomNote')))
    E.check('1 start button ready, HUD hidden, no player or relay chatter needed yet', txt(X, 'enterBtn') == 'เริ่มเกม' and hid(X, 'hud') and hid(X, 'invite') and J(X, "!window.YT || !window.__yt.players.length"))
    X.fill('#nick', 'เจ้าบ้าน'); X.click('#enterBtn'); X.wait_for_function("() => !document.getElementById('hud').hidden"); E.online(X)
    E.check('1 after entering: HUD, invite button and player count', not hid(X, 'invite') and txt(X, 'who') == 'ผู้เล่น 1' and hid(X, 'entry'))
    X.goto('http://localhost:8766/index.html?relay=ws://localhost:1884/mqtt&lite=1'); X.wait_for_function("() => !document.getElementById('enterBtn').disabled", timeout=40000)
    E.check('1 coming back without the code returns to the same house and remembers the name', J(X, "location.hash") == code and J(X, "document.getElementById('nick').value") == 'เจ้าบ้าน', J(X, "location.hash"))
    Y = E.page('Y', room=code[3:]); Y.wait_for_function("() => !document.getElementById('enterBtn').disabled", timeout=40000)
    E.check('1 a friend opening the link is told so', 'เข้าบ้านจากลิงก์' in txt(Y, 'roomNote'), txt(Y, 'roomNote'))
    Y.cx.close()
    # ---------- invite link and a brand-new house
    X.cx.grant_permissions(['clipboard-read', 'clipboard-write']); X.click('#enterBtn'); E.online(X); X.bring_to_front()
    X.click('#invite'); time.sleep(0.6); link = 'http://localhost:8766/index.html' + code
    clip = J(X, "navigator.clipboard.readText()")
    E.check('2 invite copies the house link', clip == link and not hid(X, 'pWho') and 'คัดลอกลิงก์ของบ้านแล้ว' in txt(X, 'toast'), (clip, txt(X, 'toast')))
    E.check('2 players panel names the relay and the encryption', 'localhost' in txt(X, 'whoNote') and 'เข้ารหัส' in txt(X, 'whoNote') and 'เจ้าบ้าน (คุณ)' in txt(X, 'roster'), (txt(X, 'whoNote'), txt(X, 'roster')))
    X.click('#newRoom'); time.sleep(0.3)
    E.check('3 new house asks to confirm first', J(X, "location.hash") == code and not hid(X, 'newNote') and txt(X, 'newRoom') == 'ยืนยันสร้างบ้านใหม่', (J(X, "location.hash"), txt(X, 'newRoom')))
    with X.expect_navigation(timeout=40000): X.click('#newRoom')
    X.wait_for_function("() => document.getElementById('enterBtn') && !document.getElementById('enterBtn').disabled", timeout=40000); time.sleep(0.5)
    code2 = J(X, "location.hash")
    E.check('3 second press opens a different empty house and remembers it', code2 != code and len(code2) == 17 and J(X, "localStorage.getItem('mc.room')") == code2[3:] and not hid(X, 'entry'), code2)
    X.cx.close()
    N = E.page('N', room='noclip00001', auto='ไม่มีสิทธิ์,0,1,0'); E.online(N); N.bring_to_front(); N.click('#invite'); time.sleep(0.8)
    E.check('2 when copying is not allowed the link is shown to copy by hand', (not hid(N, 'inviteUrl') and J(N, "document.getElementById('inviteUrl').value") == 'http://localhost:8766/index.html#r=noclip00001') or 'คัดลอกลิงก์ของบ้านแล้ว' in txt(N, 'toast'), (hid(N, 'inviteUrl'), txt(N, 'toast')))
    N.cx.close()
    # ---------- search: without a key, with a key, errors, sharing
    A = E.page('A', room='uiroom00001', auto='เอ,-2,0.6,0', api=api); E.online(A)
    B = E.page('B', room='uiroom00001', auto='บี,-1,1.2,0', w=390, h=844, mobile=True, api=api); E.online(B, 2)
    A.bring_to_front(); A.click('[data-open=pTube]'); A.fill('#tqIn', 'แมว ตลก'); time.sleep(0.3)
    E.check('4 no key: search leads out to YouTube', hid(A, 'tqFind') and J(A, "document.getElementById('tqGo').href") == 'https://www.youtube.com/results?search_query=' + urllib.parse.quote('แมว ตลก') and J(A, "document.getElementById('tqGo').classList.contains('go')") and 'ตั้งค่าด้านล่าง' in txt(A, 'tqNote') and hid(A, 'tRes') and len(A.apilog) == 0, (txt(A, 'tqNote'), A.apilog))
    A.fill('#tqIn', ''); A.click('#tSet summary'); A.fill('#keyIn', 'short'); A.click('#keyForm button[type=submit]'); time.sleep(0.3)
    E.check('5 a malformed key is refused', 'รูปแบบคีย์ไม่ถูกต้อง' in txt(A, 'keyNote') and J(A, "localStorage.getItem('mc.ytkey')") is None and len(A.apilog) == 0, txt(A, 'keyNote'))
    A.fill('#keyIn', KEY); A.click('#keyForm button[type=submit]')
    ok = wait(A, "!document.getElementById('tRes').hidden && document.querySelectorAll('#tRes .clip').length === 3", 6000)
    rows = J(A, "[...document.querySelectorAll('#tRes .clip')].map(c => ({ t: c.querySelector('b').textContent, m: c.querySelector('small').textContent, img: c.querySelector('img').src, kids: c.querySelectorAll('b *, small *').length }))")
    E.check('5 saving a key turns on in-game search and loads the popular list', ok and not hid(A, 'tqFind') and J(A, "document.getElementById('keyIn').value") == '' and 'บันทึกคีย์ในเครื่องนี้แล้ว' in txt(A, 'keyNote') and txt(A, 'tqNote') == 'ยอดนิยมตอนนี้' and J(A, "localStorage.getItem('mc.ytkey')") == KEY, (txt(A, 'keyNote'), txt(A, 'tqNote'), rows))
    E.check('5 titles are decoded and shown as plain text, bad ids dropped', rows[0]['t'] == 'เพลงฮิตประจำสัปดาห์' and rows[0]['m'] == 'ช่องเพลง' and rows[1]['t'] == """Tom & Jerry's <img src=x onerror="window.__pwn=1"> day""" and rows[1]['m'] == '<b>bold</b> channel' and rows[1]['kids'] == 0 and rows[2]['kids'] == 0 and 'raw' in rows[2]['t'] and J(A, "window.__pwn === undefined") and J(A, "document.querySelectorAll('#tRes img[onerror], #tRes script').length") == 0 and rows[0]['img'] == 'https://i.ytimg.com/vi/POPULAR0001/mqdefault.jpg', rows)
    u = urllib.parse.parse_qs(urllib.parse.urlparse(A.apilog[-1]).query)
    E.check('5 popular request is well formed', '/youtube/v3/videos' in A.apilog[-1] and u['chart'] == ['mostPopular'] and u['key'] == [KEY] and u['maxResults'] == ['12'] and len(u['regionCode'][0]) == 2, A.apilog[-1])
    A.fill('#tqIn', 'แมว'); A.click('#tqFind'); ok = wait(A, "document.getElementById('tqNote').textContent === 'ผลค้นหา แมว' && document.querySelectorAll('#tRes .clip').length === 2", 6000)
    u = urllib.parse.parse_qs(urllib.parse.urlparse(A.apilog[-1]).query)
    E.check('6 searching lists results with thumbnails', ok and u['q'] == ['แมว'] and u['type'] == ['video'] and u['videoEmbeddable'] == ['true'] and u['part'] == ['snippet'] and u['safeSearch'] == ['moderate'], A.apilog[-1])
    n = len(A.apilog); A.click('#tqFind'); time.sleep(0.6)
    E.check('6 the same search again is answered from memory (saves quota)', len(A.apilog) == n and txt(A, 'tqNote') == 'ผลค้นหา แมว', len(A.apilog) - n)
    A.click('#tRes .clip .btn.go'); ok = wait(A, "!document.getElementById('pRemote').hidden", 3000) and wait(B, "window.__dbg.movie().src === 'SEARCHRES01'", 6000)
    E.check('6 watch-together from a result sets the clip with its real title for everyone', ok and mv(B)['name'] == 'ผลค้น แมว ตัวที่หนึ่ง' and mv(B)['p'] is False and mv(B)['by'] == 'เอ', mv(B))
    A.click('#pRemote [data-close]'); A.click('[data-open=pTube]'); time.sleep(0.4)
    for term, want in (('quota', 'โควตาค้นหาของวันนี้หมดแล้ว'), ('referer', 'จำกัดเว็บไว้ไม่ตรง'), ('disabled', 'ยังไม่ได้เปิดใช้ YouTube Data API v3')):
        A.fill('#tqIn', term); A.click('#tqFind'); ok = wait(A, "document.getElementById('tqNote').textContent.includes('%s')" % want, 5000)
        E.check('7 search error explained: ' + term, ok and hid(A, 'tRes'), txt(A, 'tqNote'))
    A.fill('#tqIn', 'ว่าง'); A.click('#tqFind'); ok = wait(A, "document.querySelector('#tRes .note') && document.querySelector('#tRes .note').textContent.includes('ไม่พบคลิป')", 5000)
    E.check('7 no results says so', ok, J(A, "document.getElementById('tRes').textContent"))
    # sharing the key with the house
    B.bring_to_front(); B.click('[data-open=pTube]'); time.sleep(0.4)
    E.check('8 a friend without a key cannot search in the game yet', hid(B, 'tqFind') and len(B.apilog) == 0)
    A.bring_to_front(); A.check('#keyShare'); A.click('#keyForm button[type=submit]'); ok = wait(A, "document.getElementById('keyNote').textContent.includes('แชร์ให้เพื่อนในบ้านแล้ว')", 5000)
    okb = wait(B, "!document.getElementById('tqFind').hidden", 6000)
    E.check('8 sharing the key turns search on for friends in the house', ok and okb and J(B, "localStorage.getItem('mc.ytkey')") is None, (txt(A, 'keyNote'), hid(B, 'tqFind')))
    B.bring_to_front(); wait(B, "document.querySelectorAll('#tRes .clip').length === 3", 6000); B.fill('#tqIn', 'หมา'); B.click('#tqFind'); ok = wait(B, "document.getElementById('tqNote').textContent === 'ผลค้นหา หมา'", 6000)
    E.check('8 the friend can search with the shared key', ok and urllib.parse.parse_qs(urllib.parse.urlparse(B.apilog[-1]).query)['key'] == [KEY], B.apilog[-1:])
    A.bring_to_front(); A.uncheck('#keyShare'); A.click('#keyForm button[type=submit]'); ok = wait(A, "document.getElementById('keyNote').textContent.includes('เลิกแชร์แล้ว')", 5000)
    okb = wait(B, "document.getElementById('tqFind').hidden", 6000)
    E.check('8 unsharing turns it off again for friends', ok and okb, (txt(A, 'keyNote'), hid(B, 'tqFind')))
    A.click('#keyClear'); time.sleep(0.5)
    E.check('8 deleting the key removes it from this device', J(A, "localStorage.getItem('mc.ytkey')") is None and hid(A, 'tqFind') and 'ลบคีย์ออกจากเครื่องนี้แล้ว' in txt(A, 'keyNote'), txt(A, 'keyNote'))
    # ---------- house list of clips, shared delete
    A.fill('#ytIn', 'https://youtu.be/AAAAAAAAAA7'); A.fill('#ytName', 'คลิปที่ตั้งชื่อเอง'); A.click('#ytForm button[type=submit]'); time.sleep(0.6); A.click('#pRemote [data-close]'); A.click('[data-open=pTube]')
    ok = wait(A, "document.querySelectorAll('#feed .clip').length === 2", 5000)
    rows = J(A, "[...document.querySelectorAll('#feed .clip')].map(c => ({ t: c.querySelector('b').textContent, now: c.classList.contains('now'), dis: c.querySelector('.btn.go').disabled, rm: c.querySelectorAll('.btn')[1].textContent }))")
    E.check('9 house list: newest first, current one marked', ok and [r['t'] for r in rows] == ['คลิปที่ตั้งชื่อเอง', 'ผลค้น แมว ตัวที่หนึ่ง'] and rows[0]['now'] and rows[0]['dis'] and not rows[1]['now'], rows)
    ok = wait(A, "[...document.querySelectorAll('#feed .clip .btn')].filter(b => b.textContent === 'ลบ').length === 2", 9000)
    B.bring_to_front(); okb = wait(B, "document.querySelectorAll('#feed .clip').length === 2", 6000)
    E.check('9 the list is stored for the house and reaches friends', ok and okb, (rows, J(B, "document.getElementById('feed').textContent")))
    A.bring_to_front(); A.click('#feed .clip:nth-child(2) .btn:not(.go)'); ok = wait(A, "document.querySelectorAll('#feed .clip').length === 1", 4000) and wait(B, "document.querySelectorAll('#feed .clip').length === 1", 8000)
    E.check('9 deleting a clip from the house list removes it for friends too', ok and 'ลบออกจากรายการของบ้านแล้ว' in txt(A, 'toast'), (txt(A, 'toast'), J(B, "document.getElementById('feed').textContent")))
    # ---------- guestbook, decor, board game, chat
    A.click('#pTube [data-close]'); J(A, "window.__dbg.open('pBook')"); A.fill('#gbText', 'มาเยี่ยมแล้วนะ <b>ตัวหนา</b>'); A.click('#gbForm button[type=submit]'); ok = wait(A, "document.getElementById('gbNote').textContent === 'ลงชื่อแล้ว'", 6000)
    B.bring_to_front(); B.click('#pTube [data-close]'); J(B, "window.__dbg.open('pBook')"); okb = wait(B, "document.querySelectorAll('#gbList article').length === 1", 6000)
    art = J(B, "(() => { const a = document.querySelector('#gbList article'); return a ? { n: a.querySelector('b').textContent, x: a.querySelector('div').textContent, kids: a.querySelector('div').children.length } : null; })()")
    E.check('10 guestbook entry is saved and seen by friends as plain text', ok and okb and art == {'n': 'เอ', 'x': 'มาเยี่ยมแล้วนะ <b>ตัวหนา</b>', 'kids': 0}, art)
    B.fill('#gbText', 'ตอบกลับจากมือถือ'); B.click('#gbForm button[type=submit]'); ok = wait(A, "document.querySelectorAll('#gbList article').length === 2 && document.querySelector('#gbList article b').textContent === 'บี'", 6000)
    E.check('10 a second entry goes on top for everyone', ok, J(A, "document.getElementById('gbList').textContent"))
    A.bring_to_front(); A.click('#pBook [data-close]'); A.click('[data-open=pDecor]'); wait(A, "document.getElementById('dNote').textContent.includes('ย้ายของแล้ว')", 6000); A.click('#dWall .sw:nth-child(3)'); A.click('#dLights')
    ok = wait(B, "window.__dbg.decor().wall === 2 && window.__dbg.decor().lights === false", 6000)
    E.check('11 decor changes reach friends and are stored', ok and wait(A, "document.getElementById('dNote').textContent.includes('บันทึกแล้ว')", 5000), (J(B, "window.__dbg.decor()"), txt(A, 'dNote')))
    A.click('#pDecor [data-close]'); J(A, "window.__dbg.open('pGame')"); A.click('#g4 button:nth-child(4)'); ok = wait(B, "window.__dbg.game().b.includes('r')", 5000)
    E.check('12 a board game move reaches friends', ok and J(B, "window.__dbg.game().t") == 'y', J(B, "window.__dbg.game()"))
    A.click('#pGame [data-close]'); A.fill('#chatIn', 'สวัสดี <i>ทุกคน</i>'); A.press('#chatIn', 'Enter'); ok = wait(B, "document.getElementById('log').textContent.includes('สวัสดี <i>ทุกคน</i>')", 5000)
    E.check('13 chat reaches friends as plain text', ok and J(B, "document.querySelectorAll('#log i').length") == 0, txt(B, 'log'))
    # ---------- everything survives when everyone leaves and one comes back
    A.cx.close(); B.cx.close(); time.sleep(1.0)
    C = E.page('C', room='uiroom00001', auto='ซี,0,1,0'); E.online(C, 1); C.bring_to_front()
    ok = wait(C, "window.__dbg.movie().src === 'AAAAAAAAAA7' && window.__dbg.decor().wall === 2", 8000)
    J(C, "window.__dbg.open('pBook')"); okb = wait(C, "document.querySelectorAll('#gbList article').length === 2", 6000)
    C.click('#pBook [data-close]'); C.click('[data-open=pTube]'); okc = wait(C, "document.querySelectorAll('#feed .clip').length === 1 && document.querySelector('#feed .clip b').textContent === 'คลิปที่ตั้งชื่อเอง'", 6000)
    E.check('14 a newcomer to the empty house finds the clip, decor, guestbook and list as left', ok and okb and okc and hid(C, 'tqFind'), (mv(C), J(C, "window.__dbg.decor()"), J(C, "document.getElementById('feed').textContent")))
    # ---------- hostile data from another member of the house
    C.click('#pTube [data-close]')
    H = E.b.new_context().new_page(); H.goto('http://localhost:8766/tests/nettest.html'); H.evaluate("() => go('uiroom00001')"); H.wait_for_function("() => window.st && window.st.up")
    H.evaluate("""() => net.presence({ n: '<img src=x onerror="window.__pwn=1">', c: 'javascript:alert(1)', p: [0.5, 0.5, 0], s: 999, say: { x: '<script>window.__pwn=2</scr' + 'ipt><img src=x onerror="window.__pwn=3">', t: 5 }, em: { e: 'x', t: 6 },
      mv: { k: 'yt', src: 'HOSTILE0001', name: '<svg onload="window.__pwn=4">ชื่อร้าย', by: '<b>x</b>', dur: 100, p: false, pos: 3, at: Date.now(), rev: Date.now() + 5000, sel: 1 }, g: { b: 'x'.repeat(42), t: 'q', rev: Date.now() + 9000 } })""")
    ok = wait(C, "window.__dbg.movie().src === 'HOSTILE0001' && window.__dbg.names().length === 1", 6000); time.sleep(0.8)
    C.click('[data-open=pRemote]'); time.sleep(0.4)
    E.check('15 hostile names, chat and clip titles are only ever text', ok and J(C, "window.__pwn === undefined") and J(C, "document.querySelectorAll('img[onerror], svg[onload], #log script, #tags script').length") == 0 and '<svg onload' in txt(C, 'mvTitle') and '<img src=x' in J(C, "document.getElementById('tags').textContent"), (txt(C, 'mvTitle'), J(C, "document.getElementById('tags').textContent")))
    E.check('15 a malformed board is ignored', J(C, "window.__dbg.game().b.includes('x')") is False)
    H.evaluate("""() => net.presence({ mv: { k: 'yt', src: '../../evil', name: 'x', dur: 1, p: true, pos: 0, at: Date.now(), rev: Date.now() + 99000 } })"""); time.sleep(1.0)
    H.evaluate("""() => net.doc('movie').set({ k: 'yt', src: 'bad"id<>', name: 5, rev: Date.now() + 99000 })"""); H.evaluate("""() => net.doc('feed').set({ items: 'nope', gone: 7, rev: Date.now() + 99000 })"""); H.evaluate("""() => net.doc('book').set({ items: [{ name: {}, text: '<img src=x onerror="window.__pwn=5">', at: 1 }, 7, null], rev: Date.now() + 99000 })"""); H.evaluate("""() => net.doc('cfg').set({ key: '<script>', rev: Date.now() + 99000 })"""); time.sleep(1.5)
    J(C, "window.__dbg.open('pBook')"); time.sleep(0.4)
    E.check('15 invalid clip ids and broken stored data are rejected without breaking the page', mv(C)['src'] == 'HOSTILE0001' and J(C, "window.__pwn === undefined") and hid(C, 'tqFind') and J(C, "document.querySelectorAll('#gbList img').length") == 0, (mv(C), txt(C, 'gbList')))
    # ---------- pasting a link anywhere
    C.click('#pBook [data-close]')
    C.evaluate("""() => { const dt = new DataTransfer(); dt.setData('text/plain', 'ดูอันนี้สิ https://www.youtube.com/watch?v=PASTEDCLIP1&t=75s สนุกมาก'); document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true })); }"""); time.sleep(0.4)
    E.check('16 pasting a YouTube link anywhere fills the form', not hid(C, 'pTube') and J(C, "document.getElementById('ytIn').value") == 'https://youtu.be/PASTEDCLIP1?t=75' and 'ดูอันนี้สิ' in J(C, "document.getElementById('ytName').value"), (J(C, "document.getElementById('ytIn').value"), J(C, "document.getElementById('ytName').value")))
finally:
    E.done()
