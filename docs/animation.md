# Animation and tile exports

`src/export/animation.ts` exports `animationSchemas` (strict Zod objects by tool name) and `runAnimation(project, op, args)`. The latter parses its arguments, reads a `Piskel` without editing it, and returns `{ metadata, png? }`. `png` is an encoded PNG `Buffer`; `metadata` is JSON-ready. The caller handles project lookup, file paths, and writing bytes or JSON. The examples below show the inner arguments only, without server-level `projectId` or `outputPath`.

All indices start at zero. Coordinates are measured from the upper left, with Y increasing downwards. Every operation uses the visible composite, including layer opacity. RGB values of fully transparent pixels are ignored. Each source canvas and each output PNG (including padding, unused cells and preview zoom) must fit within 16,000,000 pixels.

## `export_atlas` — PNG sprite sheet and playback data

For a three-frame animation:

```json
{
  "columns": 2,
  "padding": 1,
  "durations": [100, 70, 130],
  "pivot": { "x": 0.5, "y": 1 },
  "tags": [{ "name": "bounce", "from": 0, "to": 2, "direction": "pingpong" }]
}
```

- `columns` defaults to `ceil(sqrt(frame count))`. Frames are placed left-to-right, then top-to-bottom. `padding` defaults to 0; it is a transparent border **on every side of every cell**, so adjacent images have a gap of twice the padding. No trimming, rotation, scaling or edge extrusion is applied.
- `durations` must supply one positive integer in milliseconds per frame. Omit it for the nearest whole millisecond to `1000 / project FPS` (minimum 1). Explicit durations override playback timing, not the stored project FPS.
- `pivot` is a shared normalized point in the unpadded frame, default `{ "x": 0.5, "y": 0.5 }`. `(0,0)` is the upper-left corner; `(1,1)` is the lower-right corner.
- `tags` defaults to `[]`. Names must be unique. Both endpoints are inclusive and `from <= to`; `direction` is `forward` (default), `reverse` or `pingpong`. Tags are metadata, not extra frames.

The sidecar contains PNG `width`, `height`, `columns`, `rows`, `padding`, project `fps`, resolved `durations`, `pivot`, `tags`, and `frames`. Each frame has `{ index, x, y, w, h, durationMs }`. Copy the rectangle starting at `(x,y)` with size `w × h` directly from the PNG. To draw at an anchor, subtract `(pivot.x * w, pivot.y * h)` from its destination position.

## `preview_onion_skin` — PNG motion preview

```json
{ "frameIndex": 1, "previousOpacity": 0.4, "nextOpacity": 0.2, "scale": 4 }
```

Draws the preceding frame, then the following frame, then the current frame with normal alpha compositing. Neighbors keep their own colors; missing neighbors are skipped, not wrapped. Both opacity multipliers default to `0.3` and range from 0 (disabled) to 1. `frameIndex` defaults to 0. `scale` is positive integer nearest-neighbor zoom, default 1. Metadata includes the resolved options and output `width` and `height`.

## `diff_frames` — metadata only

```json
{ "frameIndexA": 0, "frameIndexB": 1 }
```

From A to B, `addedPixels` become visible, `removedPixels` become transparent, and `modifiedPixels` remain visible but change color or alpha. Their sum is `changedPixels`; `changedRatio` is that sum divided by `totalPixels`. `bounds` is the smallest enclosing `{ x, y, w, h }`, or `null` for identical frames.

## `validate_asset` — metadata only

```json
{
  "width": 16, "height": 16, "frameCount": 3,
  "maxColors": 3, "palette": ["#fff", "#306090", "#30609080"],
  "allowEmptyFrames": false
}
```

All arguments are optional. Check `valid` and `issues` (`code`, `message`, and layer/frame indices where applicable). `width`, `height` and `frameCount` in the result are actual values. Even with `{}`, validation checks canvas size, positive finite FPS, at least one frame, consistent layer lengths, frame dimensions and pixel buffer lengths. Structural errors set `pixelsChecked: false` and skip pixel checks; other tools reject these projects.

With `pixelsChecked: true`, `colorCount` counts distinct visible RGBA colors across all frames. The optional palette accepts `#RGB`, `#RRGGBB` and `#RRGGBBAA`; alpha must match exactly. `unexpectedColors` samples up to 16 out-of-palette colors as `#RRGGBBAA`. `emptyFrames` lists fully transparent frame indices, which fail validation unless `allowEmptyFrames` is true. Invalid argument shapes throw rather than returning asset issues.

## `export_tilemap` — deduplicated tileset PNG and map

```json
{ "tileWidth": 8, "tileHeight": 8, "frameIndex": 0, "columns": 4, "padding": 1 }
```

`tileWidth` and `tileHeight` are required positive integers and must divide the canvas exactly. The map uses one frame (`frameIndex` defaults to 0), at most 1,048,576 cells. Matching is exact RGBA equality, without flipped or rotated matches. The first occurrence of each tile gets the next zero-based ID in row-major order. A transparent tile is an ordinary tile, not a reserved empty ID.

Metadata includes `mapWidth` and `mapHeight` in cells, `data` (flat row-major IDs), `frameIndex`, `tileWidth`, `tileHeight`, and unique `tileCount`. PNG `width`, `height`, `columns`, `rows` and `padding` describe the **tileset**, not the map. Layout defaults match the atlas, using the unique tile count. To reconstruct map cell `(col,row)`:

```js
const id = data[row * mapWidth + col];
const x = (id % columns) * (tileWidth + 2 * padding) + padding;
const y = Math.floor(id / columns) * (tileHeight + 2 * padding) + padding;
// Copy tileWidth × tileHeight pixels from (x,y) to (col * tileWidth, row * tileHeight).
```
