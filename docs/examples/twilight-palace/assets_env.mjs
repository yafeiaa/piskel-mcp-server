// 「暮雪金殿 · Twilight Snow Palace」 v2.0 — Hi-Bit 32x32 Tileset, Architecture & Animated Props
import { P, RAMPS, PixelGrid, rampPick, bayer, hash2, noise2D, fbm } from './palette.mjs';

// =========================================================================
// 1. MODULAR 32x32 HI-BIT ENVIRONMENT TILESET
// =========================================================================

// Snow-capped carved white-marble terrace top tile (32x32), variant = 0,1,2
export function makeSnowMarbleTopTile(variant = 0) {
  const g = new PixelGrid(32, 32);
  const seed = 101 + variant * 37;

  // Base carved white marble & stone cornice underneath the snow (y = 7..31)
  for (let y = 7; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const n = fbm(x * 0.14 + variant * 3.1, y * 0.14, 3, seed);
      // Molded cornice bands: upper lip (9..12), recessed frieze (13..24), lower molding (25..31)
      let lit = 0.56 + (n - 0.5) * 0.22;
      if (y <= 9) lit -= 0.24; // deep shadow directly beneath overhanging snow
      else if (y === 10 || y === 11) lit += 0.16; // protruding marble lip catching light
      else if (y === 12) lit -= 0.22; // lip underside shadow
      else if (y >= 13 && y <= 25) {
        // Carved rectangular sunken relief panels (classic Xumizuo 须弥座)
        const px = x % 16;
        if (px === 0 || px === 15) lit -= 0.18;
        else if (px === 1 || y === 14) lit += 0.10;
        else if (px >= 3 && px <= 12 && y >= 16 && y <= 22) {
          // Recessed panel interior
          lit -= 0.14;
          if (y === 16 || px === 3) lit -= 0.12; // inner top-left cast shadow
          if (y === 22 || px === 12) lit += 0.12; // inner bottom-right rim
          // Subtle carved central lotus diamond motif
          const d = Math.abs(px - 7.5) + Math.abs(y - 19);
          if (d < 2.2) lit += 0.18;
          else if (d < 3.2) lit -= 0.08;
        }
      } else if (y === 26 || y === 27) {
        lit += 0.14; // lower molding ridge
      } else if (y === 28) {
        lit -= 0.20;
      } else {
        lit -= 0.12;
      }
      // Subtle organic marble grain variation (no repetitive diagonal stamp crack)
      if (variant === 1 && n < 0.34 && y > 13 && y < 25) {
        lit -= 0.08;
      }
      g.set(x, y, rampPick(RAMPS.SNOW, lit, x, y, 0.25));
    }
  }

  // Organic thick snow drift blanket across the top (y = 0..10, undulating overhang!)
  for (let x = 0; x < 32; x++) {
    const wave = Math.sin((x + variant * 11) * 0.22) * 1.6 + Math.sin((x + variant * 5) * 0.48) * 1.1;
    const topY = Math.max(0, Math.round(1.4 + Math.sin((x + variant * 9) * 0.19) * 1.0));
    const botY = Math.round(7.4 + wave);

    for (let y = topY; y <= botY; y++) {
      const frac = (y - topY) / Math.max(1, botY - topY);
      const n = noise2D(x * 0.22 + variant * 4, y * 0.25, seed + 19);
      let t;
      if (frac < 0.28) t = 0.96 - frac * 0.2 + (n - 0.5) * 0.10;       // SUN-KISSED SNOW CREST
      else if (frac < 0.65) t = 0.78 - (frac - 0.28) * 0.5 + (n - 0.5) * 0.12; // Soft snow body
      else t = 0.48 - (frac - 0.65) * 0.75 + (n - 0.5) * 0.10;        // Cool lavender-indigo underside
      // Warm golden sunset glaze along the very top sunlit edge
      if (y === topY && n > 0.45) {
        g.set(x, y, P.SNOW_PURE);
      } else if (y === topY + 1 && n > 0.62) {
        g.set(x, y, P.SNOW_WARM);
      } else {
        g.set(x, y, rampPick(RAMPS.SNOW, t, x, y, 0.22));
      }
    }
    // Crisp contact shadow right under snow overhang
    if (botY + 1 < 32) g.set(x, botY + 1, P.SNOW_VOID);
  }
  return g;
}

// Deep carved white-marble & stone masonry foundation block (32x32)
export function makeMarbleFoundationTile(variant = 0) {
  const g = new PixelGrid(32, 32);
  const seed = 211 + variant * 53;
  // Staggered weathered cut-stone ashlar courses (2 courses per 32px -> 16px high each)
  for (let y = 0; y < 32; y++) {
    const row = Math.floor(y / 16);
    const ly = y % 16;
    const offset = row === 0 ? 0 : 16;
    for (let x = 0; x < 32; x++) {
      const bx = (x + offset) % 32;
      const isMortar = ly === 0 || bx === 0;
      const n = fbm(x * 0.15 + variant * 2.5, y * 0.15, 3, seed);
      if (isMortar) {
        g.set(x, y, n > 0.5 ? P.SNOW_VOID : P.INK_VOID);
      } else {
        // Beveled stone block shading
        let lit = 0.34 + (n - 0.5) * 0.24;
        if (ly === 1 || bx === 1) lit += 0.22; // top-left sunlit bevel
        if (ly === 2 && n > 0.45) lit += 0.08;
        if (ly === 15 || bx === 31) lit -= 0.18; // bottom-right deep bevel
        // Slight per-block value shift so stones feel hand-laid
        const blockHash = hash2(Math.floor((x + offset) / 32) + variant * 7, row, seed);
        lit += (blockHash - 0.5) * 0.12;
        // Occasional frost dusting sitting in mortar shelf
        if (ly === 1 && n > 0.63) {
          g.set(x, y, P.SNOW_PALE);
        } else {
          g.set(x, y, rampPick(RAMPS.STONE, lit, x, y, 0.22));
        }
      }
    }
  }
  return g;
}

