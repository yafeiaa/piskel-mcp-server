// Run after `npm run build`: node docs/examples/rabbit-lantern.mjs
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const output = resolve('output/rabbit-lantern');
const original = join(output, 'original');
const projectId = 'rabbit-lantern';
const width = 48;
const height = 56;
const frames = 8;

// Only the five paper colors change. The gold fittings and the rabbit stay put.
const paper = ['#6b1735', '#ba1c30', '#ef3920', '#ff7925', '#ffb849'];
const palettes = {
  jade: ['#103256', '#066365', '#0bb089', '#4de0b6', '#aff5cd'],
  iris: ['#341855', '#542992', '#9650d7', '#dd8aff', '#ffc5fc'],
};
const ink = '#27132f';
const gold = '#ffb83d';
const light = '#fff197';
const white = '#fff9dd';

// Work in local coordinates so that the entire design moves as one sprite.
function lantern(frame) {
  const phase = 2 * Math.PI * frame / frames;
  const pixels = [];
  const cx = 24 + Math.round(3 * Math.sin(phase));
  const cy = 25 + Math.round(2 * Math.cos(phase));
  function put(x, y, color) {
    pixels.push({ x: x + cx, y: y + cy, color });
  }
  function bar(y, radius, color) {
    for (let x = -radius; x <= radius; x++) put(x, y, color);
  }

  // Cord, ribs and a pool of light in the middle.
  for (let y = -cy; y < -14; y++) {
    const x = Math.round((24 - cx) * (-14 - y) / (cy - 14));
    put(x, y, ink);
    put(x + 1, y, gold);
  }
  for (let y = -12; y <= 12; y++) {
    const radius = Math.round(15 * Math.sqrt(1 - (y / 14) ** 2));
    for (let x = -radius; x <= radius; x++) {
      const d = Math.hypot(x, y);
      const rib = Math.cos(Math.asin(x / radius) * 12) > 0.83;
      const level = Math.round(5 - d / 3 + 0.45 * Math.cos(phase * 2)) - Number(rib);
      put(x, y, Math.abs(x) === radius ? ink : paper[Math.max(0, Math.min(4, level))]);
    }
  }
  for (const sign of [-1, 1]) {
    [ink, gold, paper[0], light, ink].forEach((color, i) => bar(sign * (12 + i), 8 - (i >> 1), color));
    for (const x of [-6, -3, 0, 3, 6]) put(x, sign * 14, gold);
  }

  // Hand-pixelled rabbit. One character is one pixel, dots leave the paper visible.
  const icon = [
    '....##..##....',
    '...#ww##ww#...',
    '...#wp##pw#...',
    '...#wp##pw#...',
    '....#wwww#....',
    '...#wwwwww#...',
    '..#wwwwwwww#..',
    '..#ww#ww#ww#..',
    '..#wpwwwwpw#..',
    '...#ww##ww#...',
    '....#wwww#.#..',
    '...#wwwwww#w#.',
    '...#ww##ww##..',
    '....##..##....',
  ];
  const colors = { '#': ink, w: white, p: '#ff9180' };
  icon.forEach((row, y) => [...row].forEach((key, x) => {
    if (key !== '.') put(x - 6, y - 7, colors[key]);
  }));

  // The tassel trails the swing by a quarter cycle.
  for (let y = 17; y <= 25; y++) {
    const x = Math.round((y - 17) * Math.sin(phase - Math.PI / 2) / 2);
    for (let i = -2; i <= 2; i++) put(x + i, y, i === 0 ? gold : paper[2 - Math.abs(i)]);
  }
  bar(18, 3, ink);
  bar(19, 2, gold);
  for (const side of [-1, 1]) {
    const x = side * 18;
    const y = side * 9 + Math.round(2 * Math.sin(phase));
    const size = 1 + Math.round(side * Math.cos(phase));
    for (let i = -size; i <= size; i++) {
      put(x + i, y, gold);
      put(x, y + i, gold);
    }
    put(x, y, white);
  }
  return pixels;
}

const client = new Client({ name: 'rabbit-lantern', version: '1.0.0' });
await mkdir(original, { recursive: true });
const server = fileURLToPath(new URL('../../dist/index.js', import.meta.url));
await client.connect(new StdioClientTransport({
  command: process.execPath,
  args: [server],
  env: { PISKEL_DATA_DIR: join(output, 'data') },
}));

async function call(name, args) {
  const result = await client.callTool({ name, arguments: args });
  const text = result.content[0].text;
  if (result.isError) throw new Error(`${name}: ${text}`);
  return JSON.parse(text);
}

try {
  // Use a dedicated data directory. Re-running only resets this example.
  const { projects } = await call('list_projects', {});
  if (projects.some(p => p.projectId === projectId)) await call('delete_project', { projectId });
  await call('create_project', { projectId, width, height });
  for (let frameIndex = 0; frameIndex < frames; frameIndex++) {
    if (frameIndex) await call('add_frame', { projectId });
    const pixels = lantern(frameIndex);
    const { pixelsDrawn } = await call('draw_pixels', { projectId, frameIndex, pixels });
    if (pixelsDrawn !== pixels.length) throw new Error(`Clipped pixels in frame ${frameIndex}`);
  }
  await call('export_png', { projectId, scale: 4, outputPath: join(original, 'lantern.png') });
  await call('export_gif', { projectId, scale: 4, frameDelay: 140, outputPath: join(output, 'swing.gif') });
  await call('export_sprite_sheet', { projectId, columns: 4, outputPath: join(original, 'sheet.png') });
  const variants = Object.entries(palettes).map(([name, colors]) => ({
    name, colorMap: Object.fromEntries(paper.map((key, i) => [key, colors[i]])),
  }));
  const result = await call('generate_variants', { inputFolder: original, outputRoot: output, variants });
  if (result.sourceColorsNeverMatched.length) throw new Error('Unused paper colors');
  console.log(`Saved animation, PNGs and sprite sheets to ${output}`);
} finally {
  await client.close();
}
