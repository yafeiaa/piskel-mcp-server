import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PNG } from 'pngjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Piskel } from '../src/core/Piskel.js';
import { colorToInt } from '../src/core/color.js';
import { pipelineTools, runPipeline, type PipelineContext } from '../src/server/pipeline.js';

let dir: string;
let ctx: PipelineContext;

function call(op: string, args: Record<string, unknown> = {}) {
  const result = runPipeline(ctx, op, { projectId: 'demo', ...args });
  if (!result) throw new Error(`Unknown tool ${op}`);
  return result;
}
function text(result: ReturnType<typeof call>) {
  const first = result.content[0];
  if (first.type !== 'text') throw new Error('Expected text');
  return first.text;
}
const meta = (result: ReturnType<typeof call>) => JSON.parse(text(result));
// The basic drawing operations exist as legacy tools and as batch commands, not as pipeline tools.
const draw = (op: string, args: Record<string, unknown> = {}) => call('execute_batch', { commands: [{ op, ...args }] });
function pngFile(name: string, width: number, height: number, paint: (png: PNG) => void) {
  const png = new PNG({ width, height });
  paint(png);
  fs.writeFileSync(path.join(dir, name), PNG.sync.write(png));
  return name;
}
function fill(png: PNG, x0: number, y0: number, x1: number, y1: number, rgba: number[]) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) png.data.set(rgba, (y * png.width + x) * 4);
}
const pixels = (project: Piskel) => Array.from(project.getFrame(0, 0)!.getPixels());

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'piskel-pipeline-'));
  const projects = new Map<string, Piskel>();
  ctx = { projects, dataDir: dir, local: true, commit: (id, draft) => { projects.set(id, draft); } };
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

describe('tool registry', () => {
  it('exposes self-contained schemas that always require projectId', () => {
    const tools = pipelineTools(true);
    expect(new Set(tools.map(t => t.name)).size).toBe(tools.length);
    for (const tool of tools) {
      expect(tool.inputSchema.required, tool.name).toContain('projectId');
      expect(JSON.stringify(tool.inputSchema), tool.name).not.toContain('$ref');
      expect((tool.description ?? '').length, tool.name).toBeGreaterThan(20);
    }
  });

  it('hides file-backed tools from HTTP clients', () => {
    const local = pipelineTools(true).map(t => t.name);
    const http = pipelineTools(false).map(t => t.name);
    expect(local.filter(name => !http.includes(name)).sort()).toEqual([
      'export_aseprite', 'export_atlas', 'export_piskel', 'export_tilemap', 'import_aseprite', 'import_piskel',
    ]);
    expect(http).toContain('execute_batch');
  });
});

