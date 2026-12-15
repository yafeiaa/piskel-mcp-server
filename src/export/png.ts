/**
 * PNG export functionality for pixel art.
 *
 * This file is part of Piskel MCP Server.
 * Based on Piskel (https://github.com/piskelapp/piskel)
 * Original code Copyright (C) 2011-2016 Julian Descottes
 * Licensed under Apache License 2.0
 *
 * Modifications: Converted to TypeScript, adapted for server-side usage.
 */

import { PNG } from 'pngjs';
import { Frame } from '../core/Frame.js';
import { BlendMode } from '../core/Layer.js';
import { Piskel } from '../core/Piskel.js';
import { intToRGBA, blendColors } from '../core/color.js';

/**
 * Render a frame to RGBA pixel data.
 */
export function frameToRGBA(frame: Frame): Uint8ClampedArray {
  const width = frame.width;
  const height = frame.height;
  const data = new Uint8ClampedArray(width * height * 4);
  const pixels = frame.getPixelsRef();

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pixelIndex = y * width + x;
      const dataIndex = pixelIndex * 4;
      const color = pixels[pixelIndex];

      if (color === 0) {
        // Transparent
        data[dataIndex] = 0;
        data[dataIndex + 1] = 0;
        data[dataIndex + 2] = 0;
        data[dataIndex + 3] = 0;
      } else {
        const rgba = intToRGBA(color);
        data[dataIndex] = rgba.r;
        data[dataIndex + 1] = rgba.g;
        data[dataIndex + 2] = rgba.b;
        data[dataIndex + 3] = rgba.a;
      }
    }
  }

  return data;
}

// Blend the overlapping part in straight RGB, then apply source-over alpha.
function composite(fg: number, bg: number, mode: BlendMode): number {
  if (mode === 'normal') return blendColors(fg, bg);
  const coverage = (bg >>> 24) / 255;
  let result = fg & 0xff000000;
  for (const shift of [0, 8, 16]) {
    const s = (fg >>> shift) & 255;
    const b = (bg >>> shift) & 255;
    const value = mode === 'multiply' ? s * b / 255
      : mode === 'screen' ? 255 - (255 - s) * (255 - b) / 255
      : b < 128 ? 2 * s * b / 255 : 255 - 2 * (255 - s) * (255 - b) / 255;
    result |= Math.round(s + coverage * (value - s)) << shift;
  }
  return blendColors(result >>> 0, bg);
}

/**
 * Merge multiple layers into a single frame.
 * Respects layer visibility and opacity settings.
 */
export function mergeLayersAtFrame(
  piskel: Piskel,
  frameIndex: number,
  showLayers?: ReadonlySet<number>
): Frame {
  const width = piskel.getWidth();
  const height = piskel.getHeight();
  const merged = new Frame(width, height);

  // Render layers from bottom to top
  for (let i = 0; i < piskel.getLayerCount(); i++) {
    const layer = piskel.getLayerAt(i);
    if (!layer) {
      continue;
    }

    // Skip invisible layers
    if (showLayers ? !showLayers.has(i) : !layer.isVisible()) {
      continue;
    }

    const frame = layer.getFrameAt(frameIndex);
    if (!frame) {
      continue;
    }

    const layerOpacity = layer.getOpacity();
    const pixels = frame.getPixelsRef();
    const mergedPixels = merged.getPixelsRef();

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = y * width + x;
        let color = pixels[idx];
        if (color === 0) {
          continue;
        }

        // Apply layer opacity
        if (layerOpacity < 1) {
          const r = color & 0xff;
          const g = (color >> 8) & 0xff;
          const b = (color >> 16) & 0xff;
          const a = ((color >> 24) >>> 0) & 0xff;
          const newA = Math.round(a * layerOpacity);
          if (newA === 0) {
            continue;
          }
          color = ((newA << 24) >>> 0) + (b << 16) + (g << 8) + r;
        }

        // Alpha blend with existing pixel
        const bgColor = mergedPixels[idx];
        if (bgColor === 0) {
          merged.setPixel(x, y, color);
        } else {
          merged.setPixel(x, y, composite(color, bgColor, layer.blendMode));
        }
      }
    }
  }

  return merged;
}

/**
 * Create a sprite sheet from all frames.
 */
