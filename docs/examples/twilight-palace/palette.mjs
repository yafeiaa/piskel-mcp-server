// 「暮雪金殿 · Twilight Snow Palace」 v2.0 — 64-Color Studio Hue-Shifted Master Palette & Sculpting Engine
// Inspired by painterly golden-hour snow-palace pixel art (Eastward / Sea of Stars / Forbidden City sunset aesthetic).
// Every single asset in the pack is strictly locked to these 64 hex colors (verified via piskel-mcp-server validate_asset).

export const P = {
  // --- 1. Deep Sel-Out & Twilight Indigo Ramp (8) ---
  INK_VOID:    '#121024', // Deepest violet-navy sel-out (never harsh #000000)
  NIGHT_DEEP:  '#1d1b3a', // Upper twilight zenith / deep crevice shadow
  NIGHT_MID:   '#2c2957', // Mid twilight sky / dark iron-indigo
  DUSK_INDIGO: '#3e3a73', // Atmospheric mountain far shadow
  DUSK_VIOLET: '#594b85', // Distant ridge / cloud shadow
  DUSK_MAUVE:  '#7c5889', // Mid-sky violet-rose transition
  DUSK_ROSE:   '#a86480', // Sunset rose-plum cloud shadow
  DUSK_CORAL:  '#d47b78', // Warm coral cloud midtone

  // --- 2. Sunset Gold, Glazed Tile & Lantern Flame Ramp (10) ---
  AMBER_DARK:  '#421c18', // Deep bronze / roof under-shadow
  AMBER_UMBER: '#6e321d', // Weathered bronze / dark glazed tile trough
  AMBER_RUST:  '#9e4e22', // Shadowed gold tile / warm wood shadow
  GOLD_DEEP:   '#c97128', // Rich copper-gold / lantern outer glow
  GOLD_MID:    '#e69935', // Glazed tile midtone / gilded trim
  GOLD_BRIGHT: '#f7c152', // Sunlit glazed tile ridge / sun corona
  GOLD_PALE:   '#ffe187', // Warm sunset highlight / lantern inner glow
  SUN_CREAM:   '#fff2bd', // Sun disc / brightest specular glint
  FLAME_CORE:  '#fffbe0', // Pure warm white light core
  PEACH_CLOUD: '#f0a278', // Sunset peach cloud highlight

  // --- 3. Snow, Carved White Marble & Cool Atmospheric Ramp (8) ---
  SNOW_VOID:   '#23284a', // Cast shadow on snow / deep marble recess
  SNOW_SHAD:   '#3b4470', // Snow shadow plane / distant pine mist
  SNOW_COOL:   '#596696', // Cool ambient snow mid-shadow
  SNOW_MID:    '#7e8dba', // Shaded marble / snow slope
  SNOW_LIGHT:  '#a7b4d9', // Soft snow body
  SNOW_PALE:   '#cfd8f0', // Bright snow / lit white marble
  SNOW_WARM:   '#ede9f5', // Sun-kissed snow crest
  SNOW_PURE:   '#faf7f5', // Crisp sunlit snow highlight

  // --- 4. Imperial Vermilion Lacquer & Silk Ramp (7) ---
  CRIM_DARK:   '#2b0d19', // Deepest lacquer shadow
  CRIM_SHAD:   '#4f1623', // Shadowed palace wall / dark crimson silk
  CRIM_MID:    '#7d222c', // Weathered vermilion wall / cloak shadow
  CRIM_MAIN:   '#ab3132', // Imperial vermilion lacquer / silk midtone
  CRIM_BRIGHT: '#d44c3d', // Sunlit vermilion / lantern silk
  CRIM_GLOW:   '#f07556', // Warm backlit lantern / ember highlight
  CRIM_PINK:   '#f5a898', // Delicate silk rim / cherry blossom accent

  // --- 5. Ancient Pine Foliage, Jade Eave & Turquoise Bracket Ramp (7) ---
  PINE_DARK:   '#142230', // Deep pine shadow / dark teal bracket
  PINE_SHAD:   '#1e3745', // Shadowed pine needles
  PINE_MID:    '#2c525c', // Pine foliage / aged oxidized bronze
  JADE_DEEP:   '#2c6b6e', // Eave dougong teal-jade
  JADE_MID:    '#43948d', // Carved jade / qi energy midtone
  JADE_BRIGHT: '#73c7b8', // Glowing jade / frost qi core
  JADE_PALE:   '#bdf2e2', // Specular jade / ice-blade flash

  // --- 6. Weathered Bark, Timber & Bronze-Iron Armor Ramp (8) ---
  BARK_DARK:   '#24181f', // Deep bark fissure / dark iron shadow
  BARK_MID:    '#422b2c', // Pine bark / dark timber
  BARK_LIGHT:  '#69463e', // Lit bark ridge / warm stone mortar
  WOOD_WARM:   '#8f624d', // Weathered timber / leather strap
  STONE_DARK:  '#343247', // Dark flagstone / armor shadow
  STONE_MID:   '#54546e', // Weathered courtyard stone / iron plate
  STONE_LIGHT: '#7b7c96', // Lit stone bevel / steel highlight
  STONE_EDGE:  '#a8a9bf', // Crisp stone specular / blade steel

  // --- 7. Skin, Warm Fur & Atmospheric Mist Accents (8) ---
  SKIN_SHAD:   '#8c5252', // Warm shadow skin
  SKIN_MID:    '#c98677', // Base skin tone
  SKIN_LIGHT:  '#ebb29b', // Lit skin
  SKIN_HIGH:   '#fcd5be', // Skin highlight
  MIST_VIOLET: '#695c94', // Midground mountain haze
  MIST_ROSE:   '#b87b92', // Warm horizon mist
  MIST_PEACH:  '#e3a89a', // Sun-washed horizon haze
  FUR_WARM:    '#d9c3b8', // Warm ivory winter fur trim

  // --- 8. Special Arcane & Metallic Accents (8) ---
  STEEL_DARK:  '#2a3552', // Dark cold steel
  STEEL_MID:   '#4b628a', // Cold steel midtone
  STEEL_LIGHT: '#80a1c9', // Bright sword steel
  STEEL_GLINT: '#c7dff5', // Sword specular streak
  EMBER_RED:   '#e8452e', // Hot brazier ember / slash core
  EMBER_ORNG:  '#ff8a33', // Bright fire spark
  BRONZE_PAT:  '#587a6b', // Verdigris patina on ancient bronze armor
  PLUM_GLOW:   '#9e4770', // Twilight plum accent / shadow bounce
};

