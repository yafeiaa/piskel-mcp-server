import { PNG } from 'pngjs';
import { z } from 'zod/v3';
import type { Piskel } from '../core/Piskel.js';
import { blendColors, colorToInt, componentToHex, intToHex } from '../core/color.js';
import { mergeLayersAtFrame } from './png.js';

const MAX_PIXELS = 16_000_000;
const positive = z.number().int().positive().safe();
const index = z.number().int().nonnegative().safe();
const unit = z.number().min(0).max(1);
const grid = {
  columns: positive.optional().describe('Cells per row; defaults to ceil(sqrt(cell count))'),
  padding: index.default(0).describe('Transparent pixels on each side of each cell'),
};
const atlasArgs = z.object({
  ...grid,
  durations: z.array(positive).optional().describe('One duration in milliseconds per frame; defaults to project FPS'),
  pivot: z.object({ x: unit, y: unit }).strict().default({ x: 0.5, y: 0.5 }).describe('Normalized origin from top left'),
  tags: z.array(z.object({
    name: z.string().trim().min(1), from: index, to: index,
    direction: z.enum(['forward', 'reverse', 'pingpong']).default('forward'),
  }).strict()).default([]).describe('Named, inclusive, zero-based frame ranges'),
}).strict();
const onionArgs = z.object({
  frameIndex: index.default(0), previousOpacity: unit.default(0.3), nextOpacity: unit.default(0.3),
  scale: positive.default(1).describe('Nearest-neighbor preview zoom'),
}).strict();
const diffArgs = z.object({ frameIndexA: index, frameIndexB: index }).strict();
const validationArgs = z.object({
  width: positive.optional().describe('Expected canvas width'),
  height: positive.optional().describe('Expected canvas height'),
  frameCount: positive.optional().describe('Expected animation length'),
  maxColors: positive.optional(),
  palette: z.array(z.string().regex(/^#(?:[\da-f]{3}|[\da-f]{6}|[\da-f]{8})$/i)).optional()
    .describe('Allowed visible composite colors: #RGB, #RRGGBB or #RRGGBBAA'),
  allowEmptyFrames: z.boolean().default(false),
}).strict();
const tilemapArgs = z.object({
  ...grid, frameIndex: index.default(0), tileWidth: positive, tileHeight: positive,
}).strict();

export const animationSchemas: Record<string, z.ZodTypeAny> = {
  export_atlas: atlasArgs,
  preview_onion_skin: onionArgs,
  diff_frames: diffArgs,
  validate_asset: validationArgs,
  export_tilemap: tilemapArgs,
};

function validSize(width: number, height: number): boolean {
  return Number.isInteger(width) && Number.isInteger(height) && width > 0 && height > 0 && width * height <= MAX_PIXELS;
}

function image(width: number, height: number): PNG {
  if (!validSize(width, height)) throw new RangeError(`PNG dimensions exceed ${MAX_PIXELS} pixels`);
  return new PNG({ width, height });
}

type Issue = { code: string; message: string; layerIndex?: number; frameIndex?: number };

function structureIssues(project: Piskel): Issue[] {
  const { width, height } = project;
  const count = project.getFrameCount();
  const issues: Issue[] = [];
  if (!validSize(width, height)) issues.push({ code: 'size', message: `Invalid canvas or over ${MAX_PIXELS} pixels` });
  if (!count) issues.push({ code: 'no_frames', message: 'Project needs at least one frame' });
  if (!Number.isFinite(project.getFPS()) || project.getFPS() <= 0) {
    issues.push({ code: 'fps', message: 'FPS must be positive and finite' });
  }
  project.getLayers().forEach((layer, layerIndex) => {
    if (layer.size() !== count) {
      issues.push({ code: 'layer_frames', layerIndex, message: `Expected ${count} frames, found ${layer.size()}` });
    }
    layer.getFrames().forEach((frame, frameIndex) => {
      if (frame.width !== width || frame.height !== height || frame.getPixelsRef().length !== width * height) {
        issues.push({ code: 'frame_size', layerIndex, frameIndex, message: `Expected ${width}x${height} pixels` });
      }
    });
  });
  return issues;
}

// Only touch the newly merged frame. Ignore hidden RGB in fully transparent pixels.
function composite(project: Piskel, frameIndex: number): Uint32Array {
  if (frameIndex >= project.getFrameCount()) throw new RangeError(`Frame index ${frameIndex} out of range`);
  const pixels = mergeLayersAtFrame(project, frameIndex).getPixelsRef();
  for (let i = 0; i < pixels.length; i++) {
    if (!(pixels[i] >>> 24)) pixels[i] = 0;
  }
  return pixels;
}

function sheet(count: number, w: number, h: number, options: z.infer<typeof atlasArgs> | z.infer<typeof tilemapArgs>) {
  const { padding, columns = Math.ceil(Math.sqrt(count)) } = options;
  const rows = Math.ceil(count / columns);
  const strideX = w + 2 * padding;
  const strideY = h + 2 * padding;
  const width = columns * strideX;
  const height = rows * strideY;
  const png = image(width, height);
  function place(id: number, pixels: Uint32Array, offset = 0, sourceWidth = w) {
    const x = (id % columns) * strideX + padding;
    const y = Math.floor(id / columns) * strideY + padding;
    for (let row = 0; row < h; row++) {
      const dest = (y + row) * width + x;
      for (let col = 0; col < w; col++) {
        png.data.writeUInt32LE(pixels[offset + row * sourceWidth + col], (dest + col) * 4);
      }
    }
    return { x, y, w, h };
  }
  return { png, place, layout: { width, height, columns, rows, padding } };
}

function atlas(project: Piskel, args: z.infer<typeof atlasArgs>) {
  const count = project.getFrameCount();
  const fps = project.getFPS();
  if (args.durations && args.durations.length !== count) throw new Error(`Expected ${count} durations`);
  const names = new Set<string>();
  for (const { name, from, to } of args.tags) {
    if (from > to || to >= count) throw new RangeError(`Invalid frame range for tag ${name}`);
    if (names.has(name)) throw new Error(`Duplicate tag ${name}`);
    names.add(name);
  }
  const { png, place, layout } = sheet(count, project.width, project.height, args);
  const durations = args.durations ?? Array<number>(count).fill(Math.max(1, Math.round(1000 / fps)));
  const frames = durations.map((durationMs, index) => ({
    index, ...place(index, composite(project, index)), durationMs,
  }));
  return {
    png: PNG.sync.write(png),
    metadata: { ...layout, fps, durations, pivot: args.pivot, tags: args.tags, frames },
  };
}

function onion(project: Piskel, args: z.infer<typeof onionArgs>) {
  const { frameIndex, previousOpacity, nextOpacity, scale } = args;
  const current = composite(project, frameIndex);
  const png = image(project.width * scale, project.height * scale);
  const ghosts = new Uint32Array(current.length);
  function overlay(index: number, opacity: number) {
    if (!opacity || index < 0 || index >= project.getFrameCount()) return;
    const pixels = composite(project, index);
    for (let i = 0; i < pixels.length; i++) {
      const alpha = Math.round((pixels[i] >>> 24) * opacity);
      if (alpha) ghosts[i] = blendColors((alpha << 24) | (pixels[i] & 0xffffff), ghosts[i]);
    }
  }
  overlay(frameIndex - 1, previousOpacity);
  overlay(frameIndex + 1, nextOpacity);
  for (let y = 0; y < png.height; y++) {
    for (let x = 0; x < png.width; x++) {
      const i = Math.floor(y / scale) * project.width + Math.floor(x / scale);
      png.data.writeUInt32LE(blendColors(current[i], ghosts[i]), (y * png.width + x) * 4);
    }
  }
  return { png: PNG.sync.write(png), metadata: { ...args, width: png.width, height: png.height } };
}

function diff(project: Piskel, args: z.infer<typeof diffArgs>) {
  const a = composite(project, args.frameIndexA);
  const b = composite(project, args.frameIndexB);
  let addedPixels = 0, removedPixels = 0, modifiedPixels = 0;
  let left = project.width, top = project.height, right = -1, bottom = -1;
  for (let i = 0; i < a.length; i++) {
    if (a[i] === b[i]) continue;
    if (!a[i]) addedPixels++;
    else if (!b[i]) removedPixels++;
    else modifiedPixels++;
    const x = i % project.width, y = Math.floor(i / project.width);
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }
  const changedPixels = addedPixels + removedPixels + modifiedPixels;
  const bounds = changedPixels ? { x: left, y: top, w: right - left + 1, h: bottom - top + 1 } : null;
  return { metadata: {
    ...args, totalPixels: a.length, changedPixels, changedRatio: changedPixels / a.length,
    addedPixels, removedPixels, modifiedPixels, bounds,
  } };
}

function validate(project: Piskel, args: z.infer<typeof validationArgs>, issues: Issue[]) {
  const size = { width: project.width, height: project.height, frameCount: project.getFrameCount() };
  const consistent = issues.length === 0;
  for (const key of ['width', 'height', 'frameCount'] as const) {
    if (args[key] !== undefined && args[key] !== size[key]) {
      issues.push({ code: key, message: `Expected ${key} ${args[key]}, found ${size[key]}` });
    }
  }
  if (!consistent) return { metadata: { ...size, valid: false, issues, pixelsChecked: false } };
  const allowed = args.palette && new Set(args.palette.map(colorToInt));
  const colors = new Set<number>();
  const emptyFrames: number[] = [];
  for (let i = 0; i < size.frameCount; i++) {
    let empty = true;
    for (const pixel of composite(project, i)) {
      if (!pixel) continue;
      empty = false;
      colors.add(pixel);
    }
    if (empty) emptyFrames.push(i);
  }
  if (emptyFrames.length && !args.allowEmptyFrames) {
    issues.push({ code: 'empty_frames', message: `${emptyFrames.length} empty frame(s)` });
  }
  if (args.maxColors !== undefined && colors.size > args.maxColors) {
    issues.push({ code: 'max_colors', message: `Found ${colors.size} colors, limit ${args.maxColors}` });
  }
  const unexpectedColors: string[] = [];
  if (allowed) {
    for (const color of colors) {
      if (!allowed.has(color)) unexpectedColors.push(intToHex(color) + componentToHex(color >>> 24));
      if (unexpectedColors.length === 16) break;
    }
    if (unexpectedColors.length) issues.push({ code: 'palette', message: 'Found colors outside palette' });
  }
  return { metadata: {
    ...size, valid: !issues.length, issues, pixelsChecked: true, colorCount: colors.size, unexpectedColors, emptyFrames,
  } };
}

function tilemap(project: Piskel, args: z.infer<typeof tilemapArgs>) {
  const { frameIndex, tileWidth, tileHeight } = args;
  const mapWidth = project.width / tileWidth;
  const mapHeight = project.height / tileHeight;
  if (!Number.isInteger(mapWidth) || !Number.isInteger(mapHeight)) {
    throw new Error('Tile dimensions must divide the canvas exactly');
  }
  if (mapWidth * mapHeight > 1_048_576) throw new RangeError('Tilemap exceeds 1048576 cells');
  const pixels = composite(project, frameIndex);
  const ids = new Map<string, number>();
  const offsets: number[] = [];
  const data: number[] = [];
  // One reusable scratch tile. A binary string key compares every byte without hash collisions.
  const tile = new Uint32Array(tileWidth * tileHeight);
  const bytes = Buffer.from(tile.buffer);
  for (let y = 0; y < project.height; y += tileHeight) {
    for (let x = 0; x < project.width; x += tileWidth) {
      const offset = y * project.width + x;
      for (let row = 0; row < tileHeight; row++) {
        const start = offset + row * project.width;
        tile.set(pixels.subarray(start, start + tileWidth), row * tileWidth);
      }
      const key = bytes.toString('latin1');
      let id = ids.get(key);
      if (id === undefined) {
        id = offsets.length;
        ids.set(key, id);
        offsets.push(offset);
      }
      data.push(id);
    }
  }
  const { png, place, layout } = sheet(offsets.length, tileWidth, tileHeight, args);
  offsets.forEach((offset, id) => place(id, pixels, offset, project.width));
  return { png: PNG.sync.write(png), metadata: {
    ...layout, frameIndex, tileWidth, tileHeight, tileCount: offsets.length, mapWidth, mapHeight, data,
  } };
}

export function runAnimation(project: Piskel, op: string, args: Record<string, unknown>): { png?: Buffer; metadata: object } {
  const issues = structureIssues(project);
  if (op === 'validate_asset') return validate(project, validationArgs.parse(args), issues);
  if (issues.length) throw new Error(issues[0].message);
  switch (op) {
    case 'export_atlas': return atlas(project, atlasArgs.parse(args));
    case 'preview_onion_skin': return onion(project, onionArgs.parse(args));
    case 'diff_frames': return diff(project, diffArgs.parse(args));
    case 'export_tilemap': return tilemap(project, tilemapArgs.parse(args));
    default: throw new Error(`Unknown animation operation: ${op}`);
  }
}