export function createSpriteSheet(
  piskel: Piskel,
  columns?: number
): {
  width: number;
  height: number;
  data: Uint8ClampedArray;
} {
  const frameCount = piskel.getFrameCount();
  const frameWidth = piskel.getWidth();
  const frameHeight = piskel.getHeight();

  // Calculate grid dimensions
  const cols = columns ?? Math.ceil(Math.sqrt(frameCount));
  const rows = Math.ceil(frameCount / cols);

  const sheetWidth = cols * frameWidth;
  const sheetHeight = rows * frameHeight;
  const data = new Uint8ClampedArray(sheetWidth * sheetHeight * 4);

  // Render each frame to the sprite sheet
  for (let frameIndex = 0; frameIndex < frameCount; frameIndex++) {
    const merged = mergeLayersAtFrame(piskel, frameIndex);
    const frameData = frameToRGBA(merged);

    const col = frameIndex % cols;
    const row = Math.floor(frameIndex / cols);
    const offsetX = col * frameWidth;
    const offsetY = row * frameHeight;

    // Copy frame data to sheet
    for (let y = 0; y < frameHeight; y++) {
      for (let x = 0; x < frameWidth; x++) {
        const srcIndex = (y * frameWidth + x) * 4;
        const dstX = offsetX + x;
        const dstY = offsetY + y;
        const dstIndex = (dstY * sheetWidth + dstX) * 4;

        data[dstIndex] = frameData[srcIndex];
        data[dstIndex + 1] = frameData[srcIndex + 1];
        data[dstIndex + 2] = frameData[srcIndex + 2];
        data[dstIndex + 3] = frameData[srcIndex + 3];
      }
    }
  }

  return { width: sheetWidth, height: sheetHeight, data };
}

/**
 * Encode RGBA data to PNG format.
 */
export function encodePNG(
  width: number,
  height: number,
  data: Uint8ClampedArray
): Uint8Array {
  const image = new PNG({ width, height });
  image.data = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  return PNG.sync.write(image);
}

/**
 * Scale RGBA data by an integer factor using nearest-neighbor interpolation.
 */
export function scaleRGBAData(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  scale: number
): { data: Uint8ClampedArray; width: number; height: number } {
  if (scale <= 1) {
    return { data, width, height };
  }

  const scaledWidth = width * scale;
  const scaledHeight = height * scale;
  const scaledData = new Uint8ClampedArray(scaledWidth * scaledHeight * 4);

  for (let y = 0; y < scaledHeight; y++) {
    for (let x = 0; x < scaledWidth; x++) {
      const srcX = Math.floor(x / scale);
      const srcY = Math.floor(y / scale);
      const srcIndex = (srcY * width + srcX) * 4;
      const dstIndex = (y * scaledWidth + x) * 4;

      scaledData[dstIndex] = data[srcIndex];
      scaledData[dstIndex + 1] = data[srcIndex + 1];
      scaledData[dstIndex + 2] = data[srcIndex + 2];
      scaledData[dstIndex + 3] = data[srcIndex + 3];
    }
  }

  return { data: scaledData, width: scaledWidth, height: scaledHeight };
}

/**
 * Export a single frame as PNG.
 */
export function exportFrameAsPNG(frame: Frame, scale: number = 1): Uint8Array {
  const rgba = frameToRGBA(frame);
  if (scale > 1) {
    const scaled = scaleRGBAData(rgba, frame.width, frame.height, scale);
    return encodePNG(scaled.width, scaled.height, scaled.data);
  }
  return encodePNG(frame.width, frame.height, rgba);
}

/**
 * Export piskel as sprite sheet PNG.
 */
export function exportSpriteSheetAsPNG(
  piskel: Piskel,
  columns?: number,
  scale: number = 1
): Uint8Array {
  const sheet = createSpriteSheet(piskel, columns);
  if (scale > 1) {
    const scaled = scaleRGBAData(sheet.data, sheet.width, sheet.height, scale);
    return encodePNG(scaled.width, scaled.height, scaled.data);
  }
  return encodePNG(sheet.width, sheet.height, sheet.data);
}

/**
 * Export a single merged frame from piskel.
 */
export function exportMergedFrameAsPNG(
  piskel: Piskel,
  frameIndex: number,
  scale: number = 1
): Uint8Array {
  const merged = mergeLayersAtFrame(piskel, frameIndex);
  return exportFrameAsPNG(merged, scale);
}
