// Writes the app icons as PNGs (the green bean with wings on a night sky), using only Node built-ins.
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const SKY = [0x14, 0x1a, 0x3a];
const STAR = [0xff, 0xe9, 0xa8];
const BEAN = [0x8f, 0xe3, 0x88];
const WING = [0xcf, 0xd8, 0xff];
const FACE = [0x1a, 0x1f, 0x45];
const BLUSH = [0xff, 0x9c, 0xb8];

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
};

const ell = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
const STARS = [[-0.36, -0.36], [0.33, -0.4], [0.4, 0.3], [-0.4, 0.34]];

// u, v run from -0.5 to 0.5 across the icon.
function colorAt(x, y) {
  // Bean body: a slightly tilted egg.
  const bx = x * 0.97 + y * 0.12;
  const by = y * 0.97 - x * 0.12;
  if (ell(bx, by, 0, 0.02, 0.2, 0.26) <= 1) {
    if (Math.hypot(x + 0.07, y + 0.01) < 0.03 || Math.hypot(x - 0.07, y + 0.01) < 0.03) return FACE; // eyes
    const d = Math.hypot(x, y - 0.03);
    if (y > 0.06 && d > 0.05 && d < 0.068 && Math.abs(x) < 0.05) return FACE; // smile
    if (ell(x, y, -0.13, 0.06, 0.035, 0.022) <= 1 || ell(x, y, 0.13, 0.06, 0.035, 0.022) <= 1) return BLUSH;
    return BEAN;
  }
  // Wings on both sides.
  if (ell(x, y, -0.25, -0.03, 0.11, 0.06) <= 1 && y < 0.02) return WING;
  if (ell(x, y, 0.25, -0.03, 0.11, 0.06) <= 1 && y < 0.02) return WING;
  for (const [sx, sy] of STARS) if (Math.abs(x - sx) + Math.abs(y - sy) < 0.025) return STAR;
  return SKY;
}

function png(size) {
  const raw = Buffer.alloc(size * (size * 3 + 1));
  const S = 4; // supersampling per axis
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const acc = [0, 0, 0];
      for (let sy = 0; sy < S; sy++)
        for (let sx = 0; sx < S; sx++) {
          // Scale 0.9 keeps the bean inside the maskable safe zone.
          const u = ((x + (sx + 0.5) / S) / size - 0.5) / 0.9;
          const v = ((y + (sy + 0.5) / S) / size - 0.5) / 0.9;
          const c = colorAt(u, v);
          for (let i = 0; i < 3; i++) acc[i] += c[i];
        }
      const o = y * (size * 3 + 1) + 1 + x * 3;
      for (let i = 0; i < 3; i++) raw[o + i] = Math.round(acc[i] / (S * S));
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync('public/icons', { recursive: true });
writeFileSync('public/icons/icon-192.png', png(192));
writeFileSync('public/icons/icon-512.png', png(512));
writeFileSync('public/icons/apple-touch-icon.png', png(180));
