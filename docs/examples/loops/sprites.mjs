const ink = '#291733';
const cream = '#fff3cd';
const gold = '#ffbb39';
const white = '#fffde8';
const tau = 2 * Math.PI;

function spark({ rect, dot }, x, y, size, color) {
  rect(x - size, y, 2 * size + 1, 1, color);
  rect(x, y - size, 1, 2 * size + 1, color);
  dot(x, y, white);
}

function run({ rect, oval, line, dot }, frame, phase) {
  const orange = '#ff762c';
  const red = '#cf3827';
  const y = 16 + Math.round(Math.cos(phase * 2));

  // Delaying the wave towards the tip gives the tail a little inertia.
  for (let i = 0; i < 17; i++) {
    const z = Math.round(y - 5 + Math.sin(phase - i / 6) * 2 + 4 * Math.cos(i / 5));
    const radius = Math.round(1 + 3 * Math.sin(i / 16 * Math.PI));
    rect(18 - i, z - radius - 1, 1, 2 * radius + 3, ink);
    rect(18 - i, z - radius, 1, 2 * radius + 1, i > 11 ? cream : red);
    rect(18 - i, z - radius, 1, radius + 1, i > 10 ? white : orange);
  }
  // Paws trace an ellipse, moving backwards when they touch the ground.
  for (const leg of [0, 1, 2, 3]) {
    const hip = leg % 2 ? 30 : 19;
    const t = phase + (leg % 2) * Math.PI + (leg < 2 ? 0.9 : 0);
    const x = hip + Math.round(6 * Math.cos(t));
    const floor = 26 + Math.round(3 * Math.sin(t));
    for (let j = -1; j <= 1; j++) line(hip + j, y, x + j, floor, leg < 2 ? '#7c2432' : red);
    rect(x - 1, floor - 2, 3, 2, ink);
    rect(x - 1, floor, 4, 1, ink);
    dot(x + 1, floor - 1, leg < 2 ? '#7c2432' : orange);
  }
  oval(24, y, 11, 6, ink);
  oval(24, y, 10, 5, red);
  oval(24, y - 1, 10, 4, orange);
  rect(17, y - 4, 5, 1, '#ffb951');
  oval(28, y + 2, 6, 2, cream);
  // Scarf and ears.
  for (let i = 0; i < 12; i++) {
    const dy = Math.round(Math.sin(phase - i / 3) * 2);
    rect(31 - i, y - 5 + dy, 1, 3, '#13617a');
    dot(31 - i, y - 5 + dy, '#41edce');
  }
  rect(29, y - 5, 4, 9, '#17b3ac');
  dot(31, y + 3, gold);
  for (const x of [32, 39]) {
    for (let i = 0; i < 7; i++) {
      const w = Math.floor(i / 2);
      rect(x - w, y - 13 + i, 2 * w + 1, 1, ink);
      if (w) rect(x - w + 1, y - 13 + i, 2 * w - 1, 1, i > 4 ? '#ffad74' : red);
    }
  }
  oval(36, y - 4, 7, 6, ink);
  oval(36, y - 4, 6, 5, orange);
  rect(34, y - 9, 4, 1, '#ffc05a');
  oval(37, y - 2, 7, 3, cream);
  rect(37, y - 6, 3, 4, ink);
  dot(38, y - 6, white);
  rect(43, y - 4, 3, 2, ink);
  rect(33, y - 3, 2, 1, '#ff9965');
  dot(40, y - 1, ink);
  if (frame !== 6) dot(41, y, ink);
}

function brew(pen, frame, phase) {
  const { dot, rect, oval } = pen;
  const rim = '#99efff';
  oval(16, 20, 11, 10, ink);
  oval(16, 20, 10, 9, rim);
  oval(16, 20, 9, 8, '#364882');
  rect(11, 5, 11, 9, ink);
  rect(12, 6, 9, 8, rim);
  rect(13, 7, 7, 8, '#364882');
  rect(9, 6, 15, 4, ink);
  rect(10, 7, 13, 2, rim);
  rect(11, 1, 11, 6, ink);
  rect(12, 2, 9, 4, '#bd572e');
  rect(12, 2, 8, 2, gold);
  rect(14, 4, 1, 2, '#803142');
  rect(17, 3, 1, 2, '#803142');
  // Intersect a travelling wave with the inside of the bottle.
  for (let dx = -9; dx <= 9; dx++) {
    const surface = 17 + Math.round(1.4 * Math.sin(phase + dx / 3));
    for (let y = surface; y <= 28; y++) {
      if ((dx / 9) ** 2 + ((y - 20) / 8) ** 2 > 1) continue;
      const color = y > 25 ? '#5d229d' : y > 21 ? '#a329c5' : '#f845c0';
      dot(16 + dx, y, y === surface ? '#ffb4ed' : color);
    }
  }
  for (let i = 0; i < 3; i++) {
    const y = 25 - (frame + i * 4) % 12;
    const x = 12 + 4 * i + Math.round(Math.sin(phase + i));
    dot(x, y, cream);
    dot(x + 1, y, '#ffa3ea');
  }
  rect(8, 16, 2, 5, white);
  dot(10, 15, white);
  rect(13, 11, 1, 3, white);
  rect(21, 23, 2, 2, '#ffabef');
  rect(13, 27, 6, 1, '#d576ff');
  rect(22, 15, 2, 1, '#989bff');
  rect(11, 9, 11, 2, '#9c421d');
  rect(12, 9, 8, 1, gold);
  rect(17, 10, 3, 3, gold);
  dot(18, 11, white);
  spark(pen, 5, 9, Math.round(1 + Math.cos(phase)), '#59dcef');
  spark(pen, 27, 13, Math.round(1 - Math.cos(phase)), '#ff6ad4');
}

