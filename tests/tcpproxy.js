// ทางผ่านจำลอง: รับที่พอร์ตแรกแล้วส่งต่อไปพอร์ตที่สอง ใช้ทดสอบกรณีสายไปตัวกลางตัวเดียวขาด
const net = require('net'); const [, , from, to] = process.argv;
net.createServer(a => { const b = net.connect(+to, '127.0.0.1'); a.pipe(b); b.pipe(a); const end = () => { a.destroy(); b.destroy(); }; a.on('error', end); b.on('error', end); a.on('close', end); b.on('close', end); }).listen(+from, () => console.log('proxy up'));
