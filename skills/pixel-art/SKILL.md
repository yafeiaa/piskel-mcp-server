---
name: pixel-art
description: Draw, edit, animate and export pixel art through the Piskel MCP server. Use when asked to create sprites, icons, scenes, tilemaps or animations with code, to turn a script into layered pixel art, or to hand a pixel project to Piskel or Aseprite.
---

# Pixel art with Piskel MCP

## Pick the mode

- **Interactive**: a few calls for small edits, using `draw_pixel`, `draw_rectangle`, `fill_area`, `add_layer`, `export_png`.
- **Programmatic**: anything with repetition, symmetry, gradients or animation, and anything larger than a couple of hundred pixels. Write code that emits a command batch or a scene manifest, then send it in one `execute_batch` or `import_scene` call. Never list thousands of pixel coordinates in the conversation.

## Project model

- The canvas is `width × height`. `(0, 0)` is the top-left pixel and `y` grows downwards.
- Layers are ordered bottom to top; layer `0` is the bottom layer.
- Frames are zero-based, and every layer has the same number of frames.
- `layerIndex` and `frameIndex` default to `0`. Pass them explicitly once the project has more than one layer or frame.
- Drawing replaces the pixel; it does not blend, unless the command says so.

## Working loop

1. Plan the canvas size, the named layers from back to front, and a palette of 16–32 colours.
2. Create the project with `import_scene`; layers may start empty.
3. Draw one layer per `execute_batch`.
4. Look after each layer: `preview_project` for the whole canvas, `preview_region` with `scale` 4–8 for detail. Compare with the plan, fix the generator, run it again.
5. `save_snapshot` before a risky change, `restore_snapshot` to go back.
6. Deliver: `preview_project` or `preview_animation` inline, `export_png` for a still, `export_atlas` for a game, `export_piskel` for a person to edit.

## Rules that avoid the common failures

- Look before reporting. A drawing is not finished until a preview shows what was intended. Coordinates written from memory are wrong often enough to check every time.
- One batch per layer, a few hundred commands at most. If a batch fails, nothing is applied and the error names the command, for example `commands[7] (draw_line): ...`. Fix that command instead of retrying.
- Mirror with `mirror_region` after drawing half. `flip_horizontal` flips the whole frame, including the half that was already drawn.
- When regenerating a layer, use `replace_layer` (default mode `replace`) or `clear_frame` first. Redrawing over an old layer leaves ghost pixels wherever the new shape is smaller.
- `fill_area` needs a closed outline. One gap floods the whole canvas.
- Keep layer names unique: `replace_layer` addresses layers by name.
- Files are on the server's machine. Use absolute paths for `outputPath`, `file` and `manifestPath`.
- Over HTTP there are no file tools. Send `manifest`, `commands` and `pngBase64` inline.

## Generating with a script

Keep the generator in a file, so that a correction is a re-run and not a redraw.

- **Layers as PNGs**, in any language with an image library: write one canvas-sized PNG per layer and a `scene.json`, then call `import_scene` with `manifestPath`. A static layer lists one file; an animated layer lists one file per frame.
- **Commands as JSON**: emit an array of `{ "op": ... }` objects and call `execute_batch` with `commands` or `commandsFile`.
- **Node SDK**: `import { Canvas, Scene, PixelArtClient } from '<repo>/dist/sdk/index.js'`. `Canvas` is an RGBA buffer, `Scene` builds a manifest from canvases or paths, and `PixelArtClient` starts the server and returns typed results and image buffers.

## Animation

- Put whatever moves on its own layer. `duplicate_frame` copies the base frame; then redraw only the moving layer in each frame.
- Check with `preview_animation`. Use `preview_onion_skin` to see neighbouring frames and `diff_frames` to confirm that only the intended pixels changed.
- For a game, `export_atlas` writes the sheet and a JSON sidecar with rectangles, pivot, durations and tags. `export_tilemap` deduplicates tiles. `validate_asset` checks size, frame count, empty frames and colour limits.

## Handing off

- `export_piskel` writes a layered Piskel editor file and `export_aseprite` writes an RGBA Aseprite file. Both require normal blend mode on every layer.
- Say which outputs were checked in a preview and which were not.

## Reference

`reference.md` beside this file lists the pipeline tools, the batch commands, the manifest fields and the limits. The repository's `docs/` folder covers primitives, animation exports and interchange in depth.
