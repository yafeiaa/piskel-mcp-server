import { PNG } from 'pngjs';
import { z } from 'zod/v3';
import { Frame } from '../core/Frame.js';
import { Layer, blendModes } from '../core/Layer.js';
import { Piskel } from '../core/Piskel.js';
import { blendColors, colorToInt } from '../core/color.js';
import { mergeLayersAtFrame, exportFrameAsPNG } from '../export/png.js';
import { checkSize, color, commands, dimension, index, paintDraft } from './batch.js';

export const file = z.string().min(1).max(4096);
const source = z.object({ file: file.optional(), pngBase64: z.string().min(1).optional() });
export const imageMode = z.enum(['replace', 'overlay', 'blend']);
export const replaceSchema = source.extend({
  layerIndex: index.optional(), layer: z.string().min(1).optional(), frameIndex: index.default(0),
  mode: imageMode.default('replace'),
}).strict();
const layerSchema = source.extend({
  name: z.string().min(1).max(256), visible: z.boolean().default(true),
  opacity: z.number().min(0).max(1).default(1), blendMode: z.enum(blendModes).default('normal'),
  frames: z.array(z.union([file, source.strict()])).min(1).max(1024).optional(),
}).strict();
export const sceneSchema = z.object({
  version: z.literal(1).default(1), width: dimension, height: dimension,
  name: z.string().min(1).max(256).optional(), fps: z.number().positive().max(240).default(12),
  frameCount: z.number().int().min(1).max(1024).optional(),
  layers: z.array(layerSchema).min(1).max(256), commands: commands.optional(),
}).strict();
export type SceneManifest = z.input<typeof sceneSchema>;
export type AssetReader = (file: string) => Buffer;
export type ImageSource = z.infer<typeof source>;

export function decodeImage(input: ImageSource, read: AssetReader): PNG {
  if ((input.file !== undefined) === (input.pngBase64 !== undefined)) throw new Error('Provide exactly one PNG file or pngBase64');
  const bytes = input.file !== undefined ? read(input.file) : Buffer.from(input.pngBase64!.replace(/^data:image\/png;base64,/, ''), 'base64');
  if (bytes.length < 33 || !bytes.subarray(0, 16).equals(Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex'))) {
    throw new Error('Expected a PNG image');
  }
  checkSize(bytes.readUInt32BE(16), bytes.readUInt32BE(20), 1, 1);
  return PNG.sync.read(bytes);
}

export function pasteImage(frame: Frame, png: PNG, mode: z.infer<typeof imageMode>) {
  const maxX = Math.min(frame.width, png.width), maxY = Math.min(frame.height, png.height);
  if (mode === 'replace') frame.clear();
  let pixelsImported = 0;
  for (let y = 0; y < maxY; y++) for (let x = 0; x < maxX; x++) {
    const value = png.data.readUInt32LE((y * png.width + x) * 4);
    if (!(value >>> 24)) continue;
    frame.setPixel(x, y, mode === 'blend' ? blendColors(value, frame.getPixel(x, y)!) : value);
    pixelsImported++;
  }
  return { pixelsImported, transparentSkipped: maxX * maxY - pixelsImported };
}

function exactImage(frame: Frame, src: ImageSource, read: AssetReader, mode: z.infer<typeof imageMode>) {
  const png = decodeImage(src, read);
  if (png.width !== frame.width || png.height !== frame.height) {
    throw new Error(`Expected ${frame.width}x${frame.height} PNG; got ${png.width}x${png.height}`);
  }
  pasteImage(frame, png, mode);
}

export function replaceImage(draft: Piskel, input: unknown, read: AssetReader) {
  const args = replaceSchema.parse(input);
  if ((args.layer !== undefined) === (args.layerIndex !== undefined)) throw new Error('Provide exactly one layer name or layerIndex');
  const matches = args.layer !== undefined ? draft.getLayersByName(args.layer) : [draft.getLayerAt(args.layerIndex!)];
  const frame = matches[0]?.getFrameAt(args.frameIndex);
  if (!frame || matches.length !== 1) throw new Error('Missing or ambiguous target; use layerIndex and frameIndex');
  exactImage(frame, args, read, args.mode);
}

export function renderScene(input: unknown, read: AssetReader): Piskel {
  const scene = sceneSchema.parse(input);
  const { width, height, layers, fps } = scene;
  const count = scene.frameCount ?? Math.max(...layers.map(l => l.frames?.length ?? 1));
  checkSize(width, height, layers.length, count);
  const project = new Piskel(width, height, fps, { name: scene.name ?? 'Untitled' });
  for (const spec of layers) {
    const layer = new Layer(spec.name);
    layer.setOpacity(spec.opacity);
    layer.setVisible(spec.visible);
    layer.blendMode = spec.blendMode;
    const hasSource = spec.file !== undefined || spec.pngBase64 !== undefined;
    if (spec.frames && (spec.frames.length !== count || hasSource)) {
      throw new Error(`${spec.name}: supply exactly ${count} frames or one static PNG`);
    }
    for (let i = 0; i < count; i++) {
      if (i && !spec.frames) {
        layer.addFrame(layer.getFrameAt(0)!.clone());
        continue;
      }
      const frame = new Frame(width, height);
      const image = spec.frames?.[i] ?? (hasSource ? spec : undefined);
      if (image) exactImage(frame, typeof image === 'string' ? { file: image } : image, read, 'replace');
      layer.addFrame(frame);
    }
    project.addLayer(layer);
  }
  if (scene.commands) paintDraft(project, scene.commands);
  return project;
}

export const view = z.object({
  frameIndex: index.default(0), showLayers: z.array(index).max(256).optional(),
  scale: z.number().int().min(1).max(32).default(1), maxWidth: dimension.default(1024),
  background: z.union([z.literal('transparent'), color]).default('transparent'),
}).strict();
export const crop = view.extend({ x: index, y: index, width: dimension, height: dimension });

export function preview(project: Piskel, options: z.infer<typeof view> | z.infer<typeof crop>): Buffer {
  const { x, y, width, height } = 'x' in options ? options : { x: 0, y: 0, width: project.width, height: project.height };
  const { showLayers, frameIndex, scale, maxWidth, background } = options;
  if (frameIndex >= project.getFrameCount() || showLayers?.some(i => !project.getLayerAt(i))) throw new Error('Invalid frame or layer selection');
  if (x + width > project.width || y + height > project.height) throw new Error('Preview region outside project');
  const ratio = Math.min(scale, maxWidth / width, 4096 / height);
  const w = Math.max(1, Math.round(width * ratio)), h = Math.max(1, Math.round(height * ratio));
  const merged = mergeLayersAtFrame(project, frameIndex, showLayers ? new Set(showLayers) : undefined);
  const result = new Frame(w, h);
  const bg = background === 'transparent' ? 0 : colorToInt(background);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const value = merged.getPixel(x + Math.floor(i * width / w), y + Math.floor(j * height / h))!;
    result.setPixel(i, j, bg ? blendColors(value, bg) : value);
  }
  return Buffer.from(exportFrameAsPNG(result));
}
