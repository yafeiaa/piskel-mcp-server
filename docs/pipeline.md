# Programmable pipeline

The pipeline tools are meant for pictures that a script produces rather than a conversation. They follow four rules.

- Every tool requires `projectId`. Optional `layerIndex` and `frameIndex` default to `0`.
- Every tool that changes a project is a transaction. The server edits a private copy, validates it, writes it to disk and only then replaces the live project. A failure leaves the project and its file as they were.
- Arguments are strict. Unknown fields, wrong types and out-of-range values are rejected before anything is drawn.
- Indices are zero-based, layer `0` is the bottom layer, and `(0, 0)` is the top-left pixel with `y` increasing downwards.

A failed call returns a tool error whose text is `{"error": "..."}`. Tool results are a JSON text block, sometimes followed by an inline image.

## `execute_batch`

Applies 1–4096 ordered commands in one call.

```json
{"projectId": "demo", "commands": [
  {"op": "add_layer", "layerName": "Roof"},
  {"op": "draw_rectangle", "layerIndex": 1, "x0": 0, "y0": 0, "x1": 31, "y1": 7, "color": "#3b2f2f", "filled": true},
  {"op": "mirror_region", "layerIndex": 1, "x": 0, "y": 0, "width": 16, "height": 8, "axis": "vertical"}
]}
```

Pass `commandsFile` instead of `commands` to read the same array from a JSON file. `preview: true` appends the composited PNG to the result. `atomic: true` is accepted for readability and changes nothing; batches are always atomic.

If a command fails, none of them is applied and the error names the position: `commands[7] (draw_line): Point outside frame`. A batch also stops when its work exceeds a budget of about 64 million pixel operations, so split very large drawings into several batches.

| Group | Commands |
|---|---|
| Structure | `add_layer`, `add_frame`, `duplicate_frame`, `copy_region`, `set_fps` |
| Layer properties | `rename_layer`, `set_layer_opacity`, `set_layer_visibility`, `set_layer_blend_mode` |
| Drawing | `draw_pixel`, `draw_pixels`, `draw_line`, `draw_rectangle`, `draw_circle`, `fill_area`, `erase_pixel`, `clear_frame` |
| Whole-frame transforms | `flip_horizontal`, `flip_vertical` |
| Primitives | `draw_ascii`, `draw_pattern`, `stamp_sprite`, `mirror_region`, `draw_polygon`, `draw_bezier`, `draw_gradient`, `palette_quantize`, `dither`, `apply_mask` |

`layerIndex` and `frameIndex` inside a command choose its target. Commands only change the project: they do not read or write files, run code or call other tools. Shapes clip at the frame edge; `draw_pixel` and `fill_area` must land inside the frame. `draw_pixels` takes at most 262,144 points. Basic drawing commands take hex colours (`#RGB`, `#RRGGBB`, `#RRGGBBAA`); primitives also accept `rgb()`, `rgba()` and the core colour names. See [primitives.md](./primitives.md) for the primitive arguments.

Each primitive is also a standalone tool. A standalone call takes the same arguments without `op`, plus `projectId` and optional `layerIndex` and `frameIndex`.

## `import_scene`

Creates a layered project from a manifest, in one call.

```json
{
  "version": 1, "width": 960, "height": 540, "name": "Hall", "fps": 12,
  "layers": [
    {"name": "Sky", "file": "layers/0.png"},
    {"name": "Hall", "file": "layers/1.png", "opacity": 1, "blendMode": "normal"},
    {"name": "Lantern", "frames": ["lantern-0.png", "lantern-1.png"]}
  ],
  "commands": [{"op": "set_layer_visibility", "layerIndex": 2, "visible": false}]
}
```

Pass the manifest inline as `manifest`, or as the path of a JSON file in `manifestPath`. Relative file names resolve against the manifest's directory, or against the server's working directory for an inline manifest. A layer with one image repeats it across every frame; a layer with `frames` must supply one image per frame. Every PNG must have the canvas size. `frameCount` sets the animation length when all layers are static. Layers without an image start empty. `commands` run after the layers are assembled.

The whole scene is validated before the project is created. An existing project is only replaced with `overwrite: true`.

## `replace_layer`

Updates one layer frame from an exact-size PNG, given as `file` or `pngBase64`. Select the layer by unique `layer` name or by `layerIndex`, not both.

| `mode` | Effect |
|---|---|
| `replace` (default) | Clears the frame first, so no stale pixels remain |
| `overlay` | Keeps existing pixels wherever the new image is transparent |
| `blend` | Source-over compositing of the new image onto the existing pixels |

## Previews

Previews return an image to the client without writing a file.

- `preview_project` returns the visible composite of one frame. `showLayers` overrides which layers are visible, `scale` zooms by nearest neighbour (1–32), `maxWidth` (default 1024) downsamples large canvases, and `background` composites onto a colour.
- `preview_region` takes the same options plus `x`, `y`, `width` and `height` to zoom into a detail.
- `preview_animation` returns a looping GIF. `frameIndices` selects and orders frames, `durations` gives one delay per frame in milliseconds (rounded to 10 ms, at least 20 ms), `scale` zooms 1–16, and `repeat` is `0` for forever or `-1` for once. Each frame is limited to 256 colours with one-bit transparency.

## Snapshots

`save_snapshot` stores the whole project, including hidden layers and blend modes, under a name of 1–64 letters, digits, `_` or `-`. `list_snapshots` returns the names, and `restore_snapshot` replaces the project with the checkpoint. Snapshots live in the data directory and survive a restart. Saving over an existing name fails; choose a new one.

## Blend modes

`set_layer_blend_mode` and the manifest's `blendMode` accept `normal`, `multiply`, `screen` and `overlay`. The mode is used for previews and exports and is stored with the project. Piskel and Aseprite files only carry normal layers, so interchange tools reject other modes.

## Interchange and game exports

- `export_piskel` and `import_piskel` read and write Piskel editor v2 files. `export_aseprite` and `import_aseprite` handle RGBA Aseprite files. See [interchange.md](./interchange.md).
- `export_atlas`, `export_tilemap`, `preview_onion_skin`, `diff_frames` and `validate_asset` are described in [animation.md](./animation.md).

Exports take `outputPath` and refuse to overwrite an existing file unless `overwrite: true`. Imports take `filePath` and refuse to replace an existing project unless `overwrite: true`.

## SDK

`dist/sdk/index.js` is a small Node client for scripts that generate pixel art. `Canvas` is an RGBA buffer, `Scene` assembles a manifest from canvases or PNG paths, and `PixelArtClient` starts the server and calls the tools with typed results.

```js
import { Canvas, PixelArtClient, Scene } from './dist/sdk/index.js';

const client = await PixelArtClient.spawn();
const scene = new Scene(64, 64, { fps: 8 })
  .layer('Sky', new Canvas(64, 64).fill('#1b1f4b'))
  .layer('Sun', [0, 1, 2].map(frame => new Canvas(64, 64).rect(10 + frame * 10, 20, 20 + frame * 10, 30, '#ffe08a')));
await client.scene('sunset', scene);
await client.exportAtlas('sunset', 'output/sunset.png', { columns: 3 });
await client.close();
```

Run `node docs/examples/sdk-scene.mjs` after building for a complete example.

## Limits and transports

- Canvas sides are 1–4096 pixels. A project has 1–256 layers, 1–1024 frames and at most 16,777,216 pixels in total (`width × height × layers × frames`).
- File-backed tools are registered on stdio only. Over HTTP they are not listed, and `commandsFile`, `manifestPath`, `file` and `filePath` are rejected; send inline data instead. Files are read up to 128 MiB.
