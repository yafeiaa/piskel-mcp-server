/** Declarative, single-frame pixel operations. No project or storage dependencies. */
import { z } from 'zod/v3';
import type { Frame } from '../core/Frame.js';
import { intToRGBA, parseColor } from '../core/color.js';
import { drawLine } from './drawing.js';

const MAX_SIDE = 1024;
const coord = z.number().int().min(-4096).max(4096);
const side = z.number().int().min(1).max(MAX_SIDE);
const point = z.object({ x: coord, y: coord }).strict();
const origin = { x: coord.default(0), y: coord.default(0) };
const size = { width: side, height: side };
const axis = z.enum(['vertical', 'horizontal']);
const pivot = z.number().min(-4096).max(4096).multipleOf(0.5);

// The core parser accepts partial matches and out-of-range components. Check the
// entire literal before using it, so a typo cannot silently erase pixels.
const color = z.string().max(64).refine(value => {
  if (value.length > 64) return false;
  const s = value.trim().toLowerCase();
  if (s.startsWith('#') && !/^#(?:[\da-f]{3}|[\da-f]{6}|[\da-f]{8})$/.test(s)) return false;
  if (s.startsWith('rgb')) {
    const match = /^rgb(a?)\s*\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*(?:,\s*(\d*\.?\d+)\s*)?\)$/.exec(s);
    if (!match || Boolean(match[1]) !== Boolean(match[2])) return false;
  }
  const c = parseColor(s);
  return !!c && c.r <= 255 && c.g <= 255 && c.b <= 255 && c.a <= 1;
}, 'Expected a hex, rgb(), rgba() or supported named color');

