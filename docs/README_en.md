# Piskel MCP Server

[![CI](https://github.com/yafeiaa/piskel-mcp-server/actions/workflows/ci.yml/badge.svg)](https://github.com/yafeiaa/piskel-mcp-server/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue)](../LICENSE)

MCP Server for Piskel pixel art editor. Enables AI assistants to create and manipulate pixel art through the Model Context Protocol.

![Winter in Luoyang at sunset](./examples/luoyang.png)

A coding model designed the scene, computed the pixels in Python, and sent them to the server in batches using `draw_pixels`. No text-to-image model was used. As models get better at planning a composition, writing reusable drawing routines and revising a preview, the same MCP tools can produce increasingly detailed assets.

[Open the 14-layer Piskel project](./examples/luoyang.piskel) · [See the drawing stages](../README.md#一座城是怎么画出来的)

<img src="./examples/rabbit-lantern.gif" width="144" alt="Animated rabbit lantern"> <img src="./examples/rabbit-jade.png" width="144" alt="Jade variant"> <img src="./examples/rabbit-iris.png" width="144" alt="Iris variant">

After building, run `node docs/examples/rabbit-lantern.mjs` from the repository root. The [example](./examples/rabbit-lantern.mjs) starts the local MCP server and writes an eight-frame GIF, transparent sprite sheets and three colorways to `output/rabbit-lantern/`. No API key required.

## Features

- Create and manage pixel art projects
- Draw pixels, lines, rectangles, circles
- Flood fill tool
- Layer management
- Export to PNG, GIF, and sprite sheets
- Animation frame support

## Examples

![Midnight express crossing a moonlit lake](./examples/loops/train.gif)

<p>
  <img src="./examples/loops/fox.gif" alt="Running fox">
  <img src="./examples/loops/potion.gif" alt="Bubbling potion">
  <img src="./examples/loops/portal.gif" alt="Spinning portal">
  <img src="./examples/loops/coin.gif" alt="Rotating coin">
</p>

After building, run `node docs/examples/loops/render.mjs` for all five loops, or append names such as `train fox` to select a subset. The [renderer](./examples/loops/render.mjs) duplicates the scenery before animating the train between two static layers. For the fox it mirrors each frame **before** packing the left-facing sheet, keeping the frame order intact.

[Sprite sheets and frame sizes](./examples/loops/README.md) · [Scene code](./examples/loops/train.mjs) · [Sprite code](./examples/loops/sprites.mjs)

Gallery of pixel art created with Piskel MCP Server:

| Sprite | Animated GIF | Sprite Sheet |
|--------|-------------|-------------|
| ![Heart Icon](./examples/heart_icon.gif) | ![Heart Animation](./examples/heart_icon_spritesheet.png) | - |
| ![Sword Item](./examples/sword_item.png) | ![Sword Animation](./examples/sword_item.gif) | - |
| ![Treasure Chest](./examples/treasure_chest.gif) | ![Treasure Sheet](./examples/treasure_chest_sheet.png) | - |
| ![Pixel Tree](./examples/pixel_tree.png) | - | - |
| ![Bird Fly](./examples/bird_fly.gif) | - | - |
| ![Explosion](./examples/explosion_effect.gif) | ![Explosion Sheet](./examples/explosion_effect_sheet.png) | - |

## Installation

```bash
git clone https://github.com/yafeiaa/piskel-mcp-server.git
cd piskel-mcp-server
npm install
npm run build
```

## Quick Start

### 1. Build

```bash
npm run build
```

### 2. Connect to Agent

The server uses stdio transport. Add the following configuration to your Agent settings:

```json
{
  "mcpServers": {
    "piskel": {
      "command": "node",
      "args": ["/path/to/piskel-mcp-server/dist/index.js"]
    }
  }
}
```

Replace `/path/to/piskel-mcp-server/` with your actual clone path.

### 3. Start Creating!

Once connected, you can create pixel art using natural language:

```
"Create a 32x32 sprite of a red heart"
"Draw a blue circle in the center"
"Fill the left half with green"
"Export as animated GIF"
```

## Programmable Pipeline

Conversational tools suit small edits. Larger pictures are better produced by a script that sends everything in one call. Each call is atomic: if it fails, the project is left as it was.

- `execute_batch` applies up to 4096 ordered drawing commands. If command 7 fails, none is applied and the error names it: `commands[7] (draw_line): ...`.
- `import_scene` creates a layered project from one JSON manifest of canvas size, layer PNGs and per-frame images.
- `preview_project`, `preview_region` and `preview_animation` return a PNG or GIF inline without writing files.
- `save_snapshot`, `restore_snapshot` and `list_snapshots` keep named checkpoints of the whole project.
- `export_piskel`, `import_piskel`, `export_aseprite` and `import_aseprite` exchange layered files with the Piskel editor and Aseprite. `export_atlas` and `export_tilemap` write game-ready sheets with JSON sidecars.

Node scripts can use `Canvas`, `Scene` and `PixelArtClient` from `dist/sdk/index.js` to compute pixels, assemble layers and call the server. After building, run `node docs/examples/sdk-scene.mjs` to generate a six-frame sunset animation, its atlas and a Piskel project in `output/sdk-scene/`.

The agent workflow is in [skills/pixel-art/SKILL.md](../skills/pixel-art/SKILL.md); copy that folder into `.claude/skills/` or `~/.claude/skills/` to use it. See [pipeline.md](./pipeline.md), [primitives.md](./primitives.md), [animation.md](./animation.md) and [interchange.md](./interchange.md) for the details.

## MCP Tools

### Programmable Pipeline
- `import_scene` - Create a layered project from a manifest
- `execute_batch` - Apply ordered drawing commands atomically
- `replace_layer` - Replace one layer frame from a PNG
- `preview_project`, `preview_region`, `preview_animation` - Inline previews
- `save_snapshot`, `restore_snapshot`, `list_snapshots` - Named checkpoints
- `draw_ascii`, `stamp_sprite`, `draw_pattern`, `mirror_region`, `draw_polygon`, `draw_bezier`, `draw_gradient`, `palette_quantize`, `dither`, `apply_mask` - Drawing primitives
- `export_piskel`, `import_piskel`, `export_aseprite`, `import_aseprite` - Layered file interchange
- `export_atlas`, `export_tilemap`, `preview_onion_skin`, `diff_frames`, `validate_asset` - Game exports and checks

### Project Management
- `create_project` - Create a new pixel art project
- `list_projects` - List all projects
- `get_project_info` - Get project details
- `delete_project` - Delete a project

### Layer Management
- `add_layer` - Add a new layer
- `remove_layer` - Remove a layer

### Frame Management
- `add_frame` - Add a new frame
- `remove_frame` - Remove a frame
- `duplicate_frame` - Duplicate a frame

### Drawing Tools
- `draw_pixel` - Draw a single pixel
- `draw_pixels` - Draw multiple pixels
- `draw_line` - Draw a line
- `draw_rectangle` - Draw a rectangle
- `draw_circle` - Draw a circle
- `fill_area` - Flood fill
- `erase_pixel` - Erase pixels
- `clear_frame` - Clear a frame

### Data Reading
- `get_pixel` - Get pixel color
- `get_frame_data` - Get frame pixel data

### Export
- `export_png` - Export as PNG
- `export_gif` - Export as GIF
- `export_sprite_sheet` - Export as sprite sheet

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING_en.md) for development setup and pull request guidelines.

## License

Apache-2.0

## Acknowledgments

Based on [Piskel](https://github.com/piskelapp/piskel) by Julian Descottes.
