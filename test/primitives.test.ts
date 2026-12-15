import { describe, expect, it } from 'vitest';
import { zodToJsonSchema } from 'zod-to-json-schema';
import { Frame } from '../src/core/Frame.js';
import { colorToInt } from '../src/core/color.js';
import { applyPrimitive, primitiveSchemas } from '../src/tools/primitives.js';

const red = colorToInt('#f00');
const blue = colorToInt('#00f');
const black = colorToInt('#000');
const white = colorToInt('#fff');
const palette = { R: '#f00', B: 'blue' };
const tile = { palette, rows: ['RB', '.R'] };
const rect = { x: 0, y: 0, width: 2, height: 2 };

describe('primitive API', () => {
  it('publishes strict object schemas with no project or frame routing arguments', () => {
    expect(Object.keys(primitiveSchemas)).toHaveLength(10);
    for (const schema of Object.values(primitiveSchemas)) {
      // Avoid recursive type comparison between Zod's root and /v3 entry points.
      const input = schema as unknown as Parameters<typeof zodToJsonSchema>[0];
      const json = zodToJsonSchema(input, { $refStrategy: 'none' });
      expect(json).toMatchObject({ type: 'object', additionalProperties: false });
      expect(json).toHaveProperty('properties');
      for (const key of ['projectId', 'layerIndex', 'frameIndex']) {
        expect(json).not.toHaveProperty(`properties.${key}`);
      }
    }
  });

  it('rejects invalid calls before changing any pixels, including invalid off-canvas symbols', () => {
    const frame = new Frame(2, 2);
    frame.setPixel(0, 0, blue);
    const before = frame.getHash();
    const invalid: [string, Record<string, unknown>][] = [
      ['constructor', {}], ['missing', {}],
      ['draw_ascii', { ...tile, projectId: 'not-a-primitive-argument' }],
      ['draw_ascii', { ...tile, rows: ['RRX'] }],
      ['draw_ascii', { ...tile, rows: ['RR', 'B'] }],
      ['draw_ascii', { ...tile, palette: { ...palette, R: '#abggff' } }],
      ['draw_ascii', { ...tile, palette: { ...palette, B: 'rgb(256, 0, 0)' } }],
      ['draw_ascii', { ...tile, rows: ['R'.repeat(513)] }],
      ['draw_pattern', { ...tile, ...rect, width: 1e9 }],
      ['stamp_sprite', { rows: Array(256).fill('R'.repeat(256)), palette, positions: [{ x: 0, y: 0 }], scale: 8 }],
      ['mirror_region', { ...rect, axis: 'vertical', pivotX: 1.1 }],
      ['draw_polygon', { points: Array(129).fill({ x: 0, y: 0 }), color: 'red' }],
      ['draw_bezier', { points: Array(3).fill({ x: 0, y: 0 }), color: 'red', steps: 1e9 }],
      ['draw_gradient', { ...rect, startColor: 'red', endColor: 'not a color' }],
      ['apply_mask', { rows: ['0?'] }],
      ['palette_quantize', { palette: ['transparent'] }],
      ['dither', { palette: Array(33).fill('red') }],
    ];
    for (const [op, args] of invalid) {
      expect(() => applyPrimitive(frame, op, args), op).toThrow();
      expect(frame.getHash(), op).toBe(before);
    }
  });
});

describe('ASCII tiles and masks', () => {
  it('distinguishes skipped characters from explicit erasure and clips negative offsets', () => {
    const frame = new Frame(3, 1);
    frame.setPixel(0, 0, blue);
    frame.setPixel(1, 0, blue);
    applyPrimitive(frame, 'draw_ascii', {
      x: -1, rows: ['R .R'], transparent: ' ', palette: { ...palette, '.': 'transparent' },
    });
    expect(frame.toArray()).toEqual([[blue, 0, red]]);
  });

  it('tiles and crops both axes without painting skipped cells', () => {
    const frame = new Frame(3, 3);
    frame.setPixel(0, 1, white);
    applyPrimitive(frame, 'draw_pattern', { ...tile, width: 3, height: 3 });
    expect(frame.toArray()).toEqual([[red, blue, red], [white, red, 0], [red, blue, red]]);
  });

  it('stamps independently flipped sprites with integer scaling and clipping', () => {
    const frame = new Frame(6, 3);
    applyPrimitive(frame, 'stamp_sprite', {
      ...tile, scale: 2, positions: [{ x: -2, y: 0 }, { x: 2, y: 0, flipX: true, flipY: true }],
    });
    expect(frame.toArray()).toEqual([
      [blue, blue, red, red, 0, 0], [blue, blue, red, red, 0, 0], [red, red, blue, blue, red, red],
    ]);
  });

  it('clears only masked cells, optionally inverting the mask', () => {
    const frame = new Frame(3, 2);
    applyPrimitive(frame, 'draw_ascii', { palette, rows: ['RRR', 'BBB'] });
    applyPrimitive(frame, 'apply_mask', { x: 1, rows: ['.#'] });
    applyPrimitive(frame, 'apply_mask', { y: 1, rows: ['01'], invert: true });
    expect(frame.toArray()).toEqual([[red, 0, red], [blue, 0, blue]]);
  });
});