export const MASTER_PALETTE = Object.values(P);
if (MASTER_PALETTE.length !== 64) {
  throw new Error(`Expected 64 colors in MASTER_PALETTE, got ${MASTER_PALETTE.length}`);
}
if (new Set(MASTER_PALETTE).size !== 64) {
  throw new Error('Duplicate hex colors found in MASTER_PALETTE');
}

// Precompute RGB tuples for fast quantization and color math
export const PALETTE_RGB = MASTER_PALETTE.map(hex => ({
  hex,
  r: parseInt(hex.slice(1, 3), 16),
  g: parseInt(hex.slice(3, 5), 16),
  b: parseInt(hex.slice(5, 7), 16),
}));

const hexToRgbCache = new Map();
export function hexToRgb(hex) {
  let v = hexToRgbCache.get(hex);
  if (!v) {
    v = [
      parseInt(hex.slice(1, 3), 16),
      parseInt(hex.slice(3, 5), 16),
      parseInt(hex.slice(5, 7), 16),
    ];
    hexToRgbCache.set(hex, v);
  }
  return v;
}

// Perceptually weighted nearest color in a subset ramp (or full palette)
export function nearestFromRamp(r, g, b, rampHexes) {
  let best = rampHexes[0];
  let bestD = Infinity;
  for (let i = 0; i < rampHexes.length; i++) {
    const [pr, pg, pb] = hexToRgb(rampHexes[i]);
    const dr = r - pr, dg = g - pg, db = b - pb;
    const d = dr * dr * 0.30 + dg * dg * 0.59 + db * db * 0.11;
    if (d < bestD) { bestD = d; best = rampHexes[i]; }
  }
  return best;
}

export function nearestPalette(r, g, b) {
  let best = PALETTE_RGB[0].hex;
  let bestD = Infinity;
  for (let i = 0; i < PALETTE_RGB.length; i++) {
    const p = PALETTE_RGB[i];
    const dr = r - p.r, dg = g - p.g, db = b - p.b;
    const d = dr * dr * 0.30 + dg * dg * 0.59 + db * db * 0.11;
    if (d < bestD) { bestD = d; best = p.hex; }
  }
  return best;
}

