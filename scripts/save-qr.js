const QRCode = require('qrcode');
const path = require('path');

const url = 'exp://192.168.1.11:8081';
const out  = path.join(__dirname, '../ecoswap-qr.png');

QRCode.toFile(out, url, { width: 400, margin: 2, color: { dark: '#1B4332', light: '#FFFFFF' } }, (err) => {
  if (err) { console.error(err); return; }
  console.log('QR code saved to: ' + out);
  console.log('URL: ' + url);
});
