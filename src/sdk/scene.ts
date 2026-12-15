/**
 * Scene manifest builder.
 *
 * This file is part of Piskel MCP Server.
 * Licensed under Apache License 2.0.
 */

import path from 'node:path';
import type { BlendMode } from '../core/Layer.js';
import type { Command } from '../tools/batch.js';
import type { SceneManifest } from '../tools/scene.js';
import type { Canvas } from './canvas.js';

/** A generated layer, or the path of a PNG file on disk. */
export type LayerSource = Canvas | string;

export interface LayerOptions {
  visible?: boolean;
  opacity?: number;
  blendMode?: BlendMode;
}

function encodeSource(source: LayerSource) {
  return typeof source === 'string' ? { file: path.resolve(source) } : { pngBase64: source.toBase64() };
}

/**
 * Builds an `import_scene` manifest. Layers are listed bottom to top.
 * Canvases are embedded as base64 PNGs; file paths are made absolute for the server.
 */
export class Scene {
  private readonly layers: Array<Record<string, unknown>> = [];
  private readonly commands: Command[] = [];

  constructor(readonly width: number, readonly height: number,
    private readonly options: { name?: string; fps?: number } = {}) {}

  /** Adds one layer. Pass one source for a static layer, or one source per animation frame. */
  layer(name: string, source?: LayerSource | LayerSource[], options: LayerOptions = {}): this {
    const entry: Record<string, unknown> = { name, ...options };
    if (Array.isArray(source)) entry.frames = source.map(encodeSource);
    else if (source !== undefined) Object.assign(entry, encodeSource(source));
    this.layers.push(entry);
    return this;
  }

  /** Appends drawing commands that run after the layers are assembled. */
  draw(...commands: Command[]): this {
    this.commands.push(...commands);
    return this;
  }

  toManifest(): SceneManifest {
    const { name, fps } = this.options;
    return {
      version: 1, width: this.width, height: this.height, layers: this.layers,
      ...(name === undefined ? {} : { name }),
      ...(fps === undefined ? {} : { fps }),
      ...(this.commands.length ? { commands: this.commands } : {}),
    } as SceneManifest;
  }
}