// Weathered Imperial Vermilion Palace Brick Wall (32x32)
export function makeCrimsonBrickTile(variant = 0) {
  const g = new PixelGrid(32, 32);
  const seed = 317 + variant * 41;
  for (let y = 0; y < 32; y++) {
    const row = Math.floor(y / 8);
    const ly = y % 8;
    const ox = (row & 1) * 8;
    for (let x = 0; x < 32; x++) {
      const bx = (x + ox) % 16;
      const n = fbm(x * 0.18 + variant * 3, y * 0.18, 3, seed);
      if (ly === 0 || bx === 0) {
        g.set(x, y, n > 0.55 ? P.CRIM_DARK : P.INK_VOID);
      } else {
        const bh = hash2(Math.floor((x + ox) / 16) + variant * 5, row, seed);
        let lit = 0.44 + (bh - 0.5) * 0.20 + (n - 0.5) * 0.18;
        if (ly === 1) lit += 0.16;
        if (bx === 1) lit += 0.10;
        if (ly === 7 || bx === 15) lit -= 0.16;
        // Occasional frost crystal clinging to brick ledge
        if (variant === 1 && ly === 1 && n > 0.72) {
          g.set(x, y, P.SNOW_LIGHT);
        } else {
          g.set(x, y, rampPick(RAMPS.CRIMSON, lit, x, y, 0.2));
        }
      }
    }
  }
  return g;
}

// Carved White-Marble Palace Balustrade Tile (32x32, transparent upper sky!)
export function makeMarbleBalustradeTile() {
  const g = new PixelGrid(32, 32);
  // Left carved lotus post (望柱) x = 1..8, y = 4..31
  for (let y = 8; y < 32; y++) {
    for (let x = 2; x <= 7; x++) {
      const nx = (x - 4.5) / 3;
      const n = noise2D(x * 0.3, y * 0.25, 401);
      let t = 0.62 - nx * 0.26 + (n - 0.5) * 0.10;
      if (y === 12 || y === 27) t -= 0.20;
      if (y === 13 || y === 28) t += 0.16;
      g.set(x, y, rampPick(RAMPS.SNOW, t, x, y, 0.15));
    }
  }
  // Carved cloud-head finial atop post (y = 3..8)
  g.shadedBlob(4.5, 6.2, 3.6, 2.5, RAMPS.SNOW, -0.65, -0.7, 0.05, 405);
  g.shadedBlob(4.5, 3.6, 2.4, 1.8, RAMPS.SNOW, -0.65, -0.7, 0.04, 407);
  // Snow puff resting on finial top
  g.ellipse(4.3, 2.6, 2.3, 1.1, P.SNOW_PURE);
  g.set(3, 2, P.SUN_CREAM);

  // Horizontal upper & lower carved rails (x = 8..31)
  for (let x = 8; x < 32; x++) {
    // Snow cushion resting on top rail (y = 11..13)
    const sh = Math.round(Math.sin(x * 0.32) * 0.6);
    g.set(x, 11 + sh, P.SNOW_PURE);
    g.set(x, 12 + sh, P.SNOW_WARM);
    // Upper stone rail (y = 13..15)
    g.set(x, 13, P.SNOW_PALE);
    g.set(x, 14, P.SNOW_MID);
    g.set(x, 15, P.SNOW_SHAD);
    // Carved relief panel (y = 16..27)
    for (let y = 16; y <= 27; y++) {
      const isBorder = y === 16 || y === 27 || x === 9 || x === 30;
      const isCarving = (y === 21 || y === 22) && x >= 14 && x <= 25;
      const isDiamond = Math.abs(x - 19.5) + Math.abs(y - 21.5) <= 3.2;
      let t = 0.50;
      if (isBorder) t = 0.66;
      else if (isDiamond) t = (x < 20) ? 0.78 : 0.42;
      else if (isCarving) t = 0.62;
      else t = 0.34 + (noise2D(x * 0.25, y * 0.25, 419) - 0.5) * 0.14;
      g.set(x, y, rampPick(RAMPS.SNOW, t, x, y, 0.15));
    }
    // Lower stone plinth (y = 28..31)
    g.set(x, 28, P.SNOW_PALE);
    g.set(x, 29, P.SNOW_LIGHT);
    g.set(x, 30, P.SNOW_COOL);
    g.set(x, 31, P.SNOW_VOID);
  }
  // Subtle crisp sel-out on post & top edge
  for (let y = 5; y < 32; y++) {
    g.set(1, y, P.SNOW_VOID);
    g.set(8, y, P.SNOW_VOID);
  }
  return g;
}

// Golden Glazed-Tile Roof Tile (32x32) with curved ribs, snow pockets, and jade dougong bracket
export function makeGlazedRoofTile() {
  const g = new PixelGrid(32, 32);
  // Sloped golden glazed roof tiles (y = 2..22)
  for (let y = 2; y <= 22; y++) {
    const slope = (y - 2) / 20;
    for (let x = 0; x < 32; x++) {
      // Individual cylindrical tile ribs every 4px
      const rx = x % 4;
      let t = 0.35 + (1 - slope) * 0.32;
      if (rx === 0) t -= 0.26;      // trough shadow
      else if (rx === 1) t += 0.26; // sunlit gold crest
      else if (rx === 2) t += 0.10; // warm body
      else t -= 0.10;               // right roll-off
      // Horizontal overlapping tile ridges every 6px
      if (y % 6 === 0) t -= 0.18;
      if (y % 6 === 1) t += 0.15;
      // Snow drifted along upper-left troughs
      const snowN = noise2D(x * 0.25, y * 0.25, 509);
      if (y < 9 && snowN > 0.42 + y * 0.04) {
        g.set(x, y, y < 5 ? P.SNOW_PURE : P.SNOW_PALE);
      } else {
        g.set(x, y, rampPick(RAMPS.GOLD, t, x, y, 0.18));
      }
    }
  }
  // Eave lip drip tiles (瓦当) at y = 22..24
  for (let x = 0; x < 32; x++) {
    const rx = x % 4;
    g.set(x, 22, rx === 1 ? P.SUN_CREAM : rx === 2 ? P.GOLD_BRIGHT : P.AMBER_UMBER);
    g.set(x, 23, rx === 1 || rx === 2 ? P.GOLD_MID : P.AMBER_DARK);
    g.set(x, 24, P.INK_VOID);
  }
  // Intricate Imperial Teal-Jade & Gold Dougong Brackets (斗拱) beneath eave shadow (y = 25..31)
  for (let y = 25; y <= 31; y++) {
    for (let x = 0; x < 32; x++) {
      if (y === 25) g.set(x, y, P.PINE_DARK);
      else if (y === 26 || y === 27) {
        const bx = x % 8;
        g.set(x, y, (bx >= 2 && bx <= 5) ? (y === 26 ? P.JADE_MID : P.JADE_DEEP) : P.PINE_DARK);
      } else if (y === 28) {
        g.set(x, y, (x % 4 === 1) ? P.GOLD_MID : P.JADE_DEEP);
      } else if (y === 29) {
        g.set(x, y, P.AMBER_UMBER);
      } else if (y === 30) {
        g.set(x, y, (x % 8 < 6) ? P.CRIM_MAIN : P.CRIM_DARK);
      } else {
        g.set(x, y, P.CRIM_DARK);
      }
    }
  }
  return g;
}

