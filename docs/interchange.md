# Layered pixel interchange

Both codecs are synchronous and perform no file I/O. They require normal blend mode, equal frame counts on all layers, and positive FPS. Canvas and PNG sheet dimensions are 1–4096 per side; projects support 1–256 layers, 1–1024 frames, and at most 16,777,216 pixels (`width × height × layers × frames`). Pixels are straight RGBA, including RGB values under zero alpha. Neither codec flattens layers.

## Piskel editor v2

`encodePiskel(project: Piskel): string` and `decodePiskel(text: string): Piskel` use editor JSON, not the server's persistence format. Each layer is a JSON string containing its name, opacity, frame count and PNG data-URL chunks. `layout[column][row]` gives the zero-based frame index across the layer. Export writes horizontal strips, splitting at frame boundaries. Import also accepts rectangular grids and older single-sheet v2 layers. Each frame must appear exactly once. Interlaced PNGs and hidden animation frames are unsupported.

Project name, description and FPS are preserved. A hidden layer is exported with opacity zero and `visible: false` plus `originalOpacity` for a reversible server round-trip. The editor can discard those extra fields on save.

## Aseprite

`encodeAseprite(project: Piskel): Buffer` and `decodeAseprite(data: Buffer): Piskel` support [32-bit RGBA Aseprite files](https://github.com/aseprite/aseprite/blob/main/docs/ase-file-specs.md) with square pixels, flat normal image layers, UTF-8 layer names, visibility and a constant frame duration. Export uses full-canvas raw or zlib cels. Import also accepts in-bounds cropped cels, links to previous cels on the same layer (expanded into independent frames), and absent cels (transparent).

Layer opacity is quantized to a byte and duration to integer milliseconds. Import restores integer FPS when it reproduces the stored duration, otherwise `1000 / duration`. The file carries no project name or description; decoded projects use `Aseprite`. Palette, profile, tag, slice, user data, external reference metadata, layer UUIDs and editing flags are not retained; no color conversion is performed.

Indexed/grayscale images, groups, tilemaps, reference layers, other blend modes, off-canvas cels, cel opacity below 255, nonzero cel z-index, variable durations and unrecognized chunks are rejected rather than approximated.
