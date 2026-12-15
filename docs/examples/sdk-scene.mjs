// Run after `npm run build`: node docs/examples/sdk-scene.mjs
// Generates a six-frame sunset with the SDK: pixels are computed in code, the server assembles the layers.
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Canvas, PixelArtClient, Scene } from '../../dist/sdk/index.js';

const size = 64;
const frames = 6;
const output = resolve('output/sdk-scene');
await mkdir(output, { recursive: true });

function sky() {
  const canvas = new Canvas(size, size);
  for (let y = 0; y < size; y++) {
    const t = y / (size - 1);
    const channel = (from, to) => Math.round(from + (to - from) * t).toString(16).padStart(2, '0');
    canvas.rect(0, y, size - 1, y, `#${channel(0x1b, 0xf2)}${channel(0x1f, 0xa6)}${channel(0x4b, 0x5a)}`);
  }
  return canvas;
}

function sun(frame) {
  const canvas = new Canvas(size, size);
  const cx = 10 + frame * 9;
  const cy = 42 - frame * 3;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if ((x - cx) ** 2 + (y - cy) ** 2 <= 49) canvas.set(x, y, '#ffe08a');
  }
  return canvas;
}

function hills() {
  const canvas = new Canvas(size, size);
  for (let x = 0; x < size; x++) {
    const top = 46 + Math.round(4 * Math.sin(x / 7) + 2 * Math.sin(x / 3));
    canvas.rect(x, top, x, size - 1, '#2f3b52');
  }
  return canvas;
}

const client = await PixelArtClient.spawn();
const scene = new Scene(size, size, { name: 'Sunset', fps: 8 })
  .layer('Sky', sky())
  .layer('Sun', Array.from({ length: frames }, (_, frame) => sun(frame)))
  .layer('Hills', hills());

const { metadata } = await client.scene('sdk-sunset', scene, { overwrite: true });
await writeFile(`${output}/preview.png`, await client.preview('sdk-sunset', { scale: 4 }));
await writeFile(`${output}/sunset.gif`, await client.animation('sdk-sunset', { scale: 4 }));
await client.exportAtlas('sdk-sunset', `${output}/sunset.png`, {
  columns: 3,
  padding: 1,
  pivot: { x: 0.5, y: 1 },
  tags: [{ name: 'rise', from: 0, to: frames - 1 }],
}, true);
await client.exportPiskel('sdk-sunset', `${output}/sunset.piskel`, true);
await client.close();

console.log(`Created ${metadata.layerCount} layers x ${metadata.frameCount} frames in ${output}`);