// Floating snow-dusted imperial timber-and-marble platform deck (32x32, transparent below y=16)
export function makeFloatingBridgeTile() {
  const g = new PixelGrid(32, 32);
  // Snow top blanket (y = 2..6)
  for (let x = 0; x < 32; x++) {
    const b = Math.round(5.4 + Math.sin(x * 0.25) * 1.1);
    for (let y = 2; y <= b; y++) {
      g.set(x, y, y === 2 ? P.SNOW_PURE : y === 3 ? P.SNOW_WARM : y === 4 ? P.SNOW_PALE : P.SNOW_MID);
    }
    g.set(x, b + 1, P.AMBER_DARK);
  }
  // Vermilion lacquered beam with gilded studs (y = 7..13)
  for (let x = 0; x < 32; x++) {
    g.set(x, 7, P.CRIM_BRIGHT);
    g.set(x, 8, P.CRIM_MAIN);
    g.set(x, 9, P.CRIM_MAIN);
    g.set(x, 10, P.CRIM_MID);
    g.set(x, 11, P.CRIM_SHAD);
    g.set(x, 12, P.GOLD_MID);
    g.set(x, 13, P.AMBER_DARK);
    // Gold ornamental rivets every 8px
    if (x % 8 === 4) {
      g.set(x, 8, P.GOLD_PALE);
      g.set(x, 9, P.GOLD_MID);
      g.set(x + 1, 9, P.AMBER_RUST);
    }
  }
  // Carved jade-teal corbel brackets underneath (y = 14..18)
  for (const cx of [6, 22]) {
    g.rect(cx, 14, 6, 2, P.JADE_DEEP);
    g.rect(cx + 1, 14, 4, 1, P.JADE_MID);
    g.rect(cx + 1, 16, 4, 2, P.PINE_SHAD);
    g.rect(cx + 2, 18, 2, 1, P.INK_VOID);
  }
  return g;
}

