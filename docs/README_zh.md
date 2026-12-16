# Piskel MCP Server

[![CI](https://github.com/yafeiaa/piskel-mcp-server/actions/workflows/ci.yml/badge.svg)](https://github.com/yafeiaa/piskel-mcp-server/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue)](../LICENSE)

[English](./README_en.md) | [主文档（简体中文）](../README.md) | [在线官网](https://yafeiaa.github.io/piskel-mcp-server/)

Piskel 像素画编辑器的 MCP（Model Context Protocol）服务器。让 AI 助手通过可编程管线、严格色板门禁与分层工程互通，稳定产出生产级像素艺术与游戏素材包。

[![神都洛阳·雪霁万家灯](./examples/luoyang.png)](../README.md)

[查看 14 层洛阳雪景绘制过程](../README.md#一座城是怎么画出来的) · [下载分层工程](./examples/luoyang.piskel)

## 生产级游戏素材包：暮雪金殿

![暮雪金殿实机演示动画](./examples/twilight-palace/gameplay.gif)

构建后运行 `node docs/examples/twilight-palace/render.mjs`，一键生成完整 64 色锁定游戏素材包（主角 12 帧、明光铠守卫 12 帧、`32×32` 自动去重瓦片地图、动态道具、HUD、实机场景、夜间自动换皮以及 `.piskel` / `.aseprite` 工程），全部 **12/12 资产通过 `validate_asset` 零越界校验**。

<p>
  <img src="./examples/twilight-palace/gameplay.png" width="49%" alt="暮雪金殿夕阳实机画面">
  <img src="./examples/twilight-palace/moonlit-night.png" width="49%" alt="寒月银雪夜自动换皮">
</p>

[查看素材包文档](./examples/twilight-palace/README.md) · [1080p 预览视频](./examples/twilight-palace/preview.mp4) · [64 色规范海报](./examples/twilight-palace/asset-bible.png)

## 更多高质量示例

![天坛·晨光入殿](./examples/tiantan.png)

![月夜列车驶过湖面](./examples/loops/train.gif)

构建后运行 `node docs/examples/loops/render.mjs` 生成月夜列车与四组循环精灵，或运行 `node docs/examples/rabbit-lantern.mjs` 体验三色兔灯批量换皮。[查看循环精灵说明](./examples/loops/README.md)。

## 快速开始

```bash
git clone https://github.com/yafeiaa/piskel-mcp-server.git
cd piskel-mcp-server
npm install
npm run build
```

完整安装配置、可编程管线说明及 MCP 工具索引请查阅根目录 [README.md](../README.md) 或详细文档：[pipeline.md](./pipeline.md)、[primitives.md](./primitives.md)、[animation.md](./animation.md)、[interchange.md](./interchange.md)。
