# Programmable pixel primitives

Each example below is a complete drawing command for a batch. For a standalone MCP call, use `op` as the tool name, remove `op`, and add `projectId` and any desired `layerIndex` / `frameIndex` to the arguments. For instance, the `draw_ascii` tool accepts:

```json
{"projectId":"demo","layerIndex":0,"frameIndex":0,"x":1,"y":1,"rows":[".A.","ABA"],"palette":{"A":"#ffb000","B":"#fff"}}
```

In TypeScript, `applyPrimitive(frame, op, args)` takes only drawing arguments, not routing fields. It validates the entire command before mutating the supplied `Frame` and returns `void`. `primitiveSchemas[op]` is the Zod schema for those arguments. Unknown fields and operations throw. No primitive reads files, evaluates code or accesses another frame.

Coordinates are integer pixels from the top left, `x` increasing right and `y` down, in **−4096…4096**. Drawing clips at frame edges. `x` and `y` default to zero except for required points and the `mirror_region` source. Explicit `width` and `height` are **1…1024**. Writes replace pixels rather than alpha blending. Colors accept `#RGB`, `#RRGGBB`, `#RRGGBBAA`, `rgb()`, `rgba()` and the core color names, including `transparent`.

## ASCII sprites, tiles and stamps

Use 1–512 equal-width rows, each 1–512 printable ASCII characters. Each character maps to one palette color. The `transparent` character (default `.`) **skips** that pixel, preserving the old value. Use a separate character mapped to `"transparent"` to erase it. Every other character must have a palette entry, even if clipped.

```json
[
  {"op":"draw_ascii","x":1,"y":1,"rows":[".A.","ABA"],"palette":{"A":"#ffb000","B":"#fff"}},
  {"op":"draw_pattern","x":0,"y":6,"width":9,"height":2,"rows":["x "," x"],"transparent":" ","palette":{"x":"#477b6f"}},
  {"op":"stamp_sprite","rows":["r.","rr"],"palette":{"r":"#e86b65"},"positions":[{"x":0,"y":8},{"x":6,"y":8,"flipX":true}],"scale":2}
]
```

- `draw_ascii` paints the rows once at `(x,y)`.
- `draw_pattern` repeats the rows from `(x,y)` to fill `width × height`, cropping partial tiles.
- `stamp_sprite` draws an inline sprite at 1–256 `positions` in order. Each requires `x,y` and can set `flipX` and/or `flipY` (both default `false`). Integer `scale` (1–8, default 1) applies to all stamps. Combined scaled area, including clipped pixels, cannot exceed 1,048,576.

## Mirror and mask

```json
[
  {"op":"mirror_region","x":0,"y":0,"width":4,"height":8,"axis":"vertical"},
  {"op":"mirror_region","x":0,"y":0,"width":8,"height":8,"axis":"horizontal","pivotY":4,"preserveSource":false},
  {"op":"apply_mask","x":2,"y":2,"rows":[".##.","####","####",".##."]}
]
```

`mirror_region` copies a snapshot including transparent pixels. `vertical` reflects left/right across `pivotX` (default `x + width`); `horizontal` reflects top/bottom across `pivotY` (default `y + height`). An integer pivot is a boundary **before** that column or row. For example, `pivotX:4` maps column 3 to 4 and 2 to 5. Half-integers pass through pixel centers. `preserveSource:true` (default) protects source pixels even in an overlap. `false` clears the source before writing the reflected copy, so a pivot halfway through the region flips it in place. Out-of-frame source cells are ignored and out-of-frame destinations are dropped.

`apply_mask` uses rectangular rows of `#`/`1` (keep) and `.`/`0` (clear). Set `invert:true` to exchange keep and clear. Pixels outside the mask are untouched.

## Polygon, curve and gradient

```json
[
  {"op":"draw_gradient","width":16,"height":16,"direction":"vertical","startColor":"#174073","endColor":"#93d6ed"},
  {"op":"draw_polygon","points":[{"x":1,"y":12},{"x":6,"y":3},{"x":12,"y":12}],"color":"#256347","filled":true},
  {"op":"draw_bezier","points":[{"x":0,"y":13},{"x":5,"y":8},{"x":10,"y":15},{"x":15,"y":10}],"color":"#fff","steps":32}
]
```

- `draw_polygon` closes 3–128 points with a one-pixel outline. `filled:true` adds an even-odd interior in the same color (default `false`).
- `draw_bezier` uses start, one control (quadratic) or two controls (cubic), then end. Straight one-pixel segments connect rounded samples. `steps` is 1–4096; omit it to estimate from the control path length.
- `draw_gradient` interpolates RGBA channels along `horizontal` (default, left to right) or `vertical` (top to bottom), including both endpoints. A one-pixel span uses `startColor`.

## Palette reduction and ordered dithering

```json
[
  {"op":"palette_quantize","x":0,"y":0,"width":8,"height":16,"palette":["#151b35","#6cab80","#f7efcc"]},
  {"op":"dither","x":8,"y":0,"width":8,"height":16,"palette":["#151b35","#6cab80","#f7efcc"],"strength":0.5}
]
```

Both tools take **1–32 opaque colors**, retain source alpha and skip transparent pixels. Omitted dimensions extend to the right/bottom frame edges; the visible region must fit 1024 × 1024. Use separate rectangles on larger frames. `palette_quantize` chooses the closest RGB color by squared distance, favoring the first palette entry on ties. `dither` offsets RGB before matching with a 4 × 4 Bayer matrix anchored at the frame origin, so adjacent calls align. `strength` ranges from 0 (plain quantization) to 1, default 0.5.
