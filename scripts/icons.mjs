// Zeichnet die Symbole der App: ein Kartenrücken und ein roter Würfel auf Tischblau.
//   node scripts/icons.mjs
// Ohne Bibliothek: Formen werden mit 3×3-Überabtastung gerastert und als PNG geschrieben.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { crc32, deflateSync } from 'node:zlib';

const OUT = join(import.meta.dirname, '..', 'packages', 'app', 'public', 'icons');
const TABLE = [0x1b, 0x2d, 0x57];
const RED = [0xb3, 0x12, 0x2b];
const WHITE = [0xff, 0xff, 0xff];
const DOT = [0xe0, 0x7a, 0x8a];

/** Innerhalb eines gedrehten Rechtecks mit runden Ecken (Koordinaten im 512er-Raster). */
function box({ cx, cy, w, h, r, angle }) {
  const cos = Math.cos((-angle * Math.PI) / 180);
  const sin = Math.sin((-angle * Math.PI) / 180);
  return (x, y) => {
    const dx = x - cx;
    const dy = y - cy;
    const lx = Math.abs(dx * cos - dy * sin) - (w / 2 - r);
    const ly = Math.abs(dx * sin + dy * cos) - (h / 2 - r);
    return Math.hypot(Math.max(lx, 0), Math.max(ly, 0)) + Math.min(Math.max(lx, ly), 0) <= r;
  };
}

const disc = (cx, cy, r) => (x, y) => Math.hypot(x - cx, y - cy) <= r;

function scene() {
  const layers = [];
  const add = (test, color) => layers.push({ test, color });
  // Kartenrücken, nach links gekippt.
  const card = { cx: 196, cy: 262, w: 214, h: 300, angle: -11 };
  add(box({ ...card, r: 26 }), WHITE);
  add(box({ ...card, w: card.w - 30, h: card.h - 30, r: 14 }), RED);
  const rad = (-card.angle * Math.PI) / 180;
  const inner = box({ ...card, w: card.w - 30, h: card.h - 30, r: 14 });
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 5; col++) {
      const lx = (col - 2) * 32;
      const ly = (row - 3.5) * 32;
      const x = card.cx + lx * Math.cos(rad) + ly * Math.sin(rad);
      const y = card.cy - lx * Math.sin(rad) + ly * Math.cos(rad);
      const dot = disc(x, y, 6);
      add((px, py) => dot(px, py) && inner(px, py), DOT);
    }
  }
  // Roter Würfel mit der Fünf, nach rechts gekippt und davor.
  const die = { cx: 322, cy: 304, w: 232, h: 232, angle: 9 };
  add(box({ ...die, r: 36 }), WHITE);
  add(box({ ...die, w: die.w - 30, h: die.h - 30, r: 22 }), RED);
  const turn = (die.angle * Math.PI) / 180;
  for (const [ox, oy] of [
    [-52, -52],
    [52, -52],
    [0, 0],
    [-52, 52],
    [52, 52],
  ]) {
    add(
      disc(
        die.cx + ox * Math.cos(turn) - oy * Math.sin(turn),
        die.cy + ox * Math.sin(turn) + oy * Math.cos(turn),
        22,
      ),
      WHITE,
    );
  }
  return layers;
}

const LAYERS = scene();
const SAMPLES = 3;

/** Ein Bild der Größe `size`; `scale` schrumpft das Motiv in die Mitte (Sicherheitsrand). */
function render(size, scale) {
  const pixels = Buffer.alloc(size * size * 4);
  const unit = 512 / size;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let sy = 0; sy < SAMPLES; sy++) {
        for (let sx = 0; sx < SAMPLES; sx++) {
          const x = ((px + (sx + 0.5) / SAMPLES) * unit - 256) / scale + 256;
          const y = ((py + (sy + 0.5) / SAMPLES) * unit - 256) / scale + 256;
          let color = TABLE;
          for (const layer of LAYERS) if (layer.test(x, y)) color = layer.color;
          r += color[0];
          g += color[1];
          b += color[2];
        }
      }
      const n = SAMPLES * SAMPLES;
      const at = (py * size + px) * 4;
      pixels[at] = Math.round(r / n);
      pixels[at + 1] = Math.round(g / n);
      pixels[at + 2] = Math.round(b / n);
      pixels[at + 3] = 255;
    }
  }
  return pixels;
}

function png(size, pixels) {
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, crc]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 6, 0, 0, 0], 8);
  const rows = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    pixels.copy(rows, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync(OUT, { recursive: true });
for (const [name, size, scale] of [
  ['icon-192.png', 192, 1],
  ['icon-512.png', 512, 1],
  ['icon-maskable-512.png', 512, 0.78],
  ['apple-touch-icon.png', 180, 1],
]) {
  writeFileSync(join(OUT, name), png(size, render(size, scale)));
  console.log(`geschrieben ${name}`);
}