describe('execute_batch', () => {
  beforeEach(() => { call('import_scene', { manifest: { width: 8, height: 8, layers: [{ name: 'L' }] } }); });

  it('applies ordered commands and reports how many ran', () => {
    const result = call('execute_batch', { commands: [
      { op: 'draw_rectangle', x0: 0, y0: 0, x1: 7, y1: 7, color: '#102030', filled: true },
      { op: 'add_layer', layerName: 'Top' },
      { op: 'draw_ascii', layerIndex: 1, x: 2, y: 2, rows: ['.A.', 'ABA'], palette: { A: '#ffb000', B: '#fff' } },
      { op: 'set_layer_blend_mode', layerIndex: 1, mode: 'multiply' },
    ] });
    const project = ctx.projects.get('demo')!;
    expect(meta(result).executed).toBe(4);
    expect(project.getLayerCount()).toBe(2);
    expect(project.getLayerAt(1)!.blendMode).toBe('multiply');
    expect(project.getFrame(1, 0)!.getPixel(3, 2)).toBe(colorToInt('#ffb000'));
    expect(project.getFrame(1, 0)!.getPixel(2, 2)).toBe(0);
    expect(project.getFrame(0, 0)!.getPixel(0, 0)).toBe(colorToInt('#102030'));
  });

  it('leaves the project untouched when a later command fails', () => {
    const before = pixels(ctx.projects.get('demo')!);
    expect(() => call('execute_batch', { commands: [
      { op: 'draw_rectangle', x0: 0, y0: 0, x1: 7, y1: 7, color: '#ff0000', filled: true },
      { op: 'draw_pixel', x: 99, y: 0, color: '#ffffff' },
    ] })).toThrow('commands[1] (draw_pixel)');
    expect(pixels(ctx.projects.get('demo')!)).toEqual(before);
    expect(fs.existsSync(path.join(dir, 'projects'))).toBe(false);
  });

  it('rejects malformed commands, unknown operations and traversal commands without changing anything', () => {
    const before = pixels(ctx.projects.get('demo')!);
    for (const commands of [
      [{ op: 'export_png', outputPath: 'x.png' }],
      [{ op: 'draw_rectangle', x0: 0, y0: 0, x1: 3, y1: 3, color: 'red' }],
      [{ op: 'draw_pixels', pixels: 'nope' }],
      [{ op: 'fill_area', x: 0, y: 0, color: '#fff', extra: 1 }],
      [{ op: 'draw_pixel', x: 0, y: 0 }],
    ]) {
      expect(() => call('execute_batch', { commands })).toThrow();
      expect(pixels(ctx.projects.get('demo')!)).toEqual(before);
    }
  });

  it('reads the same commands from a file and rejects both inputs together', () => {
    const commands = [{ op: 'draw_line', x0: 0, y0: 0, x1: 7, y1: 7, color: '#00ff00' }];
    const file = path.join(dir, 'commands.json');
    fs.writeFileSync(file, JSON.stringify(commands));
    call('execute_batch', { commandsFile: file });
    expect(ctx.projects.get('demo')!.getFrame(0, 0)!.getPixel(4, 4)).toBe(colorToInt('#00ff00'));
    expect(() => call('execute_batch', { commands, commandsFile: file })).toThrow('either commands or commandsFile');
  });

  it('refuses file input on HTTP', () => {
    ctx.local = false;
    const file = path.join(dir, 'commands.json');
    fs.writeFileSync(file, JSON.stringify([{ op: 'draw_pixel', x: 0, y: 0, color: '#fff' }]));
    expect(() => call('execute_batch', { commandsFile: file })).toThrow('stdio');
    expect(call('execute_batch', { commands: [{ op: 'draw_pixel', x: 0, y: 0, color: '#fff' }] }).isError).toBeFalsy();
  });
});

describe('primitives as tools', () => {
  beforeEach(() => { call('import_scene', { manifest: { width: 8, height: 8, layers: [{ name: 'L' }] } }); });

  it('mirrors a half drawing across the frame centre', () => {
    draw('draw_pixel', { x: 0, y: 3, color: '#ff0000' });
    call('mirror_region', { x: 0, y: 0, width: 4, height: 8, axis: 'vertical' });
    const frame = ctx.projects.get('demo')!.getFrame(0, 0)!;
    expect(frame.getPixel(0, 3)).toBe(colorToInt('#ff0000'));
    expect(frame.getPixel(7, 3)).toBe(colorToInt('#ff0000'));
    expect(frame.getPixel(3, 3)).toBe(0);
  });

  it('rejects routing fields or unknown keys', () => {
    expect(() => call('draw_ascii', { rows: ['A'], palette: { A: '#fff' }, op: 'draw_pixel' })).toThrow();
    expect(() => call('draw_ascii', { rows: ['A'], palette: { A: '#fff' }, nope: 1 })).toThrow();
  });
});

