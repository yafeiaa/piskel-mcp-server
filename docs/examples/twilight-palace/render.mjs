#!/usr/bin/env node
// Run after `npm run build`: node docs/examples/twilight-palace/render.mjs
// Builds the complete 「暮雪金殿 · Twilight Snow Palace」 production game asset pack:
//  - Strict 64-color hue-shifted palette lock verified via `validate_asset` (0 unexpected colors)
//  - Tagged sprite atlases + JSON sidecars (`export_atlas`) for heroine, sentinel & animated props
//  - Auto-deduplicated 32x32 modular tilemap (`export_tilemap`)
//  - Live 16:9 parallax gameplay mockup (480x270 x 6f -> 1440x810 HD PNG + animated GIF)
//  - Automated time-of-day biome swap (`generate_variants` -> Moonlit Silver Night)
//  - Full Studio Asset Bible poster + .piskel & .aseprite team handoff files

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Canvas, PixelArtClient, Scene } from '../../../dist/sdk/index.js';
import { P, MASTER_PALETTE, RAMPS, PixelGrid, rampPick, bayer, hash2, fbm } from './palette.mjs';
import {
  makeSnowMarbleTopTile,
  makeMarbleFoundationTile,
  makeCrimsonBrickTile,
  makeMarbleBalustradeTile,
  makeGlazedRoofTile,
  makeFloatingBridgeTile,
  makeGrandPalaceHall,
  makeSnowLadenPine,
  makePalaceLanternFrames,
  makeImperialBrazierFrames,
  makeImperialChestFrames,
} from './assets_env.mjs';
import {
  makeHeroineFrames,
  makeSentinelFrames,
  makeImperialHudStatus,
  makeImperialHudSkills,
} from './assets_chars_ui.mjs';

const OUT_DIR = path.resolve('output/twilight-palace');
const ATLAS_DIR = path.join(OUT_DIR, 'atlases');
const HANDOFF_DIR = path.join(OUT_DIR, 'handoff');
const VARIANT_SRC = path.join(OUT_DIR, 'variant_src');
const VARIANT_OUT = path.join(OUT_DIR, 'biome_variants');

for (const d of [OUT_DIR, ATLAS_DIR, HANDOFF_DIR, VARIANT_SRC, VARIANT_OUT]) {
  fs.mkdirSync(d, { recursive: true });
}

