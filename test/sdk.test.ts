import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Canvas, PixelArtClient, PixelArtError, Scene } from '../src/sdk/index.js';

const pixel = (png: PNG, x: number, y: number) => Array.from(png.data.subarray((y * png.width + x) * 4, (y * png.width + x) * 4 + 4));

describe('Canvas', () => {
  it('writes, reads, clips and encodes pixels', () => {
    const canvas = new Canvas(3, 2);
    expect(canvas.get(0, 0)).toBe('transparent');
    canvas.set(1, 1, '#ff8000').set(2, 0, '#0000ff80').set(9, 9, '#ffffff').set(-1, 0, '#ffffff');
    expect(canvas.get(1, 1)).toBe('#ff8000');
    expect(canvas.get(2, 0)).toBe('#0000ff80');
    expect(() => canvas.get(3, 0)).toThrow('outside canvas');
    expect(() => canvas.set(0, 0, 'not-a-color')).toThrow('Unsupported color');
    const png = PNG.sync.read(canvas.toPNG());
    expect([png.width, png.height]).toEqual([3, 2]);
    expect(pixel(png, 1, 1)).toEqual([255, 128, 0, 255]);
    expect(pixel(png, 2, 0)).toEqual([0, 0, 255, 128]);
    expect(pixel(png, 0, 0)).toEqual([0, 0, 0, 0]);
  });

  it('fills rectangles and blits only non-transparent pixels', () => {
    const base = new Canvas(4, 4).fill('#000000');
    const sprite = new Canvas(2, 2).set(0, 0, '#ff0000');
    base.rect(3, 3, 1, 1, '#00ff00').blit(sprite, 2, 2).blit(sprite, 9, 9);
    expect(base.get(0, 0)).toBe('#000000');
    expect(base.get(1, 1)).toBe('#00ff00');
    expect(base.get(3, 3)).toBe('#00ff00');
    expect(base.get(2, 2)).toBe('#ff0000');
  });

  it('rejects invalid sizes', () => {
    expect(() => new Canvas(0, 4)).toThrow('1 to 4096');
    expect(() => new Canvas(4.5, 4)).toThrow('1 to 4096');
  });
});

// Drives the built server; run "npm run build" first, as CI does.
describe('PixelArtClient', () => {
  let client: PixelArtClient;
  let dir: string;

  beforeAll(async () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'piskel-sdk-'));
    client = await PixelArtClient.spawn({ dataDir: dir });
  }, 30_000);
  afterAll(async () => {
    await client?.close().catch(() => undefined);
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  });

  it('builds a layered scene from canvases and file paths', async () => {
    const sky = new Canvas(4, 4).fill('#102030');
    const hero = new Canvas(4, 4).set(1, 1, '#ff0000');
    const ground = path.join(dir, 'ground.png');
    fs.writeFileSync(ground, new Canvas(4, 4).rect(0, 3, 3, 3, '#00ff00').toPNG());
    const scene = new Scene(4, 4, { name: 'Demo', fps: 8 })
      .layer('Sky', sky)
      .layer('Ground', ground, { opacity: 0.5 })
      .layer('Hero', hero)
      .draw({ op: 'rename_layer', layerIndex: 2, name: 'Hero' });
    const { metadata } = await client.scene('demo', scene);
    expect(metadata).toMatchObject({ width: 4, height: 4, layerCount: 3, frameCount: 1 });
    const png = PNG.sync.read(await client.preview('demo'));
    expect(pixel(png, 0, 0)).toEqual([16, 32, 48, 255]);
    expect(pixel(png, 1, 1)).toEqual([255, 0, 0, 255]);
    expect(pixel(png, 0, 3)[1]).toBeGreaterThan(100); // half-transparent green over the sky
  });

  it('throws PixelArtError naming the failing command', async () => {
    const commands = [{ op: 'draw_pixel', x: 99, y: 0, color: '#ffffff' }];
    await expect(client.batch('demo', commands)).rejects.toThrow(PixelArtError);
    await expect(client.batch('demo', commands)).rejects.toThrow('commands[0] (draw_pixel)');
  });

  it('exports previews, interchange files and atlases', async () => {
    await client.batch('demo', [
      { op: 'duplicate_frame' },
      { op: 'draw_pixel', frameIndex: 1, x: 0, y: 0, color: '#ffffff' },
    ]);
    const piskel = path.join(dir, 'demo.piskel');
    const atlas = path.join(dir, 'demo.png');
    await client.exportPiskel('demo', piskel);
    await client.exportAtlas('demo', atlas, { columns: 2, durations: [100, 200] });
    expect(fs.existsSync(piskel)).toBe(true);
    expect(JSON.parse(fs.readFileSync(path.join(dir, 'demo.json'), 'utf8')).frames).toHaveLength(2);
    await expect(client.exportPiskel('demo', piskel)).rejects.toThrow('Output exists');
    await client.importPiskel('copy', piskel);
    await client.saveSnapshot('demo', 'v1');
    expect(await client.listSnapshots('demo')).toEqual(['v1']);
    const gif = await client.animation('demo', { scale: 2 });
    expect(gif.subarray(0, 6).toString('latin1')).toBe('GIF89a');
    const region = PNG.sync.read(await client.previewRegion('demo', { x: 0, y: 0, width: 2, height: 2, scale: 4 }));
    expect([region.width, region.height]).toEqual([8, 8]);
  });
});