// AABBGGRR, matching Frame. Keep generated colors out of the core string caches.
function pack(r: number, g: number, b: number, a: number): number {
  return a === 0 ? 0 : ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

function channels(value: string) {
  const { r, g, b, a } = parseColor(value)!; // validated by color
  return { r, g, b, a: Math.round(a * 255) };
}

function pixel(value: string): number {
  const { r, g, b, a } = channels(value);
  return pack(r, g, b, a);
}

const symbol = z.string().regex(/^[ -~]$/);
const rows = z.array(z.string().min(1).max(512).regex(/^[ -~]+$/)).min(1).max(512)
  .refine(lines => lines.every(line => line.length === lines[0].length), 'Expected equal-width rows');
const tile = z.object({
  rows,
  palette: z.record(symbol, color),
  transparent: symbol.default('.').describe('Skip this character without changing the destination'),
}).strict();
type Tile = z.infer<typeof tile>;

function mapped({ rows, transparent, palette }: Tile, ctx: z.RefinementCtx): void {
  for (let y = 0; y < rows.length; y++) {
    for (const key of rows[y]) {
      if (key !== transparent && !Object.hasOwn(palette, key)) {
        ctx.addIssue({ code: 'custom', path: ['rows', y], message: `Missing palette key: ${JSON.stringify(key)}` });
        return;
      }
    }
  }
}

const ascii = tile.extend(origin).superRefine(mapped);
const pattern = tile.extend({ ...origin, ...size }).superRefine(mapped);
const stamp = tile.extend({
  positions: z.array(point.extend({ flipX: z.boolean().default(false), flipY: z.boolean().default(false) })).min(1).max(256),
  scale: z.number().int().min(1).max(8).default(1),
}).superRefine(mapped).refine(
  ({ positions, scale, rows }) => positions.length * scale ** 2 * rows.length * (rows[0]?.length ?? 0) <= MAX_SIDE ** 2,
  'Combined stamp area exceeds 1,048,576 pixels'
);

function paintTile(frame: Frame, tile: Tile, positions: { x: number; y: number; flipX?: boolean; flipY?: boolean }[],
  scale = 1, width = tile.rows[0].length * scale, height = tile.rows.length * scale): void {
  const { rows, palette, transparent } = tile;
  const colors = Object.fromEntries(Object.entries(palette).map(([key, value]) => [key, pixel(value)]));
  const w = rows[0].length;
  const h = rows.length;
  for (const { x, y, flipX, flipY } of positions) {
    for (let j = Math.max(0, -y); j < Math.min(height, frame.height - y); j++) {
      const v = Math.floor(j / scale) % h;
      const row = rows[flipY ? h - 1 - v : v];
      for (let i = Math.max(0, -x); i < Math.min(width, frame.width - x); i++) {
        const u = Math.floor(i / scale) % w;
        const key = row[flipX ? w - 1 - u : u];
        if (key !== transparent) frame.setPixel(x + i, y + j, colors[key]);
      }
    }
  }
}

const mirror = z.object({
  ...point.shape, ...size, axis,
  pivotX: pivot.optional().describe('Vertical boundary, default x + width'),
  pivotY: pivot.optional().describe('Horizontal boundary, default y + height'),
  preserveSource: z.boolean().default(true),
}).strict();

function mirrorRegion(frame: Frame, args: z.infer<typeof mirror>): void {
  const { x, y, width, height, axis, pivotX = x + width, pivotY = y + height, preserveSource } = args;
  const left = Math.max(0, x), right = Math.min(frame.width, x + width);
  const top = Math.max(0, y), bottom = Math.min(frame.height, y + height);
  if (left >= right || top >= bottom) return;
  // Reflect from a snapshot even for in-place flips and partially overlapping moves.
  const source = new Uint32Array((right - left) * (bottom - top));
  let index = 0;
  for (let j = top; j < bottom; j++) {
    for (let i = left; i < right; i++) {
      source[index++] = frame.getPixel(i, j)!;
      if (!preserveSource) frame.setPixel(i, j, 0);
    }
  }
  index = 0;
  for (let j = top; j < bottom; j++) {
    for (let i = left; i < right; i++) {
      const dx = axis === 'vertical' ? 2 * pivotX - i - 1 : i;
      const dy = axis === 'horizontal' ? 2 * pivotY - j - 1 : j;
      const value = source[index++];
      if (preserveSource && dx >= left && dx < right && dy >= top && dy < bottom) continue;
      frame.setPixel(dx, dy, value);
    }
  }
}

const polygon = z.object({
  points: z.array(point).min(3).max(128), color, filled: z.boolean().default(false),
}).strict();

function drawPolygon(frame: Frame, { points, color, filled }: z.infer<typeof polygon>): void {
  const ink = pixel(color);
  const edges = points.map((p, i) => [p, points[(i + 1) % points.length]]);
  if (filled) {
    const ys = points.map(p => p.y);
    const bottom = Math.min(frame.height, Math.max(...ys));
    for (let y = Math.max(0, Math.min(...ys)); y < bottom; y++) {
      // Half-open edges count shared vertices once. Pair crossings for even-odd fill.
      const crossings: number[] = [];
      for (const [a, b] of edges) {
        if ((a.y > y) !== (b.y > y)) crossings.push(a.x + (y - a.y) * (b.x - a.x) / (b.y - a.y));
      }
      crossings.sort((a, b) => a - b);
      for (let i = 0; i < crossings.length; i += 2) {
        const end = Math.min(frame.width - 1, crossings[i + 1]);
        for (let x = Math.max(0, Math.ceil(crossings[i])); x <= end; x++) frame.setPixel(x, y, ink);
      }
    }
  }
  for (const [a, b] of edges) drawLine(frame, a.x, a.y, b.x, b.y, ink);
}

const bezier = z.object({
  points: z.array(point).min(3).max(4).describe('Start, one or two controls, end'),
  color, steps: z.number().int().min(1).max(4096).optional(),
}).strict();

function drawBezier(frame: Frame, { points, color, steps }: z.infer<typeof bezier>): void {
  const ink = pixel(color);
  const [a, b, c, d] = points;
  const length = points.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - points[i].x, p.y - points[i].y), 0);
  const count = steps ?? Math.max(1, Math.min(4096, Math.ceil(length)));
  let prev = a;
  for (let i = 1; i <= count; i++) {
    const t = i / count, u = 1 - t;
    const at = (k: 'x' | 'y') => Math.round(d
      ? u ** 3 * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t ** 3 * d[k]
      : u * u * a[k] + 2 * u * t * b[k] + t * t * c[k]);
    const next = { x: at('x'), y: at('y') };
    drawLine(frame, prev.x, prev.y, next.x, next.y, ink);
    prev = next;
  }
}

const gradient = z.object({
  ...origin, ...size, startColor: color, endColor: color, direction: axis.default('horizontal'),
}).strict();

function drawGradient(frame: Frame, args: z.infer<typeof gradient>): void {
  const { x, y, width, height, startColor, endColor, direction } = args;
  // Keep the RGB of transparent endpoints until interpolation is complete.
  const a = channels(startColor), b = channels(endColor);
  const horizontal = direction === 'horizontal';
  const length = horizontal ? width : height;
  const ramp = new Uint32Array(length);
  for (let i = 0; i < length; i++) {
    const t = i / Math.max(1, length - 1);
    const mix = (k: keyof typeof a) => Math.round(a[k] + (b[k] - a[k]) * t);
    ramp[i] = pack(mix('r'), mix('g'), mix('b'), mix('a'));
  }
  for (let j = Math.max(0, -y); j < Math.min(height, frame.height - y); j++) {
    for (let i = Math.max(0, -x); i < Math.min(width, frame.width - x); i++) {
      frame.setPixel(x + i, y + j, ramp[horizontal ? i : j]);
    }
  }
}

