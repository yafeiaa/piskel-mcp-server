// 「暮雪金殿 · Twilight Snow Palace」 v2.0 — High-Craft Characters & Ornate Imperial HUD
import { P, RAMPS, PixelGrid, rampPick, noise2D, bayer } from './palette.mjs';

// =========================================================================
// 1. PLAYABLE HEROINE: 「雪衣剑客 · 凌霜」 (64 x 64 x 12f)
//    Tags: idle (0..3), run (4..7), slash (8..11)
//    Graceful 1:5.5 anime-indie proportions, billowing crimson-and-gold
//    imperial winter cloak with white fur collar, flowing blue-black hair,
//    gleaming Ming frost-steel sword & dramatic painterly crescent slash!
// =========================================================================
export function makeHeroineFrames() {
  const frames = [];

  const drawHeroine = (mode, idx) => {
    const g = new PixelGrid(64, 64);
    const t = idx / 4;
    const phase = t * Math.PI * 2;
    const footY = 60;

    // Pose kinematics per animation state
    let bob = 0, lean = 0, stride = 0, armPose = 'guard', slashStage = -1;
    if (mode === 'idle') {
      bob = Math.round(Math.sin(phase) * 1.1);
      lean = 0;
      armPose = 'guard';
    } else if (mode === 'run') {
      bob = Math.round(Math.abs(Math.sin(phase)) * -2.2);
      lean = 3;
      stride = Math.sin(phase);
      armPose = 'run';
    } else if (mode === 'slash') {
      slashStage = idx; // 0: windup, 1: explosive strike, 2: follow-through, 3: recovery
      lean = idx === 0 ? -3 : idx === 1 ? 6 : idx === 2 ? 5 : 2;
      bob = idx === 1 || idx === 2 ? 2 : 0;
      stride = idx === 0 ? -0.5 : idx === 1 ? 1.0 : idx === 2 ? 0.9 : 0.4;
      armPose = 'slash';
    }

    const cx = 30 + lean;
    const hipY = 43 + bob;
    const waistY = 36 + bob;
    const shY = 26 + bob;
    const headY = 17 + bob;
    const wind = Math.sin(phase + 0.7) * 2.4 + (mode === 'run' ? 4 : mode === 'slash' && idx >= 1 ? 5 : 0);

    // --- 1. BILLOWING BACK IMPERIAL CRIMSON CLOAK (sweeping wind-sculpted fabric!) ---
    const cloakTipX = cx - 17 - Math.round(wind * 1.2);
    const cloakTipY = footY - 5 - Math.round(Math.sin(phase) * 2.2);
    const cloakPts = [
      [cx - 3, shY + 1],
      [cx - 11 - wind * 0.5, waistY + 2],
      [cloakTipX, cloakTipY],
      [cloakTipX + 8, footY - 2],
      [cx + 1, footY - 4],
      [cx + 3, shY + 3],
    ];
    g.polyShaded(cloakPts, (x, y, ny) => {
      // Sculpted vertical cloth folds waving in wind
      const fold = Math.sin((x - cx) * 0.42 + ny * 2.2 - phase * 0.5);
      const sun = (cx - x) * 0.025;
      // Ornate gold embroidered hem along bottom 2px of cloak
      if (ny > 0.87) return (fold > 0 ? P.GOLD_BRIGHT : P.GOLD_MID);
      const lit = 0.48 + fold * 0.22 + sun - ny * 0.14;
      return rampPick(RAMPS.CRIMSON, lit, x, y, 0.18);
    });

    // --- 2. FLOWING BLUE-BLACK LONG HAIR & CRIMSON HAIR RIBBONS (behind shoulders) ---
    const hairBack = [
      [cx - 3, headY + 1],
      [cx - 12 - wind * 0.6, shY + 3],
      [cx - 20 - wind * 1.1, waistY - 1 + Math.sin(phase) * 2],
      [cx - 14 - wind * 0.8, waistY + 4],
      [cx - 5, shY + 6],
    ];
    g.polyShaded(hairBack, (x, y, ny) => {
      const wave = Math.sin(x * 0.35 + y * 0.25);
      return ny < 0.28 && wave > 0 ? P.DUSK_INDIGO : wave > 0.3 ? P.NIGHT_MID : P.NIGHT_DEEP;
    });
    // Fluttering graceful S-curved twin crimson silk hair ribbons
    g.taperedStroke(
      [
        [cx - 4, headY - 2],
        [cx - 10 - wind * 0.4, headY + 1],
        [cx - 16 - wind * 0.8, headY + 7 + Math.sin(phase) * 2],
        [cx - 21 - wind * 1.1, headY + 12 + Math.cos(phase) * 2.5],
      ],
      1.3, 0.5, RAMPS.CRIMSON
    );

    // --- 3. BACK LEG & HIGH BOOT ---
    const backFootX = cx - 4 - Math.round(stride * 7);
    const backKneeX = cx - 2 - Math.round(stride * 3);
    g.taperedStroke([[cx - 2, hipY], [backKneeX, hipY + 8], [backFootX, footY - 1]], 2.6, 1.9, [P.NIGHT_DEEP, P.NIGHT_MID, P.DUSK_INDIGO]);
    // Boot & gold ankle cuff
    g.ellipse(backFootX + 1, footY - 1, 3.2, 1.6, P.INK_VOID);
    g.rect(backFootX - 1, footY - 3, 4, 2, P.BARK_MID);
    g.line(backFootX - 1, footY - 5, backFootX + 2, footY - 5, P.GOLD_MID);

    // --- 4. SCULPTED PLEATED IVORY-AND-JADE HANFU TUNIC & SKIRT ---
    const skirtPts = [
      [cx - 4, waistY],
      [cx + 5, waistY],
      [cx + 8 + Math.round(stride * 3), footY - 7],
      [cx - 8 - Math.round(stride * 2), footY - 6],
    ];
    g.polyShaded(skirtPts, (x, y, ny) => {
      const pleat = Math.sin((x - cx) * 0.9);
      if (ny > 0.86) return pleat > 0 ? P.GOLD_PALE : P.GOLD_MID; // embroidered gold skirt border
      const nx = (x - cx) / 8;
      const lit = 0.66 - nx * 0.24 + pleat * 0.12 - ny * 0.12;
      return rampPick(RAMPS.SNOW, lit, x, y, 0.15);
    });

    // Front leg stepping cleanly from beneath split battle skirt
    const frontFootX = cx + 4 + Math.round(stride * 7);
    const frontKneeX = cx + 3 + Math.round(stride * 4);
    g.taperedStroke([[cx + 2, hipY], [frontKneeX, hipY + 8], [frontFootX, footY - 1]], 2.6, 1.9, [P.NIGHT_MID, P.DUSK_INDIGO, P.SNOW_COOL]);
    g.ellipse(frontFootX + 2, footY - 1, 3.4, 1.6, P.BARK_DARK);
    g.rect(frontFootX, footY - 3, 4, 2, P.BARK_LIGHT);
    g.line(frontFootX, footY - 5, frontFootX + 3, footY - 5, P.GOLD_BRIGHT);

    // --- 5. UPPER BODICE, CRIMSON BROCADE SASH & WHITE FOX-FUR COLLAR ---
    const torsoPts = [
      [cx - 5, shY],
      [cx + 5, shY],
      [cx + 4, waistY + 2],
      [cx - 4, waistY + 2],
    ];
    g.polyShaded(torsoPts, (x, y, ny) => {
      const nx = (x - cx) / 5;
      // Diagonal crossed Hanfu lapel (交领右衽)
      const isLapel = Math.abs((x - cx) - (y - shY) * 0.45) < 1.2;
      if (isLapel) return P.CRIM_BRIGHT;
      const lit = 0.72 - nx * 0.28 - ny * 0.10;
      return rampPick(RAMPS.SNOW, lit, x, y, 0.12);
    });
    // Crimson & gold imperial waist obi sash (腰带 + 玉佩)
    g.rect(cx - 5, waistY - 1, 10, 4, P.CRIM_MAIN);
    g.rect(cx - 4, waistY - 1, 5, 2, P.CRIM_BRIGHT);
    g.rect(cx - 1, waistY, 3, 2, P.GOLD_BRIGHT);
    g.set(cx, waistY, P.SUN_CREAM);
    // Hanging jade pendant (玉佩) swaying at waist
    g.line(cx + 1, waistY + 3, cx + 1 - Math.round(stride), waistY + 7, P.JADE_BRIGHT);
    g.set(cx + 1 - Math.round(stride), waistY + 8, P.CRIM_BRIGHT);

    // Fluffy White Fox-Fur Winter Mantle Collar (白狐毛披肩领) draped across shoulders!
    g.shadedBlob(cx - 4, shY + 1, 4.2, 2.8, RAMPS.SNOW, -0.6, -0.7, 0.14, 101);
    g.shadedBlob(cx + 4, shY + 1, 4.0, 2.6, RAMPS.SNOW, -0.6, -0.7, 0.14, 103);
    g.shadedBlob(cx, shY + 2, 4.5, 2.5, RAMPS.SNOW, -0.6, -0.7, 0.12, 107);
    // Warm sunlit crimson cloak clasp at neck
    g.rect(cx - 1, shY + 2, 3, 2, P.GOLD_BRIGHT);
    g.set(cx, shY + 2, P.SUN_CREAM);

    // --- 6. EXPRESSIVE SCULPTED HEAD, FACE, EYES & GOLDEN HAIRPIN ---
    // Slender neck
    g.rect(cx - 1, headY + 4, 3, 3, P.SKIN_MID);
    g.set(cx - 1, headY + 4, P.SKIN_LIGHT);
    // Sculpted face oval (crisp bright skin tone for clear facial readability!)
    g.shadedBlob(cx + 1, headY + 1, 4.6, 4.9, RAMPS.SKIN, -0.60, -0.55, 0.0, 111);
    g.ellipse(cx + 1.5, headY + 1.5, 3.2, 3.2, P.SKIN_HIGH);
    // Delicate warm cheek blush & expressive amber eyes (looking right)
    g.set(cx + 3, headY + 3, P.CRIM_PINK);
    // Crisp high-contrast eyes (blink subtly on idle frame 2)
    if (mode === 'idle' && idx === 2) {
      g.line(cx, headY + 2, cx + 1, headY + 2, P.INK_VOID);
      g.line(cx + 3, headY + 2, cx + 4, headY + 2, P.INK_VOID);
    } else {
      g.line(cx, headY + 1, cx + 1, headY + 1, P.INK_VOID);
      g.set(cx, headY + 2, P.SNOW_PURE); g.set(cx + 1, headY + 2, P.AMBER_DARK);
      g.line(cx + 3, headY + 1, cx + 4, headY + 1, P.INK_VOID);
      g.set(cx + 3, headY + 2, P.SNOW_PURE); g.set(cx + 4, headY + 2, P.AMBER_DARK);
    }
    // Sculpted hair crown, side-swept bangs & royal bun (发髻)
    g.shadedBlob(cx - 0.5, headY - 3.5, 5.4, 3.2, [P.INK_VOID, P.NIGHT_DEEP, P.NIGHT_MID, P.DUSK_INDIGO], -0.65, -0.75, 0.04, 115);
    g.shadedBlob(cx - 4.5, headY - 4.5, 2.8, 2.6, [P.INK_VOID, P.NIGHT_DEEP, P.NIGHT_MID, P.DUSK_INDIGO], -0.65, -0.75, 0.04, 117);
    // Side locks framing face cleanly without covering eyes
    g.taperedStroke([[cx - 3, headY - 2], [cx - 4, headY + 5], [cx - 3, headY + 9]], 1.5, 0.8, [P.NIGHT_DEEP, P.NIGHT_MID, P.DUSK_INDIGO]);
    g.set(cx + 5, headY - 1, P.NIGHT_DEEP);
    // Golden phoenix hairpin (金步摇) + crimson knot
    g.line(cx - 7, headY - 6, cx - 1, headY - 3, P.GOLD_BRIGHT);
    g.set(cx - 7, headY - 6, P.SUN_CREAM);
    g.set(cx - 6, headY - 5, P.CRIM_BRIGHT);
    g.set(cx - 4, headY - 4, P.GOLD_PALE);

    // --- 7. FRONT ARM, SLEEVE & MING FROST-STEEL SWORD (寒霜剑) ---
    let handX, handY, tipX, tipY;
    if (armPose === 'guard') {
      handX = cx + 8; handY = waistY - 1 + Math.round(Math.sin(phase) * 0.8);
      tipX = handX + 19; tipY = handY - 11;
    } else if (armPose === 'run') {
      handX = cx - 4 - Math.round(stride * 3); handY = waistY + 2;
      tipX = handX - 16; tipY = handY + 7;
    } else {
      // Slash sequence
      if (slashStage === 0) {
        handX = cx - 6; handY = headY + 1;
        tipX = handX - 14; tipY = handY - 11;
      } else if (slashStage === 1) {
        handX = cx + 11; handY = waistY - 2;
        tipX = handX + 18; tipY = handY + 10;
      } else if (slashStage === 2) {
        handX = cx + 10; handY = waistY + 4;
        tipX = handX + 15; tipY = handY + 12;
      } else {
        handX = cx + 8; handY = waistY;
        tipX = handX + 18; tipY = handY - 9;
      }
    }
    // Flowing sleeve & arm
    g.taperedStroke([[cx + 2, shY + 2], [(cx + handX) * 0.5, (shY + handY) * 0.5 + 2], [handX, handY]], 2.6, 1.5, RAMPS.SNOW);
    // Crimson wrist bracer + hand
    g.ellipse(handX, handY, 1.8, 1.6, P.SKIN_LIGHT);
    g.set(handX - 1, handY, P.CRIM_BRIGHT);

    // Sword Hilt, Gold Lotus Guard & Gleaming Tapered Blade
    const dx = tipX - handX, dy = tipY - handY;
    const len = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / len, uy = dy / len;
    const px = -uy, py = ux;
    // Pommel + crimson tassel trailing from hilt
    g.line(handX - ux * 5, handY - uy * 5, handX, handY, P.BARK_MID, 1.4);
    g.set(handX - ux * 5, handY - uy * 5, P.GOLD_BRIGHT);
    g.taperedStroke([[handX - ux * 5, handY - uy * 5], [handX - ux * 9 - 2, handY - uy * 7 + 4]], 1.0, 0.5, RAMPS.CRIMSON);
    // Gold crossguard
    g.line(handX + ux * 1 - px * 2.5, handY + uy * 1 - py * 2.5, handX + ux * 1 + px * 2.5, handY + uy * 1 + py * 2.5, P.GOLD_BRIGHT, 1.3);
    // Gleaming frost-steel blade (lit upper edge, cool steel lower edge)
    g.line(handX + ux * 2, handY + uy * 2, tipX, tipY, P.STEEL_GLINT, 1.8);
    g.line(handX + ux * 2 - px * 0.7, handY + uy * 2 - py * 0.7, tipX, tipY, P.SNOW_PURE, 1);
    g.line(handX + ux * 2 + px * 0.8, handY + uy * 2 + py * 0.8, tipX, tipY, P.STEEL_MID, 1);

    // Subtle colored sel-out & golden sunset rim light on the character before VFX!
    g.applySelOut(P.AMBER_DARK, P.INK_VOID);
    g.applyRimLight(P.GOLD_PALE, 0.52);

    // --- 8. PAINTERLY SWOOPING FROST-JADE & GOLD CRESCENT SLASH VFX ---
    if (mode === 'slash' && (slashStage === 1 || slashStage === 2)) {
      const arcCx = cx + 6, arcCy = waistY - 1;
      const rOuter = slashStage === 1 ? 25 : 22;
      const rInner = slashStage === 1 ? 15 : 17;
      const aStart = slashStage === 1 ? -1.45 : -0.75;
      const aEnd = slashStage === 1 ? 0.95 : 1.05;
      for (let y = 4; y < 62; y++) {
        for (let x = cx - 4; x < 63; x++) {
          const adx = x - arcCx, ady = y - arcCy;
          const r = Math.hypot(adx, ady);
          const ang = Math.atan2(ady, adx);
          if (ang >= aStart && ang <= aEnd) {
            const prog = (ang - aStart) / (aEnd - aStart); // 0 tail -> 1 leading edge
            // Taper crescent thickness smoothly from sharp tail to wide blazing leading edge
            const taper = Math.sin(prog * Math.PI * 0.85);
            const curInner = rOuter - (rOuter - rInner) * taper;
            if (r >= curInner && r <= rOuter) {
              const radial = (r - curInner) / Math.max(0.5, rOuter - curInner);
              if (radial > 0.76 && prog > 0.25) g.set(x, y, P.SNOW_PURE);
              else if (radial > 0.52) g.set(x, y, P.JADE_PALE);
              else if (radial > 0.28) g.set(x, y, P.JADE_BRIGHT);
              else if (bayer(x, y) < 0.65) g.set(x, y, P.JADE_MID);
            }
          }
        }
      }
      // Crisp trailing ember-gold & frost-jade sparks flying off the slash arc
      const sparkPts = slashStage === 1
        ? [[cx + 27, waistY - 12], [cx + 29, waistY + 2], [cx + 24, waistY + 14], [cx + 19, waistY - 18]]
        : [[cx + 26, waistY + 8], [cx + 22, waistY + 15], [cx + 28, waistY - 2]];
      for (const [sx, sy] of sparkPts) {
        g.set(sx, sy, P.FLAME_CORE);
        g.set(sx - 1, sy, P.GOLD_PALE);
        g.set(sx + 1, sy, P.JADE_PALE);
      }
    }

    frames.push(g);
  };

  for (let i = 0; i < 4; i++) drawHeroine('idle', i);
  for (let i = 0; i < 4; i++) drawHeroine('run', i);
  for (let i = 0; i < 4; i++) drawHeroine('slash', i);
  return frames;
}

