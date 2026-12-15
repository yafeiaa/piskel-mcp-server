// From the repository root: node docs/examples/loops/render.mjs [train fox potion portal coin]
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { train } from './train.mjs';
import { fox, potion, portal, coin } from './sprites.mjs';

const examples = { train, fox, potion, portal, coin };
const requested = process.argv.slice(2);
const names = requested.length ? [...new Set(requested)] : Object.keys(examples);
for (const name of names) {
  if (!Object.hasOwn(examples, name)) throw new Error(`Choose from: ${Object.keys(examples).join(', ')}`);
}

// Only send the last color at each position. Geometry may extend off the canvas.
function raster(width, height, draw, frame, phase) {
  const pixels = new Map();
  function dot(x, y, color) {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < width && y < height) {
      pixels.set(y * width + x, { x, y, color });
    }
  }
  function rect(x, y, w, h, color) {
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) dot(x + i, y + j, color);
    }
  }
  function oval(x, y, rx, ry, color) {
    for (let j = -ry; j <= ry; j++) {
      const half = Math.round(rx * Math.sqrt(1 - (j / ry) ** 2));
      rect(x - half, y + j, half * 2 + 1, 1, color);
    }
  }
  function line(x, y, u, v, color) {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(u - x), Math.abs(v - y))));
    for (let i = 0; i <= steps; i++) dot(x + (u - x) * i / steps, y + (v - y) * i / steps, color);
  }
  draw({ dot, rect, oval, line }, frame, phase);
  return Array.from(pixels.values());
}

const client = new Client({ name: 'pixel-loops', version: '1.0.0' });
const server = fileURLToPath(new URL('../../../dist/index.js', import.meta.url));
const output = resolve('output/loops');
const data = await mkdtemp(join(tmpdir(), 'piskel-loops-'));

async function render(projectId, example) {
  const { width, height, frames, delay, scale, columns, background, foreground, draw, mirror } = example;
  async function call(name, args = {}) {
    const result = await client.callTool({ name, arguments: { projectId, ...args } });
    const text = result.content[0].text;
    if (result.isError) throw new Error(`${projectId}/${name}: ${text}`);
    return JSON.parse(text);
  }
  await call('create_project', { width, height });
  if (background) {
    await call('draw_pixels', { pixels: raster(width, height, background) });
    await call('add_layer', { layerName: 'Motion' });
    if (foreground) {
      const { layerIndex } = await call('add_layer', { layerName: 'Foreground' });
      await call('draw_pixels', { layerIndex, pixels: raster(width, height, foreground) });
    }
  }
  // Copy the scenery before drawing the train, so cars never leave a trail.
  for (let i = 1; i < frames; i++) {
    if (background) await call('duplicate_frame', { frameIndex: 0 });
    else await call('add_frame');
  }
  for (let frameIndex = 0; frameIndex < frames; frameIndex++) {
    const phase = 2 * Math.PI * frameIndex / frames;
    const pixels = raster(width, height, draw, frameIndex, phase);
    const { pixelsDrawn } = await call('draw_pixels', { layerIndex: background ? 1 : 0, frameIndex, pixels });
    if (pixelsDrawn !== pixels.length) throw new Error(`Incomplete frame ${frameIndex}`);
  }
  const path = suffix => join(output, projectId + suffix);
  await call('export_gif', { frameDelay: delay, scale, outputPath: path('.gif') });
  await call('export_sprite_sheet', { columns, outputPath: path('.png') });
  if (mirror) {
    await call('flip_horizontal', { allFrames: true });
    await call('export_sprite_sheet', { columns, outputPath: path('-left.png') });
  }
  console.log(`${projectId}: ${frames} frames, ${width}×${height}, ${delay} ms`);
}

try {
  await client.connect(new StdioClientTransport({
    command: process.execPath,
    args: [server],
    env: { PISKEL_DATA_DIR: data },
  }));
  for (const name of names) await render(name, examples[name]);
  console.log(`Saved GIFs and sprite sheets in ${output}`);
} finally {
  await client.close();
  await rm(data, { recursive: true, force: true });
}
