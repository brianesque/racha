// Genera los PNG del ícono sin dependencias (rasterizado por muestreo).
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const BRASA = [0xB9, 0x3A, 0x0B];
function distSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
function color(x, y, fullBleed) {
  // coordenadas en el espacio 64x64 del SVG
  if (!fullBleed) {
    const r = 15, cx = Math.min(Math.max(x, r), 64 - r), cy = Math.min(Math.max(y, r), 64 - r);
    if (Math.hypot(x - cx, y - cy) > r) return null;
  }
  const chevron = Math.min(distSeg(x, y, 18, 34, 32, 20), distSeg(x, y, 32, 20, 46, 34)) <= 3.5;
  const barra = distSeg(x, y, 18, 46, 46, 46) <= 3;
  return chevron || barra ? [255, 255, 255] : BRASA;
}
function png(size, fullBleed) {
  const S = 4, rows = [];
  for (let y = 0; y < size; y++) {
    const row = Buffer.alloc(1 + size * 4);
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
        const c = color(((x + (sx + .5) / S) / size) * 64, ((y + (sy + .5) / S) / size) * 64, fullBleed);
        if (c) { r += c[0]; g += c[1]; b += c[2]; a++; }
      }
      const n = S * S, o = 1 + x * 4;
      row[o] = a ? r / a : 0; row[o + 1] = a ? g / a : 0; row[o + 2] = a ? b / a : 0; row[o + 3] = (a / n) * 255;
    }
    rows.push(row);
  }
  const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (buf) => { let c = 0xFFFFFFFF; for (const x of buf) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const chunk = (t, d) => { const len = Buffer.alloc(4); len.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0))]);
}
// iOS redondea solo: el apple-touch-icon va a sangre completa.
writeFileSync('public/icono-180.png', png(180, true));
writeFileSync('public/icono-192.png', png(192, false));
writeFileSync('public/icono-512.png', png(512, true));
console.log('iconos listos');
