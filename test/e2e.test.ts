import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// These tests drive the built server the way an agent does. Run "npm run build" first; CI does.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const entry = path.join(root, 'dist', 'index.js');

const callTool = (client: Client, request: { name: string; arguments: Record<string, unknown> }) =>
  client.callTool(request) as Promise<CallToolResult>;
const textOf = (result: CallToolResult) => result.content.map(part => (part.type === 'text' ? part.text : '')).join('\n');
const imageOf = (result: CallToolResult, position: number) => {
  const part = result.content[position];
  if (part?.type !== 'image') throw new Error(`Expected an image at content[${position}]`);
  return { mimeType: part.mimeType, bytes: Buffer.from(part.data, 'base64') };
};
const jsonOf = (result: CallToolResult) => JSON.parse(result.content[0].type === 'text' ? result.content[0].text : '{}');

beforeAll(() => {
  if (!fs.existsSync(entry)) throw new Error('Missing dist/index.js. Run "npm run build" before the end-to-end tests.');
});

describe('stdio server', () => {
  let client: Client;
  let dir: string;
  let stderr = '';
  const connect = async () => {
    const transport = new StdioClientTransport({
      command: process.execPath, args: [entry], stderr: 'pipe',
      env: { ...process.env, TRANSPORT: 'stdio', PISKEL_DATA_DIR: dir },
    });
    transport.stderr?.on('data', chunk => { stderr += chunk; });
    const next = new Client({ name: 'piskel-e2e', version: '1.0.0' });
    await next.connect(transport);
    return next;
  };

  beforeAll(async () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'piskel-e2e-'));
    client = await connect();
  }, 30_000);
  afterAll(async () => {
    await client?.close().catch(() => undefined);
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
    expect(stderr).not.toMatch(/Fatal error/);
  });

  it('lists legacy and pipeline tools without duplicates', async () => {
    const names = (await client.listTools()).tools.map(tool => tool.name);
    for (const name of ['create_project', 'draw_pixel', 'get_pixel', 'export_png', 'import_png', 'execute_batch',
      'import_scene', 'replace_layer', 'preview_project', 'preview_region', 'preview_animation', 'save_snapshot',
      'restore_snapshot', 'export_piskel', 'import_piskel', 'import_aseprite', 'export_atlas', 'export_tilemap',
      'draw_ascii', 'mirror_region']) {
      expect(names).toContain(name);
    }
    expect(new Set(names).size).toBe(names.length);
  });

  it('keeps the legacy drawing tools working', async () => {
    await callTool(client, { name: 'create_project', arguments: { projectId: 'legacy', width: 4, height: 4 } });
    await callTool(client, { name: 'draw_rectangle', arguments: {
      projectId: 'legacy', x0: 0, y0: 0, x1: 3, y1: 3, color: '#ff0000', filled: true,
    } });
    const pixel = await callTool(client, { name: 'get_pixel', arguments: { projectId: 'legacy', x: 2, y: 2 } });
    expect(jsonOf(pixel).color).toBe('#ff0000');
    const output = path.join(dir, 'legacy.png');
    await callTool(client, { name: 'export_png', arguments: { projectId: 'legacy', outputPath: output, scale: 2 } });
    const png = PNG.sync.read(fs.readFileSync(output));
    expect([png.width, png.height]).toEqual([8, 8]);
  });

  it('reports failures as tool errors', async () => {
    const missing = await callTool(client, { name: 'draw_pixel', arguments: { projectId: 'nope', x: 0, y: 0, color: '#ffffff' } });
    expect(missing.isError).toBe(true);
    expect(textOf(missing)).toContain('nope');
    const unknown = await callTool(client, { name: 'no_such_tool', arguments: {} });
    expect(unknown.isError).toBe(true);
    expect(textOf(unknown)).toContain('Unknown tool');
  });

  it('rolls a failed batch back and returns inline previews', async () => {
    const created = await callTool(client, { name: 'import_scene', arguments: {
      projectId: 'scene', manifest: { width: 8, height: 8, layers: [{ name: 'Sky' }, { name: 'Hero' }] },
    } });
    expect(created.isError).toBeFalsy();
    const failed = await callTool(client, { name: 'execute_batch', arguments: { projectId: 'scene', commands: [
      { op: 'draw_rectangle', layerIndex: 0, x0: 0, y0: 0, x1: 7, y1: 7, color: '#0000ff', filled: true },
      { op: 'draw_pixel', x: 50, y: 0, color: '#ffffff' },
    ] } });
    expect(failed.isError).toBe(true);
    expect(textOf(failed)).toContain('commands[1] (draw_pixel)');
    const rolledBack = imageOf(await callTool(client, { name: 'preview_project', arguments: { projectId: 'scene' } }), 1);
    expect(rolledBack.mimeType).toBe('image/png');
    expect(PNG.sync.read(rolledBack.bytes).data.every(byte => byte === 0)).toBe(true);

    const drawn = await callTool(client, { name: 'execute_batch', arguments: { projectId: 'scene', preview: true, commands: [
      { op: 'draw_ascii', layerIndex: 1, x: 1, y: 1, rows: ['.A.', 'AAA'], palette: { A: '#ff0000' } },
    ] } });
    expect(drawn.isError).toBeFalsy();
    expect(jsonOf(drawn).executed).toBe(1);
    const shown = imageOf(drawn, 1);
    const png = PNG.sync.read(shown.bytes);
    expect(Array.from(png.data.subarray((1 * 8 + 2) * 4, (1 * 8 + 2) * 4 + 4))).toEqual([255, 0, 0, 255]);
    expect(Array.from(png.data.subarray(0, 4))).toEqual([0, 0, 0, 0]);
  });

  it('previews an animation as an inline GIF', async () => {
    const gif = await callTool(client, { name: 'preview_animation', arguments: { projectId: 'scene', scale: 4 } });
    expect(gif.isError).toBeFalsy();
    const { mimeType, bytes } = imageOf(gif, 1);
    expect(mimeType).toBe('image/gif');
    expect(bytes.subarray(0, 6).toString('latin1')).toBe('GIF89a');
  });

  it('persists projects and snapshots across a restart', async () => {
    await callTool(client, { name: 'save_snapshot', arguments: { projectId: 'scene', snapshot: 'v1' } });
    const file = path.join(dir, 'scene.piskel');
    await callTool(client, { name: 'export_piskel', arguments: { projectId: 'scene', outputPath: file } });
    expect(fs.existsSync(file)).toBe(true);
    await client.close();
    client = await connect();
    const info = await callTool(client, { name: 'get_project_info', arguments: { projectId: 'scene' } });
    expect(jsonOf(info)).toMatchObject({ width: 8, height: 8 });
    expect(jsonOf(await callTool(client, { name: 'list_snapshots', arguments: { projectId: 'scene' } })).snapshots).toEqual(['v1']);
    await callTool(client, { name: 'restore_snapshot', arguments: { projectId: 'scene', snapshot: 'v1' } });
    const reimported = await callTool(client, { name: 'import_piskel', arguments: {
      projectId: 'copy', filePath: file, preview: true,
    } });
    expect(reimported.isError).toBeFalsy();
    expect(imageOf(reimported, 1).mimeType).toBe('image/png');
  });
});