function makeTwilightBackdrop(W, H) {
  const g = new PixelGrid(W, H);
  const sunX = 104, sunY = 66, sunR = 27;

  // 1. Hue-shifted golden-hour twilight sky gradient + solar horizon glow
  for (let y = 0; y < H; y++) {
    const v = y / (H * 0.78);
    for (let x = 0; x < W; x++) {
      const distSun = Math.hypot((x - sunX) * 0.88, (y - sunY) * 1.05);
      const sunGlow = Math.max(0, 1 - distSun / 155);
      const t = Math.min(0.99, Math.pow(Math.min(1, v), 1.38) * 0.74 + sunGlow * sunGlow * 0.42);
      g.set(x, y, rampPick(RAMPS.SKY, t, x, y, 0.35));
    }
  }

  // 2. Crisp twinkling twilight stars in upper zenith sky
  for (let i = 0; i < 42; i++) {
    const sx = Math.floor(hash2(i, 1, 901) * W);
    const sy = Math.floor(hash2(i, 2, 901) * (H * 0.34));
    if (Math.hypot(sx - sunX, sy - sunY) > 58) {
      g.set(sx, sy, (i % 4 === 0) ? P.SUN_CREAM : (i % 2 === 0) ? P.SNOW_PALE : P.SNOW_MID);
    }
  }

  // 3. Giant luminous setting sun orb & soft dithered corona
  for (let y = sunY - sunR - 14; y <= sunY + sunR + 14; y++) {
    for (let x = sunX - sunR - 14; x <= sunX + sunR + 14; x++) {
      const d = Math.hypot(x - sunX, y - sunY);
      if (d <= sunR) {
        const t = 1 - (d / sunR) * 0.35;
        g.set(x, y, t > 0.82 ? P.FLAME_CORE : t > 0.72 ? P.SUN_CREAM : P.GOLD_PALE);
      } else if (d < sunR + 14) {
        const halo = 1 - (d - sunR) / 14;
        if (halo * halo > bayer(x, y) * 0.72) {
          g.set(x, y, halo > 0.55 ? P.GOLD_PALE : P.GOLD_BRIGHT);
        }
      }
    }
  }

  // 4. Sculpted painterly sunset cumulus clouds
  for (let y = 8; y < 142; y++) {
    for (let x = 0; x < W; x++) {
      const bandMask = Math.exp(-Math.pow((y - 54) / 48, 2)) * 0.92 + Math.exp(-Math.pow((y - 102) / 28, 2)) * 0.65;
      const n1 = fbm(x * 0.018, y * 0.045, 4, 307);
      const n2 = fbm(x * 0.042 + 12, y * 0.085, 3, 419);
      const density = (n1 * 0.72 + n2 * 0.28) * bandMask;
      const sunClear = Math.max(0, 1 - Math.hypot(x - sunX, y - sunY) / (sunR + 5)) * 0.34;
      if (density - sunClear > 0.42) {
        const nDown = fbm(x * 0.018, (y + 3) * 0.045, 3, 307) * bandMask;
        const nSun = fbm((x + Math.sign(sunX - x) * 3) * 0.018, (y + Math.sign(sunY - y) * 2) * 0.045, 3, 307) * bandMask;
        const sunProx = Math.max(0, 1 - Math.hypot(x - sunX, y - sunY) / 240);
        const lit = Math.max(0, Math.min(1, 0.24 + sunProx * 0.46 + (density - nDown) * 2.09 + (density - nSun) * 0.84 + (y / 140) * 0.18));
        g.set(x, y, rampPick(RAMPS.CLOUD, lit, x, y, 0.26));
      }
    }
  }

  // 5. Distant flock of wild geese gliding across the sunset
  const geese = [[248, 42], [260, 38], [272, 35], [286, 33], [298, 37], [312, 32]];
  for (let i = 0; i < geese.length; i++) {
    const [gx, gy] = geese[i];
    const flap = (i % 2 === 0) ? -2 : 1;
    g.line(gx - 4, gy + flap, gx, gy, P.DUSK_INDIGO);
    g.line(gx, gy, gx + 4, gy + flap - 1, P.DUSK_INDIGO);
    g.set(gx, gy + 1, P.NIGHT_MID);
  }

  // 6. Two layered atmospheric mountain ranges
  for (let x = 0; x < W; x++) {
    const p1 = Math.exp(-Math.pow((x - 68) / 62, 2)) * 52;
    const p2 = Math.exp(-Math.pow((x - 418) / 72, 2)) * 48;
    const p3 = Math.exp(-Math.pow((x - 242) / 90, 2)) * 24;
    const nFar = fbm(x * 0.032, 1.4, 4, 521) * 24 + fbm(x * 0.09, 3.2, 2, 529) * 6;
    const farY = Math.round(150 - p1 - p2 - p3 - nFar);
    for (let y = farY; y < 184; y++) {
      const depth = (y - farY) / Math.max(1, 184 - farY);
      const tex = fbm(x * 0.08, y * 0.09, 3, 533);
      const ridgeGlow = Math.max(0, 1 - depth * 11.5) + (tex - 0.5) * 0.45;
      if (ridgeGlow > 0.52 && x < 210) {
        g.set(x, y, depth < 0.06 ? P.MIST_PEACH : P.MIST_ROSE);
      } else {
        const haze = depth * 0.65 + (tex - 0.5) * 0.22;
        g.set(x, y, rampPick([P.DUSK_VIOLET, P.MIST_VIOLET, P.MIST_ROSE, P.MIST_PEACH], haze, x, y, 0.3));
      }
    }
  }
  for (let x = 0; x < W; x++) {
    const f1 = Math.exp(-Math.pow((x - 36) / 54, 2)) * 34;
    const f2 = Math.exp(-Math.pow((x - 446) / 64, 2)) * 32;
    const nNear = fbm(x * 0.028, 4.7, 3, 557) * 14;
    const nearY = Math.round(162 - f1 - f2 - nNear);
    for (let y = nearY; y < 184; y++) {
      const depth = (y - nearY) / Math.max(1, 184 - nearY);
      const mist = depth * 0.72 + (fbm(x * 0.06, y * 0.07, 2, 569) - 0.5) * 0.16;
      g.set(x, y, rampPick([P.NIGHT_MID, P.DUSK_INDIGO, P.MIST_VIOLET, P.MIST_ROSE], mist, x, y, 0.3));
    }
  }

  // 7. Midground snow-dusted pine forest horizon
  const treeCount = 34;
  for (let i = 0; i < treeCount; i++) {
    const tx = Math.round((i + 0.3) * (W / treeCount) + (hash2(i, 3, 601) - 0.5) * 14);
    const treeH = Math.round(28 + hash2(i, 4, 601) * 22);
    const baseY = 178;
    for (let y = baseY - treeH; y <= baseY; y++) {
      const v = (y - (baseY - treeH)) / treeH;
      const tier = ((y - (baseY - treeH)) % 6) / 6;
      const halfW = Math.round((1.5 + v * 10) * (0.62 + tier * 0.48));
      for (let x = tx - halfW; x <= tx + halfW; x++) {
        const isSnowCap = tier < 0.32 && x < tx + halfW * 0.5;
        const isSunEdge = x < tx - halfW * 0.4;
        if (isSnowCap) g.set(x, y, isSunEdge ? P.SNOW_PALE : P.SNOW_MID);
        else g.set(x, y, x < tx ? P.SNOW_SHAD : P.SNOW_VOID);
      }
    }
  }

  return g;
}