// =========================================================================
// 2. HERO ARCHITECTURAL SET-PIECE: GRAND IMPERIAL GOLDEN-ROOF PALACE HALL
//    (256 x 124 — Double-tiered curved glazed-gold roofs, glowing windows,
//     carved white-marble terraces, matching the Forbidden City aesthetic!)
// =========================================================================
export function makeGrandPalaceHall() {
  const W = 256, H = 124;
  const g = new PixelGrid(W, H);
  const cx = W / 2;

  // Helper to draw a true catenary curved Chinese imperial glazed-tile roof!
  const drawTieredRoof = (yTop, yBot, halfTop, halfBot, upturnedLift, drawRidgeBeasts = true) => {
    const height = yBot - yTop;
    for (let y = yTop; y <= yBot + 4; y++) {
      const v = Math.max(0, Math.min(1, (y - yTop) / height));
      // Smooth concave flare outward toward the eaves
      const flare = Math.pow(v, 1.35);
      const halfW = halfTop + (halfBot - halfTop) * flare;
      const xStart = Math.round(cx - halfW);
      const xEnd = Math.round(cx + halfW);

      for (let x = xStart; x <= xEnd; x++) {
        const dxNorm = Math.abs(x - cx) / Math.max(1, halfW);
        // Upward sweeping flying eaves curve at outer ends!
        const eaveLift = Math.pow(Math.max(0, dxNorm - 0.52) / 0.48, 2.2) * upturnedLift * (0.35 + 0.65 * v);
        const py = Math.round(y - eaveLift);
        if (py < 0 || py >= H || y > yBot) continue;

        // Cylindrical tile flutes radiating slightly with perspective
        const ribFreq = 3.2;
        const ribPhase = ((x - cx) / (1 + v * 0.08)) / ribFreq;
        const ribFrac = ribPhase - Math.floor(ribPhase);

        // Golden-hour sunlight from upper-left: left slope glows bright gold, right slope warmer amber
        const sunSide = (cx - x) / Math.max(1, halfBot); // +1 left, -1 right
        let lit = 0.54 + sunSide * 0.16 + (1 - v) * 0.14;
        if (ribFrac < 0.25) lit -= 0.22;      // deep flute shadow
        else if (ribFrac < 0.55) lit += 0.22; // bright sunlit cylinder ridge
        else if (ribFrac < 0.80) lit += 0.06;
        else lit -= 0.10;

        // Subtle horizontal tile overlap steps
        if (Math.floor((y - yTop) % 4) === 0) lit -= 0.10;

        // Crisp snow settled naturally along the very top ridge & subtle upper eave pockets
        const sn = fbm(x * 0.16, py * 0.18, 2, 701);
        const ridgeSnow = (v < 0.14 && sn > 0.44);
        const eaveSnow = (v > 0.80 && v < 0.90 && sn > 0.70);
        if ((ridgeSnow || eaveSnow) && ribFrac > 0.20) {
          g.set(x, py, sunSide > 0 ? P.SNOW_WARM : P.SNOW_PALE);
        } else {
          g.set(x, py, rampPick(RAMPS.GOLD, lit, x, py, 0.18));
        }

        // Crisp gilded eave lip & deep dark under-eave shadow at bottom edge of roof
        if (y === yBot) {
          g.set(x, py, ribFrac < 0.5 ? P.SUN_CREAM : P.GOLD_BRIGHT);
          g.set(x, py + 1, P.AMBER_UMBER);
          g.set(x, py + 2, P.INK_VOID);
        }
      }
    }

    // Main horizontal gold roof ridge (正脊) + golden dragon finials (鸱吻)
    for (let x = Math.round(cx - halfTop); x <= Math.round(cx + halfTop); x++) {
      g.set(x, yTop - 2, P.SUN_CREAM);
      g.set(x, yTop - 1, P.GOLD_BRIGHT);
      g.set(x, yTop, P.AMBER_RUST);
    }
    if (drawRidgeBeasts) {
      for (const side of [-1, 1]) {
        const bx = Math.round(cx + side * (halfTop - 1));
        g.rect(bx - 1, yTop - 7, 3, 6, P.GOLD_BRIGHT);
        g.set(bx, yTop - 8, P.SUN_CREAM);
        g.set(bx + side, yTop - 6, P.GOLD_MID);
        g.set(bx - side, yTop - 5, P.AMBER_RUST);
      }
    }
  };

  // --- Side Wing Pavilions (left & right lower halls) ---
  for (const side of [-1, 1]) {
    const wx = side < 0 ? 4 : W - 52;
    // Wing red walls
    g.rect(wx + 4, 88, 40, 26, P.CRIM_SHAD);
    g.rect(wx + 5, 89, 38, 24, P.CRIM_MID);
    // Warm glowing wing windows
    for (let i = 0; i < 3; i++) {
      const winX = wx + 9 + i * 11;
      g.rect(winX, 94, 7, 10, P.AMBER_DARK);
      g.rect(winX + 1, 95, 5, 8, P.GOLD_DEEP);
      g.rect(winX + 2, 96, 3, 6, P.GOLD_PALE);
      g.line(winX + 3, 95, winX + 3, 102, P.AMBER_UMBER);
      g.line(winX + 1, 99, winX + 5, 99, P.AMBER_UMBER);
    }
    // Wing golden curved mini-roof
    for (let y = 76; y <= 88; y++) {
      const v = (y - 76) / 12;
      const x0 = Math.round(wx + 8 - v * 8);
      const x1 = Math.round(wx + 40 + v * 8);
      for (let x = x0; x <= x1; x++) {
        const lit = 0.42 + (x % 3 === 1 ? 0.22 : -0.10) + (1 - v) * 0.14;
        g.set(x, y, rampPick(RAMPS.GOLD, lit, x, y, 0.15));
      }
    }
    g.rect(wx + 2, 88, 44, 2, P.PINE_DARK);
  }

  // --- Main Hall Lower Body (Crimson Colonnade + Warm Glowing Lattice Doors) ---
  const bodyX0 = 48, bodyX1 = W - 48;
  // Deep shadow under eaves + ornate teal/gold dougong frieze (y = 66..74)
  for (let x = bodyX0; x <= bodyX1; x++) {
    g.set(x, 66, P.INK_VOID);
    g.set(x, 67, P.PINE_DARK);
    g.set(x, 68, (x % 6 < 4) ? P.JADE_DEEP : P.PINE_DARK);
    g.set(x, 69, (x % 6 === 2) ? P.JADE_BRIGHT : (x % 6 < 4) ? P.JADE_MID : P.PINE_SHAD);
    g.set(x, 70, (x % 3 === 1) ? P.GOLD_MID : P.PINE_DARK);
    g.set(x, 71, P.AMBER_DARK);
  }
  // Crimson hall wall + 7 bays of glowing imperial lattice doors/windows (y = 72..100)
  for (let y = 72; y <= 100; y++) {
    for (let x = bodyX0 + 2; x <= bodyX1 - 2; x++) {
      const n = noise2D(x * 0.2, y * 0.2, 733);
      const lit = 0.30 + (cx - x) / 300 + (n - 0.5) * 0.14;
      g.set(x, y, rampPick(RAMPS.CRIMSON, lit, x, y, 0.15));
    }
  }
  // 8 Crimson lacquered pillars + 7 warm backlit lattice bays
  const bayCount = 7;
  const bayW = Math.floor((bodyX1 - bodyX0 - 8) / bayCount);
  for (let i = 0; i <= bayCount; i++) {
    const px = bodyX0 + 4 + i * bayW;
    // Pillar with sunlit left highlight & shadow right
    g.rect(px, 71, 4, 30, P.CRIM_MID);
    g.rect(px, 71, 1, 30, P.CRIM_BRIGHT);
    g.rect(px + 3, 71, 1, 30, P.CRIM_DARK);
    // White marble pillar base
    g.rect(px - 1, 99, 6, 2, P.SNOW_PALE);

    if (i < bayCount) {
      const wx = px + 5;
      const ww = bayW - 6;
      const isCenterDoor = i === 3;
      // Warm interior palace radiance glowing through ornate wooden lattice!
      g.rect(wx, 75, ww, 23, P.AMBER_DARK);
      for (let yy = 76; yy <= 96; yy++) {
        for (let xx = wx + 1; xx < wx + ww - 1; xx++) {
          const distC = Math.hypot((xx - (wx + ww * 0.5)) / (ww * 0.5), (yy - 85) / 11);
          const glowT = Math.max(0.18, (isCenterDoor ? 0.92 : 0.78) - distC * 0.45);
          // Delicate wooden lattice grid lines
          if ((xx - wx) % 4 === 0 || (yy - 75) % 5 === 0) {
            g.set(xx, yy, P.AMBER_UMBER);
          } else {
            g.set(xx, yy, rampPick(RAMPS.GOLD, glowT, xx, yy, 0.2));
          }
        }
      }
      // Solid red wooden lower dado panel on doors
      g.rect(wx + 1, 93, ww - 2, 5, P.CRIM_SHAD);
      g.rect(wx + 2, 94, ww - 4, 3, P.CRIM_MID);
    }
  }

  // --- Lower Roof Tier (y = 46..66) ---
  drawTieredRoof(47, 66, 68, 92, 9, false);

  // --- Upper Clerestory & Imperial Plaque 「金殿」 (y = 38..48) ---
  g.rect(cx - 58, 39, 116, 10, P.PINE_DARK);
  for (let x = cx - 56; x <= cx + 56; x++) {
    g.set(x, 41, (x % 5 < 3) ? P.JADE_MID : P.PINE_DARK);
    g.set(x, 42, (x % 5 === 1) ? P.JADE_BRIGHT : P.JADE_DEEP);
    g.set(x, 44, (x % 4 === 1) ? P.GOLD_MID : P.CRIM_DARK);
  }
  // Ornate Vertical Golden Imperial Name Plaque (匾额) centered between tiers
  g.rect(cx - 7, 36, 14, 18, P.GOLD_BRIGHT);
  g.rect(cx - 6, 37, 12, 16, P.NIGHT_DEEP);
  g.rect(cx - 5, 38, 10, 14, P.NIGHT_MID);
  // Crisp stylized gold calligraphy strokes inside plaque
  g.line(cx - 2, 41, cx + 2, 41, P.GOLD_PALE);
  g.line(cx, 40, cx, 45, P.GOLD_PALE);
  g.line(cx - 3, 44, cx + 3, 44, P.GOLD_MID);
  g.line(cx - 2, 48, cx + 2, 48, P.GOLD_PALE);
  g.line(cx, 47, cx, 50, P.GOLD_BRIGHT);

  // --- Upper Main Roof Tier (y = 14..40) ---
  drawTieredRoof(16, 40, 46, 74, 11, true);

  // --- Three-Tier White Marble Imperial Terrace & Central Dragon Stairway (y = 100..123) ---
  for (let tier = 0; tier < 3; tier++) {
    const ty = 100 + tier * 8;
    const tx0 = 26 - tier * 10;
    const tx1 = W - 26 + tier * 10;
    // Snow-dusted top balustrade line
    for (let x = tx0; x <= tx1; x++) {
      const isPost = (x - tx0) % 10 === 0 || (x - tx0) % 10 === 1;
      g.set(x, ty - 2, isPost ? P.SNOW_PURE : null);
      g.set(x, ty - 1, isPost ? P.SNOW_WARM : P.SNOW_PALE);
      g.set(x, ty, P.SNOW_PURE);
      g.set(x, ty + 1, P.SNOW_PALE);
      g.set(x, ty + 2, isPost ? P.SNOW_LIGHT : P.SNOW_MID);
      g.set(x, ty + 3, P.SNOW_COOL);
      g.set(x, ty + 4, P.SNOW_SHAD);
      g.set(x, ty + 5, (x % 8 === 0) ? P.SNOW_VOID : P.SNOW_COOL);
      g.set(x, ty + 6, P.SNOW_SHAD);
      g.set(x, ty + 7, P.SNOW_VOID);
    }
  }
  // Central ceremonial white-marble stairway descending toward viewer (catching golden light!)
  for (let y = 100; y < H; y++) {
    const prog = (y - 100) / 24;
    const halfStair = Math.round(14 + prog * 10);
    const stepShade = (y % 3 === 0) ? P.SNOW_PURE : (y % 3 === 1) ? P.GOLD_PALE : P.SNOW_MID;
    for (let x = cx - halfStair; x <= cx + halfStair; x++) {
      if (Math.abs(x - cx) >= halfStair - 2) {
        g.set(x, y, x < cx ? P.SNOW_WARM : P.SNOW_COOL); // angled marble stair walls
      } else if (Math.abs(x - cx) <= 4) {
        // Central carved dragon ramp (丹陛)
        g.set(x, y, (y % 2 === 0 && Math.abs(x - cx) < 3) ? P.GOLD_PALE : P.SNOW_PALE);
      } else {
        g.set(x, y, stepShade);
      }
    }
  }

  return g;
}