const quantize = z.object({
  ...origin, width: side.optional(), height: side.optional(),
  palette: z.array(color.refine(s => parseColor(s)?.a === 1, 'Expected an opaque palette color')).min(1).max(32),
}).strict();
const dither = quantize.extend({ strength: z.number().min(0).max(1).default(0.5) });
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const;

function remap(frame: Frame, args: z.infer<typeof quantize>, strength = 0): void {
  const { x, y, width = frame.width - x, height = frame.height - y, palette } = args;
  const left = Math.max(0, x), right = Math.min(frame.width, x + width);
  const top = Math.max(0, y), bottom = Math.min(frame.height, y + height);
  if (right - left > MAX_SIDE || bottom - top > MAX_SIDE) throw new Error('Specify a region up to 1024 x 1024');
  const colors = palette.map(channels);
  for (let j = top; j < bottom; j++) {
    for (let i = left; i < right; i++) {
      const { r, g, b, a } = intToRGBA(frame.getPixel(i, j)!);
      if (!a) continue;
      const bias = strength * 255 * ((bayer[(j % 4) * 4 + i % 4] + 0.5) / 16 - 0.5);
      let nearest = colors[0], best = Infinity;
      for (const c of colors) {
        const distance = (r + bias - c.r) ** 2 + (g + bias - c.g) ** 2 + (b + bias - c.b) ** 2;
        if (distance < best) {
          nearest = c;
          best = distance;
        }
      }
      frame.setPixel(i, j, pack(nearest.r, nearest.g, nearest.b, a));
    }
  }
}

const mask = z.object({
  ...origin,
  rows: rows.refine(lines => lines.every(line => /^[.#01]+$/.test(line)), 'Mask accepts only . # 0 1'),
  invert: z.boolean().default(false),
}).strict();

function primitive<T extends z.ZodTypeAny>(schema: T, draw: (frame: Frame, args: z.output<T>) => void) {
  return { schema, apply: (frame: Frame, args: unknown) => draw(frame, schema.parse(args)) };
}

const operations = {
  draw_ascii: primitive(ascii.describe('Paint a rectangular ASCII sprite using a character palette.'),
    (frame, args) => paintTile(frame, args, [args])),
  draw_pattern: primitive(pattern.describe('Tile ASCII rows over a rectangle, cropping partial repeats.'),
    (frame, args) => paintTile(frame, args, [args], 1, args.width, args.height)),
  stamp_sprite: primitive(stamp.describe('Stamp an ASCII sprite at multiple positions with scaling and optional flips.'),
    (frame, args) => paintTile(frame, args, args.positions, args.scale)),
  mirror_region: primitive(mirror.describe('Reflect pixels across a vertical or horizontal boundary.'), mirrorRegion),
  draw_polygon: primitive(polygon.describe('Draw a closed polygon with optional even-odd fill.'), drawPolygon),
  draw_bezier: primitive(bezier.describe('Draw a connected quadratic or cubic Bézier curve.'), drawBezier),
  draw_gradient: primitive(gradient.describe('Fill a rectangle with a linear RGBA gradient.'), drawGradient),
  palette_quantize: primitive(quantize.describe('Map RGB to the nearest palette entry, preserving alpha.'), remap),
  dither: primitive(dither.describe('Apply ordered 4x4 Bayer dithering to a palette, preserving alpha.'),
    (frame, args) => remap(frame, args, args.strength)),
  apply_mask: primitive(mask.describe('Keep # or 1 and clear . or 0 in a rectangular mask; optionally invert.'),
    (frame, { x, y, rows, invert }) => {
      rows.forEach((row, j) => {
        for (let i = 0; i < row.length; i++) {
          if ((row[i] === '.' || row[i] === '0') !== invert) frame.setPixel(x + i, y + j, 0);
        }
      });
    }),
};

export const primitiveSchemas: Record<string, z.ZodTypeAny> = Object.fromEntries(
  Object.entries(operations).map(([name, op]) => [name, op.schema])
);

export function applyPrimitive(frame: Frame, op: string, args: Record<string, unknown>): void {
  if (!Object.hasOwn(operations, op)) throw new Error(`Unknown primitive: ${op}`);
  operations[op as keyof typeof operations].apply(frame, args);
}