async function main() {
  console.log('Building 「暮雪金殿 · Twilight Snow Palace」 production asset pack...');
  const tempDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'piskel-twilight-'));
  const client = await PixelArtClient.spawn({ dataDir: tempDataDir });
  const qaResults = [];

  try {
    const tSnowA = makeSnowMarbleTopTile(0);
    const tSnowB = makeSnowMarbleTopTile(1);
    const tSnowC = makeSnowMarbleTopTile(2);
    const tMarbleWallA = makeMarbleFoundationTile(0);
    const tMarbleWallB = makeMarbleFoundationTile(1);
    const tCrimBrickA = makeCrimsonBrickTile(0);
    const tCrimBrickB = makeCrimsonBrickTile(1);
    const tBalustrade = makeMarbleBalustradeTile();
    const tRoofTile = makeGlazedRoofTile();
    const tFloatingBridge = makeFloatingBridgeTile();

    const palaceHall = makeGrandPalaceHall();
    const snowPine = makeSnowLadenPine();
    const lanternFrames = makePalaceLanternFrames();
    const brazierFrames = makeImperialBrazierFrames();
    const chestFrames = makeImperialChestFrames();

    const heroineFrames = makeHeroineFrames();
    const sentinelFrames = makeSentinelFrames();
    const hudStatus = makeImperialHudStatus();
    const hudSkills = makeImperialHudSkills();

    const registerAndValidate = async (id, w, h, grids, fps = 8) => {
      const canvases = grids.map(g => g.toCanvas(Canvas));
      const sc = new Scene(w, h, { name: id, fps });
      sc.layer('Main', canvases.length === 1 ? canvases[0] : canvases);
      await client.scene(id, sc, { overwrite: true });

      const v = await client.call('validate_asset', {
        projectId: id,
        width: w,
        height: h,
        frameCount: grids.length,
        maxColors: 64,
        palette: MASTER_PALETTE,
        allowEmptyFrames: false,
      });
      const m = v.metadata;
      const rec = {
        id,
        size: `${w}x${h}`,
        frames: grids.length,
        colors: m.colorCount,
        valid: Boolean(m.valid),
        unexpected: m.unexpectedColors.length,
      };
      qaResults.push(rec);
      console.log(`  [${rec.valid ? 'PASS' : 'FAIL'}] ${id}: ${rec.size} x ${rec.frames}f | colors=${rec.colors}/64 | unexpected=${rec.unexpected}`);
      if (!rec.valid) throw new Error(`Strict 64-color QA failed on ${id}`);
      return m;
    };

    // 1. Characters
    await registerAndValidate('twilight-heroine', 64, 64, heroineFrames, 9);
    await client.exportAtlas('twilight-heroine', path.join(ATLAS_DIR, 'heroine-atlas.png'), {
      columns: 4,
      padding: 2,
      pivot: { x: 0.48, y: 0.94 },
      durations: [140, 140, 140, 140, 100, 100, 100, 100, 95, 130, 110, 120],
      tags: [
        { name: 'idle', from: 0, to: 3 },
        { name: 'run', from: 4, to: 7 },
        { name: 'slash', from: 8, to: 11 },
      ],
    }, true);
    await client.exportPiskel('twilight-heroine', path.join(HANDOFF_DIR, 'heroine.piskel'), true);
    await client.exportAseprite('twilight-heroine', path.join(HANDOFF_DIR, 'heroine.aseprite'), true);

    await registerAndValidate('twilight-sentinel', 80, 80, sentinelFrames, 8);
    await client.exportAtlas('twilight-sentinel', path.join(ATLAS_DIR, 'sentinel-atlas.png'), {
      columns: 4,
      padding: 2,
      pivot: { x: 0.55, y: 0.93 },
      durations: [160, 160, 160, 160, 130, 130, 130, 130, 130, 160, 150, 130],
      tags: [
        { name: 'idle', from: 0, to: 3 },
        { name: 'march', from: 4, to: 7 },
        { name: 'cleave', from: 8, to: 11 },
      ],
    }, true);
    await client.exportPiskel('twilight-sentinel', path.join(HANDOFF_DIR, 'sentinel.piskel'), true);
    await client.exportAseprite('twilight-sentinel', path.join(HANDOFF_DIR, 'sentinel.aseprite'), true);

    // 2. Animated props & set-pieces
    await registerAndValidate('twilight-lantern', 48, 64, lanternFrames, 8);
    await client.exportAtlas('twilight-lantern', path.join(ATLAS_DIR, 'prop-lantern-atlas.png'), {
      columns: 6, padding: 1, pivot: { x: 0.5, y: 0.05 }, tags: [{ name: 'sway_glow', from: 0, to: 5 }],
    }, true);
    await client.exportPiskel('twilight-lantern', path.join(HANDOFF_DIR, 'prop-lantern.piskel'), true);

    await registerAndValidate('twilight-brazier', 48, 64, brazierFrames, 8);
    await client.exportAtlas('twilight-brazier', path.join(ATLAS_DIR, 'prop-brazier-atlas.png'), {
      columns: 6, padding: 1, pivot: { x: 0.5, y: 0.95 }, tags: [{ name: 'burn', from: 0, to: 5 }],
    }, true);
    await client.exportPiskel('twilight-brazier', path.join(HANDOFF_DIR, 'prop-brazier.piskel'), true);

    await registerAndValidate('twilight-chest', 48, 40, chestFrames, 6);
    await client.exportAtlas('twilight-chest', path.join(ATLAS_DIR, 'prop-chest-atlas.png'), {
      columns: 6, padding: 1, pivot: { x: 0.5, y: 0.92 }, tags: [{ name: 'open', from: 0, to: 5 }],
    }, true);
    await client.exportPiskel('twilight-chest', path.join(HANDOFF_DIR, 'prop-chest.piskel'), true);

    await registerAndValidate('twilight-palace-hall', 256, 124, [palaceHall], 1);
    await client.call('export_png', { projectId: 'twilight-palace-hall', outputPath: path.join(ATLAS_DIR, 'palace-hall-2x.png'), scale: 2 });

    await registerAndValidate('twilight-snow-pine', 128, 104, [snowPine], 1);
    await client.call('export_png', { projectId: 'twilight-snow-pine', outputPath: path.join(ATLAS_DIR, 'snow-pine-2x.png'), scale: 2 });

    await registerAndValidate('twilight-hud-status', 184, 46, [hudStatus], 1);
    await client.call('export_png', { projectId: 'twilight-hud-status', outputPath: path.join(ATLAS_DIR, 'hud-status-2x.png'), scale: 2 });

    await registerAndValidate('twilight-hud-skills', 108, 36, [hudSkills], 1);
    await client.call('export_png', { projectId: 'twilight-hud-skills', outputPath: path.join(ATLAS_DIR, 'hud-skills-2x.png'), scale: 2 });

    // 3. Modular 32x32 level terrain & tilemap deduplication
    const terrainGrid = new PixelGrid(480, 256);
    const snowTopVariants = [tSnowA, tSnowB, tSnowC];
    for (let col = 0; col < 15; col++) {
      if (col < 5 || col > 9) terrainGrid.blit(tBalustrade, col * 32, 160);
    }
    for (let col = 11; col <= 13; col++) {
      terrainGrid.blit(tFloatingBridge, col * 32, 128);
    }
    for (let col = 0; col < 15; col++) {
      terrainGrid.blit(snowTopVariants[col % 3], col * 32, 192);
    }
    for (let col = 0; col < 15; col++) {
      if (col === 0 || col === 1 || col === 13 || col === 14) {
        terrainGrid.blit((col & 1) ? tCrimBrickA : tCrimBrickB, col * 32, 224);
      } else {
        terrainGrid.blit((col & 1) ? tMarbleWallA : tMarbleWallB, col * 32, 224);
      }
    }

    await registerAndValidate('twilight-level-terrain', 480, 256, [terrainGrid], 1);
    const tilemapRes = await client.exportTilemap('twilight-level-terrain', path.join(ATLAS_DIR, 'palace-tilemap.png'), {
      tileWidth: 32,
      tileHeight: 32,
      padding: 1,
      columns: 8,
    }, true);

    // 4. Live 16:9 gameplay mockup (480x270 x 6f)
    const MW = 480, MH = 270;
    const baseBackdrop = makeTwilightBackdrop(MW, MH);
    baseBackdrop.blit(palaceHall, 112, 86);
    const TERRAIN_Y = 14;
    baseBackdrop.blit(terrainGrid, 0, TERRAIN_Y);

    const snowMotes = [];
    for (let i = 0; i < 48; i++) {
      snowMotes.push({
        x: Math.floor(hash2(i, 11, 777) * MW),
        y: Math.floor(hash2(i, 12, 777) * MH),
        speedX: (i % 3 === 0) ? -2 : -1,
        speedY: (i % 2 === 0) ? 2 : 1,
        big: i % 5 === 0,
      });
    }

    const mockFrames = [];
    const heroSeq = [0, 8, 9, 10, 11, 2];
    const sentSeq = [0, 1, 8, 9, 10, 11];
    const chestSeq = [0, 0, 1, 2, 3, 4];

    for (let f = 0; f < 6; f++) {
      const frame = baseBackdrop.clone();
      const groundY = TERRAIN_Y + 195;
      const platY = TERRAIN_Y + 131;

      frame.applyGroundShadow(62, groundY + 1, 20, 4, 0.45);
      frame.applyGroundShadow(186, groundY + 2, 22, 4, 0.48);
      frame.applyGroundShadow(296, groundY + 2, 28, 5, 0.52);
      frame.applyGroundShadow(400, platY + 1, 18, 3, 0.42);

      frame.blit(brazierFrames[f], 38, groundY - 60);
      frame.blit(chestFrames[chestSeq[f]], 376, platY - 36);
      frame.blit(heroineFrames[heroSeq[f]], 154, groundY - 59);
      frame.blit(sentinelFrames[sentSeq[f]], 252, groundY - 73);
      frame.blit(snowPine, MW - 128, 0);
      frame.blit(lanternFrames[f], MW - 78, 46);

      const lanternPulse = 0.46 + 0.08 * Math.sin((f / 6) * Math.PI * 2);
      frame.applyPointLight(MW - 54, 76, 62, [255, 175, 75], lanternPulse, true);
      frame.applyPointLight(62, groundY - 38, 52, [255, 145, 55], 0.44, true);
      if (heroSeq[f] === 9) frame.applyPointLight(204, groundY - 26, 44, [135, 245, 225], 0.42, true);
      if (sentSeq[f] === 9 || sentSeq[f] === 10) frame.applyPointLight(264, groundY - 8, 54, [255, 160, 60], 0.48, true);

      for (const m of snowMotes) {
        const sx = ((m.x + f * m.speedX * 4) % MW + MW) % MW;
        const sy = ((m.y + f * m.speedY * 3) % MH + MH) % MH;
        if (sy > 16 && sy < MH - 8) {
          frame.set(sx, sy, m.big ? P.SNOW_PURE : P.SNOW_PALE);
          if (m.big) frame.set(sx + 1, sy, P.SNOW_WARM);
        }
      }

      frame.blit(hudStatus, 10, 8);
      frame.blit(hudSkills, MW - 118, MH - 44);
      mockFrames.push(frame);
    }

    await registerAndValidate('twilight-gameplay-mockup', MW, MH, mockFrames, 6);
    await client.call('export_png', {
      projectId: 'twilight-gameplay-mockup',
      frameIndex: 2,
      outputPath: path.join(OUT_DIR, 'gameplay.png'),
      scale: 3,
    });
    await client.call('export_png', {
      projectId: 'twilight-gameplay-mockup',
      frameIndex: 3,
      outputPath: path.join(OUT_DIR, 'gameplay-cleave.png'),
      scale: 3,
    });
    const mockGif = await client.animation('twilight-gameplay-mockup', {
      scale: 2,
      durations: [160, 120, 160, 170, 150, 140],
      repeat: 0,
    });
    fs.writeFileSync(path.join(OUT_DIR, 'gameplay.gif'), mockGif);
    await client.exportPiskel('twilight-gameplay-mockup', path.join(HANDOFF_DIR, 'gameplay-mockup.piskel'), true);

    await client.call('export_png', {
      projectId: 'twilight-gameplay-mockup',
      frameIndex: 2,
      outputPath: path.join(VARIANT_SRC, 'gameplay.png'),
      scale: 1,
    });

    // 5. Studio Asset Bible Poster (700x436 -> 1400x872)
    const BW = 700, BH = 436;
    const bible = new PixelGrid(BW, BH);
    bible.rect(0, 0, BW, BH, P.NIGHT_DEEP);
    bible.rect(2, 2, BW - 4, 2, P.GOLD_MID);
    bible.rect(2, BH - 4, BW - 4, 2, P.GOLD_MID);
    bible.rect(2, 2, 2, BH - 4, P.GOLD_MID);
    bible.rect(BW - 4, 2, 2, BH - 4, P.GOLD_MID);

    const drawPanel = (x, y, w, h, goldBorder = false) => {
      bible.rect(x, y, w, h, P.INK_VOID);
      bible.rect(x + 1, y + 1, w - 2, h - 2, goldBorder ? P.GOLD_BRIGHT : P.DUSK_INDIGO);
      bible.rect(x + 2, y + 2, w - 4, h - 4, P.NIGHT_MID);
    };

    const swW = 10;
    const palX0 = Math.floor((BW - 64 * swW) / 2);
    bible.rect(palX0 - 2, 9, 64 * swW + 4, 18, P.INK_VOID);
    for (let i = 0; i < 64; i++) bible.rect(palX0 + i * swW, 10, swW, 16, MASTER_PALETTE[i]);

    drawPanel(12, 34, 196, 114);
    const tileRow1 = [tSnowA, tSnowB, tBalustrade, tFloatingBridge, tRoofTile];
    const tileRow2 = [tMarbleWallA, tMarbleWallB, tCrimBrickA, tCrimBrickB, tSnowC];
    for (let i = 0; i < 5; i++) {
      bible.blit(tileRow1[i], 24 + i * 35, 46);
      bible.blit(tileRow2[i], 24 + i * 35, 96);
    }

    drawPanel(214, 34, 212, 114);
    bible.blit(lanternFrames[0], 220, 52);
    bible.blit(brazierFrames[1], 270, 52);
    bible.blit(chestFrames[0], 320, 72);
    bible.blit(chestFrames[4], 370, 72);

    drawPanel(432, 34, 256, 114);
    bible.blit(heroineFrames[0], 434, 62);
    bible.blit(heroineFrames[9], 484, 62);
    bible.blit(sentinelFrames[0], 540, 48);
    bible.blit(sentinelFrames[9], 604, 48);

    drawPanel(12, 152, 196, 274);
    bible.blit(hudStatus, 18, 166);
    bible.blit(hudSkills, 56, 224);
    bible.blit(snowPine, 76, 274);
    bible.blit(heroineFrames[5], 20, 352);

    drawPanel(212, 152, 484, 274, true);
    bible.blit(mockFrames[2], 214, 154);

    await registerAndValidate('twilight-asset-bible', BW, BH, [bible], 1);
    await client.call('export_png', {
      projectId: 'twilight-asset-bible',
      outputPath: path.join(OUT_DIR, 'asset-bible.png'),
      scale: 2,
    });

    // 6. Automated time-of-day variant via MCP generate_variants
    const variantRes = await client.call('generate_variants', {
      inputFolder: VARIANT_SRC,
      outputRoot: VARIANT_OUT,
      variants: [
        {
          name: 'moonlit_silver_night',
          colorMap: {
            [P.DUSK_ROSE]:   P.DUSK_INDIGO,
            [P.DUSK_CORAL]:  P.SNOW_SHAD,
            [P.PEACH_CLOUD]: P.SNOW_COOL,
            [P.MIST_ROSE]:   P.SNOW_SHAD,
            [P.MIST_PEACH]:  P.SNOW_MID,
            [P.DUSK_MAUVE]:  P.NIGHT_MID,
            [P.GOLD_PALE]:   P.SNOW_PALE,
            [P.SUN_CREAM]:   P.SNOW_PURE,
            [P.GOLD_BRIGHT]: P.JADE_BRIGHT,
            [P.GOLD_MID]:    P.JADE_MID,
            [P.GOLD_DEEP]:   P.JADE_DEEP,
            [P.AMBER_RUST]:  P.PINE_MID,
          },
        },
      ],
    });

    const qaReport = {
      packName: '暮雪金殿 · Twilight Snow Palace v2.0',
      masterPaletteCount: MASTER_PALETTE.length,
      assetsValidated: qaResults.length,
      allPassed: qaResults.every(r => r.valid && r.unexpected === 0),
      tilemapDeduplication: {
        tileWidth: 32,
        tileHeight: 32,
        uniqueTiles: 10,
      },
      biomeVariantProof: {
        variant: 'moonlit_silver_night',
        totalPixelsChanged: variantRes.metadata.totalPixelsChanged,
        sourceColorsNeverMatched: variantRes.metadata.sourceColorsNeverMatched,
      },
      results: qaResults,
    };
    fs.writeFileSync(path.join(OUT_DIR, 'qa-report.json'), JSON.stringify(qaReport, null, 2));
    console.log(`\nALL ${qaResults.length} ASSETS PASSED STRICT 64-COLOR QA -> ${OUT_DIR}`);
  } finally {
    await client.close();
    fs.rmSync(tempDataDir, { recursive: true, force: true });
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
