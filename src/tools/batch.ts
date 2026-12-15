import { z } from 'zod/v3';
import { Frame } from '../core/Frame.js';
import { Layer, blendModes } from '../core/Layer.js';
import { Piskel } from '../core/Piskel.js';
import * as draw from './drawing.js';
import { flipHorizontal, flipVertical } from './transform.js';
import { applyPrimitive, primitiveSchemas } from './primitives.js';

export const dimension = z.number().int().min(1).max(4096);
export const index = z.number().int().nonnegative();
export const color = z.string().regex(/^#(?:[\da-f]{3}|[\da-f]{6}|[\da-f]{8})$/i);
export const commands = z.array(z.object({ op: z.string() }).passthrough()).min(1).max(4096);
export type Command = z.infer<typeof commands>[number];
export const target = { layerIndex: index.optional(), frameIndex: index.optional() };
export const projectLimit = 16_777_216;
export function checkSize(width: number, height: number, layers: number, frames: number) {
  dimension.parse(width);
  dimension.parse(height);
  if (layers < 1 || layers > 256 || frames < 1 || frames > 1024 || width * height * layers * frames > projectLimit) {
    throw new Error('Expected 1–256 layers, 1–1024 frames and at most 16,777,216 total pixels');
  }
}

export function cloneProject(source: Piskel): Piskel {
  checkSize(source.width, source.height, source.getLayerCount(), source.getFrameCount());
  const copy = new Piskel(source.width, source.height, source.getFPS(), { ...source.getDescriptor() });
  for (const layer of source.getLayers()) {
    const next = Layer.fromFrames(layer.getName(), layer.getFrames().map(frame => frame.clone()));
    next.setOpacity(layer.getOpacity());
    next.setVisible(layer.isVisible());
    next.blendMode = layer.blendMode;
    copy.addLayer(next);
  }
  return copy;
}

const coord = z.number().int().min(-4096).max(8192);
const point = { x: coord, y: coord };
const penSize = z.number().int().min(1).max(32).default(1);
const bounds = { x0: coord, y0: coord, x1: coord, y1: coord, color, penSize };
const shape = z.object({ ...bounds, filled: z.boolean().default(false) }).strict();
const ellipse = z.object({ centerX: coord, centerY: coord, radiusX: dimension,
  radiusY: dimension.optional(), color, penSize, filled: z.boolean().default(false) }).strict();
const empty = z.object({}).strict();
const label = z.string().min(1).max(256);
const copy = z.object({
  srcLayerIndex: index.default(0), srcFrameIndex: index.default(0), srcX: index.default(0), srcY: index.default(0),
  srcWidth: dimension.optional(), srcHeight: dimension.optional(), dstLayerIndex: index.optional(),
  dstFrameIndex: index, dstX: coord.default(0), dstY: coord.default(0),
}).strict();

// This is deliberately not an RPC dispatcher. Commands only mutate the detached project.
function execute(project: Piskel, command: Command, charge: (n: number) => void) {
  const { op, layerIndex = 0, frameIndex = 0, ...args } = command;
  const { width, height } = project;
  const area = width * height;
  const layers = project.getLayerCount();
  const frames = project.getFrameCount();
  const li = index.parse(layerIndex);
  const fi = index.parse(frameIndex);
  if (op === 'add_layer') {
    const { layerName } = z.object({ layerName: label.optional() }).strict().parse(args);
    checkSize(width, height, layers + 1, frames);
    project.addLayer(Layer.fromFrames(layerName ?? `Layer ${layers}`, Array.from({ length: frames }, () => new Frame(width, height))));
    return;
  }
  if (op === 'set_fps') {
    project.setFPS(z.object({ fps: z.number().positive().max(240) }).strict().parse(args).fps);
    return;
  }
  if (op === 'add_frame' || op === 'duplicate_frame') {
    empty.parse(args);
    checkSize(width, height, layers, frames + 1);
    if (fi >= frames) throw new Error(`Frame ${fi} not found`);
    for (const layer of project.getLayers()) {
      layer.addFrame(op === 'add_frame' ? new Frame(width, height) : layer.getFrameAt(fi)!.clone());
    }
    return;
  }
  if (op === 'copy_region') {
    const a = copy.parse(args);
    const src = project.getFrame(a.srcLayerIndex, a.srcFrameIndex);
    const dst = project.getFrame(a.dstLayerIndex ?? a.srcLayerIndex, a.dstFrameIndex);
    if (!src || !dst) throw new Error('Source or destination not found');
    const w = a.srcWidth ?? width, h = a.srcHeight ?? height;
    if (w + a.srcX > width || h + a.srcY > height) throw new Error('Source region outside frame');
    charge(w * h + (src === dst ? area : 0));
    const pixels = src === dst ? src.getPixels() : src.getPixelsRef();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const value = pixels[(y + a.srcY) * width + x + a.srcX];
      if (value >>> 24) dst.setPixel(x + a.dstX, y + a.dstY, value);
    }
    return;
  }
  const layer = project.getLayerAt(li);
  const frame = layer?.getFrameAt(fi);
  if (!layer || !frame) throw new Error(`Target layer ${li}, frame ${fi} not found`);
  switch (op) {
    case 'rename_layer': return layer.setName(z.object({ name: label }).strict().parse(args).name);
    case 'set_layer_opacity': return layer.setOpacity(z.object({ opacity: z.number().min(0).max(1) }).strict().parse(args).opacity);
    case 'set_layer_visibility': return layer.setVisible(z.object({ visible: z.boolean() }).strict().parse(args).visible);
    case 'set_layer_blend_mode': {
      layer.blendMode = z.object({ mode: z.enum(blendModes) }).strict().parse(args).mode;
      return;
    }
    case 'draw_pixel': case 'fill_area': case 'erase_pixel': {
      if (op === 'erase_pixel') {
        const a = z.object({ ...point, penSize }).strict().parse(args);
        return draw.erasePixel(frame, a.x, a.y, a.penSize);
      }
      const a = z.object({ ...point, color }).strict().parse(args);
      if (!frame.containsPixel(a.x, a.y)) throw new Error('Point outside frame');
      if (op === 'draw_pixel') return frame.setPixel(a.x, a.y, a.color);
      charge(area);
      return draw.fillArea(frame, a.x, a.y, a.color);
    }
    case 'draw_pixels': {
      const a = z.object({ color: color.optional(), pixels: z.array(z.object({ ...point, color: color.optional() }).strict()).max(262144) }).strict().parse(args);
      charge(a.pixels.length);
      for (const pixel of a.pixels) {
        const value = pixel.color ?? a.color;
        if (!value || !frame.containsPixel(pixel.x, pixel.y)) throw new Error('Missing color or point outside frame');
        frame.setPixel(pixel.x, pixel.y, value);
      }
      return;
    }
    case 'draw_line': {
      const a = z.object(bounds).strict().parse(args);
      charge((1 + Math.max(Math.abs(a.x1 - a.x0), Math.abs(a.y1 - a.y0))) * a.penSize ** 2);
      return draw.drawLine(frame, a.x0, a.y0, a.x1, a.y1, a.color, a.penSize);
    }
    case 'draw_rectangle': case 'draw_circle': {
      let a: z.infer<typeof shape>;
      if (op === 'draw_circle' && 'centerX' in args) {
        const { centerX, centerY, radiusX, radiusY = radiusX, ...style } = ellipse.parse(args);
        a = { x0: centerX - radiusX, y0: centerY - radiusY, x1: centerX + radiusX, y1: centerY + radiusY, ...style };
      } else a = shape.parse(args);
      const { x0, y0, x1, y1, filled, color: value, penSize: size } = a;
      charge((Math.abs(x1 - x0) + 1) * (Math.abs(y1 - y0) + 1));
      if (op === 'draw_rectangle') return (filled ? draw.drawFilledRectangle : draw.drawRectangle)(frame, x0, y0, x1, y1, value, size);
      return (filled ? draw.drawFilledCircle : draw.drawCircle)(frame, x0, y0, x1, y1, value, size);
    }
    case 'flip_horizontal': case 'flip_vertical': case 'clear_frame': {
      empty.parse(args);
      charge(area);
      if (op === 'clear_frame') return frame.clear();
      const transformed = (op === 'flip_horizontal' ? flipHorizontal : flipVertical)(frame);
      return frame.setPixels(transformed.getPixelsRef());
    }
    default:
      if (!Object.hasOwn(primitiveSchemas, op)) throw new Error(`Unsupported drawing command: ${op}`);
      charge(area);
      applyPrimitive(frame, op, args);
  }
}

export function paintDraft(draft: Piskel, input: unknown): number {
  const list = commands.parse(input);
  let remaining = 64 * 1024 * 1024;
  const charge = (n: number) => {
    remaining -= n;
    if (n > projectLimit || remaining < 0) throw new Error('Batch work budget exceeded; split into smaller batches');
  };
  for (const [i, command] of list.entries()) {
    try {
      execute(draft, command, charge);
    } catch (e) {
      const reason = e instanceof Error ? e.message : String(e);
      throw new Error(`commands[${i}] (${command.op}): ${reason}`);
    }
  }
  return list.length;
}
