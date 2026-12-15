// Aseprite file format: https://github.com/aseprite/aseprite/blob/main/docs/ase-file-specs.md
import { deflateSync, inflateSync } from 'node:zlib';
import { Frame, Layer, Piskel } from '../core/index.js';
import { checkInterchangeProject, checkInterchangeSize } from './piskelFormat.js';

const FILE_MAGIC = 0xa5e0;
const FRAME_MAGIC = 0xf1fa;
const LAYER = 0x2004;
const CEL = 0x2005;
// Palettes, profile, tags, user data, slices and external file references do not supply RGBA pixels.
const METADATA = new Set([0x0004, 0x0011, 0x2007, 0x2008, 0x2018, 0x2019, 0x2020, 0x2022]);
const utf8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

function chunk(type: number, header: Buffer, payload: Buffer): Buffer {
  const prefix = Buffer.alloc(6);
  prefix.writeUInt32LE(6 + header.length + payload.length);
  prefix.writeUInt16LE(type, 4);
  return Buffer.concat([prefix, header, payload]);
}

function encodeLayer(layer: Layer): Buffer {
  const name = Buffer.from(layer.getName(), 'utf8');
  if (name.length > 65535 || name.includes(0) || name.toString() !== layer.getName()) {
    throw new Error('Invalid Aseprite layer name');
  }
  const header = Buffer.alloc(18);
  header.writeUInt16LE(layer.isVisible() ? 3 : 2); // Editable, optionally visible
  header[12] = Math.round(layer.getOpacity() * 255);
  header.writeUInt16LE(name.length, 16);
  return chunk(LAYER, header, name);
}

function encodeCel(frame: Frame, index: number): Buffer {
  const header = Buffer.alloc(20);
  header.writeUInt16LE(index);
  header[6] = 255;
  header.writeUInt16LE(frame.width, 16);
  header.writeUInt16LE(frame.height, 18);
  const pixels = frame.getPixelsRef();
  const rgba = Buffer.alloc(pixels.length * 4);
  for (let i = 0; i < pixels.length; i++) rgba.writeUInt32LE(pixels[i], i * 4);
  if (rgba.length < 64) return chunk(CEL, header, rgba);
  header.writeUInt16LE(2, 7); // zlib-compressed RGBA
  return chunk(CEL, header, deflateSync(rgba));
}

export function encodeAseprite(project: Piskel): Buffer {
  checkInterchangeProject(project);
  const duration = Math.round(1000 / project.getFPS());
  if (duration < 1 || duration > 65535) throw new Error('FPS is outside the Aseprite duration range');
  const header = Buffer.alloc(128);
  header.writeUInt16LE(FILE_MAGIC, 4);
  header.writeUInt16LE(project.getFrameCount(), 6);
  header.writeUInt16LE(project.width, 8);
  header.writeUInt16LE(project.height, 10);
  header.writeUInt16LE(32, 12);
  header.writeUInt32LE(1, 14); // Layer opacity is valid
  header.writeUInt16LE(duration, 18);
  header[34] = header[35] = 1;

  const parts: Buffer[] = [header];
  const layers = project.getLayers();
  for (let i = 0; i < project.getFrameCount(); i++) {
    const chunks = i === 0 ? layers.map(encodeLayer) : [];
    layers.forEach((layer, index) => chunks.push(encodeCel(layer.getFrameAt(i)!, index)));
    const frame = Buffer.alloc(16);
    frame.writeUInt32LE(chunks.reduce((size, item) => size + item.length, 16));
    frame.writeUInt16LE(FRAME_MAGIC, 4);
    frame.writeUInt16LE(chunks.length, 6);
    frame.writeUInt16LE(duration, 8);
    frame.writeUInt32LE(chunks.length, 12);
    parts.push(frame, ...chunks);
  }
  header.writeUInt32LE(parts.reduce((size, part) => size + part.length, 0));
  return Buffer.concat(parts);
}

function decodeLayer(body: Buffer, fileFlags: number): Layer {
  if (body.length < 18) throw new Error('Truncated Aseprite layer');
  const flags = body.readUInt16LE();
  if (body.readUInt16LE(2) !== 0 || body.readUInt16LE(4) !== 0 || (flags & 64)) {
    throw new Error('Only flat, non-reference Aseprite image layers are supported');
  }
  if (body.readUInt16LE(10) !== 0) throw new Error('Only normal Aseprite blend mode is supported');
  const length = body.readUInt16LE(16);
  if (body.length !== 18 + length + (fileFlags & 4 ? 16 : 0)) throw new Error('Invalid Aseprite layer length');
  const name = utf8.decode(body.subarray(18, 18 + length));
  if (!name || name.includes('\0')) throw new Error('Invalid Aseprite layer name');
  const layer = new Layer(name);
  layer.setVisible(Boolean(flags & 1));
  if (fileFlags & 1) layer.setOpacity(body[12] / 255);
  return layer;
}

interface CelImage {
  width: number;
  height: number;
  rgba: Buffer;
}