describe('previews', () => {
  beforeEach(() => {
    call('import_scene', { manifest: { width: 16, height: 8, layers: [{ name: 'Back' }, { name: 'Front' }] } });
    draw('draw_rectangle', { layerIndex: 0, x0: 0, y0: 0, x1: 15, y1: 7, color: '#0000ff', filled: true });
    draw('draw_rectangle', { layerIndex: 1, x0: 4, y0: 2, x1: 7, y1: 5, color: '#ff0000', filled: true });
  });
  function raw(result: ReturnType<typeof call>) {
    const part = result.content[1];
    if (part.type !== 'image') throw new Error('Expected an image');
    return { mimeType: part.mimeType, bytes: Buffer.from(part.data, 'base64') };
  }
  function image(result: ReturnType<typeof call>) {
    const { mimeType, bytes } = raw(result);
    return { mimeType, png: PNG.sync.read(bytes) };
  }

  it('returns the composite inline without writing files', () => {
    const { mimeType, png } = image(call('preview_project', { scale: 2 }));
    expect(mimeType).toBe('image/png');
    expect([png.width, png.height]).toEqual([32, 16]);
    const at = (x: number, y: number) => Array.from(png.data.subarray((y * 32 + x) * 4, (y * 32 + x) * 4 + 4));
    expect(at(10, 6)).toEqual([255, 0, 0, 255]); // source pixel (5,3) is covered by the front layer
    expect(at(10, 2)).toEqual([0, 0, 255, 255]); // source pixel (5,1) is not
    expect(fs.readdirSync(dir).filter(f => f.endsWith('.png'))).toEqual([]);
  });

  it('honours showLayers, background and maxWidth', () => {
    const hidden = image(call('preview_project', { showLayers: [0] })).png;
    expect(Array.from(hidden.data.subarray((3 * 16 + 5) * 4, (3 * 16 + 5) * 4 + 4))).toEqual([0, 0, 255, 255]);
    const small = image(call('preview_project', { maxWidth: 8 })).png;
    expect([small.width, small.height]).toEqual([8, 4]);
    const opaque = image(call('preview_project', { background: '#ffffff' })).png;
    expect(Array.from(opaque.data.subarray(0, 4))).toEqual([0, 0, 255, 255]);
  });

  it('crops and zooms a region', () => {
    const { png } = image(call('preview_region', { x: 4, y: 2, width: 4, height: 4, scale: 4 }));
    expect([png.width, png.height]).toEqual([16, 16]);
    expect(Array.from(png.data.subarray(0, 4))).toEqual([255, 0, 0, 255]);
    expect(() => call('preview_region', { x: 12, y: 0, width: 8, height: 4 })).toThrow('outside project');
  });

  it('returns an animated GIF with per-frame delays', () => {
    draw('duplicate_frame', { frameIndex: 0 });
    draw('draw_rectangle', { frameIndex: 1, x0: 8, y0: 2, x1: 11, y1: 5, color: '#00ff00', filled: true });
    const result = call('preview_animation', { durations: [40, 130] });
    const { mimeType, bytes } = raw(result);
    expect(mimeType).toBe('image/gif');
    expect(bytes.subarray(0, 6).toString('latin1')).toBe('GIF89a');
    expect(bytes[bytes.length - 1]).toBe(0x3b);
    expect(meta(result).frames).toEqual([{ frameIndex: 0, delayMs: 40 }, { frameIndex: 1, delayMs: 130 }]);
  });
});

