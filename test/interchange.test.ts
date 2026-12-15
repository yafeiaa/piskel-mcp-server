import { readFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { PNG } from 'pngjs';
import { describe, expect, it, vi } from 'vitest';
import { Frame, Layer, Piskel } from '../src/core/index.js';
import { decodePiskel, encodePiskel } from '../src/export/piskelFormat.js';
import { decodeAseprite, encodeAseprite } from '../src/export/aseprite.js';

function sample(width = 3, height = 2): Piskel {
  const project = new Piskel(width, height, 12, { name: 'Test', description: 'Two layers' });
  for (const name of ['Sky', '前景']) {
    const layer = new Layer(name);
    for (let i = 0; i < 3; i++) {
      const frame = new Frame(width, height);
      frame.setPixel(0, 0, 0x00112233 + i); // Nonzero RGB at zero alpha must survive.
      frame.setPixel(width - 1, height - 1, 0x80563412 + i + project.getLayerCount() * 10);
      layer.addFrame(frame);
    }
    project.addLayer(layer);
  }
  project.getLayerAt(1)!.setOpacity(0.4);
  project.getLayerAt(1)!.setVisible(false);
  return project;
}

const prefix = 'data:image/png;base64,';
function sheet(width: number, height: number, colors: number[]): string {
  const png = new PNG({ width, height });
  colors.forEach((color, i) => png.data.writeUInt32LE(color, i * 4));
  return prefix + PNG.sync.write(png).toString('base64');
}

function document(layer: object, overrides: object = {}): string {
  return JSON.stringify({ modelVersion: 2, piskel: {
    width: 2, height: 1, name: 'Grid', fps: 8,
    layers: [JSON.stringify({ name: 'A', frameCount: 1, ...layer })], ...overrides,
  } });
}

describe('Piskel editor v2', () => {
  it('imports the bundled editor document and round-trips all fourteen layer buffers', () => {
    const file = new URL('../docs/examples/luoyang.piskel', import.meta.url);
    const project = decodePiskel(readFileSync(file, 'utf8'));
    expect([project.width, project.height, project.getLayerCount(), project.getFrameCount(), project.getFPS()])
      .toEqual([960, 540, 14, 1, 1]);
    expect(project.getName()).toBe('神都洛阳 · 雪霁万家灯');
    expect(project.getLayerAt(0)?.getName()).toBe('落日 · 天幕');
    expect(project.getFrame(0, 0)?.getPixel(959, 539)).toBe(0xff769afa);
    const restored = decodePiskel(encodePiskel(project));
    for (const [i, layer] of project.getLayers().entries()) {
      expect(restored.getLayerAt(i)?.getName()).toBe(layer.getName());
      const original = Buffer.from(layer.getFrameAt(0)!.getPixelsRef().buffer);
      expect(original.equals(Buffer.from(restored.getFrame(i, 0)!.getPixelsRef().buffer))).toBe(true);
    }
  }, 30000);

  it('writes stringified layers with horizontal strips, preserving non-square frames and visibility', () => {
    const project = sample();
    const text = encodePiskel(project);
    const doc = JSON.parse(text);
    expect(doc.modelVersion).toBe(2);
    const layer = JSON.parse(doc.piskel.layers[1]);
    expect(layer.opacity).toBe(0);
    expect(layer.chunks[0].layout).toEqual([[0], [1], [2]]);
    const png = PNG.sync.read(Buffer.from(layer.chunks[0].base64PNG.slice(prefix.length), 'base64'));
    expect([png.width, png.height]).toEqual([9, 2]);
    expect([...png.data.subarray(-4)]).toEqual([0x1e, 0x34, 0x56, 0x80]);
    expect(decodePiskel(text).toJSON()).toEqual(project.toJSON());
  });

  it('splits long sheets on whole frames and keeps absolute indices', () => {
    const project = sample(2048, 1);
    const text = encodePiskel(project);
    const { chunks } = JSON.parse(JSON.parse(text).piskel.layers[0]);
    expect(chunks.map((chunk: { layout: number[][] }) => chunk.layout)).toEqual([[[0], [1]], [[2]]]);
    expect(decodePiskel(text).toJSON()).toEqual(project.toJSON());
  });

  it('reads column-major, reordered grids across chunks and legacy v2 strips', () => {
    const project = decodePiskel(document({ frameCount: 5, opacity: 0.25, chunks: [
      { layout: [[4, 1], [0, 3]], base64PNG: sheet(4, 2, [4, 14, 0, 10, 1, 11, 3, 13]) },
      { layout: [[2]], base64PNG: sheet(2, 1, [2, 12]) },
    ] }));
    expect(project.getLayerAt(0)!.getOpacity()).toBe(0.25);
    expect(project.getLayerAt(0)!.getFrames().map(f => f.getPixel(1, 0))).toEqual([10, 11, 12, 13, 14]);
    const legacy = decodePiskel(document({ frameCount: 2, base64PNG: sheet(4, 1, [1, 2, 3, 4]) }));
    expect(legacy.getFrame(0, 1)?.getPixel(0, 0)).toBe(3);
  });

  it('checks counts, metadata, coverage, URLs and PNG dimensions before decoding', () => {
    const base64PNG = sheet(2, 1, [1, 2]);
    const spy = vi.spyOn(PNG.sync, 'read');
    try {
      expect(() => decodePiskel(document({}, { width: 4097 }))).toThrow(/dimensions/);
      expect(() => decodePiskel(document({ frameCount: 1025 }))).toThrow(/1024/);
      expect(() => decodePiskel(document({}, { layers: Array(257).fill('{}') }))).toThrow(/256/);
      expect(() => decodePiskel(document({ frameCount: 2 }, { width: 4096, height: 4096 }))).toThrow(/pixels/);
      expect(() => decodePiskel(document({}, { fps: 0 }))).toThrow(/FPS/);
      expect(() => decodePiskel(document({ opacity: 1.1 }))).toThrow(/opacity/);
      for (const layout of [[[0], [0]], [[1], []], [[-1]], [[2]], [[0.5]]]) {
        expect(() => decodePiskel(document({ frameCount: 2, chunks: [{ layout, base64PNG }] }))).toThrow();
      }
      expect(() => decodePiskel(document({ base64PNG: 'not-a-png' }))).toThrow(/PNG/);
      const png = Buffer.from(base64PNG.slice(prefix.length), 'base64');
      png.writeUInt32BE(0xffffffff, 16);
      expect(() => decodePiskel(document({ base64PNG: prefix + png.toString('base64') }))).toThrow(/dimensions/);
      expect(spy).not.toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }
    expect(() => decodePiskel(document({ frameCount: 2, chunks: [{ layout: [[0]], base64PNG }] }))).toThrow(/Missing/);
  });
});

// Independent file: 3x2 canvas, a 1x1 raw cel at (2,1), a moved link, then an empty frame.
function aseFixture(): Buffer {
  const hex = (value: string) => Buffer.from(value.replace(/\s/g, ''), 'hex');
  return Buffer.concat([
    hex('ff000000 e0a5 0300 0300 0200 2000 01000000 6400'), Buffer.alloc(108),
    hex(`47000000 faf1 0200 6400 0000 00000000
         19000000 0420 0300 0000 0000 0000 0000 0000 ff 000000 0100 41
         1e000000 0520 0000 0200 0100 ff 0000 0000 0000000000 0100 0100 11223344
         28000000 faf1 0100 6400 0000 01000000
         18000000 0520 0000 0000 0000 ff 0100 0000 0000000000 0000
         10000000 faf1 0000 6400 0000 00000000`),
  ]);
}

describe('Aseprite RGBA interchange', () => {
  it.each([[3, 2], [8, 5]])('round-trips %ix%i normal layers and RGBA including transparent RGB', (width, height) => {
    const project = sample(width, height);
    const data = encodeAseprite(project);
    expect(data.readUInt32LE()).toBe(data.length);
    expect(data.readUInt16LE(4)).toBe(0xa5e0);
    expect(data.readUInt16LE(136)).toBe(83);
    let cel = 144;
    for (let i = 0; i < 2; i++) cel += data.readUInt32LE(cel);
    expect(data.readUInt16LE(cel + 4)).toBe(0x2005);
    expect(data.readUInt16LE(cel + 13)).toBe(width === 3 ? 0 : 2);
    if (width === 3) expect([...data.subarray(cel + 26, cel + 30)]).toEqual([0x33, 0x22, 0x11, 0]);
    const copy = decodeAseprite(data);
    copy.setDescriptor(project.getDescriptor()); // The file does not store a project name.
    expect(copy.toJSON()).toEqual(project.toJSON());
  });

  it('places cropped cels, resolves links into independent frames and fills empty cels', () => {
    const project = decodeAseprite(aseFixture());
    expect(project.getFPS()).toBe(10);
    expect(project.getFrame(0, 0)?.getPixel(2, 1)).toBe(0x44332211);
    expect(project.getFrame(0, 1)?.getPixel(0, 0)).toBe(0x44332211);
    expect(project.getFrame(0, 1)?.getPixel(2, 1)).toBe(0);
    expect(project.getFrame(0, 2)?.getPixelsRef().every(n => n === 0)).toBe(true);
    project.getFrame(0, 1)?.clear();
    expect(project.getFrame(0, 0)?.getPixel(2, 1)).toBe(0x44332211);
  });

  it('rejects unsupported color, layer, cel and timing features and malformed bounds', () => {
    const changed = (offset: number, value: number) => {
      const data = aseFixture();
      data.writeUInt16LE(value, offset);
      return () => decodeAseprite(data);
    };
    expect(changed(12, 8)).toThrow(/RGBA/);
    expect(changed(152, 1)).toThrow(/flat/);
    expect(changed(160, 1)).toThrow(/blend/);
    expect(changed(177, 3)).toThrow(/Off-canvas/);
    expect(changed(182, 3)).toThrow(/cel type/);
    expect(changed(207, 200)).toThrow(/duration/);
    expect(changed(237, 1)).toThrow(/reference/);
    expect(changed(144, 0)).toThrow(/chunk length/);
    expect(changed(6, 1025)).toThrow(/1024/);
    const overBudget = encodeAseprite(sample());
    overBudget.writeUInt16LE(2048, 8);
    overBudget.writeUInt16LE(2048, 10);
    expect(() => decodeAseprite(overBudget)).toThrow(/pixels/);
    expect(() => decodeAseprite(aseFixture().subarray(0, 180))).toThrow(/length/);
  });

  it('bounds inflation by the declared cel size', () => {
    const data = aseFixture();
    const payload = deflateSync(Buffer.alloc(1024));
    const oversized = Buffer.concat([data.subarray(0, 195), payload, data.subarray(199)]);
    oversized.writeUInt32LE(oversized.length);
    oversized.writeUInt32LE(67 + payload.length, 128);
    oversized.writeUInt32LE(26 + payload.length, 169);
    oversized.writeUInt16LE(2, 182);
    expect(() => decodeAseprite(oversized)).toThrow(/larger|length|size/i);
  });
});

it('rejects non-normal layer modes instead of silently changing the composite', () => {
  const project = sample();
  project.getLayerAt(0)!.blendMode = 'multiply';
  expect(() => encodeAseprite(project)).toThrow(/blend mode/);
  expect(() => encodePiskel(project)).toThrow(/blend mode/);
  expect(() => decodePiskel(document({ blendMode: 'overlay' }))).toThrow(/blend mode/);
});

it('both encoders reject inconsistent layer timelines and mismatched frames', () => {
  for (const encode of [encodeAseprite, encodePiskel]) {
    const project = sample();
    project.getLayerAt(1)!.removeFrameAt(2);
    expect(() => encode(project)).toThrow(/equal frame counts/);
    project.getLayerAt(1)!.addFrame(new Frame(2, 3));
    expect(() => encode(project)).toThrow(/dimensions/);
  }
});
