import { createRequire } from 'node:module';
import type * as Gifenc from 'gifenc';
import { z } from 'zod/v3';
import type { Piskel } from '../core/Piskel.js';
import { mergeLayersAtFrame, frameToRGBA, scaleRGBAData } from './png.js';

// gifenc is CommonJS and exposes no named ESM exports. require() returns the same functions under
// plain Node and under test runners, where the default import is interop-wrapped differently.
const { GIFEncoder, quantize, applyPalette } = createRequire(import.meta.url)('gifenc') as typeof Gifenc;

const MAX_PIXELS = 16_000_000;
const index = z.number().int().nonnegative().safe();
export const animationPreviewSchema = z.object({
  frameIndices: z.array(index).min(1).max(1024).optional().describe('Frames to play, in order; defaults to every frame once'),
  durations: z.array(z.number().int().min(1).max(65535)).max(1024).optional().describe('One delay in milliseconds per played frame; defaults to project FPS'),
  scale: z.number().int().min(1).max(16).default(1),
  repeat: z.number().int().min(-1).max(65535).default(0).describe('-1 plays once, 0 loops forever'),
}).strict();

// GIF stores delays in 10 ms units and viewers treat shorter delays inconsistently.
const gifDelay = (ms: number) => Math.max(20, Math.round(ms / 10) * 10);

export function encodeAnimationPreview(project: Piskel, input: unknown) {
  const args = animationPreviewSchema.parse(input);
  const count = project.getFrameCount();
  const order = args.frameIndices ?? Array.from({ length: count }, (_, i) => i);
  if (order.some(i => i >= count)) throw new Error('Frame index out of range');
  if (args.durations && args.durations.length !== order.length) throw new Error(`Expected ${order.length} durations`);
  const { width, height } = project;
  if (width * height * args.scale ** 2 > MAX_PIXELS) throw new Error(`Preview exceeds ${MAX_PIXELS} pixels`);
  const defaultDelay = Math.max(1, Math.round(1000 / project.getFPS()));
  const delays = (args.durations ?? order.map(() => defaultDelay)).map(gifDelay);
  const encoder = GIFEncoder();
  const frames = order.map((frameIndex, i) => {
    let rgba = frameToRGBA(mergeLayersAtFrame(project, frameIndex));
    if (args.scale > 1) rgba = scaleRGBAData(rgba, width, height, args.scale).data;
    const palette = quantize(rgba, 256, { format: 'rgba4444', oneBitAlpha: true });
    const transparentIndex = palette.findIndex(color => color[3] === 0);
    encoder.writeFrame(applyPalette(rgba, palette, 'rgba4444'), width * args.scale, height * args.scale, {
      palette, delay: delays[i], repeat: args.repeat, dispose: 2,
      transparent: transparentIndex >= 0, transparentIndex: Math.max(0, transparentIndex),
    });
    return { frameIndex, delayMs: delays[i] };
  });
  encoder.finish();
  return {
    gif: Buffer.from(encoder.bytes()),
    metadata: { width: width * args.scale, height: height * args.scale, frames, repeat: args.repeat },
  };
}
