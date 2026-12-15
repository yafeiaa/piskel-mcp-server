import { PNG } from 'pngjs';
import { Frame, Layer, Piskel } from '../core/index.js';

const MAX_SIDE = 4096;
const PNG_URL = 'data:image/png;base64,';
const PNG_HEADER = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');

// Shared by both interchange codecs. Check counts before allocating frame grids.
export function checkInterchangeSize(width: number, height: number, layers: number, frames: number): void {
  if (![width, height].every(n => Number.isInteger(n) && n >= 1 && n <= MAX_SIDE)) {
    throw new Error('Canvas dimensions must be integers in 1..4096');
  }
  if (!Number.isInteger(layers) || layers < 1 || layers > 256) throw new Error('Expected 1..256 layers');
  if (!Number.isInteger(frames) || frames < 1 || frames > 1024) throw new Error('Expected 1..1024 frames');
  if (width * height * layers * frames > 16_777_216) throw new Error('Total frame pixels exceed 16777216');
}

export function checkInterchangeProject(project: Piskel): void {
  const { width, height } = project;
  const count = project.getFrameCount();
  checkInterchangeSize(width, height, project.getLayerCount(), count);
  if (!Number.isFinite(project.getFPS()) || project.getFPS() <= 0) throw new Error('Invalid project FPS');
  for (const layer of project.getLayers()) {
    if (typeof layer.getName() !== 'string' || !layer.getName()) throw new Error('Invalid layer name');
    if (layer.blendMode !== 'normal') throw new Error('Interchange requires normal layer blend mode');
    if (layer.size() !== count) throw new Error('Layers must have equal frame counts');
    for (const frame of layer.getFrames()) {
      if (frame.width !== width || frame.height !== height || frame.getPixelsRef().length !== width * height) {
        throw new Error('Frame dimensions do not match canvas');
      }
    }
  }
}

interface Chunk {
  layout: number[][]; // layout[column][row] is a global frame index within the layer.
  base64PNG: string;
}

interface EditorLayer {
  name: string;
  opacity?: number;
  blendMode?: string;
  visible?: boolean;
  originalOpacity?: number;
  frameCount: number;
  chunks?: Chunk[];
  base64PNG?: string;
}

function encodeLayer(layer: Layer, width: number, height: number): string {
  const chunks: Chunk[] = [];
  const perSheet = Math.floor(MAX_SIDE / width);
  const frames = layer.getFrames();
  for (let start = 0; start < frames.length; start += perSheet) {
    const strip = frames.slice(start, start + perSheet);
    const png = new PNG({ width: strip.length * width, height });
    strip.forEach((frame, column) => {
      const pixels = frame.getPixelsRef();
      for (let y = 0; y < height; y++) {
        let dest = (y * png.width + column * width) * 4;
        for (let x = 0; x < width; x++, dest += 4) png.data.writeUInt32LE(pixels[y * width + x], dest);
      }
    });
    chunks.push({
      layout: strip.map((_, i) => [start + i]),
      base64PNG: PNG_URL + PNG.sync.write(png).toString('base64'),
    });
  }
  // The editor only has opacity. Keep hidden layers hidden there and reversible here.
  return JSON.stringify({
    name: layer.getName(), opacity: layer.isVisible() ? layer.getOpacity() : 0,
    ...(!layer.isVisible() && { visible: false, originalOpacity: layer.getOpacity() }),
    frameCount: frames.length, chunks,
  });
}

export function encodePiskel(project: Piskel): string {
  checkInterchangeProject(project);
  const { width, height } = project;
  const { name, description } = project.getDescriptor();
  const layers = project.getLayers().map(layer => encodeLayer(layer, width, height));
  return JSON.stringify({ modelVersion: 2, piskel: {
    name, description, width, height, fps: project.getFPS(), layers, hiddenFrames: [],
  } });
}

function readSheet(url: string, width: number, height: number): Buffer {
  if (width > MAX_SIDE || height > MAX_SIDE) throw new Error('PNG dimensions exceed 4096');
  if (typeof url !== 'string' || !url.startsWith(PNG_URL)) throw new Error('Expected a PNG data URL');
  const payload = url.slice(PNG_URL.length);
  if (payload.length > width * height * 8 + 65536 || payload.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(payload)) {
    throw new Error('Invalid or oversized base64 PNG');
  }
  const png = Buffer.from(payload, 'base64');
  if (png.length < 45 || !png.subarray(0, 16).equals(PNG_HEADER) ||
      png.readUInt32BE(16) !== width || png.readUInt32BE(20) !== height) {
    throw new Error('PNG header or dimensions do not match chunk layout');
  }
  // pngjs bounds inflation for non-interlaced images. Never let a later IHDR override the checked size.
  if (png[28] !== 0) throw new Error('Interlaced PNG chunks are unsupported');
  let offset = 33;
  while (offset + 12 <= png.length) {
    const size = png.readUInt32BE(offset);
    const type = png.toString('latin1', offset + 4, offset + 8);
    offset += size + 12;
    if (type === 'IHDR' || (type === 'PLTE' && size > 768)) throw new Error('Invalid PNG chunk');
    if (type === 'IEND' && size === 0 && offset === png.length) return PNG.sync.read(png).data;
    if (type === 'IEND') break;
  }
  throw new Error('Invalid PNG chunk boundaries');
}

