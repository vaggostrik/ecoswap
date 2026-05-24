const QRCode = require('qrcode');

const ip = '192.168.1.11';
const port = '8081';
const url = `exp://${ip}:${port}`;

QRCode.toString(url, { type: 'terminal', small: true }, (err, qr) => {
  if (err) { console.error(err); return; }
  console.log('\n🌿 EcoSwap – Scan με Expo Go\n');
  console.log(qr);
  console.log(`URL: ${url}\n`);
});