// 4x4 Bayer ordered dithering matrix normalized to [0, 1)
export const BAYER4 = [
  [ 0/16,  8/16,  2/16, 10/16],
  [12/16,  4/16, 14/16,  6/16],
  [ 3/16, 11/16,  1/16,  9/16],
  [15/16,  7/16, 13/16,  5/16],
];

export function bayer(x, y) {
  return BAYER4[((y | 0) & 3 + 4) & 3][((x | 0) & 3 + 4) & 3];
}

// Deterministic hash & smooth 2D value noise for organic stone, bark, clouds, and snow
export function hash2(x, y, seed = 1337) {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export function noise2D(x, y, seed = 1337) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbm(x, y, octaves = 3, seed = 1337) {
  let val = 0, amp = 0.5, freq = 1, norm = 0;
  for (let i = 0; i < octaves; i++) {
    val += noise2D(x * freq, y * freq, seed + i * 97) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return val / norm;
}

// Pick smoothly from a color ramp using t in [0, 1] with controlled Bayer dithering
export function rampPick(ramp, t, x, y, ditherStrength = 0.35) {
  const clamped = Math.max(0, Math.min(0.9999, t));
  const scaled = clamped * (ramp.length - 1);
  const idx = Math.floor(scaled);
  const frac = scaled - idx;
  if (idx >= ramp.length - 1) return ramp[ramp.length - 1];
  // Only dither near the middle of the transition band to preserve clean pixel clusters
  if (ditherStrength > 0 && frac > 0.5 - ditherStrength * 0.5 && frac < 0.5 + ditherStrength * 0.5) {
    const localF = (frac - (0.5 - ditherStrength * 0.5)) / ditherStrength;
    return localF > bayer(x, y) ? ramp[idx + 1] : ramp[idx];
  }
  return frac >= 0.5 ? ramp[idx + 1] : ramp[idx];
}

// ============================================================
// Offscreen Pixel Buffer (clean integer-safe studio drawing!)
// ============================================================
// Using a dedicated flat string/null grid lets us do real pixel-art operations:
// selective outlines, directional rim lighting, lantern light tinting,
// cast shadows, anti-orphan cluster cleanup, and exact blitting into MCP Canvas!

export class PixelGrid {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.data = new Array(w * h).fill(null);
  }

  clone() {
    const g = new PixelGrid(this.w, this.h);
    g.data = this.data.slice();
    return g;
  }

  inBounds(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  get(x, y) {
    const ix = Math.round(x), iy = Math.round(y);
    if (ix < 0 || iy < 0 || ix >= this.w || iy >= this.h) return null;
    return this.data[iy * this.w + ix];
  }

  set(x, y, hex) {
    const ix = Math.round(x), iy = Math.round(y);
    if (ix < 0 || iy < 0 || ix >= this.w || iy >= this.h) return;
    this.data[iy * this.w + ix] = hex;
  }

  rect(x, y, w, h, hex) {
    const x0 = Math.round(x), y0 = Math.round(y);
    const x1 = Math.round(x + w), y1 = Math.round(y + h);
    for (let yy = y0; yy < y1; yy++) {
      if (yy < 0 || yy >= this.h) continue;
      for (let xx = x0; xx < x1; xx++) {
        if (xx < 0 || xx >= this.w) continue;
        this.data[yy * this.w + xx] = hex;
      }
    }
  }

  ellipse(cx, cy, rx, ry, hex) {
    const x0 = Math.floor(cx - rx - 1), x1 = Math.ceil(cx + rx + 1);
    const y0 = Math.floor(cy - ry - 1), y1 = Math.ceil(cy + ry + 1);
    const irx = rx > 0 ? 1 / rx : 1, iry = ry > 0 ? 1 / ry : 1;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = (x - cx) * irx, dy = (y - cy) * iry;
        if (dx * dx + dy * dy <= 1.0) this.set(x, y, hex);
      }
    }
  }

  // Sculpted shaded sphere/ellipsoid with directional light (lx, ly) & organic noise
  shadedBlob(cx, cy, rx, ry, ramp, lx = -0.65, ly = -0.65, noiseAmt = 0.08, seed = 7) {
    const x0 = Math.floor(cx - rx - 1), x1 = Math.ceil(cx + rx + 1);
    const y0 = Math.floor(cy - ry - 1), y1 = Math.ceil(cy + ry + 1);
    const irx = rx > 0 ? 1 / rx : 1, iry = ry > 0 ? 1 / ry : 1;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = (x - cx) * irx, dy = (y - cy) * iry;
        const r2 = dx * dx + dy * dy;
        const n = noiseAmt > 0 ? (noise2D(x * 0.28, y * 0.28, seed) - 0.5) * noiseAmt * 2 : 0;
        if (r2 <= 1.0 + n) {
          const nz = Math.sqrt(Math.max(0, 1 - Math.min(1, r2)));
          const dot = dx * lx + dy * ly + nz * 0.55;
          const t = Math.max(0, Math.min(1, dot * 0.62 + 0.45 + n * 0.5));
          this.set(x, y, rampPick(ramp, t, x, y, 0.25));
        }
      }
    }
  }

  line(x0, y0, x1, y1, hex, thickness = 1) {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5));
    const r = (thickness - 1) * 0.5;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t;
      if (thickness <= 1.1) {
        this.set(x, y, hex);
      } else {
        this.ellipse(x, y, r, r, hex);
      }
    }
  }

  // Tapered organic limb / branch / silk ribbon stroke with directional shading!
  taperedStroke(points, rStart, rEnd, ramp, lx = -0.7, ly = -0.6) {
    for (let s = 0; s < points.length - 1; s++) {
      const [x0, y0] = points[s];
      const [x1, y1] = points[s + 1];
      const segSteps = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
      for (let i = 0; i <= segSteps; i++) {
        const u = (s + i / segSteps) / (points.length - 1);
        const cx = x0 + (x1 - x0) * (i / segSteps);
        const cy = y0 + (y1 - y0) * (i / segSteps);
        const rad = rStart + (rEnd - rStart) * u;
        const bx0 = Math.floor(cx - rad - 1), bx1 = Math.ceil(cx + rad + 1);
        const by0 = Math.floor(cy - rad - 1), by1 = Math.ceil(cy + rad + 1);
        for (let y = by0; y <= by1; y++) {
          for (let x = bx0; x <= bx1; x++) {
            const dx = x - cx, dy = y - cy;
            const d2 = dx * dx + dy * dy;
            if (d2 <= rad * rad + 0.15) {
              const nx = rad > 0.4 ? dx / rad : 0;
              const ny = rad > 0.4 ? dy / rad : 0;
              const light = nx * lx + ny * ly;
              const t = Math.max(0, Math.min(1, 0.52 + light * 0.52));
              this.set(x, y, rampPick(ramp, t, x, y, 0.15));
            }
          }
        }
      }
    }
  }

  poly(pts, hex) {
    if (pts.length < 3) return;
    let minY = Infinity, maxY = -Infinity;
    for (const [, y] of pts) {
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const y0 = Math.max(0, Math.floor(minY));
    const y1 = Math.min(this.h - 1, Math.ceil(maxY));
    for (let y = y0; y <= y1; y++) {
      const xs = [];
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if ((yi <= y && yj > y) || (yj <= y && yi > y)) {
          xs.push(xi + ((y - yi) * (xj - xi)) / (yj - yi));
        }
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k < xs.length - 1; k += 2) {
        const ax = Math.max(0, Math.round(xs[k]));
        const bx = Math.min(this.w - 1, Math.round(xs[k + 1]));
        for (let x = ax; x <= bx; x++) this.data[y * this.w + x] = hex;
      }
    }
  }

  // Polygon filled with custom pixel shader fn(x, y, normY) -> hex
  polyShaded(pts, shaderFn) {
    if (pts.length < 3) return;
    let minY = Infinity, maxY = -Infinity;
    for (const [, y] of pts) {
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const y0 = Math.max(0, Math.floor(minY));
    const y1 = Math.min(this.h - 1, Math.ceil(maxY));
    const spanY = Math.max(1, maxY - minY);
    for (let y = y0; y <= y1; y++) {
      const xs = [];
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if ((yi <= y && yj > y) || (yj <= y && yi > y)) {
          xs.push(xi + ((y - yi) * (xj - xi)) / (yj - yi));
        }
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k < xs.length - 1; k += 2) {
        const ax = Math.max(0, Math.round(xs[k]));
        const bx = Math.min(this.w - 1, Math.round(xs[k + 1]));
        for (let x = ax; x <= bx; x++) {
          const c = shaderFn(x, y, (y - minY) / spanY);
          if (c) this.data[y * this.w + x] = c;
        }
      }
    }
  }

  // Composite another PixelGrid onto this one at (ox, oy)
  blit(src, ox = 0, oy = 0, flipX = false) {
    const ix = Math.round(ox), iy = Math.round(oy);
    for (let y = 0; y < src.h; y++) {
      const dy = iy + y;
      if (dy < 0 || dy >= this.h) continue;
      for (let x = 0; x < src.w; x++) {
        const c = src.data[y * src.w + (flipX ? (src.w - 1 - x) : x)];
        if (!c) continue;
        const dx = ix + x;
        if (dx < 0 || dx >= this.w) continue;
        this.data[dy * this.w + dx] = c;
      }
    }
  }

  // Selective colored outline (sel-out): warmer/lighter outline on sunlit top-left,
  // deep violet-indigo outline on shadowed bottom-right!
  applySelOut(litColor = P.AMBER_DARK, shadowColor = P.INK_VOID, insideOnly = false) {
    const snap = this.data.slice();
    const w = this.w, h = this.h;
    const isSolid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && snap[y * w + x] !== null;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!insideOnly) {
          if (snap[y * w + x] !== null) continue;
          const nU = isSolid(x, y - 1);
          const nD = isSolid(x, y + 1);
          const nL = isSolid(x - 1, y);
          const nR = isSolid(x + 1, y);
          if (nU || nD || nL || nR) {
            // Top-left facing edge gets softer colored sel-out; bottom-right gets deep void
            const isSunEdge = (nD || nR) && !(nU && nL);
            this.data[y * w + x] = isSunEdge ? litColor : shadowColor;
          }
        } else {
          if (snap[y * w + x] === null) continue;
          const eU = !isSolid(x, y - 1);
          const eD = !isSolid(x, y + 1);
          const eL = !isSolid(x - 1, y);
          const eR = !isSolid(x + 1, y);
          if (eU || eD || eL || eR) {
            const isSunEdge = (eU || eL) && !(eD || eR);
            this.data[y * w + x] = isSunEdge ? litColor : shadowColor;
          }
        }
      }
    }
  }

  // Add subtle golden sunset rim light along left/top-facing interior edge pixels of a sprite
  applyRimLight(rimHex = P.GOLD_PALE, chance = 0.75) {
    const snap = this.data.slice();
    const w = this.w, h = this.h;
    const isSolid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && snap[y * w + x] !== null;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const cur = snap[y * w + x];
        if (!cur || cur === P.INK_VOID || cur === P.AMBER_DARK) continue;
        // Exposed on left or top-left to outline/air
        const leftIsBorder = !isSolid(x - 1, y) || snap[y * w + (x - 1)] === P.INK_VOID || snap[y * w + (x - 1)] === P.AMBER_DARK;
        const topIsBorder  = !isSolid(x, y - 1) || snap[(y - 1) * w + x] === P.INK_VOID || snap[(y - 1) * w + x] === P.AMBER_DARK;
        if ((leftIsBorder || topIsBorder) && hash2(x, y, 511) < chance) {
          // Only brighten pixels that aren't already brightest
          const [r, g, b] = hexToRgb(cur);
          const lum = r * 0.3 + g * 0.59 + b * 0.11;
          if (lum > 45 && lum < 235) {
            this.data[y * w + x] = rimHex;
          }
        }
      }
    }
  }

  // Studio warm lantern point-light pass (quantized strictly to MASTER_PALETTE!)
  applyPointLight(lx, ly, radius, lightRgb = [255, 195, 95], intensity = 0.55, dither = true) {
    const x0 = Math.max(0, Math.floor(lx - radius));
    const x1 = Math.min(this.w - 1, Math.ceil(lx + radius));
    const y0 = Math.max(0, Math.floor(ly - radius));
    const y1 = Math.min(this.h - 1, Math.ceil(ly + radius));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const cur = this.data[y * this.w + x];
        if (!cur) continue;
        const d = Math.hypot(x - lx, y - ly);
        if (d >= radius) continue;
        let falloff = (1 - d / radius);
        falloff = falloff * falloff * intensity;
        if (dither) falloff += (bayer(x, y) - 0.5) * 0.08;
        if (falloff <= 0.03) continue;
        const [r, g, b] = hexToRgb(cur);
        const nr = Math.min(255, r + lightRgb[0] * falloff);
        const ng = Math.min(255, g + lightRgb[1] * falloff);
        const nb = Math.min(255, b + lightRgb[2] * falloff);
        this.data[y * this.w + x] = nearestPalette(nr, ng, nb);
      }
    }
  }

  // Cast a diagonal cool twilight shadow onto existing solid pixels inside an ellipse
  applyGroundShadow(cx, cy, rx, ry, strength = 0.42) {
    const x0 = Math.max(0, Math.floor(cx - rx - 1));
    const x1 = Math.min(this.w - 1, Math.ceil(cx + rx + 1));
    const y0 = Math.max(0, Math.floor(cy - ry - 1));
    const y1 = Math.min(this.h - 1, Math.ceil(cy + ry + 1));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = (x - cx) / rx, dy = (y - cy) / ry;
        const d2 = dx * dx + dy * dy;
        if (d2 > 1.0) continue;
        const cur = this.data[y * this.w + x];
        if (!cur) continue;
        const f = (1 - d2 * 0.5) * strength;
        if (f < 0.14 && bayer(x, y) > f * 6) continue;
        const [r, g, b] = hexToRgb(cur);
        // Shift shadow toward deep twilight indigo (#1d1b3a)
        const nr = r * (1 - f) + 28 * f;
        const ng = g * (1 - f) + 27 * f;
        const nb = b * (1 - f) + 64 * f;
        this.data[y * this.w + x] = nearestPalette(nr, ng, nb);
      }
    }
  }

  // Write this PixelGrid into a piskel-mcp-server SDK Canvas (frame-safe!)
  writeToCanvas(canvas, ox = 0, oy = 0) {
    const ix = Math.round(ox), iy = Math.round(oy);
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const c = this.data[y * this.w + x];
        if (c) canvas.set(ix + x, iy + y, c);
      }
    }
  }

  toCanvas(CanvasCtor) {
    const c = new CanvasCtor(this.w, this.h);
    this.writeToCanvas(c, 0, 0);
    return c;
  }
}

