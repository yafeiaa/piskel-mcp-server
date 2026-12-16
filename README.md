# Piskel MCP Server

[![CI](https://github.com/yafeiaa/piskel-mcp-server/actions/workflows/ci.yml/badge.svg)](https://github.com/yafeiaa/piskel-mcp-server/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue)](LICENSE)

[English](./docs/README_en.md) · [在线官网](https://yafeiaa.github.io/piskel-mcp-server/) · [生产级素材包](#生产级游戏素材包暮雪金殿) · [快速开始](#快速开始) · [可编程绘制](#可编程绘制) · [动画与换色示例](#动画与换色示例) · [工具索引](#工具索引)

**让 AI 用代码稳定产出生产级像素美术。从风格锁定、带标签切图的游戏素材包，到 14 层可编辑的洛阳雪景，都不需要文生图模型。**

![神都洛阳·雪霁万家灯。落日下的应天门、洛水灯船与雪桥上的行旅](./docs/examples/luoyang.png)

《神都洛阳 · 雪霁万家灯》 · 960 × 540 · 14 层 · [查看原图](./docs/examples/luoyang.png) · [下载分层工程](./docs/examples/luoyang.piskel)

想看松枝背后的晚霞？下载工程，在 [Piskel](https://www.piskelapp.com/) 里打开，隐藏「松枝 · 岁灯」这一层。城楼、行人、雪花都不需要重画。

Piskel MCP Server 通过 Model Context Protocol 把画笔、图层、动画帧、色板校验和引擎导出交给 AI 助手。**模型负责想清楚构图与规则，服务负责把每一步变成确定、可校验、可编辑的像素资产。**

## 生产级游戏素材包：暮雪金殿

![暮雪金殿实机演示动画](./docs/examples/twilight-palace/gameplay.gif)

**《暮雪金殿 · Twilight Snow Palace》** 是一套完整跑通 `piskel-mcp-server` 工业化管线的 2D 横版游戏素材包：全部 12 项资产锁定同一套 **64 色色相偏移主色板**，通过 `validate_asset` 严格门禁验收（**12/12 PASS · 越界色数 `unexpected = 0`**），并直接导出引擎图集、去重瓦片地图、夜间换皮和 `.piskel` / `.aseprite` 工程文件。

<p>
  <img src="./docs/examples/twilight-palace/gameplay.png" width="49%" alt="夕阳暮雪实机画面（1440×810）">
  <img src="./docs/examples/twilight-palace/moonlit-night.png" width="49%" alt="MCP generate_variants 一键换皮：寒月银雪夜">
</p>

上面左右两侧为同一套资产在 `generate_variants` 下的无损生态换皮对比（自动替换 **30,404 像素**，零未匹配色、零手动重绘）。下方为完整的 64 色资产规范海报：

![暮雪金殿 64 色资产规范海报](./docs/examples/twilight-palace/asset-bible.png)

**构建后，一条命令即可在本地完整复现全部素材、QA 报告与 `.aseprite` / `.piskel` 源文件**（无需 AI 客户端或 API Key）：

```bash
node docs/examples/twilight-palace/render.mjs
```

- **内容一览**：`64×64 × 12f` 主角「凌霜」（`idle`/`run`/`slash`）、`80×80 × 12f` 明光铠「镇殿玄甲卫」（`idle`/`march`/`cleave`）、`32×32` 去重汉白玉/朱墙/琉璃瓦瓦片地图（`export_tilemap` 自动去重为 10 块唯一瓦片）、3 组 6 帧动态道具（宫灯/雪炉/宝匣）、重檐金殿与覆雪古松、朱漆描金 HUD。
- **相关链接**：[示例详细说明](./docs/examples/twilight-palace/README.md) · [1080p 预览视频](./docs/examples/twilight-palace/preview.mp4) · [QA 验收报告](./docs/examples/twilight-palace/qa-report.json) · [主角图集](./docs/examples/twilight-palace/heroine-atlas.png) · [守卫图集](./docs/examples/twilight-palace/sentinel-atlas.png) · [去重瓦片图集](./docs/examples/twilight-palace/palace-tilemap.png)

## 一座城是怎么画出来的

<p>
  <img src="./docs/examples/luoyang-2.png" width="32%" alt="第 3 层：落日、流霞和雪岭">
  <img src="./docs/examples/luoyang-5.png" width="32%" alt="第 6 层：加入坊市、天堂与明堂">
  <img src="./docs/examples/luoyang-8.png" width="32%" alt="第 9 层：加入应天门、双阙和洛水渡口">
</p>

上面是绘制到第 3、6、9 层时导出的同一片天际线。最后五层补上雪桥、近景松树、行人、悬灯和飘雪。

1. **先定构图。** 用雪桥把视线引向应天门，左边放夕阳，右边用高塔和近处的灯笼平衡画面。
2. **把重复的东西写成规则。** 用函数画一座屋顶，改变宽度、坡度、积雪厚度，再叠成塔。灯笼也只需画一次，改变尺寸就能挂到远近不同的地方。
3. **逐层落笔，逐层看图。** 由编程模型编写脚本计算像素，经 MCP 接口写入分层项目，再导出预览检查构图与光影。全程没有调用文生图服务。

![天坛·晨光入殿：蓝瓦金顶的祈年殿与雨后御道](./docs/examples/tiantan.png)

《天坛 · 晨光入殿》 · 768 × 432 · 13 层。同样是中轴构图，用放射状瓦垄画出圆形三重檐，用湿石板的倒影把晨光引到画面前方。

## 快速开始

准备 Node.js 18 或更高版本，在本地构建：

```bash
git clone https://github.com/yafeiaa/piskel-mcp-server.git
cd piskel-mcp-server
npm install
npm run build
```

如果锁文件中的镜像在你的网络中不可用，可以用 `npm install --package-lock=false --registry=https://registry.npmjs.org` 按 `package.json` 安装依赖，再运行 `npm run build`。

把下面的 stdio 配置放进支持 MCP 的 AI 客户端，将 `args` 换成构建产物的**绝对路径**：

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

连接后试试这两轮对话。第一轮把可改动的部分分层并锁定色板，第二轮即可精准迭代动画与换皮：

> 用 Piskel MCP 画一条 160 × 90 的雪夜小街。远山、店铺、灯光、雪花分四层，锁定 32 色色板并用 `validate_asset` 校验，先导出一张 4 倍 PNG 给我看。

> 保持远山、店铺和灯光不动。只让雪花向右下方飘，做成 8 帧循环。导出 GIF 预览，再给我一张带 JSON 索引的透明雪花图集。

默认项目保存在服务工作目录的 `.piskel-mcp/` 下。可以在客户端的服务配置中添加 `env`，把 `PISKEL_DATA_DIR` 指向固定目录。导出的 `outputPath` 是**服务所在机器**上的路径。

## 可编程绘制

对话式工具适合小改动；成规模的游戏素材包与场景交给脚本：脚本生成图层或绘制指令，一次调用交给服务。整批原子生效，出错时项目保持原样。

- **批量指令** `execute_batch`：一次执行最多 4096 条有序指令，包括矩形、线、圆、字符画、镜像、渐变和抖动。第 7 条出错时整批都不生效，错误信息会精确指出位置。
- **场景清单** `import_scene`：用一个 JSON 描述画布、分层 PNG 和逐帧图片，一次创建整个分层工程。
- **原位预览与门禁校验**：`preview_project`、`preview_region`、`preview_animation` 直接返回 PNG/GIF；`validate_asset` 按尺寸、帧数与显式色板严格验收资产，`diff_frames` 检测逐帧变动。
- **快照**：`save_snapshot`、`restore_snapshot`、`list_snapshots` 按名字保存和恢复整个工程。
- **互通与游戏引擎导出**：`export_piskel` / `import_piskel`、`export_aseprite` / `import_aseprite` 读写团队工程；`export_atlas`（带标签/帧长/锚点 JSON）、`export_tilemap`（自动瓦片去重）和 `generate_variants`（批量换皮）直连 Unity / Godot / Phaser。

Node 脚本可以直接使用 `dist/sdk/index.js` 中的 `Canvas`、`Scene` 和 `PixelArtClient`。代理工作流写在 [skills/pixel-art/SKILL.md](./skills/pixel-art/SKILL.md)，复制到 `.claude/skills/` 或 `~/.claude/skills/` 即可启用。完整参考见 [docs/pipeline.md](./docs/pipeline.md)、[docs/primitives.md](./docs/primitives.md)、[docs/animation.md](./docs/animation.md) 和 [docs/interchange.md](./docs/interchange.md)。

## 动画与换色示例

### 月夜列车与循环精灵包

![月夜列车：列车在湖面上方穿过石桥，近岸松树遮住车身](./docs/examples/loops/train.gif)

《月夜列车》分三层绘制。远山和石桥在底层，松树在顶层。用 `duplicate_frame` 复制底稿后，48 帧只需更新中间层的列车、流星和水面反光。

<p>
  <img src="./docs/examples/loops/fox.gif" alt="奔跑小狐">
  <img src="./docs/examples/loops/potion.gif" alt="冒泡药水">
  <img src="./docs/examples/loops/portal.gif" alt="星环传送门">
  <img src="./docs/examples/loops/coin.gif" alt="旋转金币">
</p>

构建后运行 `node docs/examples/loops/render.mjs`，即可在 `output/loops/` 生成五个 GIF 和六张雪碧图。小狐有[向右](./docs/examples/loops/fox.png)和[向左](./docs/examples/loops/fox-left.png)两套动作，使用 `flip_horizontal` 逐帧镜像，帧序不变。

[下载雪碧图与查看切图参数](./docs/examples/loops/README.md) · [场景源码](./docs/examples/loops/train.mjs) · [精灵源码](./docs/examples/loops/sprites.mjs) · [MCP 调用示例](./docs/examples/loops/render.mjs)

### 兔灯三色批量换皮

<p>
  <img src="./docs/examples/rabbit-lantern.gif" alt="朱红兔灯随风轻摆，流苏稍后跟上" width="168">
  <img src="./docs/examples/rabbit-jade.png" alt="青玉兔灯" width="168">
  <img src="./docs/examples/rabbit-iris.png" alt="紫藤兔灯" width="168">
</p>

运行 `node docs/examples/rabbit-lantern.mjs` 在 `output/rabbit-lantern/` 生成 8 帧朱红兔灯 GIF、透明雪碧图（[rabbit-sheet.png](./docs/examples/rabbit-sheet.png)）以及 `generate_variants` 批量换色生成的青玉与紫藤版本。源码见 [docs/examples/rabbit-lantern.mjs](./docs/examples/rabbit-lantern.mjs)。

## 工具索引

以下是服务通过 `tools/list` 返回的工具名。客户端可能在显示时加上服务前缀。

- **项目与导入**：`create_project`、`list_projects`、`get_project_info`、`delete_project`、`import_png`、`resize_canvas`
- **绘制与读取**：`draw_pixel`、`draw_pixels`、`draw_line`、`draw_rectangle`、`draw_circle`、`fill_area`、`erase_pixel`、`clear_frame`、`get_pixel`、`get_frame_data`
- **图层**：`add_layer`、`remove_layer`、`rename_layer`、`set_layer_opacity`、`set_layer_visibility`、`merge_layers`
- **动画**：`add_frame`、`duplicate_frame`、`remove_frame`、`move_frame`、`swap_frames`、`set_fps`
- **变换**：`flip_horizontal`、`flip_vertical`、`rotate`、`shift_frame`、`copy_region`
- **调色与批处理**：`create_palette`、`get_palette`、`list_palettes`、`add_palette_color`、`remove_palette_color`、`get_used_colors`、`replace_color`、`swap_colors`、`hue_shift_recolor`、`generate_variants`
- **导出**：`export_png`、`export_gif`、`export_sprite_sheet`
- **可编程管线**：`import_scene`、`execute_batch`、`replace_layer`、`preview_project`、`preview_region`、`preview_animation`、`save_snapshot`、`restore_snapshot`、`list_snapshots`、`draw_ascii`、`stamp_sprite`、`draw_pattern`、`mirror_region`、`draw_polygon`、`draw_bezier`、`draw_gradient`、`palette_quantize`、`dither`、`apply_mask`、`set_layer_blend_mode`、`validate_asset`、`diff_frames`、`preview_onion_skin`
- **互通与游戏导出**：`export_piskel`、`import_piskel`、`export_aseprite`、`import_aseprite`、`export_atlas`、`export_tilemap`

## 贡献与许可

欢迎带着你的像素作品和绘制方法来[贡献示例](./docs/CONTRIBUTING_zh.md)。本项目基于 Julian Descottes 创建的 [Piskel](https://github.com/piskelapp/piskel)，采用 [Apache-2.0](./LICENSE) 许可。
