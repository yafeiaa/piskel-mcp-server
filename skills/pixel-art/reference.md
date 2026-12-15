# Piskel MCP pipeline reference

Every tool takes `projectId`. Tools that draw also take `layerIndex` and `frameIndex`, both defaulting to `0`. Unknown arguments are rejected. A failure returns a tool error containing `{"error": "..."}` and changes nothing.

## Pipeline tools

| Tool | Purpose | Main arguments |
|---|---|---|
| `import_scene` | Create a layered project in one call | `manifest` or `manifestPath`, `overwrite`, `preview` |
| `execute_batch` | Apply ordered drawing commands atomically | `commands` or `commandsFile`, `preview` |
| `replace_layer` | Replace one layer frame from a PNG | `file` or `pngBase64`, `layer` or `layerIndex`, `frameIndex`, `mode` |
| `preview_project` | Inline PNG of the visible composite | `frameIndex`, `showLayers`, `scale`, `maxWidth`, `background` |
| `preview_region` | Inline zoomed PNG of a rectangle | `x`, `y`, `width`, `height`, plus the `preview_project` options |
| `preview_animation` | Inline looping GIF | `frameIndices`, `durations`, `scale`, `repeat` |
| `save_snapshot` | Store a named checkpoint | `snapshot` |
| `restore_snapshot` | Replace the project with a checkpoint | `snapshot` |
| `list_snapshots` | List checkpoint names | none |
| `export_piskel` / `import_piskel` | Piskel editor v2 file | `outputPath` / `filePath`, `overwrite` |
| `export_aseprite` / `import_aseprite` | RGBA Aseprite file | `outputPath` / `filePath`, `overwrite` |
| `export_atlas` | Sprite sheet PNG and JSON sidecar | `outputPath`, `overwrite`, `columns`, `padding`, `durations`, `pivot`, `tags` |
| `export_tilemap` | Deduplicated tile sheet PNG and JSON map | `outputPath`, `overwrite`, `tileWidth`, `tileHeight`, `frameIndex` |
| `preview_onion_skin` | Inline PNG with neighbouring frames | `frameIndex`, `previousOpacity`, `nextOpacity`, `scale` |
| `diff_frames` | Changed pixels between two frames | `frameIndexA`, `frameIndexB` |
| `validate_asset` | Check size, frames, empties, colours | `width`, `height`, `frameCount`, `maxColors`, `palette`, `allowEmptyFrames` |
| `set_layer_blend_mode` | `normal`, `multiply`, `screen`, `overlay` | `mode` |
| `draw_ascii` | Paint a character grid once | `x`, `y`, `rows`, `palette`, `transparent` |
| `draw_pattern` | Tile a character grid in a rectangle | `x`, `y`, `width`, `height`, `rows`, `palette`, `transparent` |
| `stamp_sprite` | Stamp a character grid at several points | `rows`, `palette`, `positions`, `scale` |
| `mirror_region` | Reflect a rectangle | `x`, `y`, `width`, `height`, `axis`, `pivotX`, `pivotY`, `preserveSource` |
| `draw_polygon` | Outline or fill a polygon | `points`, `color`, `filled` |
| `draw_bezier` | Quadratic or cubic curve | `points`, `color`, `steps` |
| `draw_gradient` | Two-colour gradient | `x`, `y`, `width`, `height`, `startColor`, `endColor`, `direction` |
| `palette_quantize` | Snap a region to a palette | `x`, `y`, `width`, `height`, `palette` |
| `dither` | Ordered dithering to a palette | same as `palette_quantize`, plus `strength` |
| `apply_mask` | Keep or clear pixels by a mask grid | `x`, `y`, `rows`, `invert` |

The ten primitives are also batch commands. In a batch, add `"op": "<tool name>"` to the same arguments. See `docs/primitives.md` for details.

## Batch commands

`execute_batch` takes 1–4096 commands. Each is an object with `op`, optional `layerIndex` and `frameIndex`, and the arguments below.