// =========================================================================
// 2. ORIGINAL ENEMY: 「镇殿玄甲武士 · Imperial Bronze Sentinel」 (80 x 80 x 12f)
//    Facing LEFT to face the Heroine!
//    Tags: idle (0..3), march (4..7), cleave (8..11)
//    Ornate Ming Mingguang lamellar bronze armor, lion-head pauldrons,
//    winged horned imperial helm with flowing crimson plume, glowing amber
//    spirit visor, tattered crimson cape, and towering gilded dragon halberd!
// =========================================================================
export function makeSentinelFrames() {
  const frames = [];

  const drawSentinel = (mode, idx) => {
    const g = new PixelGrid(80, 80);
    const t = idx / 4;
    const phase = t * Math.PI * 2;
    const footY = 74;

    let bob = 0, lean = 0, stride = 0, cleaveStage = -1;
    if (mode === 'idle') {
      bob = Math.round(Math.sin(phase) * 1.2);
    } else if (mode === 'march') {
      bob = Math.round(Math.abs(Math.sin(phase)) * -2.2);
      lean = -2;
      stride = Math.sin(phase);
    } else {
      cleaveStage = idx; // 0: menacing overhead raise, 1: explosive slam, 2: shockwave hold, 3: heavy lift recovery
      lean = idx === 0 ? 4 : idx === 1 ? -6 : idx === 2 ? -5 : -1;
      bob = idx === 0 ? -3 : idx === 1 || idx === 2 ? 3 : 0;
      stride = idx === 0 ? -0.4 : idx === 1 ? 1.0 : idx === 2 ? 0.9 : 0.3;
    }

    const cx = 44 + lean;
    const hipY = 51 + bob;
    const waistY = 42 + bob;
    const chestY = 30 + bob;
    const headY = 18 + bob;
    const wind = Math.sin(phase + 0.5) * 2.5 + (mode === 'cleave' && idx === 1 ? 4 : 0);

    // --- 1. SWEEPING TATTERED IMPERIAL CRIMSON CAPE (billowing behind right!) ---
    const capePts = [
      [cx + 3, chestY - 2],
      [cx + 17 + wind * 0.7, waistY + 4],
      [cx + 24 + wind * 1.1, footY - 8],
      [cx + 18 + wind * 0.8, footY - 3],
      [cx + 12, footY - 6],
      [cx + 2, footY - 5],
    ];
    g.polyShaded(capePts, (x, y, ny) => {
      const fold = Math.sin((x - cx) * 0.35 - ny * 2.1 + phase * 0.4);
      if (ny > 0.89 && ((x + y) % 5 < 3)) return P.GOLD_MID; // worn gold brocade hem
      const lit = 0.34 + fold * 0.18 - ny * 0.12;
      return rampPick(RAMPS.CRIMSON, lit, x, y, 0.2);
    });

    // --- 2. HEAVY ARMORED GREAVES & IRON SABATONS (bronze + gold knee guards) ---
    const drawArmoredLeg = (legCx, footX, isFront) => {
      const ramp = isFront
        ? [P.AMBER_DARK, P.STONE_DARK, P.STONE_MID, P.STONE_LIGHT, P.GOLD_MID]
        : [P.INK_VOID, P.AMBER_DARK, P.STONE_DARK, P.STONE_MID];
      g.taperedStroke([[legCx, hipY], [(legCx + footX) * 0.5 - 1, hipY + 11], [footX, footY - 2]], 4.4, 3.3, ramp, -0.7, -0.5);
      // Gilded knee lion-guard (护膝)
      const kx = (legCx + footX) * 0.5 - 2;
      g.shadedBlob(kx, hipY + 10, 3.6, 3.2, RAMPS.GOLD, -0.7, -0.6, 0.08, 201);
      // Heavy armored boot (facing left)
      g.poly([
        [footX - 6, footY - 1], [footX + 3, footY - 1],
        [footX + 3, footY - 5], [footX - 4, footY - 4],
      ], isFront ? P.STONE_MID : P.STONE_DARK);
      g.line(footX - 6, footY - 3, footX - 1, footY - 4, isFront ? P.GOLD_BRIGHT : P.AMBER_RUST);
    };
    drawArmoredLeg(cx + 5, cx + 6 + Math.round(stride * 6), false);
    drawArmoredLeg(cx - 4, cx - 6 - Math.round(stride * 7), true);

    // --- 3. LAMELLAR ARMOR TASSETS (明光甲裙) & CRIMSON WAR TABARD ---
    const tassetPts = [
      [cx - 10, waistY + 1],
      [cx + 10, waistY + 1],
      [cx + 13, hipY + 9],
      [cx - 13, hipY + 9],
    ];
    g.polyShaded(tassetPts, (x, y, ny) => {
      const nx = (x - cx) / 13;
      // Layered horizontal lamellar plates with gold trim at bottom
      if (ny > 0.84) return nx < 0 ? P.GOLD_BRIGHT : P.GOLD_DEEP;
      const scaleRow = (y - waistY) % 4 === 0;
      const scaleCol = (x - cx + 20) % 4 === 0;
      let lit = 0.42 - nx * 0.25 - ny * 0.10;
      if (scaleRow) lit -= 0.18;
      if (scaleCol) lit -= 0.10;
      return rampPick(RAMPS.STONE, lit, x, y, 0.18);
    });
    // Central hanging imperial crimson brocade battle apron with gold dragon stitch
    const apronPts = [[cx - 5, waistY + 2], [cx + 3, waistY + 2], [cx + 4, hipY + 13], [cx - 6, hipY + 13]];
    g.polyShaded(apronPts, (x, y, ny) => {
      const isBorder = Math.abs(x - (cx - 1)) >= 4 || ny > 0.88;
      if (isBorder) return P.GOLD_MID;
      const isMotif = Math.abs(x - (cx - 1)) <= 1 && (y % 4 < 2) && ny > 0.2 && ny < 0.78;
      if (isMotif) return P.GOLD_PALE;
      return rampPick(RAMPS.CRIMSON, 0.55 - (x - cx) * 0.05, x, y, 0.15);
    });

    // --- 4. BROAD SCULPTED MINGGUANG BRONZE CUIRASS (胸甲 + 护心金镜) ---
    const chestPts = [
      [cx - 13, chestY - 5],
      [cx + 12, chestY - 5],
      [cx + 9, waistY + 2],
      [cx - 9, waistY + 2],
    ];
    g.polyShaded(chestPts, (x, y, ny) => {
      const nx = (x - cx) / 13;
      const n = noise2D(x * 0.25, y * 0.25, 223);
      // Subtle verdigris ancient bronze patina in crevices
      if (n > 0.74 && nx > 0.1) return P.BRONZE_PAT;
      const lit = 0.48 - nx * 0.34 - ny * 0.12 + (n - 0.5) * 0.12;
      return rampPick(RAMPS.STONE, lit, x, y, 0.18);
    });
    // Ornate Gilded Heart-Protecting Mirror Disc (护心镜) on chest with glowing ember-jade core!
    g.shadedBlob(cx - 2, chestY + 4, 5.5, 5.2, RAMPS.GOLD, -0.65, -0.65, 0.05, 229);
    g.ellipse(cx - 2, chestY + 4, 2.8, 2.6, P.EMBER_ORNG);
    g.ellipse(cx - 2.5, chestY + 3.5, 1.5, 1.4, P.FLAME_CORE);
    // Heavy gilded waist belt with beast buckle
    g.rect(cx - 10, waistY - 1, 20, 4, P.GOLD_DEEP);
    g.rect(cx - 9, waistY - 1, 12, 2, P.GOLD_BRIGHT);
    g.shadedBlob(cx - 1, waistY + 1, 3.2, 2.5, RAMPS.GOLD, -0.6, -0.7, 0.05, 233);

    // --- 5. ROARING LION-HEAD BRONZE PAULDRONS (兽面吞肩甲) ---
    // Back right pauldron
    g.shadedBlob(cx + 12, chestY - 1, 6.2, 5.6, RAMPS.GOLD, -0.5, -0.6, 0.10, 239);
    g.ellipse(cx + 13, chestY + 2, 4.5, 2.5, P.CRIM_MID);
    // Front left pauldron (facing sunset light!)
    g.shadedBlob(cx - 11, chestY - 1, 6.8, 6.0, RAMPS.GOLD, -0.7, -0.7, 0.10, 241);
    g.set(cx - 14, chestY - 2, P.SUN_CREAM);
    g.set(cx - 12, chestY, P.EMBER_ORNG); // glowing sculpted lion eye on pauldron!

    // --- 6. HORNED IMPERIAL PHOENIX-WING HELM (凤翅兜鍪) + FLOWING CRIMSON PLUME ---
    // Dramatic windswept crimson horsehair plume cresting from helmet apex!
    g.taperedStroke(
      [[cx + 1, headY - 10], [cx + 9, headY - 13 + Math.sin(phase) * 1.5], [cx + 19 + wind, headY - 9 + Math.cos(phase) * 2], [cx + 25 + wind * 1.2, headY - 3]],
      3.8, 1.0, RAMPS.CRIMSON, -0.5, -0.7
    );
    // Gilded helmet dome
    g.shadedBlob(cx, headY - 2, 7.2, 6.6, RAMPS.STONE, -0.68, -0.72, 0.08, 251);
    // Curved golden helmet crest & twin upturned phoenix horns!
    g.taperedStroke([[cx - 5, headY - 4], [cx - 11, headY - 10], [cx - 13, headY - 15]], 2.1, 0.8, RAMPS.GOLD);
    g.taperedStroke([[cx + 5, headY - 4], [cx + 11, headY - 10], [cx + 13, headY - 15]], 2.1, 0.8, RAMPS.GOLD);
    g.rect(cx - 2, headY - 11, 4, 4, P.GOLD_BRIGHT);
    g.set(cx - 1, headY - 11, P.SUN_CREAM);
    // Armored brow brim & dark shadow visor
    g.rect(cx - 8, headY - 1, 15, 2, P.GOLD_MID);
    g.rect(cx - 7, headY - 1, 8, 1, P.GOLD_PALE);
    g.rect(cx - 6, headY + 1, 10, 5, P.INK_VOID);
    // Menacing glowing amber-gold spirit eyes beneath the visor!
    g.rect(cx - 5, headY + 2, 2, 2, P.EMBER_ORNG); g.set(cx - 5, headY + 2, P.FLAME_CORE);
    g.rect(cx - 1, headY + 2, 2, 2, P.EMBER_ORNG); g.set(cx - 1, headY + 2, P.FLAME_CORE);
    // Sculpted bronze chin-guard & neck gorget
    g.rect(cx - 6, headY + 5, 11, 3, P.STONE_MID);
    g.line(cx - 6, headY + 6, cx + 2, headY + 6, P.GOLD_MID);

    // --- 7. ARMORED GAUNTLETS & TOWERING IMPERIAL DRAGON HALBERD (鎏金方天画戟) ---
    let hButtX, hButtY, hHeadX, hHeadY, handX, handY;
    if (mode === 'idle' || mode === 'march') {
      const sway = Math.round(Math.sin(phase) * 1.8);
      handX = cx - 14; handY = waistY - 1 + sway;
      hButtX = cx + 8; hButtY = footY - 4;
      hHeadX = cx - 26; hHeadY = headY - 5 + sway;
    } else if (cleaveStage === 0) {
      // Overhead windup!
      handX = cx - 6; handY = headY - 4;
      hButtX = cx + 20; hButtY = waistY + 6;
      hHeadX = cx - 22; hHeadY = 6;
    } else if (cleaveStage === 1 || cleaveStage === 2) {
      // Crushing downward cleave slamming the snow!
      handX = cx - 16; handY = waistY + 5;
      hButtX = cx + 12; hButtY = chestY - 2;
      hHeadX = cx - 34; hHeadY = footY - 6;
    } else {
      // Heavy recovery
      handX = cx - 14; handY = waistY + 2;
      hButtX = cx + 10; hButtY = footY - 10;
      hHeadX = cx - 28; hHeadY = chestY - 6;
    }

    // Armored forearm & gauntlet holding the halberd shaft
    g.taperedStroke([[cx - 11, chestY + 2], [(cx - 11 + handX) * 0.5, (chestY + 2 + handY) * 0.5 + 2], [handX, handY]], 3.2, 2.2, RAMPS.STONE);
    g.shadedBlob(handX, handY, 2.8, 2.6, RAMPS.GOLD, -0.6, -0.6, 0.05, 257);

    // Long lacquered crimson-and-bronze halberd shaft
    g.taperedStroke([[hButtX, hButtY], [hHeadX, hHeadY]], 1.6, 1.6, RAMPS.BARK);
    // Gold shaft ferrules & butt spike
    g.ellipse(hButtX, hButtY, 2.0, 2.0, P.GOLD_MID);
    // Ornate Dragon Halberd Blade (Spear Tip + Crescent Side Moon-Blade + Crimson Tassel!)
    const sdx = hHeadX - hButtX, sdy = hHeadY - hButtY;
    const slen = Math.max(1, Math.hypot(sdx, sdy));
    const ux = sdx / slen, uy = sdy / slen;
    const px = -uy, py = ux;

    // Gold collar socket + fluttering crimson tassel beneath the blade
    const sockX = hHeadX - ux * 3, sockY = hHeadY - uy * 3;
    g.shadedBlob(sockX, sockY, 3.0, 3.0, RAMPS.GOLD);
    g.taperedStroke([[sockX, sockY + 2], [sockX + 5 + wind * 0.5, sockY + 10], [sockX + 8 + wind, sockY + 16]], 2.2, 0.8, RAMPS.CRIMSON);

    // Gleaming main spear point
    const spearTipX = hHeadX + ux * 12, spearTipY = hHeadY + uy * 12;
    g.poly([
      [hHeadX - px * 2.5, hHeadY - py * 2.5],
      [spearTipX, spearTipY],
      [hHeadX + px * 2.5, hHeadY + py * 2.5],
    ], P.STEEL_LIGHT);
    g.line(hHeadX, hHeadY, spearTipX, spearTipY, P.SNOW_PURE, 1.2);

    // Iconic Side Crescent Axe-Blade (月牙刃) sweeping downward/outward
    const sideDir = (cleaveStage === 1 || cleaveStage === 2) ? 1 : -1;
    const cresPts = [
      [sockX + ux * 4, sockY + uy * 4],
      [sockX + ux * 9 + px * sideDir * 9, sockY + uy * 9 + py * sideDir * 9],
      [sockX + ux * 1 + px * sideDir * 11, sockY + uy * 1 + py * sideDir * 11],
      [sockX - ux * 5 + px * sideDir * 7, sockY - uy * 5 + py * sideDir * 7],
      [sockX - ux * 2, sockY - uy * 2],
    ];
    g.polyShaded(cresPts, (x, y, ny) => {
      const distEdge = Math.hypot(x - sockX, y - sockY);
      if (distEdge > 9.5) return P.SNOW_PURE;
      if (distEdge > 7.5) return P.STEEL_GLINT;
      if (distEdge > 5.0) return P.STEEL_LIGHT;
      return P.GOLD_MID;
    });

    // Apply colored sel-out + warm golden sunset rim light!
    g.applySelOut(P.AMBER_DARK, P.INK_VOID);
    g.applyRimLight(P.GOLD_PALE, 0.55);

    // --- 8. BLAZING FIERY CLEAVE SHOCKWAVE VFX ON SLAM FRAMES ---
    if (mode === 'cleave' && (cleaveStage === 1 || cleaveStage === 2)) {
      const impX = Math.max(12, Math.round(hHeadX + ux * 4));
      const impY = footY - 2;
      const rad = cleaveStage === 1 ? 16 : 19;
      // Blazing ember-gold shockwave plume erupting cleanly inside canvas!
      for (let y = impY - 13; y <= impY + 2; y++) {
        for (let x = Math.max(2, impX - rad); x <= Math.min(77, impX + rad); x++) {
          const dx = (x - impX) / rad;
          const dy = (y - impY) / 9;
          const d = Math.hypot(dx, dy);
          if (d < 1.0 && y <= impY + 2) {
            const heat = (1 - d) + (noise2D(x * 0.35, y * 0.35, 299 + cleaveStage) - 0.5) * 0.35;
            if (heat > 0.72) g.set(x, y, P.FLAME_CORE);
            else if (heat > 0.52) g.set(x, y, P.GOLD_PALE);
            else if (heat > 0.34) g.set(x, y, P.EMBER_ORNG);
            else if (heat > 0.20) g.set(x, y, P.EMBER_RED);
          }
        }
      }
      // Sculpted tapered fiery crescent trail sweeping down behind the halberd cleave!
      if (cleaveStage === 1) {
        const arcCx = cx - 4, arcCy = waistY + 4;
        const rOuter = 34, rInner = 25;
        const aStart = -1.65, aEnd = -2.85;
        for (let y = 4; y < 74; y++) {
          for (let x = 2; x < cx + 10; x++) {
            const adx = x - arcCx, ady = y - arcCy;
            const r = Math.hypot(adx, ady);
            const ang = Math.atan2(ady, adx);
            if (ang <= aStart && ang >= aEnd) {
              const prog = (aStart - ang) / (aStart - aEnd); // 0 top tail -> 1 bottom impact edge
              const taper = Math.sin(prog * Math.PI * 0.88);
              const curInner = rOuter - (rOuter - rInner) * taper;
              if (r >= curInner && r <= rOuter) {
                const radial = (r - curInner) / Math.max(0.5, rOuter - curInner);
                if (radial > 0.78 && prog > 0.3) g.set(x, y, P.FLAME_CORE);
                else if (radial > 0.55) g.set(x, y, P.GOLD_PALE);
                else if (radial > 0.30) g.set(x, y, P.EMBER_ORNG);
                else if (bayer(x, y) < 0.6) g.set(x, y, P.EMBER_RED);
              }
            }
          }
        }
      }
    }

    frames.push(g);
  };

  for (let i = 0; i < 4; i++) drawSentinel('idle', i);
  for (let i = 0; i < 4; i++) drawSentinel('march', i);
  for (let i = 0; i < 4; i++) drawSentinel('cleave', i);
  return frames;
}

