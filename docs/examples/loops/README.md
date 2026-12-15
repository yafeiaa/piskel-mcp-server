# 五个像素动画示例

![月夜列车驶过石桥，星光与车窗倒映在湖面](./train.gif)

在仓库根目录安装依赖并执行 `npm run build` 后，选择下面一条命令：

```bash
node docs/examples/loops/render.mjs             # 全部五组
node docs/examples/loops/render.mjs train       # 只画场景
node docs/examples/loops/render.mjs fox potion  # 指定多个名称
```

脚本通过 stdio 启动本地 Piskel MCP Server，生成的 GIF 和 PNG 都在 `output/loops/`。不需要模型或 API Key，重跑只会覆盖所选示例的同名输出。项目缓存在独立的临时目录里，退出时清理。

## 如何切图

PNG 是**原尺寸**雪碧图，无间距，按从左到右、从上到下播放。GIF 为整数倍放大的循环预览。点击下面的作品名即可打开对应的 PNG。

- [月夜列车 `train`](./train.png) · 256 × 128，6 列 × 8 行，每帧 70 ms。改 [train.mjs](./train.mjs) 中的 `moon` 可以同时移动月亮和倒影。
- [奔跑小狐 `fox`](./fox.png) · 48 × 32，4 列 × 2 行，每帧 90 ms。另有[向左跑的版本](./fox-left.png)，可以共用同一套帧索引。
- [冒泡药水 `potion`](./potion.png) · 32 × 32，4 列 × 3 行，每帧 110 ms。液面由正弦波控制，瓶身保持不动。
- [星环传送门 `portal`](./portal.png) · 48 × 48，6 列 × 3 行，每帧 80 ms。内圈旋涡和外圈星芒反向旋转。
- [旋转金币 `coin`](./coin.png) · 28 × 28，4 列 × 3 行，每帧 90 ms。改变正面的宽度模拟旋转，侧边始终保留厚度。

<p>
  <img src="./fox.gif" alt="奔跑小狐">
  <img src="./potion.gif" alt="冒泡药水">
  <img src="./portal.gif" alt="星环传送门">
  <img src="./coin.gif" alt="旋转金币">
</p>

## 两个值得复用的做法

**复制空的动画层，背景只画一次。** [列车场景](./train.mjs) 分为远景、运动、前景三层。[渲染脚本](./render.mjs) 先画好远景和近岸松树，保留中间的空层，再调用 `duplicate_frame` 复制底稿。每帧仅用一次 `draw_pixels` 更新中间层，列车经过树后时会自然被遮住。

**先翻转每一帧，再拼图。** [角色与道具](./sprites.mjs) 都用透明背景。小狐先用 `export_sprite_sheet` 导出向右跑的版本，再调用 `flip_horizontal` 并设 `allFrames: true`，最后导出向左跑的版本。直接翻转拼好的整张图会让每行的帧顺序也跟着颠倒。

<p>
  <img src="./fox.png" alt="向右跑，第一帧在左上角" width="288">
  <img src="./fox-left.png" alt="逐帧镜像向左跑，第一帧仍在左上角" width="288">
</p>