| `op` | Arguments |
|---|---|
| `add_layer` | `layerName` |
| `add_frame`, `duplicate_frame` | none |
| `copy_region` | `srcLayerIndex`, `srcFrameIndex`, `srcX`, `srcY`, `srcWidth`, `srcHeight`, `dstLayerIndex`, `dstFrameIndex`, `dstX`, `dstY` |
| `set_fps` | `fps` |
| `rename_layer` | `name` |
| `set_layer_opacity` | `opacity` (0–1) |
| `set_layer_visibility` | `visible` |
| `set_layer_blend_mode` | `mode` |
| `draw_pixel`, `fill_area` | `x`, `y`, `color` |
| `erase_pixel` | `x`, `y`, `penSize` |
| `draw_pixels` | `pixels` (array of `x`, `y`, optional `color`), optional `color` |
| `draw_line` | `x0`, `y0`, `x1`, `y1`, `color`, `penSize` |
| `draw_rectangle`, `draw_circle` | `x0`, `y0`, `x1`, `y1`, `color`, `penSize`, `filled` |
| `draw_circle` (centre form) | `centerX`, `centerY`, `radiusX`, `radiusY`, `color`, `penSize`, `filled` |
| `clear_frame`, `flip_horizontal`, `flip_vertical` | none |

Basic drawing commands take hex colours: `#RGB`, `#RRGGBB` or `#RRGGBBAA`. Primitives also accept `rgb()`, `rgba()` and the core colour names. Lines and shapes clip at the frame edge; `draw_pixel` and `fill_area` must land inside the frame.

## Scene manifest

```json
{
  "version": 1,
  "width": 960,
  "height": 540,
  "name": "Hall",
  "fps": 12,
  "frameCount": 6,
  "layers": [
    {"name": "Sky", "file": "layers/sky.png"},
    {"name": "Lantern", "frames": ["lantern-0.png", "lantern-1.png"], "opacity": 1, "blendMode": "normal", "visible": true}
  ],
  "commands": [{"op": "set_layer_visibility", "layerIndex": 1, "visible": false}]
}
```

- Each layer needs a unique `name` and either `file`, `pngBase64`, `frames`, or nothing for an empty layer.
- `frames` holds file names or `{"file": ...}` / `{"pngBase64": ...}` objects, one per frame.
- Every image must have the canvas size.
- Relative paths resolve against the directory of `manifestPath`, or the server's working directory for an inline manifest.
- `frameCount` is only needed when every layer is static and the animation should be longer than one frame.

## Limits

- Canvas sides: 1–4096 pixels. Layers: 1–256. Frames: 1–1024. Total pixels (`width × height × layers × frames`): 16,777,216.
- Commands per batch: 4096. Points per `draw_pixels`: 262,144. Batch work: about 64 million pixel operations.
- Primitive regions: 1024 × 1024.
- Snapshot names: 1–64 letters, digits, `_` or `-`.
- Previews are downsampled to `maxWidth` (default 1024). GIF previews have at most 256 colours per frame and one-bit transparency.
- File-backed tools (`import_piskel`, `export_piskel`, `import_aseprite`, `export_aseprite`, `export_atlas`, `export_tilemap`) exist on stdio only. Over HTTP, file inputs are rejected.

## Legacy tools

The original tools remain available: `create_project`, `list_projects`, `get_project_info`, `delete_project`, `add_layer`, `remove_layer`, `add_frame`, `remove_frame`, `duplicate_frame`, `draw_pixel`, `draw_pixels`, `draw_line`, `draw_rectangle`, `draw_circle`, `fill_area`, `erase_pixel`, `clear_frame`, `get_pixel`, `get_frame_data`, `flip_horizontal`, `flip_vertical`, `rotate`, `shift_frame`, `move_frame`, `swap_frames`, `copy_region`, `resize_canvas`, `merge_layers`, `import_png`, `export_png`, `export_gif`, `export_sprite_sheet`, and the palette and colour tools. They apply one operation per call and save after a short delay.
