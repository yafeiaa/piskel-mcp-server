/**
 * RGBA canvas for procedural layers.
 *
 * This file is part of Piskel MCP Server.
 * Licensed under Apache License 2.0.
 */

import { PNG } from 'pngjs';
import { parseColor } from '../core/color.js';

const hex = (value: number) => value.toString(16).padStart(2, '0');

/** Straight-alpha RGBA pixel buffer. Use it to compute a layer in code and send it to the server inline. */
export class Canvas {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8Array;

  constructor(width: number, height: number) {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width > 4096 || height > 4096) {
      throw new Error('Canvas dimensions must be integers from 1 to 4096');
    }
    this.width = width;
    this.height = height;
    this.data = new Uint8Array(width * height * 4);
  }

  private offset(x: number, y: number) {
    return (y * this.width + x) * 4;
  }

  /** Writes one pixel, replacing whatever was there. Points outside the canvas are ignored. */
  set(x: number, y: number, color: string): this {
    const rgba = parseColor(color);
    if (!rgba) throw new Error(`Unsupported color: ${color}`);
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= this.width || y >= this.height) return this;
    const i = this.offset(x, y);
    this.data[i] = rgba.r;
    this.data[i + 1] = rgba.g;
    this.data[i + 2] = rgba.b;
    this.data[i + 3] = Math.round(rgba.a * 255);
    return this;
  }

  /** Returns '#RRGGBB', '#RRGGBBAA' or 'transparent'. */
  get(x: number, y: number): string {
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= this.width || y >= this.height) {
      throw new Error('Point outside canvas');
    }
    const i = this.offset(x, y);
    const alpha = this.data[i + 3];
    if (!alpha) return 'transparent';
    return '#' + hex(this.data[i]) + hex(this.data[i + 1]) + hex(this.data[i + 2]) + (alpha === 255 ? '' : hex(alpha));
  }

  fill(color: string): this {
    return this.rect(0, 0, this.width - 1, this.height - 1, color);
  }

  /** Fills an inclusive rectangle, clipped to the canvas. */
  rect(x0: number, y0: number, x1: number, y1: number, color: string): this {
    const rgba = parseColor(color);
    if (!rgba) throw new Error(`Unsupported color: ${color}`);
    const left = Math.max(0, Math.min(x0, x1)), right = Math.min(this.width - 1, Math.max(x0, x1));
    const top = Math.max(0, Math.min(y0, y1)), bottom = Math.min(this.height - 1, Math.max(y0, y1));
    for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) {
      const i = this.offset(x, y);
      this.data[i] = rgba.r;
      this.data[i + 1] = rgba.g;
      this.data[i + 2] = rgba.b;
      this.data[i + 3] = Math.round(rgba.a * 255);
    }
    return this;
  }

  /** Copies every non-transparent pixel of source to (dx, dy), clipped to this canvas. */
  blit(source: Canvas, dx: number, dy: number): this {
    for (let y = 0; y < source.height; y++) for (let x = 0; x < source.width; x++) {
      const from = source.offset(x, y);
      if (!source.data[from + 3]) continue;
      const tx = dx + x, ty = dy + y;
      if (tx < 0 || ty < 0 || tx >= this.width || ty >= this.height) continue;
      this.data.set(source.data.subarray(from, from + 4), this.offset(tx, ty));
    }
    return this;
  }

  toPNG(): Buffer {
    const png = new PNG({ width: this.width, height: this.height });
    png.data.set(this.data);
    return Buffer.from(PNG.sync.write(png));
  }

  toBase64(): string {
    return this.toPNG().toString('base64');
  }
}