// =========================================================================
// 3. ORNATE IMPERIAL LACQUER & FILIGREE-GOLD HUD KIT
// =========================================================================

// A. Ornate Heroine Portrait Medallion + Beveled Ruby HP & Frost-Jade Qi Bars (184 x 46)
export function makeImperialHudStatus() {
  const W = 184, H = 46;
  const g = new PixelGrid(W, H);

  // --- 1. Carved Dark-Lacquer & Gold-Filigree Backing Plate (x = 34..181, y = 7..38) ---
  g.rect(34, 8, 146, 30, P.INK_VOID);
  g.rect(35, 9, 144, 28, P.CRIM_DARK);
  // Subtle woven lacquer texture inside panel
  for (let y = 10; y <= 35; y++) {
    for (let x = 36; x <= 177; x++) {
      const shade = ((x + y) % 4 === 0) ? P.NIGHT_DEEP : P.CRIM_DARK;
      g.set(x, y, shade);
    }
  }
  // Ornate beveled gold outer & inner trim
  g.line(35, 8, 178, 8, P.GOLD_PALE);
  g.line(35, 9, 178, 9, P.GOLD_MID);
  g.line(35, 37, 178, 37, P.AMBER_RUST);
  g.line(35, 38, 178, 38, P.AMBER_DARK);
  g.line(179, 9, 179, 37, P.GOLD_MID);
  g.line(180, 10, 180, 36, P.AMBER_DARK);
  // Decorative Chinese cloud-scroll corner finials on the right edge!
  g.rect(175, 6, 5, 3, P.GOLD_BRIGHT); g.set(179, 5, P.SUN_CREAM);
  g.rect(175, 37, 5, 3, P.GOLD_MID);
  // Subtle snow puff resting on top bar edge for biome immersion!
  for (let x = 58; x <= 94; x++) {
    if (noise2D(x * 0.2, 1, 611) > 0.35) g.set(x, 7, P.SNOW_PURE);
  }
  for (let x = 132; x <= 164; x++) {
    if (noise2D(x * 0.2, 2, 613) > 0.38) g.set(x, 7, P.SNOW_WARM);
  }

  // --- 2. Beveled Ruby Imperial HP Bar (x = 46..172, y = 13..22) ---
  g.rect(45, 12, 129, 11, P.INK_VOID);
  g.rect(46, 13, 127, 9, P.CRIM_DARK);
  const hpFillW = 104;
  for (let y = 14; y <= 20; y++) {
    for (let x = 47; x < 47 + hpFillW; x++) {
      const prog = (x - 47) / hpFillW;
      if (y === 14) g.set(x, y, prog > 0.85 ? P.GOLD_PALE : P.CRIM_PINK);       // specular glass top streak
      else if (y === 15) g.set(x, y, prog > 0.88 ? P.SUN_CREAM : P.CRIM_GLOW);
      else if (y <= 18) g.set(x, y, prog > 0.92 ? P.GOLD_BRIGHT : P.CRIM_BRIGHT);
      else if (y === 19) g.set(x, y, P.CRIM_MAIN);
      else g.set(x, y, P.CRIM_SHAD);
    }
  }
  // Glowing animated energy tip + decorative gold tick notches
  g.rect(47 + hpFillW - 1, 13, 2, 9, P.FLAME_CORE);
  for (const nx of [78, 110, 142]) {
    g.set(nx, 12, P.GOLD_MID);
    g.set(nx, 22, P.GOLD_MID);
  }

  // --- 3. Beveled Frost-Jade Qi Bar (x = 46..152, y = 26..33) ---
  g.rect(45, 25, 108, 9, P.INK_VOID);
  g.rect(46, 26, 106, 7, P.PINE_DARK);
  const qiFillW = 78;
  for (let y = 27; y <= 31; y++) {
    for (let x = 47; x < 47 + qiFillW; x++) {
      if (y === 27) g.set(x, y, P.JADE_PALE);
      else if (y === 28) g.set(x, y, P.JADE_BRIGHT);
      else if (y <= 30) g.set(x, y, P.JADE_MID);
      else g.set(x, y, P.JADE_DEEP);
    }
  }
  g.rect(47 + qiFillW - 1, 26, 2, 7, P.SNOW_PURE);

  // --- 4. Ornate Gilded Octagonal Portrait Medallion (cx=23, cy=23, r=20) ---
  const pcx = 23, pcy = 23;
  // Outer carved gold filigree ring
  g.ellipse(pcx, pcy, 21, 21, P.INK_VOID);
  g.shadedBlob(pcx, pcy, 20, 20, RAMPS.GOLD, -0.65, -0.65, 0.04, 619);
  g.ellipse(pcx, pcy, 17, 17, P.AMBER_DARK);
  // Twilight sunset backdrop inside portrait frame!
  for (let y = pcy - 16; y <= pcy + 16; y++) {
    for (let x = pcx - 16; x <= pcx + 16; x++) {
      if (Math.hypot(x - pcx, y - pcy) <= 15.8) {
        const v = (y - (pcy - 16)) / 32;
        g.set(x, y, rampPick(RAMPS.SKY, v * 0.72, x, y, 0.25));
      }
    }
  }

  // Painterly Shaded Heroine Bust Portrait inside the medallion!
  const bust = new PixelGrid(46, 46);
  // Crimson winter cloak shoulders + fluffy white fox-fur collar
  bust.shadedBlob(pcx, pcy + 13, 13, 7, RAMPS.CRIMSON, -0.6, -0.6, 0.08, 621);
  bust.shadedBlob(pcx - 6, pcy + 10, 6.5, 4.2, RAMPS.SNOW, -0.6, -0.7, 0.12, 623);
  bust.shadedBlob(pcx + 6, pcy + 10, 6.2, 4.0, RAMPS.SNOW, -0.6, -0.7, 0.12, 625);
  bust.shadedBlob(pcx, pcy + 11, 6.0, 3.8, RAMPS.SNOW, -0.6, -0.7, 0.10, 627);
  // Long back hair framing the shoulders
  bust.shadedBlob(pcx - 6, pcy + 2, 5.5, 9.5, [P.INK_VOID, P.NIGHT_DEEP, P.NIGHT_MID, P.DUSK_INDIGO]);
  bust.shadedBlob(pcx + 6, pcy + 3, 5.0, 8.5, [P.INK_VOID, P.NIGHT_DEEP, P.NIGHT_MID]);
  // Neck & sculpted oval face
  bust.rect(pcx - 2, pcy + 5, 5, 5, P.SKIN_MID);
  bust.shadedBlob(pcx, pcy, 7.0, 8.2, RAMPS.SKIN, -0.55, -0.5, 0.03, 631);
  // Warm sunset cheek blush & delicate lips
  bust.ellipse(pcx - 3.5, pcy + 2.5, 1.5, 0.9, P.CRIM_PINK);
  bust.ellipse(pcx + 3.5, pcy + 2.5, 1.5, 0.9, P.CRIM_PINK);
  bust.line(pcx - 1, pcy + 5, pcx + 1, pcy + 5, P.CRIM_BRIGHT);
  // Expressive anime-indie amber-gold eyes with crisp highlights!
  for (const ex of [pcx - 3, pcx + 3]) {
    bust.line(ex - 2, pcy - 1, ex + 1, pcy - 1, P.INK_VOID); // upper lash
    bust.rect(ex - 1, pcy, 2, 2, P.GOLD_MID);
    bust.set(ex - 1, pcy, P.SUN_CREAM);                     // eye catchlight
    bust.set(ex, pcy + 1, P.AMBER_DARK);                    // pupil
  }
  // Sculpted dark-indigo hair crown, feathered bangs & golden lotus hairpin!
  bust.shadedBlob(pcx, pcy - 7, 9.0, 5.6, [P.INK_VOID, P.NIGHT_DEEP, P.NIGHT_MID, P.DUSK_INDIGO], -0.6, -0.75, 0.05, 637);
  // Sweeping bangs
  bust.poly([[pcx - 8, pcy - 6], [pcx - 4, pcy - 1], [pcx - 7, pcy + 5], [pcx - 10, pcy + 1]], P.NIGHT_DEEP);
  bust.poly([[pcx + 8, pcy - 6], [pcx + 5, pcy - 1], [pcx + 7, pcy + 5], [pcx + 10, pcy + 1]], P.NIGHT_DEEP);
  bust.poly([[pcx - 4, pcy - 7], [pcx, pcy - 2], [pcx + 4, pcy - 7]], P.NIGHT_MID);
  // Hair highlight crescent + golden hairpin ornament
  bust.line(pcx - 5, pcy - 8, pcx - 1, pcy - 9, P.DUSK_VIOLET);
  bust.line(pcx - 10, pcy - 9, pcx - 4, pcy - 5, P.GOLD_BRIGHT);
  bust.set(pcx - 10, pcy - 9, P.SUN_CREAM);
  bust.ellipse(pcx - 6, pcy - 7, 2.0, 1.8, P.CRIM_BRIGHT);
  bust.set(pcx - 6, pcy - 7, P.GOLD_PALE);

  // Clip portrait bust cleanly inside medallion circle (r <= 15.6)
  for (let y = pcy - 16; y <= pcy + 16; y++) {
    for (let x = pcx - 16; x <= pcx + 16; x++) {
      if (Math.hypot(x - pcx, y - pcy) <= 15.6) {
        const c = bust.get(x, y);
        if (c) g.set(x, y, c);
      }
    }
  }
  // 4 carved cardinal gold studs on portrait ring
  for (const [gx, gy] of [[pcx, 3], [pcx, 43], [3, pcy], [43, pcy]]) {
    g.ellipse(gx, gy, 2.2, 2.2, P.GOLD_BRIGHT);
    g.set(gx - 1, gy - 1, P.SUN_CREAM);
  }

  return g;
}

