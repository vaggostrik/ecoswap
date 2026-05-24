// Creates minimal valid PNG files for Expo assets
const zlib = require('zlib');
const fs = require('fs');
const path = require('path');

function createPNG(width, height, r, g, b) {
  const crc32 = (() => {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let j = 0; j < 8; j++) c = (c & 1) ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[i] = c;
    }
    return (buf) => {
      let c = 0xffffffff;
      for (const byte of buf) c = table[(c ^ byte) & 0xff] ^ (c >>> 8);
      return (c ^ 0xffffffff) >>> 0;
    };
  })();

  const chunk = (type, data) => {
    const typeBytes = Buffer.from(type);
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const crcBuf = Buffer.concat([typeBytes, data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(crcBuf));
    return Buffer.concat([len, typeBytes, data, crc]);
  };

  // IHDR
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 2; // 8-bit RGB

  // Raw image data: each row = filter byte (0) + RGB pixels
  const rowSize = 1 + width * 3;
  const raw = Buffer.alloc(height * rowSize);
  for (let y = 0; y < height; y++) {
    raw[y * rowSize] = 0; // filter type None
    for (let x = 0; x < width; x++) {
      const i = y * rowSize + 1 + x * 3;
      raw[i] = r; raw[i + 1] = g; raw[i + 2] = b;
    }
  }

  const idat = zlib.deflateSync(raw);
  const sig  = Buffer.from([137,80,78,71,13,10,26,10]);

  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

const assetsDir = path.join(__dirname, '../assets');
fs.mkdirSync(assetsDir, { recursive: true });

// Green color: #2D6A4F → R=45, G=106, B=79
const green = [45, 106, 79];

const files = {
  'icon.png':          [1024, 1024],
  'splash.png':        [1284, 2778],
  'adaptive-icon.png': [1024, 1024],
  'favicon.png':       [32,   32],
};

for (const [name, [w, h]] of Object.entries(files)) {
  const dest = path.join(assetsDir, name);
  fs.writeFileSync(dest, createPNG(w, h, ...green));
  console.log(`✓ assets/${name} (${w}x${h})`);
}

console.log('\nΌλα τα assets δημιουργήθηκαν!');