// =========================================================================
// 3. OVERHANGING SNOW-LADEN ANCIENT PINE BOUGH (128 x 104)
//    Directly inspired by the painterly snow-draped pine framing the right!
// =========================================================================
export function makeSnowLadenPine() {
  const g = new PixelGrid(128, 104);

  // Gnarled ancient branches curving gracefully from right edge (x=127) toward upper-left
  g.taperedStroke([[127, 46], [102, 40], [74, 38], [46, 48], [22, 54]], 6.0, 1.8, RAMPS.BARK, -0.4, -0.8);
  g.taperedStroke([[116, 42], [94, 24], [66, 16], [42, 18]], 4.2, 1.4, RAMPS.BARK, -0.4, -0.8);
  g.taperedStroke([[92, 39], [80, 56], [62, 64]], 3.2, 1.2, RAMPS.BARK, -0.4, -0.8);
  g.taperedStroke([[127, 26], [108, 14], [88, 8]], 3.6, 1.3, RAMPS.BARK, -0.4, -0.8);

  // Helper: sculpt an organic feathery Chinese black-pine needle cluster with broken nestled snow!
  const drawPinePad = (cx, cy, rx, ry, seed) => {
    const x0 = Math.floor(cx - rx - 4), x1 = Math.ceil(cx + rx + 4);
    const y0 = Math.floor(cy - ry - 4), y1 = Math.ceil(cy + ry + 5);
    // 1. Rich jagged feathery pine-needle cluster silhouette (denser & deeper below)
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = (x - cx) / rx, dy = (y - cy) / (ry * 1.18);
        const r2 = dx * dx + dy * dy;
        // High-frequency radial needle tufts for authentic pine foliage silhouette!
        const ang = Math.atan2(dy, dx);
        const needleTuft = Math.sin(ang * 11 + seed) * 0.16 + (fbm(x * 0.42, y * 0.42, 2, seed) - 0.5) * 0.72;
        if (r2 <= 1.02 + needleTuft) {
          const t = Math.max(0, Math.min(1, 0.65 - dy * 0.55 - dx * 0.20 + needleTuft * 0.45));
          const isCrevice = dy > 0.25 && needleTuft < -0.04;
          g.set(x, y, isCrevice ? P.INK_VOID : rampPick(RAMPS.PINE, t, x, y, 0.22));
        }
      }
    }
    // 2. Broken organic snow clumps nestled along the upper pine boughs (NOT smooth pancakes!)
    const snowCy = cy - ry * 0.40;
    const snowRx = rx * 0.84;
    const snowRy = ry * 0.46;
    for (let y = Math.floor(snowCy - snowRy - 2); y <= Math.ceil(snowCy + snowRy + 3); y++) {
      for (let x = Math.floor(cx - snowRx - 2); x <= Math.ceil(cx + snowRx + 2); x++) {
        const dx = (x - cx) / snowRx, dy = (y - snowCy) / snowRy;
        const n = (fbm(x * 0.36, y * 0.36, 2, seed + 55) - 0.5) * 0.88;
        if (dx * dx + dy * dy <= 0.82 + n) {
          // Leave occasional dark pine needle tips poking through the snow!
          if (dy > 0.25 && hash2(x, y, seed + 88) > 0.68) continue;
          const lit = 0.68 - dy * 0.46 - dx * 0.22 + n * 0.28;
          if (lit > 0.88) g.set(x, y, P.SNOW_PURE);
          else if (lit > 0.74) g.set(x, y, P.SNOW_WARM);
          else g.set(x, y, rampPick(RAMPS.SNOW, lit, x, y, 0.22));
        }
      }
    }
  };

  // Layered pads from back to front for lush organic depth
  drawPinePad(112, 10, 20, 8, 801);
  drawPinePad(88, 11, 18, 7, 807);
  drawPinePad(66, 17, 19, 8, 813);
  drawPinePad(42, 20, 16, 7, 819);
  drawPinePad(114, 34, 22, 9, 825);
  drawPinePad(88, 35, 20, 8, 831);
  drawPinePad(60, 42, 18, 8, 837);
  drawPinePad(34, 51, 17, 7, 843);
  drawPinePad(16, 56, 12, 6, 849);
  drawPinePad(76, 58, 16, 7, 855);
  drawPinePad(58, 65, 13, 6, 861);

  return g;
}

