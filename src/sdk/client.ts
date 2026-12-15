/**
 * Typed MCP client for scripts that generate pixel art.
 *
 * This file is part of Piskel MCP Server.
 * Licensed under Apache License 2.0.
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import type { Command } from '../tools/batch.js';
import type { SceneManifest } from '../tools/scene.js';
import { Scene } from './scene.js';

export class PixelArtError extends Error {}

export interface PixelArtResult<T = Record<string, unknown>> {
  /** The first JSON text block returned by the tool. */
  metadata: T;
  /** The first inline image, if the tool returned one. */
  image?: { mimeType: string; data: Buffer };
}

export interface SpawnOptions {
  /** Executable to run; defaults to the current Node binary. */
  command?: string;
  /** Server arguments; defaults to this package's built dist/index.js. */
  args?: string[];
  env?: Record<string, string>;
  /** Sets the server's PISKEL_DATA_DIR, where projects and snapshots are stored. */
  dataDir?: string;
}

export interface PreviewOptions {
  frameIndex?: number;
  showLayers?: number[];
  scale?: number;
  maxWidth?: number;
  background?: string;
}

/** Connects to the Piskel MCP server over stdio and calls its tools with typed results. */
export class PixelArtClient {
  private constructor(private readonly client: Client) {}

  /** Starts a local server process. Scripts should call close() when finished. */
  static async spawn(options: SpawnOptions = {}): Promise<PixelArtClient> {
    // Resolves to <package>/dist/index.js both from the built SDK and from the sources under test.
    const args = options.args ?? [fileURLToPath(new URL('../../dist/index.js', import.meta.url))];
    const env: Record<string, string> = { ...process.env as Record<string, string>, ...options.env };
    if (options.dataDir) env.PISKEL_DATA_DIR = path.resolve(options.dataDir);
    const client = new Client({ name: 'piskel-sdk', version: '1.0.0' });
    await client.connect(new StdioClientTransport({ command: options.command ?? process.execPath, args, env }));
    return new PixelArtClient(client);
  }

  /** Wraps a connected MCP client, for example one attached to an HTTP server. */
  static fromClient(client: Client): PixelArtClient {
    return new PixelArtClient(client);
  }

  /** Calls any tool, including the legacy ones. Throws PixelArtError when the server reports a failure. */
  async call<T = Record<string, unknown>>(name: string, args: Record<string, unknown> = {}): Promise<PixelArtResult<T>> {
    const result = await this.client.callTool({ name, arguments: args }) as CallToolResult;
    const texts = result.content.flatMap(part => (part.type === 'text' ? [part.text] : []));
    if (result.isError) throw new PixelArtError(`${name}: ${texts.join('\n') || 'Tool call failed'}`);
    const image = result.content.find(part => part.type === 'image');
    return {
      metadata: texts.length ? JSON.parse(texts[0]) : {},
      ...(image?.type === 'image' ? { image: { mimeType: image.mimeType, data: Buffer.from(image.data, 'base64') } } : {}),
    };
  }

  async close(): Promise<void> {
    await this.client.close();
  }

  private async image(name: string, args: Record<string, unknown>): Promise<Buffer> {
    const { image } = await this.call(name, args);
    if (!image) throw new PixelArtError(`${name}: no image returned`);
    return image.data;
  }

  /** Creates a layered project in one atomic call. */
  scene(projectId: string, manifest: SceneManifest | Scene, options: { overwrite?: boolean; preview?: boolean } = {}) {
    return this.call('import_scene', {
      projectId, manifest: manifest instanceof Scene ? manifest.toManifest() : manifest, ...options,
    });
  }

  /** Applies ordered drawing commands atomically. */
  batch(projectId: string, commands: Command[], options: { preview?: boolean } = {}) {
    return this.call('execute_batch', { projectId, commands, ...options });
  }

  /** Returns the composited frame as a PNG. */
  preview(projectId: string, options: PreviewOptions = {}): Promise<Buffer> {
    return this.image('preview_project', { projectId, ...options });
  }

  /** Returns a zoomed crop as a PNG. */
  previewRegion(projectId: string, region: PreviewOptions & { x: number; y: number; width: number; height: number }): Promise<Buffer> {
    return this.image('preview_region', { projectId, ...region });
  }

  /** Returns the animation as a looping GIF. */
  animation(projectId: string, options: { frameIndices?: number[]; durations?: number[]; scale?: number; repeat?: number } = {}): Promise<Buffer> {
    return this.image('preview_animation', { projectId, ...options });
  }

  saveSnapshot(projectId: string, snapshot: string) {
    return this.call('save_snapshot', { projectId, snapshot });
  }

  restoreSnapshot(projectId: string, snapshot: string) {
    return this.call('restore_snapshot', { projectId, snapshot });
  }

  async listSnapshots(projectId: string): Promise<string[]> {
    const { metadata } = await this.call<{ snapshots: string[] }>('list_snapshots', { projectId });
    return metadata.snapshots;
  }

  exportPiskel(projectId: string, outputPath: string, overwrite = false) {
    return this.call('export_piskel', { projectId, outputPath: path.resolve(outputPath), overwrite });
  }

  importPiskel(projectId: string, filePath: string, overwrite = false) {
    return this.call('import_piskel', { projectId, filePath: path.resolve(filePath), overwrite });
  }

  exportAseprite(projectId: string, outputPath: string, overwrite = false) {
    return this.call('export_aseprite', { projectId, outputPath: path.resolve(outputPath), overwrite });
  }

  importAseprite(projectId: string, filePath: string, overwrite = false) {
    return this.call('import_aseprite', { projectId, filePath: path.resolve(filePath), overwrite });
  }

  /** Writes an atlas PNG and its JSON sidecar. */
  exportAtlas(projectId: string, outputPath: string,
    options: { columns?: number; padding?: number; durations?: number[]; pivot?: { x: number; y: number };
      tags?: Array<{ name: string; from: number; to: number; direction?: 'forward' | 'reverse' | 'pingpong' }> } = {},
    overwrite = false) {
    return this.call('export_atlas', { projectId, outputPath: path.resolve(outputPath), overwrite, ...options });
  }

  /** Writes a deduplicated tile sheet PNG and its JSON map. */
  exportTilemap(projectId: string, outputPath: string,
    options: { tileWidth: number; tileHeight: number; frameIndex?: number; columns?: number; padding?: number },
    overwrite = false) {
    return this.call('export_tilemap', { projectId, outputPath: path.resolve(outputPath), overwrite, ...options });
  }
}