// B. Ornate Carved Lacquer & Gold Skill Medallion Dock (108 x 36)
export function makeImperialHudSkills() {
  const W = 108, H = 36;
  const g = new PixelGrid(W, H);

  for (let s = 0; s < 3; s++) {
    const sx = 2 + s * 35;
    const sy = 2;
    const sw = 32, sh = 32;
    const isActive = s === 0;

    // Outer shadow & gilded / dark-bronze carved frame
    g.rect(sx, sy, sw, sh, P.INK_VOID);
    g.rect(sx + 1, sy + 1, sw - 2, sh - 2, isActive ? P.GOLD_BRIGHT : P.STONE_MID);
    g.rect(sx + 2, sy + 2, sw - 4, sh - 4, isActive ? P.AMBER_RUST : P.STONE_DARK);
    // Recessed dark-lacquer interior
    g.rect(sx + 3, sy + 3, sw - 6, sh - 6, P.NIGHT_DEEP);
    for (let y = sy + 4; y < sy + sh - 4; y++) {
      for (let x = sx + 4; x < sx + sw - 4; x++) {
        const d = Math.hypot(x - (sx + 16), y - (sy + 16)) / 14;
        g.set(x, y, d < 0.72 ? (isActive ? P.CRIM_DARK : P.NIGHT_MID) : P.NIGHT_DEEP);
      }
    }
    // Corner filigree gold rivets
    for (const [rx, ry] of [[sx + 2, sy + 2], [sx + sw - 3, sy + 2], [sx + 2, sy + sh - 3], [sx + sw - 3, sy + sh - 3]]) {
      g.set(rx, ry, isActive ? P.SUN_CREAM : P.GOLD_MID);
    }

    const icx = sx + 16, icy = sy + 16;
    if (s === 0) {
      // Icon 1: Frost-Jade Sword Slash Skill (Active)
      g.line(icx - 8, icy + 8, icx + 8, icy - 8, P.STEEL_GLINT, 2.2);
      g.line(icx - 7, icy + 7, icx + 8, icy - 8, P.SNOW_PURE, 1.1);
      g.line(icx - 9, icy + 4, icx - 4, icy + 9, P.GOLD_BRIGHT, 1.6);
      // Glowing jade crescent sweep behind blade
      for (let a = -1.6; a <= 0.3; a += 0.1) {
        const ax = Math.round(icx - 1 + Math.cos(a) * 9);
        const ay = Math.round(icy + 1 + Math.sin(a) * 9);
        g.set(ax, ay, P.JADE_BRIGHT);
        g.set(ax + 1, ay, P.JADE_PALE);
      }
    } else if (s === 1) {
      // Icon 2: Glowing Jade Spirit Lotus Orb
      g.shadedBlob(icx, icy, 7.5, 7.5, RAMPS.JADE, -0.6, -0.6, 0.05, 651);
      g.ellipse(icx - 2, icy - 2, 2.5, 2.2, P.SNOW_PURE);
      g.set(icx + 5, icy - 6, P.JADE_PALE);
      g.set(icx - 6, icy + 5, P.JADE_BRIGHT);
    } else {
      // Icon 3: Imperial Crimson Elixir Gourd (丹药葫芦)
      g.shadedBlob(icx, icy + 3, 6.2, 5.5, RAMPS.CRIMSON, -0.6, -0.6, 0.05, 655);
      g.shadedBlob(icx, icy - 4, 4.0, 3.6, RAMPS.CRIMSON, -0.6, -0.6, 0.05, 657);
      g.rect(icx - 2, icy - 9, 5, 2, P.GOLD_BRIGHT);
      g.rect(icx - 4, icy - 1, 9, 2, P.GOLD_MID);
      g.set(icx - 2, icy + 1, P.CRIM_PINK);
    }
  }
  return g;
}