// A linked cel shares its source image, not its position. Keep images until all links are resolved.
function decodeCel(body: Buffer, history: CelImage[], frameIndex: number, frame: Frame): void {
  const x = body.readInt16LE(2);
  const y = body.readInt16LE(4);
  const type = body.readUInt16LE(7);
  if (body[6] !== 255 || body.readInt16LE(9) !== 0) throw new Error('Unsupported Aseprite cel opacity or z-index');
  let image: CelImage;
  if (type === 1) {
    if (body.length !== 18) throw new Error('Invalid linked cel length');
    const source = body.readUInt16LE(16);
    if (source >= frameIndex || !history[source]) throw new Error('Invalid Aseprite linked cel reference');
    image = history[source];
  } else if (type === 0 || type === 2) {
    if (body.length < 20) throw new Error('Truncated Aseprite cel');
    const width = body.readUInt16LE(16);
    const height = body.readUInt16LE(18);
    if (!width || !height || width > frame.width || height > frame.height) throw new Error('Invalid Aseprite cel dimensions');
    const size = width * height * 4;
    const payload = body.subarray(20);
    const rgba = type === 0 ? payload : inflateSync(payload, {
      maxOutputLength: size, chunkSize: Math.max(64, Math.min(size, 16384)),
    });
    if (rgba.length !== size) throw new Error('Invalid Aseprite cel pixel length');
    image = { width, height, rgba };
  } else {
    throw new Error(`Unsupported Aseprite cel type ${type}`);
  }
  if (x < 0 || y < 0 || x + image.width > frame.width || y + image.height > frame.height) {
    throw new Error('Off-canvas Aseprite cels are unsupported');
  }
  history[frameIndex] = image;
  const pixels = frame.getPixelsRef();
  let src = 0;
  for (let row = 0; row < image.height; row++) {
    let dest = (y + row) * frame.width + x;
    for (let col = 0; col < image.width; col++, src += 4) pixels[dest++] = image.rgba.readUInt32LE(src);
  }
}

export function decodeAseprite(data: Buffer): Piskel {
  if (data.length < 128 || data.readUInt16LE(4) !== FILE_MAGIC || data.readUInt32LE() !== data.length) {
    throw new Error('Invalid Aseprite file header or length');
  }
  if (data.readUInt16LE(12) !== 32) throw new Error('Only 32-bit RGBA Aseprite files are supported');
  if (data[34] && data[35] && data[34] !== data[35]) throw new Error('Non-square Aseprite pixels are unsupported');
  const count = data.readUInt16LE(6);
  const width = data.readUInt16LE(8);
  const height = data.readUInt16LE(10);
  const flags = data.readUInt32LE(14);
  checkInterchangeSize(width, height, 1, count);
  const layers: Layer[] = [];
  const images: CelImage[][] = [];
  let duration = 0;
  let offset = 128;
  for (let i = 0; i < count; i++) {
    if (offset + 16 > data.length || data.readUInt16LE(offset + 4) !== FRAME_MAGIC) throw new Error('Invalid Aseprite frame header');
    const end = offset + data.readUInt32LE(offset);
    if (end < offset + 16 || end > data.length) throw new Error('Invalid Aseprite frame length');
    const ms = data.readUInt16LE(offset + 8) || data.readUInt16LE(18);
    if (!ms || (i && ms !== duration)) throw new Error('Aseprite requires a constant, positive frame duration');
    duration = ms;
    const chunks = data.readUInt32LE(offset + 12) || data.readUInt16LE(offset + 6);
    offset += 16;
    for (let j = 0; j < chunks; j++) {
      if (offset + 6 > end) throw new Error('Truncated Aseprite chunk header');
      const next = offset + data.readUInt32LE(offset);
      if (next < offset + 6 || next > end) throw new Error('Invalid Aseprite chunk length');
      const type = data.readUInt16LE(offset + 4);
      const body = data.subarray(offset + 6, next);
      if (type === LAYER) {
        if (i !== 0) throw new Error('Aseprite layers must be defined in the first frame');
        checkInterchangeSize(width, height, layers.length + 1, count);
        layers.push(decodeLayer(body, flags));
        images.push([]);
      } else if (type === CEL) {
        if (body.length < 16) throw new Error('Truncated Aseprite cel header');
        const index = body.readUInt16LE();
        const layer = layers[index];
        if (!layer || layer.size() !== i) throw new Error('Invalid layer index or duplicate Aseprite cel');
        const frame = new Frame(width, height);
        decodeCel(body, images[index], i, frame);
        layer.addFrame(frame);
      } else if (!METADATA.has(type)) {
        throw new Error(`Unsupported Aseprite chunk 0x${type.toString(16)}`);
      }
      offset = next;
    }
    if (offset !== end) throw new Error('Aseprite chunk count does not match frame length');
    if (!layers.length) throw new Error('Aseprite file has no layers');
    for (const layer of layers) if (layer.size() === i) layer.addFrame(new Frame(width, height));
  }
  if (offset !== data.length) throw new Error('Trailing Aseprite frame data');
  const fps = 1000 / duration;
  const rounded = Math.round(fps);
  // Recover integer rates where possible without changing the duration on re-export.
  return Piskel.fromLayers(layers, Math.round(1000 / rounded) === duration ? rounded : fps, { name: 'Aseprite' });
}
