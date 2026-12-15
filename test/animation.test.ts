import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { Frame } from '../src/core/Frame.js';
import { Layer } from '../src/core/Layer.js';
import { Piskel } from '../src/core/Piskel.js';
import { animationSchemas, runAnimation } from '../src/export/animation.js';

function project(width = 3, height = 2, count = 3) {
  const frames = Array.from({ length: count }, () => new Frame(width, height));
  return Piskel.fromLayers([Layer.fromFrames('base', frames)], 12, { name: 'test' });
}

function pixel(png: PNG, x: number, y: number) {
  const offset = (y * png.width + x) * 4;
  return [...png.data.subarray(offset, offset + 4)];
}

describe('animation export', () => {
  it('packs merged frames in order with transparent padding, empty slots and playback metadata', () => {
    const p = project();
    p.getFrame(0, 0)!.setPixel(0, 0, 'red');
    p.getFrame(0, 1)!.setPixel(1, 1, 'green');
    const top = project().getLayerAt(0)!;
    top.setOpacity(0.5);
    top.getFrameAt(2)!.setPixel(2, 1, 'blue');
    p.addLayer(top);
    const before = p.toJSON();
    const output = runAnimation(p, 'export_atlas', {
      padding: 1, durations: [40, 70, 160], pivot: { x: 0.25, y: 1 },
      tags: [{ name: 'walk', from: 1, to: 2 }],
    });
    expect(output.metadata).toMatchObject({
      width: 10, height: 8, columns: 2, rows: 2, padding: 1, fps: 12,
      pivot: { x: 0.25, y: 1 }, durations: [40, 70, 160],
      tags: [{ name: 'walk', from: 1, to: 2, direction: 'forward' }],
      frames: [
        { index: 0, x: 1, y: 1, w: 3, h: 2, durationMs: 40 },
        { index: 1, x: 6, y: 1, w: 3, h: 2, durationMs: 70 },
        { index: 2, x: 1, y: 5, w: 3, h: 2, durationMs: 160 },
      ],
    });
    const png = PNG.sync.read(output.png!);
    expect(pixel(png, 1, 1)).toEqual([255, 0, 0, 255]);
    expect(pixel(png, 7, 2)).toEqual([0, 255, 0, 255]);
    expect(pixel(png, 3, 6)).toEqual([0, 0, 255, 128]);
    expect(pixel(png, 0, 1)).toEqual([0, 0, 0, 0]);
    expect(pixel(png, 6, 5)).toEqual([0, 0, 0, 0]);
    expect(p.toJSON()).toEqual(before);
  });

  it('uses project FPS, no tags and centered pivot by default', () => {
    expect(runAnimation(project(), 'export_atlas', { columns: 3 }).metadata).toMatchObject({
      columns: 3, rows: 1, padding: 0, durations: [83, 83, 83], tags: [], pivot: { x: 0.5, y: 0.5 },
    });
  });

  it('rejects inconsistent playback options and invalid or oversized exports', () => {
    const p = project();
    const tag = { name: 'loop', from: 0, to: 2 };
    for (const args of [
      { durations: [20] }, { durations: [20, 0, 20] }, { tags: [tag, tag] }, { tags: [{ ...tag, to: 3 }] },
      { tags: [{ ...tag, to: 1, from: 2 }] }, { pivot: { x: -1, y: 0 } }, { columns: 0 }, { typo: true },
    ]) expect(() => runAnimation(p, 'export_atlas', args)).toThrow();
    expect(() => runAnimation(p, 'export_atlas', { padding: 2048 })).toThrow(/pixels/);
    expect(() => runAnimation(p, 'preview_onion_skin', { scale: 3000 })).toThrow(/pixels/);
    expect(() => runAnimation(p, 'export_tilemap', { tileWidth: 1, tileHeight: 1, columns: 17_000_000 })).toThrow(/pixels/);
    expect(() => runAnimation(p, 'diff_frames', { frameIndexA: 0, frameIndexB: 3 })).toThrow(/out of range/);
    expect(() => runAnimation(p, 'other', {})).toThrow(/Unknown/);
    expect(Object.keys(animationSchemas).sort()).toEqual([
      'diff_frames', 'export_atlas', 'export_tilemap', 'preview_onion_skin', 'validate_asset',
    ]);
  });

  it('blends ghosts behind the current frame and zooms without wrapping at frame boundaries', () => {
    const p = project();
    p.getFrame(0, 0)!.setPixel(0, 0, '#ff000080');
    p.getFrame(0, 0)!.setPixel(1, 0, 'red');
    p.getFrame(0, 1)!.setPixel(1, 0, 'green');
    p.getFrame(0, 2)!.setPixel(2, 0, 'blue');
    const png = PNG.sync.read(runAnimation(p, 'preview_onion_skin', {
      frameIndex: 1, scale: 2, previousOpacity: 0.5, nextOpacity: 0.25,
    }).png!);
    expect([png.width, png.height]).toEqual([6, 4]);
    expect(pixel(png, 1, 1)).toEqual([255, 0, 0, 64]);
    expect(pixel(png, 2, 0)).toEqual([0, 255, 0, 255]);
    expect(pixel(png, 4, 0)).toEqual([0, 0, 255, 64]);
    const first = PNG.sync.read(runAnimation(p, 'preview_onion_skin', {}).png!);
    expect(pixel(first, 2, 0)).toEqual([0, 0, 0, 0]);
  });

  it('partitions changes including alpha, ignores invisible RGB and reports tight bounds', () => {
    const p = project();
    p.getFrame(0, 0)!.setPixel(1, 0, 'red');
    p.getFrame(0, 1)!.setPixel(1, 0, '#ff000080');
    p.getFrame(0, 0)!.setPixel(2, 0, 'green');
    p.getFrame(0, 1)!.setPixel(2, 1, 'blue');
    p.getFrame(0, 1)!.setPixel(0, 0, 0x00ffffff);
    const diff = runAnimation(p, 'diff_frames', { frameIndexA: 0, frameIndexB: 1 });
    expect(diff.png).toBeUndefined();
    expect(diff.metadata).toMatchObject({
      changedPixels: 3, addedPixels: 1, removedPixels: 1, modifiedPixels: 1, totalPixels: 6,
      changedRatio: 0.5, bounds: { x: 1, y: 0, w: 2, h: 2 },
    });
    expect(runAnimation(p, 'diff_frames', { frameIndexA: 0, frameIndexB: 0 }).metadata)
      .toMatchObject({ changedPixels: 0, bounds: null });
  });

  it('validates merged palette with alpha, canvas, frame count and empty frames', () => {
    const p = project();
    p.getFrame(0, 0)!.setPixel(0, 0, 'red');
    p.getFrame(0, 1)!.setPixel(0, 0, '#ff000080');
    const hidden = project().getLayerAt(0)!;
    hidden.getFrameAt(2)!.setPixel(0, 0, 'blue');
    hidden.setVisible(false);
    p.addLayer(hidden);
    expect(runAnimation(p, 'validate_asset', {
      width: 2, height: 3, frameCount: 2, maxColors: 1, palette: ['#f00'],
    }).metadata).toMatchObject({
      valid: false, colorCount: 2, emptyFrames: [2], unexpectedColors: ['#ff000080'],
      issues: ['width', 'height', 'frameCount', 'empty_frames', 'max_colors', 'palette'].map(code => ({ code })),
    });
    expect(runAnimation(p, 'validate_asset', {
      width: 3, height: 2, frameCount: 3, maxColors: 2, palette: ['#f00', '#FF000080'], allowEmptyFrames: true,
    }).metadata).toMatchObject({ valid: true, issues: [], pixelsChecked: true, emptyFrames: [2] });
    expect(() => runAnimation(p, 'validate_asset', { palette: ['#xyz'] })).toThrow();
  });

  it('reports malformed layers before rendering and refuses invalid exports', () => {
    const p = project();
    p.addLayer(Layer.fromFrames('broken', [new Frame(1, 1)]));
    expect(runAnimation(p, 'validate_asset', {}).metadata).toMatchObject({
      valid: false, pixelsChecked: false,
      issues: [{ code: 'layer_frames', layerIndex: 1 }, { code: 'frame_size', layerIndex: 1, frameIndex: 0 }],
    });
    expect(() => runAnimation(p, 'export_atlas', {})).toThrow(/frames/);
    expect(runAnimation(new Piskel(1, 1, 0, { name: 'blank' }), 'validate_asset', {}).metadata)
      .toMatchObject({ valid: false, issues: [{ code: 'no_frames' }, { code: 'fps' }] });
  });

  it('deduplicates exact tiles row-major, including blank tiles and alpha distinctions', () => {
    const p = project(6, 4, 2);
    const frame = p.getFrame(0, 1)!;
    frame.setPixel(1, 1, 'red');
    frame.setPixel(5, 1, 'red');
    frame.setPixel(1, 3, '#ff000080');
    frame.setPixel(3, 3, 'red');
    const output = runAnimation(p, 'export_tilemap', {
      tileWidth: 2, tileHeight: 2, frameIndex: 1, padding: 1, columns: 2,
    });
    expect(output.metadata).toMatchObject({
      mapWidth: 3, mapHeight: 2, tileCount: 3, data: [0, 1, 0, 2, 0, 1],
      width: 8, height: 8, columns: 2, rows: 2, padding: 1,
    });
    const png = PNG.sync.read(output.png!);
    expect(pixel(png, 2, 2)).toEqual([255, 0, 0, 255]);
    expect(pixel(png, 6, 2)).toEqual([0, 0, 0, 0]);
    expect(pixel(png, 2, 6)).toEqual([255, 0, 0, 128]);
    expect(() => runAnimation(p, 'export_tilemap', { tileWidth: 4, tileHeight: 2 })).toThrow(/divide/);
  });
});