function vortex(pen, frame, phase) {
  const { dot } = pen;
  const shades = ['#261445', '#422382', '#6932bc', '#a94fed', '#eb9bff', '#ffe1ff'];
  for (let y = -17; y <= 17; y++) {
    for (let x = -17; x <= 17; x++) {
      const r = Math.hypot(x, y);
      if (r > 17) continue;
      const arm = Math.sin(Math.atan2(y, x) * 3 - r * 0.7 - phase);
      const brightness = Math.round((r / 17) ** 2 * 3 + arm * 2);
      dot(24 + x, 24 + y, shades[Math.max(0, brightness)]);
      if ((x * 9 + y * 4 + frame) % 83 === 0 && arm > 0.6) dot(24 + x, 24 + y, white);
    }
  }
  // A stationary rim, three travelling highlights, and counter-rotating sparks.
  for (let i = 0; i < 180; i++) {
    const t = i * tau / 180;
    const x = Math.cos(t);
    const y = Math.sin(t);
    dot(24 + 17 * x, 24 + 17 * y, '#68f0ed');
    if (Math.cos(3 * t - phase) > 0.15) dot(24 + 19 * x, 24 + 19 * y, '#2d93ef');
    if (Math.cos(3 * t + phase) > 0.65) dot(24 + 15 * x, 24 + 15 * y, white);
  }
  for (let i = 0; i < 6; i++) {
    const t = i * tau / 6 - phase / 3;
    spark(pen, 24 + 21 * Math.cos(t), 24 + 21 * Math.sin(t), i % 2 + 1, i % 2 ? '#56f3ec' : '#e993fb');
  }
}

function spin(pen, frame, phase) {
  const { rect, dot } = pen;
  const rx = Math.round(9 * Math.abs(Math.cos(phase)));
  const y = 13 + Math.round(Math.sin(phase) * 1.5);
  for (let j = -10; j <= 10; j++) {
    const w = Math.round(rx * Math.sqrt(1 - j * j / 100));
    rect(12 - w, y + j, w * 2 + 5, 1, ink);
    if (Math.abs(j) < 10) {
      rect(13 - w, y + j, w * 2 + 3, 1, j % 3 ? '#b4441d' : gold);
      rect(13 - w, y + j, w * 2 + 1, 1, j < 0 ? cream : gold);
    }
    if (w < 3 || Math.abs(j) >= 8) continue;
    rect(15 - w, y + j, w * 2 - 3, 1, j < 0 ? '#aa3a13' : cream);
    rect(16 - w, y + j, w * 2 - 5, 1, '#ef8312');
    if (j > 2) rect(16 - w, y + j, w * 2 - 5, 1, '#c74a12');
    const diamond = Math.round((1 - Math.abs(j) / 6) * rx * 0.38);
    if (diamond >= 0) {
      rect(13 - diamond, y + j, diamond * 2 + 1, 1, j < 0 ? cream : gold);
      if (diamond > 1) dot(13, y + j, '#ef8312');
    }
    dot(14 - w, y + j, gold);
  }
  if (frame % 6 < 3) spark(pen, 7, y - 7, 3 - frame % 6, gold);
}

export const fox = { width: 48, height: 32, frames: 8, columns: 4, delay: 90, scale: 4, mirror: true, draw: run };
export const potion = { width: 32, height: 32, frames: 12, columns: 4, delay: 110, scale: 4, draw: brew };
export const portal = { width: 48, height: 48, frames: 18, columns: 6, delay: 80, scale: 3, draw: vortex };
export const coin = { width: 28, height: 28, frames: 12, columns: 4, delay: 90, scale: 4, draw: spin };