// Reusable Studio Ramps
export const RAMPS = {
  SKY:      [P.NIGHT_DEEP, P.NIGHT_MID, P.DUSK_INDIGO, P.DUSK_VIOLET, P.DUSK_MAUVE, P.DUSK_ROSE, P.DUSK_CORAL, P.PEACH_CLOUD, P.GOLD_PALE],
  CLOUD:    [P.DUSK_INDIGO, P.DUSK_VIOLET, P.DUSK_MAUVE, P.DUSK_ROSE, P.DUSK_CORAL, P.PEACH_CLOUD, P.GOLD_PALE, P.SUN_CREAM],
  GOLD:     [P.AMBER_DARK, P.AMBER_UMBER, P.AMBER_RUST, P.GOLD_DEEP, P.GOLD_MID, P.GOLD_BRIGHT, P.GOLD_PALE, P.SUN_CREAM],
  SNOW:     [P.SNOW_VOID, P.SNOW_SHAD, P.SNOW_COOL, P.SNOW_MID, P.SNOW_LIGHT, P.SNOW_PALE, P.SNOW_WARM, P.SNOW_PURE],
  CRIMSON:  [P.CRIM_DARK, P.CRIM_SHAD, P.CRIM_MID, P.CRIM_MAIN, P.CRIM_BRIGHT, P.CRIM_GLOW, P.CRIM_PINK],
  PINE:     [P.PINE_DARK, P.PINE_SHAD, P.PINE_MID, P.JADE_DEEP],
  JADE:     [P.PINE_DARK, P.JADE_DEEP, P.JADE_MID, P.JADE_BRIGHT, P.JADE_PALE],
  BARK:     [P.BARK_DARK, P.BARK_MID, P.BARK_LIGHT, P.WOOD_WARM],
  STONE:    [P.SNOW_VOID, P.STONE_DARK, P.STONE_MID, P.STONE_LIGHT, P.STONE_EDGE, P.SNOW_PALE],
  STEEL:    [P.INK_VOID, P.STEEL_DARK, P.STEEL_MID, P.STEEL_LIGHT, P.STEEL_GLINT, P.SNOW_PURE],
  SKIN:     [P.SKIN_SHAD, P.SKIN_MID, P.SKIN_LIGHT, P.SKIN_HIGH],
  FIRE:     [P.CRIM_MAIN, P.EMBER_RED, P.EMBER_ORNG, P.GOLD_BRIGHT, P.GOLD_PALE, P.FLAME_CORE],
};