describe('scene import and layer replacement', () => {
  it('builds a layered, multi-frame project from a manifest file with relative paths', () => {
    pngFile('sky.png', 8, 4, png => fill(png, 0, 0, 7, 3, [10, 20, 30, 255]));
    pngFile('hero.png', 8, 4, png => fill(png, 2, 1, 3, 2, [255, 0, 0, 255]));
    pngFile('hero2.png', 8, 4, png => fill(png, 4, 1, 5, 2, [0, 255, 0, 255]));
    const manifest = path.join(dir, 'scene.json');
    fs.writeFileSync(manifest, JSON.stringify({
      width: 8, height: 4, name: 'Demo', fps: 10,
      layers: [{ name: 'Sky', file: 'sky.png' }, { name: 'Hero', frames: ['hero.png', 'hero2.png'] }],
      commands: [{ op: 'set_layer_opacity', layerIndex: 0, opacity: 0.5 }],
    }));
    const result = call('import_scene', { manifestPath: manifest, preview: true });
    const project = ctx.projects.get('demo')!;
    expect(meta(result)).toMatchObject({ width: 8, height: 4, layerCount: 2, frameCount: 2 });
    expect(result.content[1].type).toBe('image');
    expect(project.getName()).toBe('Demo');
    expect(project.getLayerAt(0)!.getOpacity()).toBe(0.5);
    expect(project.getFrame(0, 1)!.getPixel(0, 0)).toBe(colorToInt('#0a141e'));
    expect(project.getFrame(1, 0)!.getPixel(2, 1)).toBe(colorToInt('#ff0000'));
    expect(project.getFrame(1, 1)!.getPixel(4, 1)).toBe(colorToInt('#00ff00'));
  });

  it('validates the manifest before creating anything', () => {
    const valid = { width: 8, height: 8, layers: [{ name: 'A' }] };
    expect(() => call('import_scene', { manifest: { width: 8, height: 8, layers: [{ name: 'A' }, { name: 'B', frames: [] }] } })).toThrow();
    expect(() => call('import_scene', { manifest: { width: 5000, height: 5000, layers: [{ name: 'A' }] } })).toThrow();
    expect(() => call('import_scene', { manifest: { ...valid, extra: true } })).toThrow();
    expect(ctx.projects.size).toBe(0);
    call('import_scene', { manifest: valid });
    expect(() => call('import_scene', { manifest: valid })).toThrow('overwrite');
  });

  it('replaces, overlays and blends a layer by name', () => {
    call('import_scene', { manifest: { width: 4, height: 4, layers: [{ name: 'Back' }, { name: 'Hero' }] } });
    draw('draw_rectangle', { layerIndex: 0, x0: 0, y0: 0, x1: 3, y1: 3, color: '#000000', filled: true });
    draw('draw_rectangle', { layerIndex: 1, x0: 0, y0: 0, x1: 3, y1: 3, color: '#ff0000', filled: true });
    const dot = path.join(dir, 'dot.png');
    pngFile('dot.png', 4, 4, png => fill(png, 1, 1, 1, 1, [0, 0, 255, 128]));
    const hero = () => ctx.projects.get('demo')!.getFrame(1, 0)!;
    call('replace_layer', { layer: 'Hero', file: dot, mode: 'overlay' });
    expect(hero().getPixel(0, 0)).toBe(colorToInt('#ff0000'));
    expect(hero().getPixel(1, 1)).toBe(colorToInt('#0000ff80'));
    call('replace_layer', { layer: 'Hero', file: dot, mode: 'blend' });
    expect(hero().getPixel(0, 0)).toBe(colorToInt('#ff0000'));
    expect(hero().getPixel(1, 1)).toBe(0xc0ff0000); // source-over of 50% blue onto itself
    call('replace_layer', { layer: 'Hero', file: dot, mode: 'replace' });
    expect(hero().getPixel(0, 0)).toBe(0);
    expect(hero().getPixel(1, 1)).toBe(colorToInt('#0000ff80'));
    call('replace_layer', { layer: 'Back', file: dot, mode: 'blend' });
    expect(ctx.projects.get('demo')!.getFrame(0, 0)!.getPixel(1, 1)).toBe(colorToInt('#000080'));
    expect(() => call('replace_layer', { layer: 'Hero', file: dot, mode: 'nope' })).toThrow();
    expect(() => call('replace_layer', { layer: 'Nope', file: dot })).toThrow('Missing or ambiguous');
    expect(() => call('replace_layer', { layer: 'Hero', layerIndex: 1, file: dot })).toThrow('exactly one');
  });

  it('requires an exact-size PNG', () => {
    call('import_scene', { manifest: { width: 4, height: 4, layers: [{ name: 'L' }] } });
    pngFile('wide.png', 8, 4, () => undefined);
    const before = pixels(ctx.projects.get('demo')!);
    expect(() => call('replace_layer', { layerIndex: 0, file: path.join(dir, 'wide.png') })).toThrow('Expected 4x4 PNG');
    fs.writeFileSync(path.join(dir, 'bad.png'), 'not a png');
    expect(() => call('replace_layer', { layerIndex: 0, file: path.join(dir, 'bad.png') })).toThrow('Expected a PNG');
    expect(pixels(ctx.projects.get('demo')!)).toEqual(before);
  });
});

