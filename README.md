# Piskel MCP Server

[![CI](https://github.com/yafeiaa/piskel-mcp-server/actions/workflows/ci.yml/badge.svg)](https://github.com/yafeiaa/piskel-mcp-server/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue)](LICENSE)

[English](./docs/README_en.md) · [快速开始](#快速开始) · [可编程绘制](#可编程绘制) · [运行兔灯示例](#运行兔灯示例) · [动画素材包](#动画素材包) · [工具索引](#工具索引)

**让 AI 用代码画像素画。从一盏会晃的兔灯，到一座落雪的洛阳城，都不需要文生图模型。**

![神都洛阳·雪霁万家灯。落日下的应天门、洛水灯船与雪桥上的行旅](./docs/examples/luoyang.png)

《神都洛阳 · 雪霁万家灯》 · 960 × 540 · 14 层 · [查看原图](./docs/examples/luoyang.png) · [下载分层工程](./docs/examples/luoyang.piskel)

想看松枝背后的晚霞？下载工程，在 [Piskel](https://www.piskelapp.com/) 里打开，隐藏「松枝 · 岁灯」这一层。城楼、行人、雪花都不需要重画。

Piskel MCP Server 通过 Model Context Protocol 把画笔、图层、动画帧和调色板交给 AI 助手。**模型负责想清楚怎么画，服务负责把每一步变成可编辑的像素。** 模型越擅长空间推理、写代码和看图修正，同一套画笔就越能画出复杂的作品。

## 一座城是怎么画出来的

<p>
  <img src="./docs/examples/luoyang-2.png" width="32%" alt="第 3 层：落日、流霞和雪岭">
  <img src="./docs/examples/luoyang-5.png" width="32%" alt="第 6 层：加入坊市、天堂与明堂">
  <img src="./docs/examples/luoyang-8.png" width="32%" alt="第 9 层：加入应天门、双阙和洛水渡口">
</p>

上面是绘制到第 3、6、9 层时导出的同一片天际线。最后五层补上雪桥、近景松树、行人、悬灯和飘雪。

1. **先定构图。** 用雪桥把视线引向应天门，左边放夕阳，右边用高塔和近处的灯笼平衡画面。
2. **把重复的东西写成规则。** 用函数画一座屋顶，改变宽度、坡度、积雪厚度，再叠成塔。灯笼也只需画一次，改变尺寸就能挂到远近不同的地方。
3. **逐层落笔，逐层看图。** 这幅画由编程模型按照风格参考编写 Python 脚本，用 Pillow 和 NumPy 计算像素，经 `add_layer` 和 `draw_pixels` 分批写入 MCP 项目，再用 `export_png` 检查构图和光影。没有调用文生图服务。

MCP 服务直接导出 PNG、GIF 和雪碧图。上面的 `.piskel` 文件由示例制作流程另行打包，重新合成 14 个图层后，像素与 MCP 导出的 PNG 一致。

## 快速开始

准备 Node.js 18 或更高版本，在本地构建：

```bash
git clone https://github.com/yafeiaa/piskel-mcp-server.git
cd piskel-mcp-server
npm install
npm run build
```

如果锁文件中的镜像在你的网络中不可用，可以用 `npm install --package-lock=false --registry=https://registry.npmjs.org` 按 `package.json` 安装依赖，再运行 `npm run build`。这种方式不会修改锁文件，安装的版本可能与锁定版本不同。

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

连接后试试这两轮对话。第一轮把可改动的部分分开，第二轮就能说清楚哪些像素要保留。

> 用 Piskel MCP 画一条 160 × 90 的雪夜小街。远山、店铺、灯光、雪花分四层，给每层命名。先导出一张 4 倍 PNG 给我看。

> 保持远山、店铺和灯光不动。只让雪花向右下方飘，做成 8 帧循环。导出 GIF 预览，再给我一张 4 列的原尺寸透明雪花雪碧图。

默认项目保存在服务工作目录的 `.piskel-mcp/` 下。可以在客户端的服务配置中添加 `env`，把 `PISKEL_DATA_DIR` 指向固定目录。导出的 `outputPath` 也是**服务所在机器**上的路径。

## 可编程绘制

对话式工具适合小改动。成规模的画面交给脚本：脚本生成图层或绘制指令，一次调用交给服务。整批原子生效，出错时项目保持原样。

- **批量指令** `execute_batch`：一次执行最多 4096 条有序指令，包括矩形、线、圆、字符画、镜像、渐变和抖动。第 7 条出错时整批都不生效，错误信息会指出位置：`commands[7] (draw_line): ...`。
- **场景清单** `import_scene`：用一个 JSON 描述画布、分层 PNG 和逐帧图片，一次创建整个分层工程。
- **原位预览** `preview_project`、`preview_region`、`preview_animation`：直接返回 PNG 或 GIF，不写文件。
- **快照** `save_snapshot`、`restore_snapshot`、`list_snapshots`：按名字保存和恢复整个工程。
- **互通与游戏导出**：`export_piskel`、`import_piskel` 读写 Piskel 工程，`export_aseprite`、`import_aseprite` 读写 Aseprite 工程，`export_atlas` 和 `export_tilemap` 导出图集与瓦片。

```json
{"projectId": "demo", "commands": [
  {"op": "add_layer", "layerName": "Roof"},
  {"op": "draw_rectangle", "layerIndex": 1, "x0": 0, "y0": 0, "x1": 31, "y1": 7, "color": "#3b2f2f", "filled": true},
  {"op": "mirror_region", "layerIndex": 1, "x": 0, "y": 0, "width": 16, "height": 8, "axis": "vertical"}
]}
```

Node 脚本可以直接用 `dist/sdk/index.js` 里的 `Canvas`、`Scene` 和 `PixelArtClient` 计算像素、组装图层并调用服务。构建后运行 `node docs/examples/sdk-scene.mjs`，会在 `output/sdk-scene/` 生成一段六帧的日落动画、图集和 Piskel 工程。

给代理用的工作流写在 [skills/pixel-art/SKILL.md](./skills/pixel-art/SKILL.md)，复制到 `.claude/skills/` 或 `~/.claude/skills/` 即可使用。完整说明见 [docs/pipeline.md](./docs/pipeline.md)、[docs/primitives.md](./docs/primitives.md)、[docs/animation.md](./docs/animation.md) 和 [docs/interchange.md](./docs/interchange.md)。

## 运行兔灯示例

<p>
  <img src="./docs/examples/rabbit-lantern.gif" alt="朱红兔灯随风轻摆，流苏稍后跟上" width="168">
  <img src="./docs/examples/rabbit-jade.png" alt="青玉兔灯" width="168">
  <img src="./docs/examples/rabbit-iris.png" alt="紫藤兔灯" width="168">
</p>

一盏兔灯，三套配色。左边是 8 帧循环动画，右边是两套换色的首帧。**构建后，只需一条命令就能在本地重做这组素材**，不需要 AI 客户端或 API Key：

```bash
node docs/examples/rabbit-lantern.mjs
```

[示例源码](./docs/examples/rabbit-lantern.mjs) 通过 MCP SDK 启动本地服务。它用一小块字符画定义兔子，用正弦函数控制灯身，让流苏慢四分之一个周期。每帧只调用一次 `draw_pixels`。

<img src="./docs/examples/rabbit-sheet.png" alt="兔灯 4 列 2 行的透明雪碧图，按从左到右、从上到下播放" width="384">

在 `output/rabbit-lantern/` 中可以找到：

- `swing.gif`：4 倍预览，每帧 140 毫秒。
- `original/`：朱红兔灯的 [lantern.png](./docs/examples/rabbit-original.png) 和 [sheet.png](./docs/examples/rabbit-sheet.png)。雪碧图按 **48 × 56** 切成 4 列、2 行即可使用。
- `jade/`、`iris/`：`generate_variants` 一次处理首帧和整张雪碧图，只替换灯纸的五种颜色，保留金饰、白兔和透明边缘。

试着改一下脚本里的 `palettes`，或把 `icon` 中的兔子换成自己的图案。再运行一次，动画和所有配色都会一起更新。

## 动画素材包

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

## 更多作品

![天坛·晨光入殿：蓝瓦金顶的祈年殿与雨后御道](./docs/examples/tiantan.png)

《天坛 · 晨光入殿》 · 768 × 432 · 13 层。同样是中轴构图，这次用放射状瓦垄画出圆形三重檐，用湿石板的倒影把晨光引到画面前方。

<p>
  <img src="./docs/examples/bird_fly.gif" alt="飞鸟振翅" width="80">
  <img src="./docs/examples/heart_icon.gif" alt="跳动的爱心" width="80">
  <img src="./docs/examples/sword_item.gif" alt="道具动画" width="80">
  <img src="./docs/examples/treasure_chest.gif" alt="宝箱开合" width="80">
  <img src="./docs/examples/explosion_effect.gif" alt="爆炸特效" width="80">
</p>

[浏览全部示例](./docs/examples/) · [宝箱雪碧图](./docs/examples/treasure_chest_sheet.png) · [爱心雪碧图](./docs/examples/heart_icon_spritesheet.png)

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

大场景建议让编程助手写脚本生成图层或指令，用 `import_scene` 或 `execute_batch` 一次提交，不要在对话里逐个列出几十万个像素。检查细节用 PNG；预览动画用 GIF；需要在游戏里控制播放速度时，导出原尺寸雪碧图。

## 贡献与许可

欢迎带着你的像素作品和绘制方法来[贡献示例](./docs/CONTRIBUTING_zh.md)。本项目基于 Julian Descottes 创建的 [Piskel](https://github.com/piskelapp/piskel)，采用 [Apache-2.0](./LICENSE) 许可。