describe('mirror_region', () => {
  it('defaults to the right or bottom boundary and copies transparent pixels too', () => {
    const frame = new Frame(4, 4);
    applyPrimitive(frame, 'draw_ascii', tile);
    frame.setPixel(3, 1, white);
    applyPrimitive(frame, 'mirror_region', { ...rect, axis: 'vertical' });
    applyPrimitive(frame, 'mirror_region', { ...rect, width: 4, axis: 'horizontal' });
    const a = [red, blue, blue, red], b = [0, red, red, 0];
    expect(frame.toArray()).toEqual([a, b, b, a]);
  });

  it('protects overlapping sources by default and moves from a snapshot when disabled', () => {
    const frame = new Frame(4, 1);
    applyPrimitive(frame, 'draw_ascii', { rows: ['RBB'], palette });
    const args = { ...rect, width: 3, height: 1, axis: 'vertical', pivotX: 1.5 };
    applyPrimitive(frame, 'mirror_region', args);
    expect(frame.toArray()).toEqual([[red, blue, blue, 0]]);
    applyPrimitive(frame, 'mirror_region', { ...args, preserveSource: false });
    expect(frame.toArray()).toEqual([[blue, blue, red, 0]]);
    applyPrimitive(frame, 'mirror_region', { ...args, pivotX: 2, preserveSource: false });
    expect(frame.toArray()).toEqual([[0, red, blue, blue]]);
  });
});

describe('geometry', () => {
  it('closes a concave polygon and fills only its interior', () => {
    const frame = new Frame(6, 6);
    const points = [{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 5, y: 2 }, { x: 2, y: 2 }, { x: 2, y: 5 }, { x: 0, y: 5 }];
    applyPrimitive(frame, 'draw_polygon', { points, color: '#f00' });
    expect(frame.getPixel(0, 3)).toBe(red);
    expect(frame.getPixel(1, 3)).toBe(0);
    applyPrimitive(frame, 'draw_polygon', { points, color: 'blue', filled: true });
    expect(frame.getPixel(1, 3)).toBe(blue);
    expect(frame.getPixel(4, 4)).toBe(0);
  });

  it('connects samples for both quadratic and cubic curves, including the end points', () => {
    const frame = new Frame(9, 5);
    const a = { x: 0, y: 4 }, b = { x: 4, y: 0 }, c = { x: 8, y: 4 };
    for (const points of [[a, b, c], [a, b, b, c]]) {
      frame.clear();
      applyPrimitive(frame, 'draw_bezier', { points, color: 'red', steps: 2 });
      expect(frame.getPixel(0, 4)).toBe(red);
      expect(frame.getPixel(4, points.length === 3 ? 2 : 1)).toBe(red);
      expect(frame.getPixel(8, 4)).toBe(red);
      for (let x = 0; x < frame.width; x++) expect(frame.toArray().some(row => row[x] === red)).toBe(true);
    }
  });
});

describe('color operations', () => {
  it('interpolates RGBA endpoints without shifting the ramp when clipped', () => {
    const frame = new Frame(2, 1);
    const args = { width: 3, height: 1, startColor: '#000', endColor: 'rgba(255,255,255,0.5)' };
    applyPrimitive(frame, 'draw_gradient', { ...args, x: -1 });
    expect(frame.toArray()).toEqual([[colorToInt('#808080c0'), colorToInt('#ffffff80')]]);
    applyPrimitive(frame, 'draw_gradient', { ...args, direction: 'vertical' });
    expect(frame.toArray()).toEqual([[black, black]]);
    applyPrimitive(frame, 'draw_gradient', { ...args, startColor: '#ff000000', endColor: '#ff0000' });
    expect(frame.toArray()).toEqual([[0, colorToInt('#ff000080')]]);
  });

  it('preserves alpha, ignores transparent pixels and respects quantization bounds', () => {
    const frame = new Frame(4, 1);
    frame.setPixel(0, 0, red);
    frame.setPixel(1, 0, '#eeeedd80');
    frame.setPixel(2, 0, '#111');
    applyPrimitive(frame, 'palette_quantize', { x: 1, palette: ['#000', '#fff'] });
    expect(frame.toArray()).toEqual([[red, colorToInt('#ffffff80'), black, 0]]);
  });

  it('anchors ordered dithering to frame coordinates across adjacent calls', () => {
    const frame = new Frame(4, 4);
    applyPrimitive(frame, 'draw_pattern', { width: 4, height: 4, rows: ['G'], palette: { G: '#808080' } });
    const args = { palette: ['black', 'white'] };
    applyPrimitive(frame, 'dither', { ...args, width: 1 });
    applyPrimitive(frame, 'dither', { ...args, x: 1 });
    const a = [black, white, black, white], b = [white, black, white, black];
    expect(frame.toArray()).toEqual([a, b, a, b]);
  });
});
