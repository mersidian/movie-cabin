// ตัวกลางจำลองสำหรับทดสอบในเครื่อง: MQTT ผ่าน WebSocket ที่พอร์ต 1884
const aedesMod = require('aedes'); const aedes = typeof aedesMod === 'function' ? aedesMod() : aedesMod.createBroker ? aedesMod.createBroker() : new aedesMod.Aedes();
const http = require('http'); const WebSocket = require('ws');
const server = http.createServer((req, res) => { if (req.url === '/stats') { res.end(JSON.stringify({ clients: aedes.connectedClients })); return; } res.statusCode = 404; res.end(); });
const wss = new WebSocket.Server({ server });
wss.on('connection', ws => { const s = WebSocket.createWebSocketStream(ws); s.on('error', () => {}); aedes.handle(s); });
server.listen(+process.argv[2] || 1884, () => console.log('broker up'));
