# Piskel MCP Server

[![CI](https://github.com/yafeiaa/piskel-mcp-server/actions/workflows/ci.yml/badge.svg)](https://github.com/yafeiaa/piskel-mcp-server/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue)](../LICENSE)

Piskel 像素画编辑器的 MCP（Model Context Protocol）服务器。让 AI 助手能够通过 MCP 协议创建和操作像素画。

[English](./README_en.md) | [简体中文](./README_zh.md)

[![神都洛阳·雪霁万家灯](./examples/luoyang.png)](../README.md)

[查看从 14 层像素到洛阳雪景的绘制过程](../README.md#一座城是怎么画出来的) · [下载分层工程](./examples/luoyang.piskel) · [运行兔灯动画与批量换色示例](../README.md#运行兔灯示例)

## 功能特点

- 创建和管理像素画项目
- 绘制像素、线条、矩形、圆形
- 洪水填充工具
- 图层管理
- 导出为 PNG、GIF 和雪碧图
- 动画帧支持

## 示例展示

![月夜列车驶过湖面](./examples/loops/train.gif)

构建后运行 `node docs/examples/loops/render.mjs`，可生成月夜列车、奔跑小狐、冒泡药水、星环传送门和旋转金币。[查看五组动图、源码和雪碧图切图参数](./examples/loops/README.md)。

使用 Piskel MCP Server 创建的像素艺术作品：

| 精灵图 | 动画 GIF | 雪碧图 |
|--------|----------|---------|
| ![爱心图标](./examples/heart_icon.gif) | ![爱心动画](./examples/heart_icon_spritesheet.png) | - |
| ![剑道具](./examples/sword_item.png) | ![剑动画](./examples/sword_item.gif) | - |
| ![宝箱](./examples/treasure_chest.gif) | ![宝箱雪碧图](./examples/treasure_chest_sheet.png) | - |
| ![像素树](./examples/pixel_tree.png) | - | - |
| ![飞鸟](./examples/bird_fly.gif) | - | - |
| ![爆炸特效](./examples/explosion_effect.gif) | ![爆炸雪碧图](./examples/explosion_effect_sheet.png) | - |

## 安装

```bash
git clone https://github.com/yafeiaa/piskel-mcp-server.git
cd piskel-mcp-server
npm install
npm run build
```

## 快速开始

### 1. 接入 Agent

服务器使用 stdio 传输协议。将以下配置添加到你的 Agent 设置中：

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

请将 `/path/to/piskel-mcp-server/` 替换为你实际的克隆路径。

### 2. 开始创作！

连接后，你可以用自然语言创建像素画：

```
"创建一个 32x32 的红色爱心精灵图"
"在中心画一个蓝色圆形"
"用绿色填充左半边"
"导出为动画 GIF"
```

## MCP 工具

### 项目管理
- `create_project` - 创建新像素画项目
- `list_projects` - 列出所有项目
- `get_project_info` - 获取项目详情
- `delete_project` - 删除项目

### 图层管理
- `add_layer` - 添加新图层
- `remove_layer` - 移除图层

### 帧管理
- `add_frame` - 添加新帧
- `remove_frame` - 移除帧
- `duplicate_frame` - 复制帧

### 绘图工具
- `draw_pixel` - 绘制单个像素
- `draw_pixels` - 绘制多个像素
- `draw_line` - 绘制线条
- `draw_rectangle` - 绘制矩形
- `draw_circle` - 绘制圆形
- `fill_area` - 洪水填充
- `erase_pixel` - 擦除像素
- `clear_frame` - 清空帧

### 数据读取
- `get_pixel` - 获取像素颜色
- `get_frame_data` - 获取帧像素数据

### 导出
- `export_png` - 导出为 PNG
- `export_gif` - 导出为 GIF
- `export_sprite_sheet` - 导出为雪碧图

## 贡献指南

开发和 Pull Request 规范请查看 [CONTRIBUTING.md](./CONTRIBUTING_zh.md)。

## 许可证

Apache-2.0

## 致谢

基于 Julian Descottes 创建的 [Piskel](https://github.com/piskelapp/piskel)。