// =========================================================================
// 4. HIGH-CRAFT ANIMATED INTERACTIVE PROPS (6 FRAMES EACH)
// =========================================================================

// A. Ornate Imperial Hanging Palace Lantern (48 x 64 x 6f)
export function makePalaceLanternFrames() {
  const frames = [];
  for (let f = 0; f < 6; f++) {
    const g = new PixelGrid(48, 64);
    const phase = (f / 6) * Math.PI * 2;
    const sway = Math.round(Math.sin(phase) * 1.1);
    const pulse = 0.5 + 0.5 * Math.sin(phase * 2);
    const cx = 24 + Math.round(sway * 0.5);

    // 1. Soft atmospheric warm glow halo behind the lantern (dithered radial light)
    const haloR = 20 + pulse * 3;
    for (let y = 10; y < 52; y++) {
      for (let x = 4; x < 44; x++) {
        const d = Math.hypot(x - cx, (y - 29) * 0.92);
        if (d < haloR) {
          const strength = Math.pow(1 - d / haloR, 1.9) * (0.48 + pulse * 0.16);
          if (strength > bayer(x, y) * 0.55) {
            g.set(x, y, strength > 0.35 ? P.GOLD_BRIGHT : strength > 0.22 ? P.GOLD_MID : P.DUSK_CORAL);
          }
        }
      }
    }

    // 2. Hanging iron-gold cord & ornate top ring (y = 0..11)
    g.line(24, 0, cx, 11, P.AMBER_UMBER, 1);
    g.line(23, 0, cx - 1, 11, P.GOLD_MID, 1);
    g.ellipse(cx, 11, 2.5, 2.2, P.GOLD_BRIGHT);
    g.set(cx, 11, P.INK_VOID);

    // 3. Curved gilded palace canopy cap (y = 12..18)
    for (let y = 13; y <= 18; y++) {
      const v = (y - 13) / 5;
      const hw = Math.round(4 + v * 9);
      for (let x = cx - hw; x <= cx + hw; x++) {
        const dx = (x - cx) / Math.max(1, hw);
        const lit = 0.55 - dx * 0.28 + (1 - v) * 0.20;
        g.set(x, y, rampPick(RAMPS.GOLD, lit, x, y, 0.15));
      }
    }
    // Upturned little gold eave tips on the lantern cap
    g.set(cx - 14, 17, P.GOLD_PALE); g.set(cx - 13, 18, P.GOLD_MID);
    g.set(cx + 14, 17, P.GOLD_MID);  g.set(cx + 13, 18, P.AMBER_RUST);
    g.rect(cx - 12, 19, 25, 1, P.AMBER_DARK);

    // 4. Sculpted glowing red-gold hexagonal silk lantern body (y = 20..41)
    for (let y = 20; y <= 41; y++) {
      const ny = (y - 30.5) / 11;
      const hw = Math.round(11.5 * Math.sqrt(Math.max(0.25, 1 - ny * ny * 0.45)));
      for (let x = cx - hw; x <= cx + hw; x++) {
        const nx = (x - cx) / Math.max(1, hw);
        const distCore = Math.hypot(nx * 0.85, (ny + 0.05) * 0.9);
        // Inner candle flame radiates golden-white center fading to glowing coral-vermilion edges!
        const heat = Math.max(0, 1.05 - distCore * 1.08 + pulse * 0.14);
        if (heat > 0.85) g.set(x, y, P.FLAME_CORE);
        else if (heat > 0.70) g.set(x, y, P.SUN_CREAM);
        else if (heat > 0.55) g.set(x, y, P.GOLD_PALE);
        else if (heat > 0.40) g.set(x, y, P.GOLD_BRIGHT);
        else if (heat > 0.26) g.set(x, y, P.CRIM_GLOW);
        else if (heat > 0.14) g.set(x, y, P.CRIM_BRIGHT);
        else g.set(x, y, P.CRIM_MAIN);
      }
      // Carved dark-bronze vertical lantern ribs (3D curved ribs)
      for (const ribF of [-1, -0.45, 0.45, 1]) {
        const rx = Math.round(cx + ribF * hw);
        g.set(rx, y, Math.abs(ribF) === 1 ? P.AMBER_DARK : P.AMBER_UMBER);
      }
    }

    // 5. Gilded lower rim & lotus base (y = 41..45)
    g.rect(cx - 9, 41, 19, 2, P.GOLD_MID);
    g.rect(cx - 8, 41, 12, 1, P.GOLD_PALE);
    g.rect(cx - 6, 43, 13, 2, P.AMBER_RUST);
    g.rect(cx - 3, 45, 7, 2, P.GOLD_BRIGHT);

    // 6. Flowing swaying crimson-and-gold silk tassel (y = 47..60)
    const tx = cx + sway;
    g.taperedStroke([[cx, 47], [cx + sway * 0.5, 53], [tx + sway * 0.4, 59]], 2.1, 1.2, RAMPS.GOLD, -0.6, -0.5);
    g.line(cx - 1, 49, tx - 2, 58, P.CRIM_BRIGHT);
    g.line(cx + 1, 49, tx + 2, 57, P.CRIM_MAIN);
    g.set(cx, 48, P.SUN_CREAM);

    frames.push(g);
  }
  return frames;
}