function decodeLayer(raw: EditorLayer, width: number, height: number): Layer {
  const { frameCount, name, opacity = 1, visible = true, originalOpacity = opacity } = raw;
  if (raw.blendMode !== undefined && raw.blendMode !== 'normal') throw new Error('Unsupported Piskel blend mode');
  if (typeof name !== 'string' || !name || typeof visible !== 'boolean' ||
      ![opacity, originalOpacity].every(n => Number.isFinite(n) && n >= 0 && n <= 1)) {
    throw new Error('Invalid Piskel layer name, visibility or opacity');
  }
  // Earlier v2 files stored one horizontal sheet directly on the layer.
  const chunks = raw.chunks === undefined && raw.base64PNG !== undefined
    ? [{ layout: Array.from({ length: frameCount }, (_, i) => [i]), base64PNG: raw.base64PNG }]
    : raw.chunks;
  if (!Array.isArray(chunks) || !chunks.length || chunks.length > frameCount) throw new Error('Invalid Piskel chunks');
  const frames: Frame[] = [];
  const seen = new Set<number>();
  for (const chunk of chunks) {
    const layout = chunk?.layout;
    if (!Array.isArray(layout) || !layout.length || !Array.isArray(layout[0]) || !layout[0].length ||
        layout.length * layout[0].length > frameCount - seen.size) throw new Error('Invalid chunk layout');
    for (const column of layout) {
      if (!Array.isArray(column) || column.length !== layout[0].length) throw new Error('Ragged chunk layout');
      for (const i of column) {
        if (!Number.isInteger(i) || i < 0 || i >= frameCount || seen.has(i)) throw new Error('Invalid or duplicate frame index');
        seen.add(i);
      }
    }
    const stride = layout.length * width;
    const sheet = readSheet(chunk.base64PNG, stride, layout[0].length * height);
    layout.forEach((column, cx) => column.forEach((i, cy) => {
      const frame = new Frame(width, height);
      const pixels = frame.getPixelsRef();
      for (let y = 0; y < height; y++) {
        let src = ((cy * height + y) * stride + cx * width) * 4;
        for (let x = 0; x < width; x++, src += 4) pixels[y * width + x] = sheet.readUInt32LE(src);
      }
      frames[i] = frame;
    }));
  }
  if (seen.size !== frameCount) throw new Error('Missing frames in Piskel layout');
  const layer = Layer.fromFrames(name, frames);
  layer.setOpacity(visible ? opacity : originalOpacity);
  layer.setVisible(visible);
  return layer;
}

export function decodePiskel(text: string): Piskel {
  const doc = JSON.parse(text);
  if (doc?.modelVersion !== 2 || !doc.piskel) throw new Error('Expected a Piskel modelVersion 2 document');
  const { width, height, name = 'Untitled', description, layers, fps = 12, hiddenFrames = [] } = doc.piskel;
  if (typeof name !== 'string' || (description !== undefined && typeof description !== 'string') ||
      !Number.isFinite(fps) || fps <= 0) throw new Error('Invalid Piskel metadata or FPS');
  if (!Array.isArray(hiddenFrames) || hiddenFrames.length) throw new Error('Hidden Piskel frames are unsupported');
  if (!Array.isArray(layers) || !layers.length || layers.length > 256) throw new Error('Expected 1..256 layers');
  const parsed = layers.map((value: unknown): EditorLayer => {
    if (typeof value !== 'string') throw new Error('Expected a JSON-encoded Piskel layer');
    const layer = JSON.parse(value);
    checkInterchangeSize(width, height, layers.length, layer?.frameCount);
    return layer;
  });
  if (parsed.some(layer => layer.frameCount !== parsed[0].frameCount)) throw new Error('Layers must have equal frame counts');
  return Piskel.fromLayers(parsed.map(layer => decodeLayer(layer, width, height)), fps, { name, description });
}