describe('snapshots', () => {
  it('restores a named checkpoint and survives a reload', () => {
    call('import_scene', { manifest: { width: 4, height: 4, layers: [{ name: 'L' }] } });
    draw('draw_rectangle', { x0: 0, y0: 0, x1: 3, y1: 3, color: '#123456', filled: true });
    call('save_snapshot', { snapshot: 'before_ruin' });
    expect(() => call('save_snapshot', { snapshot: 'before_ruin' })).toThrow('Output exists');
    draw('draw_rectangle', { x0: 0, y0: 0, x1: 3, y1: 3, color: '#ff0000', filled: true });
    expect(meta(call('list_snapshots')).snapshots).toEqual(['before_ruin']);
    call('restore_snapshot', { snapshot: 'before_ruin' });
    expect(ctx.projects.get('demo')!.getFrame(0, 0)!.getPixel(1, 1)).toBe(colorToInt('#123456'));
    expect(meta(call('list_snapshots')).snapshots).toEqual(['before_ruin']);
  });

  it('accepts only simple checkpoint names', () => {
    call('import_scene', { manifest: { width: 4, height: 4, layers: [{ name: 'L' }] } });
    for (const snapshot of ['../escape', 'a/b', 'a.b', '']) expect(() => call('save_snapshot', { snapshot })).toThrow();
    expect(() => call('restore_snapshot', { snapshot: 'missing' })).toThrow();
    expect(meta(call('list_snapshots')).snapshots).toEqual([]);
  });
});

describe('interchange and game exports', () => {
  beforeEach(() => {
    call('import_scene', { manifest: { width: 8, height: 8, fps: 8, layers: [{ name: 'Body' }] } });
    draw('draw_rectangle', { x0: 1, y0: 1, x1: 6, y1: 6, color: '#336699', filled: true });
    draw('duplicate_frame', { frameIndex: 0 });
    draw('draw_rectangle', { frameIndex: 1, x0: 4, y0: 4, x1: 7, y1: 7, color: '#ffcc00', filled: true });
  });

  it('round-trips through Piskel and Aseprite files', () => {
    const before = ctx.projects.get('demo')!;
    const snapshot = JSON.stringify(before.toJSON());
    for (const [exportOp, importOp, extension] of [['export_piskel', 'import_piskel', '.piskel'], ['export_aseprite', 'import_aseprite', '.aseprite']]) {
      const file = path.join(dir, `demo${extension}`);
      call(exportOp, { outputPath: file });
      expect(() => call(exportOp, { outputPath: file })).toThrow('Output exists');
      expect(() => call(exportOp, { outputPath: path.join(dir, 'demo.txt') })).toThrow('Expected');
      expect(() => call(importOp, { filePath: file })).toThrow('overwrite');
      call(importOp, { filePath: file, overwrite: true });
      const after = ctx.projects.get('demo')!;
      expect(JSON.stringify({ ...after.toJSON(), descriptor: before.getDescriptor() })).toBe(snapshot);
    }
  });

  it('refuses interchange for blended layers', () => {
    call('set_layer_blend_mode', { mode: 'multiply' });
    expect(() => call('export_piskel', { outputPath: path.join(dir, 'x.piskel') })).toThrow('blend mode');
  });

  it('writes an atlas with a sidecar and refuses to overwrite', () => {
    const file = path.join(dir, 'hero.png');
    const result = call('export_atlas', { outputPath: file, columns: 2, padding: 1, durations: [120, 80], pivot: { x: 0.5, y: 1 }, tags: [{ name: 'idle', from: 0, to: 1 }] });
    const sidecar = JSON.parse(fs.readFileSync(path.join(dir, 'hero.json'), 'utf8'));
    const png = PNG.sync.read(fs.readFileSync(file));
    expect(meta(result).jsonPath).toBe(path.join(dir, 'hero.json'));
    expect(sidecar.image).toBe('hero.png');
    expect(sidecar.frames.map((f: { durationMs: number }) => f.durationMs)).toEqual([120, 80]);
    expect(sidecar.tags[0]).toMatchObject({ name: 'idle', from: 0, to: 1 });
    expect([png.width, png.height]).toEqual([20, 10]);
    expect(() => call('export_atlas', { outputPath: file })).toThrow('Output exists');
  });

  it('reports asset validation and frame differences as metadata', () => {
    expect(meta(call('validate_asset', { width: 8, height: 8, frameCount: 2, maxColors: 2 }))).toMatchObject({ valid: true });
    expect(meta(call('validate_asset', { width: 16 })).valid).toBe(false);
    const diff = meta(call('diff_frames', { frameIndexA: 0, frameIndexB: 1 }));
    expect(diff.changedPixels).toBeGreaterThan(0);
    expect(diff.bounds).toEqual({ x: 4, y: 4, w: 4, h: 4 });
  });
});
