// Original SOS Card icon: calm cream ID card on deep forest backdrop with restrained alert band & geometric landmark mark.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n >>> 0);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([u32(data.length), input, u32(crc32(input))]);
}

function hex(c) {
  return [(c >> 16) & 255, (c >> 8) & 255, c & 255];
}

function insideRoundRect(x, y, rx, ry, rw, rh, rad) {
  const cx = Math.max(rx + rad, Math.min(rx + rw - rad, x));
  const cy = Math.max(ry + rad, Math.min(ry + rh - rad, y));
  return Math.hypot(x - cx, y - cy) <= rad;
}

const BG = hex(0x244b3c);
const CARD = hex(0xf5f3ec);
const BORDER = hex(0xd6d2c4);
const ALERT = hex(0x991b1b);
const INK = hex(0x1f2b26);
const MUTED = hex(0x5b6a62);
const SOFT = hex(0xe3e0d4);

function sample(u, v) {
  // Outer rounded wallet card
  if (!insideRoundRect(u, v, 0.12, 0.21, 0.76, 0.58, 0.085)) return BG;
  if (!insideRoundRect(u, v, 0.138, 0.228, 0.724, 0.544, 0.07)) return BORDER;

  // Top restrained medical ID band (no cartoon cross)
  if (v >= 0.228 && v < 0.345) {
    if (u >= 0.18 && u <= 0.34 && v >= 0.268 && v <= 0.305) return ALERT;
    if (u >= 0.38 && u <= 0.68 && v >= 0.274 && v <= 0.300) return INK;
    return SOFT;
  }

  // Divider line
  if (v >= 0.345 && v < 0.356) return BORDER;

  // Three clean typographic info lines on the left
  if (u >= 0.18 && u <= 0.56 && v >= 0.41 && v <= 0.452) return INK;
  if (u >= 0.18 && u <= 0.50 && v >= 0.495 && v <= 0.53) return MUTED;
  if (u >= 0.18 && u <= 0.54 && v >= 0.57 && v <= 0.605) return MUTED;

  // Bottom landmark emphasis bar
  if (insideRoundRect(u, v, 0.18, 0.648, 0.40, 0.078, 0.024)) return BG;

  // Right side geometric 3x3 matrix / QR cue
  const qx = u - 0.64, qy = v - 0.42;
  const cell = 0.056;
  const gx = Math.floor(qx / cell), gy = Math.floor(qy / cell);
  if (gx >= 0 && gx < 3 && gy >= 0 && gy < 3) {
    const fx = (qx - gx * cell) / cell, fy = (qy - gy * cell) / cell;
    if (fx > 0.16 && fx < 0.84 && fy > 0.16 && fy < 0.84) {
      if (!(gx === 1 && gy === 1) && !(gx === 2 && gy === 0)) return INK;
    }
  }

  // Subtle house/landmark pin mark below QR cue
  const px = 0.725, py = 0.685;
  const dist = Math.hypot(u - px, v - py);
  if (dist <= 0.042 && dist >= 0.021) return ALERT;
  if (dist <= 0.014) return ALERT;

  return CARD;
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const sub = n <= 192 ? 3 : 2;
  for (let y = 0; y < n; y++) {
    const row = y * (n * 3 + 1);
    data[row] = 0;
    for (let x = 0; x < n; x++) {
      let r = 0, g = 0, b = 0;
      for (let sy = 0; sy < sub; sy++) {
        for (let sx = 0; sx < sub; sx++) {
          const rgb = sample((x + (sx + 0.5) / sub) / n, (y + (sy + 0.5) / sub) / n);
          r += rgb[0];
          g += rgb[1];
          b += rgb[2];
        }
      }
      const div = sub * sub;
      data[row + 1 + x * 3] = Math.round(r / div);
      data[row + 2 + x * 3] = Math.round(g / div);
      data[row + 3 + x * 3] = Math.round(b / div);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(n), u32(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
console.log('Generated sos-card icons (180, 192, 512)');
