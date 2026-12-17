// Generates the PWA icons into public/. Run: node scripts/make-icons.mjs
// No dependencies: a tiny supersampled rasteriser plus a minimal PNG encoder.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const out = new URL('../public/', import.meta.url);
mkdirSync(fileURLToPath(out), { recursive: true });

const ACCENT = [0xb7, 0xf3, 0x4a];
const INK = [0x10, 0x11, 0x14];
// Lucide "zap" on a 24x24 grid, the same bolt as the in-app logo.
const BOLT = [[13, 2], [3, 14], [12, 14], [11, 22], [21, 10], [12, 10]];
const SAMPLES = 4;

const inPolygon = (x, y, poly) => {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};

const inRoundedSquare = (x, y, size, radius) => {
  const cx = Math.min(Math.max(x, radius), size - radius);
  const cy = Math.min(Math.max(y, radius), size - radius);
  return (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2;
};

/** `maskable` icons are full-bleed with a smaller bolt, so OS masks never cut into it. */
function render(size, { maskable }) {
  const scale = (size * (maskable ? 0.4 : 0.58)) / 20;
  const offset = size / 2 - 12 * scale;
  const rgba = Buffer.alloc(size * size * 4);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0, covered = 0;
      for (let sy = 0; sy < SAMPLES; sy++) {
        for (let sx = 0; sx < SAMPLES; sx++) {
          const x = px + (sx + 0.5) / SAMPLES;
          const y = py + (sy + 0.5) / SAMPLES;
          if (!maskable && !inRoundedSquare(x, y, size, size * 0.22)) continue;
          const color = inPolygon((x - offset) / scale, (y - offset) / scale, BOLT) ? INK : ACCENT;
          r += color[0]; g += color[1]; b += color[2]; covered++;
        }
      }
      const i = (py * size + px) * 4;
      if (covered) { rgba[i] = r / covered; rgba[i + 1] = g / covered; rgba[i + 2] = b / covered; }
      rgba[i + 3] = Math.round((covered / SAMPLES ** 2) * 255);
    }
  }
  return rgba;
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const length = Buffer.alloc(4); length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

function png(size, rgba) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0); header.writeUInt32BE(size, 4);
  header[8] = 8; header[9] = 6; // 8-bit RGBA
  const rows = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) rgba.copy(rows, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0)),
  ]);
}

const icons = [
  ['icon-192.png', 192, false],
  ['icon-512.png', 512, false],
  ['icon-maskable-512.png', 512, true],
  ['apple-touch-icon.png', 180, true],
];
for (const [name, size, maskable] of icons) {
  writeFileSync(new URL(name, out), png(size, render(size, { maskable })));
  console.log('wrote', name);
}
