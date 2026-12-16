# Piskel MCP Server

[![CI](https://github.com/yafeiaa/piskel-mcp-server/actions/workflows/ci.yml/badge.svg)](https://github.com/yafeiaa/piskel-mcp-server/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue)](../LICENSE)

[简体中文](../README.md) · [Website](https://yafeiaa.github.io/piskel-mcp-server/) · [Game Asset Pack](#production-game-asset-pack-twilight-snow-palace) · [Quick Start](#quick-start) · [Programmable Pipeline](#programmable-pipeline) · [MCP Tools](#mcp-tools)

**Let AI build production-grade pixel art with code—from palette-locked, engine-ready 2D game asset packs to 14-layer editable cities—with zero text-to-image diffusion models.**

![Winter in Luoyang at sunset](./examples/luoyang.png)

*Winter in Luoyang at Sunset* · 960 × 540 · 14 Layers · [Full Image](./examples/luoyang.png) · [Download `.piskel` Project](./examples/luoyang.piskel)

Every pixel is computed deterministically and assembled into editable layers via the Model Context Protocol. Hide the foreground pine & lantern layer in Piskel and the palace gates, pedestrians, and snow remain intact underneath.

## Production Game Asset Pack: Twilight Snow Palace

![Twilight Snow Palace live 16:9 gameplay animation](./examples/twilight-palace/gameplay.gif)

**Twilight Snow Palace (暮雪金殿)** proves Piskel MCP Server as a deterministic production asset pipeline. All 12 assets share a strictly locked **64-color hue-shifted palette**, pass `validate_asset` with **0 unexpected colors**, and export tagged engine atlases, deduplicated tilemaps, automated biome recolors, and `.piskel` / `.aseprite` handoff files.

<p>
  <img src="./examples/twilight-palace/gameplay.png" width="49%" alt="Golden-Hour Sunset Gameplay Scene">
  <img src="./examples/twilight-palace/moonlit-night.png" width="49%" alt="Automated Moonlit Silver Night Variant via generate_variants">
</p>

Above: the same scene automatically transformed from Golden-Hour Sunset to **Moonlit Silver Night** via a single `generate_variants` call (**30,404 pixels swapped, 0 unmatched colors**). Below: the complete 64-color Studio Asset Bible:

![Twilight Snow Palace 64-Color Studio Asset Bible](./examples/twilight-palace/asset-bible.png)

Reproduce the entire pack locally after building—no AI client or API key required:

```bash
node docs/examples/twilight-palace/render.mjs
```

- **Included assets**: `64×64 × 12f` Heroine (`idle`/`run`/`slash`), `80×80 × 12f` Armored Bronze Sentinel (`idle`/`march`/`cleave`), `32×32` modular snow-marble & crimson-brick level (`export_tilemap` auto-deduplicated to 10 unique tiles), 3 × 6f animated props (palace lantern, brazier, treasure chest), grand glazed-roof hall, snow-laden pine, and ornate lacquer HUD.
- **Links**: [Pack README](./examples/twilight-palace/README.md) · [1080p Preview Video](./examples/twilight-palace/preview.mp4) · [QA Report JSON](./examples/twilight-palace/qa-report.json) · [Heroine Atlas](./examples/twilight-palace/heroine-atlas.png) · [Sentinel Atlas](./examples/twilight-palace/sentinel-atlas.png) · [Tilemap Atlas](./examples/twilight-palace/palace-tilemap.png)

## More High-Craft Showcases

![Temple of Heaven at Dawn](./examples/tiantan.png)

*Temple of Heaven at Dawn* · 768 × 432 · 13 Layers · Axial triple-eave circular roofs and wet-stone morning reflections.

![Midnight express crossing a moonlit lake](./examples/loops/train.gif)

<p>
  <img src="./examples/loops/fox.gif" alt="Running fox">
  <img src="./examples/loops/potion.gif" alt="Bubbling potion">
  <img src="./examples/loops/portal.gif" alt="Spinning portal">
  <img src="./examples/loops/coin.gif" alt="Rotating coin">
</p>

Run `node docs/examples/loops/render.mjs` to generate the 48-frame 3-layer *Midnight Express* and all four animated game sprites with frame-order-preserving mirroring. See [loops/README.md](./examples/loops/README.md).

<p>
  <img src="./examples/rabbit-lantern.gif" width="156" alt="Animated rabbit lantern">
  <img src="./examples/rabbit-jade.png" width="156" alt="Jade variant">
  <img src="./examples/rabbit-iris.png" width="156" alt="Iris variant">
</p>

Run `node docs/examples/rabbit-lantern.mjs` to render an 8-frame swaying lantern GIF, transparent sprite sheet, and three colorway variants via `generate_variants`.

## Quick Start

### 1. Install & Build

```bash
git clone https://github.com/yafeiaa/piskel-mcp-server.git
cd piskel-mcp-server
npm install
npm run build
```

### 2. Connect to Your AI Agent

Add the stdio server config to your MCP-compatible client (using the absolute path to `dist/index.js`):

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

### 3. Prompt with Layered Production Workflows

> Build a 160×90 snowy lantern street in Piskel MCP with four named layers (mountains, shops, lantern glow, snowfall). Lock it to a 32-color palette, verify with `validate_asset`, and export a 4× PNG preview.

> Keep the background layers untouched. Animate the snowfall across 8 seamless frames, export a preview GIF, and pack a tagged sprite atlas with JSON metadata.

## Programmable Pipeline

Conversational tools suit targeted tweaks. Larger scenes and full game asset packs are driven by scripts that submit layered work atomically:

- **`execute_batch`**: Applies up to 4,096 ordered drawing commands atomically with exact failure indices.
- **`import_scene`**: Creates a multi-layer, multi-frame project from a single JSON manifest.
- **`validate_asset` & `diff_frames`**: Enforces exact dimensions, frame counts, and explicit palette compliance (`unexpectedColors = 0`).
- **`preview_project` / `preview_region` / `preview_animation`**: Returns inline PNG or GIF previews without writing temporary files.
- **Engine & Editor Exports**: `export_atlas` (JSON sidecar with tags/durations/pivots), `export_tilemap` (automatic tile deduplication), `generate_variants` (deterministic recoloring), and lossless `.piskel` / `.aseprite` interchange.

Node scripts can import `Canvas`, `Scene`, and `PixelArtClient` from `dist/sdk/index.js`. The agent workflow skill lives in [skills/pixel-art/SKILL.md](../skills/pixel-art/SKILL.md). See [pipeline.md](./pipeline.md), [primitives.md](./primitives.md), [animation.md](./animation.md), and [interchange.md](./interchange.md).

## MCP Tools

- **Programmable Pipeline & QA**: `import_scene`, `execute_batch`, `replace_layer`, `preview_project`, `preview_region`, `preview_animation`, `save_snapshot`, `restore_snapshot`, `list_snapshots`, `validate_asset`, `diff_frames`, `preview_onion_skin`
- **Drawing Primitives**: `draw_pixel`, `draw_pixels`, `draw_line`, `draw_rectangle`, `draw_circle`, `fill_area`, `draw_ascii`, `stamp_sprite`, `draw_pattern`, `mirror_region`, `draw_polygon`, `draw_bezier`, `draw_gradient`, `palette_quantize`, `dither`, `apply_mask`, `erase_pixel`, `clear_frame`
- **Project, Layers & Frames**: `create_project`, `list_projects`, `get_project_info`, `delete_project`, `import_png`, `resize_canvas`, `add_layer`, `remove_layer`, `rename_layer`, `merge_layers`, `set_layer_opacity`, `set_layer_visibility`, `set_layer_blend_mode`, `add_frame`, `duplicate_frame`, `remove_frame`, `move_frame`, `swap_frames`, `set_fps`
- **Color, Palette & Transform**: `create_palette`, `get_palette`, `list_palettes`, `add_palette_color`, `remove_palette_color`, `get_used_colors`, `replace_color`, `swap_colors`, `hue_shift_recolor`, `generate_variants`, `flip_horizontal`, `flip_vertical`, `rotate`, `shift_frame`, `copy_region`
- **Engine & Interchange Export**: `export_png`, `export_gif`, `export_sprite_sheet`, `export_atlas`, `export_tilemap`, `export_piskel`, `import_piskel`, `export_aseprite`, `import_aseprite`

## Contributing & License

See [CONTRIBUTING_en.md](./CONTRIBUTING_en.md). Based on [Piskel](https://github.com/piskelapp/piskel) by Julian Descottes. Licensed under [Apache-2.0](../LICENSE).
