# 暮雪金殿 · Twilight Snow Palace（生产级像素游戏素材包示例）

![暮雪金殿实机演示动画](./gameplay.gif)

这是一个用 `piskel-mcp-server` Node SDK 端到端构建、校验并导出的**完整生产级 2D 游戏素材包**示例，证明同一套 MCP 工具链能够稳定产出美术风格高度统一、可直接进入游戏引擎的资产管线。

- **预览视频**：[preview.mp4](./preview.mp4)（1080p · 含夕阳暮雪 → 寒月银雪夜自动换皮对比与精灵图集拆解）
- **资产规范海报**：[asset-bible.png](./asset-bible.png)（64 色主色板 + 全套资产总览）
- **严格 QA 报告**：[qa-report.json](./qa-report.json)（12/12 资产全部通过 `validate_asset`，越界色数 `unexpected = 0`）

## 一键在本地完整重现

在仓库根目录执行 `npm install && npm run build` 后，运行：

```bash
node docs/examples/twilight-palace/render.mjs
```

不需要 AI 客户端或 API Key。脚本会通过 stdio 启动本地 `piskel-mcp-server`，在 `output/twilight-palace/` 中生成全部 PNG、GIF、带动画标签的图集 JSON、去重瓦片地图、夜间生态换皮以及 `.piskel` / `.aseprite` 工程文件，并在退出时自动清理临时工程缓存。

## 夕阳暮雪 × 寒月银雪夜（`generate_variants` 零重绘换皮）

<p>
  <img src="./gameplay.png" width="49%" alt="夕阳暮雪实机画面">
  <img src="./moonlit-night.png" width="49%" alt="MCP generate_variants 自动换皮：寒月银雪夜">
</p>

因为全套 12 个资产严格锁定在 [palette.mjs](./palette.mjs) 定义的 64 色色相偏移色板内，只需调用一次 `generate_variants` 即可将 30,404 个像素无损映射为冷月翠瓦雪夜，同时保留朱红宫灯与暖光火炉的高对比视觉焦点。

## 资产清单与引擎切图参数

| 资产 | 规格 | 标签 / 切图参数 | 输出文件 |
| :--- | :--- | :--- | :--- |
| 雪衣剑客「凌霜」 | `64×64 × 12f` | `idle` (0–3) · `run` (4–7) · `slash` (8–11)，4 列，2px padding | [heroine-atlas.png](./heroine-atlas.png) · [JSON](./heroine-atlas.json) |
| 镇殿玄甲卫 | `80×80 × 12f` | `idle` (0–3) · `march` (4–7) · `cleave` (8–11)，4 列，2px padding | [sentinel-atlas.png](./sentinel-atlas.png) · [JSON](./sentinel-atlas.json) |
| 关卡模块化地形 | `480×256` (`15×8`) | `export_tilemap` 自动去重为 **10 块唯一 `32×32` 瓦片** | [palace-tilemap.png](./palace-tilemap.png) · [JSON](./palace-tilemap.json) |
| 动态交互道具 | 宫灯 `48×64` · 雪炉 `48×64` · 宝匣 `48×40` | 各 6 帧循环动画 + `.piskel` 源文件 | 运行脚本后见 `output/twilight-palace/atlases/` |
| 建筑与 HUD | 太和金殿 `256×124` · 覆雪古松 `128×104` · 朱漆描金 HUD | 全套锁定 64 色主色板，支持 `.aseprite` / `.piskel` 交接 | 运行脚本后见 `output/twilight-palace/handoff/` |

## 源码结构

- [palette.mjs](./palette.mjs)：64 色色相偏移主色板、`PixelGrid` 像素雕刻原语、彩线描边（sel-out）、逆光轮廓光、雪地投影与色板锁定点光源。
- [assets_env.mjs](./assets_env.mjs)：`32×32` 模块化汉白玉/朱墙/琉璃瓦瓦片、重檐金殿、覆雪古松与 3 组 6 帧交互道具。
- [assets_chars_ui.mjs](./assets_chars_ui.mjs)：主角「凌霜」、明光铠玄甲守卫以及朱漆描金 HUD。
- [render.mjs](./render.mjs)：通过 `PixelArtClient` + `Scene` 执行全流程 `validate_asset`、`export_atlas`、`export_tilemap`、`generate_variants`、`export_piskel` 和 `export_aseprite`。