describe('http server', () => {
  let child: ChildProcess;
  let client: Client;
  let dir: string;

  const freePort = () => new Promise<number>((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address() as net.AddressInfo;
      probe.close(() => resolve(port));
    });
  });

  beforeAll(async () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'piskel-http-'));
    const port = await freePort();
    child = spawn(process.execPath, [entry], {
      env: { ...process.env, TRANSPORT: 'http', PORT: String(port), PISKEL_DATA_DIR: dir }, stdio: 'ignore',
    });
    const url = `http://127.0.0.1:${port}`;
    for (let attempt = 0; ; attempt++) {
      try {
        if ((await fetch(`${url}/health`)).ok) break;
      } catch {
        if (attempt >= 150) throw new Error('HTTP server did not become healthy');
      }
      await sleep(100);
    }
    client = new Client({ name: 'piskel-e2e-http', version: '1.0.0' });
    await client.connect(new StreamableHTTPClientTransport(new URL(`${url}/mcp`)));
  }, 30_000);
  afterAll(async () => {
    await client?.close().catch(() => undefined);
    child?.kill();
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  });

  it('hides file-backed tools and rejects file inputs', async () => {
    const names = (await client.listTools()).tools.map(tool => tool.name);
    for (const name of ['export_piskel', 'import_piskel', 'export_aseprite', 'import_aseprite', 'export_atlas', 'export_tilemap']) {
      expect(names).not.toContain(name);
    }
    expect(names).toContain('execute_batch');
    const file = path.join(dir, 'commands.json');
    fs.writeFileSync(file, JSON.stringify([{ op: 'draw_pixel', x: 0, y: 0, color: '#ffffff' }]));
    const batch = await callTool(client, { name: 'execute_batch', arguments: { projectId: 'web', commandsFile: file } });
    expect(batch.isError).toBe(true);
    expect(textOf(batch)).toContain('stdio');
    const scene = await callTool(client, { name: 'import_scene', arguments: { projectId: 'web', manifestPath: file } });
    expect(scene.isError).toBe(true);
    expect(textOf(scene)).toContain('stdio');
  });

  it('still draws with inline data', async () => {
    const created = await callTool(client, { name: 'import_scene', arguments: {
      projectId: 'web', manifest: { width: 4, height: 4, layers: [{ name: 'L' }] },
    } });
    expect(created.isError).toBeFalsy();
    const drawn = await callTool(client, { name: 'execute_batch', arguments: { projectId: 'web', commands: [
      { op: 'draw_rectangle', x0: 0, y0: 0, x1: 3, y1: 3, color: '#00ff00', filled: true },
    ] } });
    expect(drawn.isError).toBeFalsy();
    const preview = imageOf(await callTool(client, { name: 'preview_project', arguments: { projectId: 'web' } }), 1);
    expect(Array.from(PNG.sync.read(preview.bytes).data.subarray(0, 4))).toEqual([0, 255, 0, 255]);
  });
});