// B. Carved Marble & Gilded Checkpoint Incense Brazier (48 x 64 x 6f)
export function makeImperialBrazierFrames() {
  const frames = [];
  for (let f = 0; f < 6; f++) {
    const g = new PixelGrid(48, 64);
    const phase = (f / 6) * Math.PI * 2;
    const pulse = 0.5 + 0.5 * Math.sin(phase);
    const cx = 24;

    // 1. Carved white-marble octagonal pedestal base (y = 44..61)
    for (let y = 44; y <= 61; y++) {
      const hw = y >= 57 ? 16 : y >= 52 ? 13 : y >= 47 ? 11 : 13;
      for (let x = cx - hw; x <= cx + hw; x++) {
        const nx = (x - cx) / hw;
        const n = noise2D(x * 0.25, y * 0.25, 911);
        let t = 0.58 - nx * 0.28 + (n - 0.5) * 0.12;
        if (y === 44 || y === 52 || y === 57) t += 0.22;
        if (y === 46 || y === 56 || y === 61) t -= 0.20;
        g.set(x, y, rampPick(RAMPS.SNOW, t, x, y, 0.18));
      }
    }
    // Snow drifts resting on the pedestal ledges
    g.ellipse(cx - 12, 56, 3.5, 1.6, P.SNOW_PURE);
    g.ellipse(cx + 12, 56, 3.2, 1.5, P.SNOW_PALE);

    // 2. Sculpted ancient bronze tripod cauldron bowl (y = 28..45)
    for (let y = 29; y <= 44; y++) {
      const ny = (y - 34) / 10;
      const hw = Math.round(13.5 * Math.sqrt(Math.max(0.25, 1 - Math.max(0, ny) * ny * 0.72)));
      for (let x = cx - hw; x <= cx + hw; x++) {
        const nx = (x - cx) / Math.max(1, hw);
        let t = 0.36 - nx * 0.32 - ny * 0.14;
        // Carved gilded cloud band across belly (y = 33..36)
        if (y >= 33 && y <= 36) {
          const motif = ((x + 2) % 4 < 2) ? 0.28 : -0.10;
          t += motif;
        }
        g.set(x, y, rampPick(RAMPS.GOLD, t, x, y, 0.18));
      }
    }
    // Ornate curved dragon-ear handles on left & right of cauldron
    g.taperedStroke([[cx - 12, 32], [cx - 17, 29], [cx - 16, 35], [cx - 12, 36]], 1.8, 1.4, RAMPS.GOLD);
    g.taperedStroke([[cx + 12, 32], [cx + 17, 29], [cx + 16, 35], [cx + 12, 36]], 1.8, 1.4, RAMPS.GOLD);
    // Cauldron rim
    g.rect(cx - 14, 28, 29, 2, P.GOLD_BRIGHT);
    g.rect(cx - 13, 28, 16, 1, P.SUN_CREAM);

    // 3. Glowing red-hot coal bed inside rim (y = 25..28)
    g.ellipse(cx, 27, 11, 2.6, P.EMBER_RED);
    g.ellipse(cx - 1, 27, 8, 1.8, P.EMBER_ORNG);
    g.ellipse(cx, 26.8, 5, 1.2, P.GOLD_PALE);

    // 4. Stylized Painterly Pixel Flame Tongues + Floating Sparks (y = 6..26)
    const drawFlameTongue = (fx, baseY, h, w, offsetPhase) => {
      for (let y = Math.round(baseY - h); y <= baseY; y++) {
        const v = (baseY - y) / Math.max(1, h); // 0 at base, 1 at tip
        const wave = Math.sin(v * 4.5 - phase + offsetPhase) * (1.2 + v * 2.2);
        const curW = w * Math.pow(1 - v, 0.72);
        for (let x = Math.floor(fx + wave - curW); x <= Math.ceil(fx + wave + curW); x++) {
          const dist = Math.abs(x - (fx + wave)) / Math.max(0.5, curW);
          const heat = (1 - v * 0.55) * (1 - dist * 0.65) + pulse * 0.08;
          if (heat > 0.72) g.set(x, y, P.FLAME_CORE);
          else if (heat > 0.55) g.set(x, y, P.GOLD_PALE);
          else if (heat > 0.38) g.set(x, y, P.GOLD_BRIGHT);
          else if (heat > 0.24) g.set(x, y, P.EMBER_ORNG);
          else g.set(x, y, P.EMBER_RED);
        }
      }
    };
    drawFlameTongue(cx - 5, 26, 11 + Math.sin(phase) * 2, 3.6, 1.2);
    drawFlameTongue(cx + 5, 26, 10 + Math.cos(phase) * 2, 3.4, 2.5);
    drawFlameTongue(cx, 26, 17 + Math.sin(phase + 0.6) * 2.5, 5.2, 0);

    // Rising glowing ember sparks
    for (let s = 0; s < 4; s++) {
      const sp = ((f + s * 1.5) % 6) / 6;
      const sx = Math.round(cx + Math.sin(sp * 6.28 + s * 2.1) * (5 + s));
      const sy = Math.round(22 - sp * 18);
      if (sy > 2) g.set(sx, sy, sp < 0.5 ? P.FLAME_CORE : P.GOLD_BRIGHT);
    }

    g.applySelOut(P.AMBER_DARK, P.INK_VOID);
    frames.push(g);
  }
  return frames;
}

// C. Imperial Lacquered & Gilded Treasure Coffer (48 x 40 x 6f)
export function makeImperialChestFrames() {
  const frames = [];
  for (let f = 0; f < 6; f++) {
    const g = new PixelGrid(48, 40);
    // Open amount: 0 closed, 1..2 cracking open, 3..5 wide open glowing!
    const openFrac = f === 0 ? 0 : f === 1 ? 0.35 : f === 2 ? 0.75 : 1.0;
    const pulse = (f >= 3) ? (0.5 + 0.5 * Math.sin((f - 3) * 2.1)) : 0;
    const x0 = 9, x1 = 38, yBot = 36;

    // 1. Lower imperial lacquer chest body (y = 21..36)
    for (let y = 21; y <= yBot; y++) {
      for (let x = x0; x <= x1; x++) {
        const nx = (x - 23.5) / 15;
        const isGoldBand = x <= x0 + 2 || x >= x1 - 2 || y === 21 || y >= yBot - 1 || (x >= 21 && x <= 26 && y <= 27);
        if (isGoldBand) {
          const gt = 0.62 - nx * 0.25 - (y - 21) * 0.02;
          g.set(x, y, rampPick(RAMPS.GOLD, gt, x, y, 0.15));
        } else {
          const ct = 0.58 - nx * 0.24 - (y - 21) * 0.02 + (noise2D(x * 0.3, y * 0.3, 955) - 0.5) * 0.12;
          g.set(x, y, rampPick(RAMPS.CRIMSON, ct, x, y, 0.15));
        }
      }
    }
    // Ornate carved lotus lock emblem
    g.rect(22, 22, 4, 4, P.GOLD_PALE);
    g.rect(23, 23, 2, 2, P.AMBER_DARK);

    // 2. Radiant golden treasure spill when open!
    if (openFrac > 0.1) {
      const glowH = Math.round(openFrac * 12);
      for (let y = 21 - glowH; y <= 21; y++) {
        for (let x = x0 + 2; x <= x1 - 2; x++) {
          const dist = Math.hypot((x - 23.5) / 12, (21 - y) / Math.max(1, glowH));
          const t = Math.max(0, 1.05 - dist * 0.95 + pulse * 0.15);
          if (t > 0.22) {
            g.set(x, y, t > 0.8 ? P.FLAME_CORE : t > 0.6 ? P.SUN_CREAM : t > 0.4 ? P.GOLD_BRIGHT : P.GOLD_DEEP);
          }
        }
      }
    }

    // 3. Domed imperial lid (shifts upward & tilts open!)
    const lidLift = Math.round(openFrac * 10);
    const lidBot = 20 - lidLift;
    const lidH = Math.round(9 - openFrac * 3);
    for (let y = lidBot - lidH; y <= lidBot; y++) {
      const ny = (lidBot - y) / Math.max(1, lidH);
      const inset = Math.round(ny * ny * 3);
      for (let x = x0 + inset; x <= x1 - inset; x++) {
        const nx = (x - 23.5) / 15;
        const isGold = x <= x0 + inset + 2 || x >= x1 - inset - 2 || y === lidBot || y === lidBot - lidH || (x >= 22 && x <= 25);
        if (isGold) {
          g.set(x, y, rampPick(RAMPS.GOLD, 0.72 - nx * 0.22 + ny * 0.18, x, y, 0.15));
        } else {
          g.set(x, y, rampPick(RAMPS.CRIMSON, 0.65 - nx * 0.22 + ny * 0.20, x, y, 0.15));
        }
      }
    }
    // Snow dusted on top of closed lid
    if (openFrac === 0) {
      for (let x = x0 + 4; x <= x1 - 4; x++) {
        g.set(x, lidBot - lidH, P.SNOW_PURE);
        if (x % 3 !== 0) g.set(x, lidBot - lidH + 1, P.SNOW_PALE);
      }
    }
    // Floating sparkle motes on open frames
    if (f >= 2) {
      const sparks = [[15, 10 - (f % 3)], [24, 6 + (f % 2)], [33, 9 - ((f + 1) % 3)], [20, 13]];
      for (const [sx, sy] of sparks) {
        g.set(sx, sy, P.FLAME_CORE);
        g.set(sx - 1, sy, P.GOLD_PALE); g.set(sx + 1, sy, P.GOLD_PALE);
        g.set(sx, sy - 1, P.GOLD_PALE); g.set(sx, sy + 1, P.GOLD_PALE);
      }
    }

    g.applySelOut(P.AMBER_DARK, P.INK_VOID);
    frames.push(g);
  }
  return frames;
}
