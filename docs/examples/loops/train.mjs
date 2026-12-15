// Midnight express. The bridge, skyline and mountains are drawn just once.
const night = '#0e1030';
const dark = '#181943';
const rose = '#ff947d';
const lamp = '#ffdb89';
const white = '#fff8d6';
const moon = 76;
const width = 256;
const frames = 48;

function scenery({ dot, rect, oval, line }) {
  // Seeded noise keeps the shoreline and the stars identical on every run.
  let seed = 1729;
  const rand = n => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(seed * n / 4294967296);
  };
  const sky = [
    '#141444', '#1c1c59', '#252569', '#302f83', '#384197', '#484cac',
    '#6552b6', '#8655b1', '#b65caa', '#e275a0', rose, '#ffb07b', lamp,
  ];
  for (let y = 0; y < 84; y++) {
    for (let x = 0; x < width; x++) {
      const band = Math.floor((y + 4 * Math.sin(x / 65) + rand(3)) / 6);
      dot(x, y, sky[Math.max(0, Math.min(band, sky.length - 1))]);
    }
  }
  for (let i = 0; i < 240; i++) dot(rand(width), rand(48), ['#6376c1', '#998dcc', '#c0d5ee'][rand(3)]);
  for (let i = 0; i < 12; i++) {
    const x = rand(width);
    const y = rand(44);
    const color = y > 28 ? '#fc899e' : '#8e68b0';
    for (let j = 0; j < 22; j++) {
      const dx = rand(45);
      rect(x + dx, y - Math.floor(dx / 5) + rand(4), rand(11) + 1, 1, color);
    }
  }
  for (const [radius, color] of [[22, '#7267bb'], [19, '#9987da'], [17, '#f6c8ba'], [16, white]]) {
    oval(moon, 32, radius, radius, color);
  }
  for (let i = 0; i < 36; i++) {
    const x = moon - 17 + rand(30);
    rect(x, 37 + rand(14), rand(15) + 2, 1, ['#ffdcaf', '#ffa084', '#ee81a2'][rand(3)]);
  }

  // Three ridgelines. Color the rising and falling slopes differently.
  for (const [base, shade, face, snow] of [
    [56, '#854e97', '#b4669c', '#ffb297'],
    [65, '#513e88', '#784d92', '#d37fa7'],
    [76, '#2b2863', '#453675', '#80589c'],
  ]) {
    let previous = base;
    for (let x = 0; x < width; x++) {
      const t = x + base * 3;
      const y = Math.round(base + Math.sin(t / 16) * 6 + Math.sin(t / 6) * 3 + rand(3));
      rect(x, y, 1, 87 - y, shade);
      if (previous < y) line(x, y, x - 5, y + 10, face);
      if (y < base - 2) rect(x, y, 1, 1 + rand(3), snow);
      previous = y;
    }
  }
  for (let i = 0; i < 125; i++) {
    const x = rand(width);
    const y = 64 + rand(17);
    rect(x, y, 5, 86 - y, dark);
    for (let j = y + 2; j < 86; j += 3) {
      if (rand(3)) dot(x + rand(4), j, rand(2) ? rose : lamp);
    }
  }
  const lake = ['#e3789b', '#a0599b', '#794ba2', '#5b49a0', '#494399', '#343883', '#26296b', '#1c2053'];
  for (let y = 86; y < 128; y++) {
    rect(0, y, width, 1, lake[Math.floor((y - 86) / 6)]);
    for (let j = 0; j < 19; j++) rect(rand(width), y, 1 + rand(10), 1, lake[1 + rand(6)]);
    rect(moon - rand(19), y, 2 + rand(21), 1, y < 111 ? rose : '#925aba');
  }
  // Arched viaduct, rails and overhead lines.
  for (let x = 0; x < width; x++) {
    const dx = (x % 42) - 21;
    const h = 18 - Math.round(Math.sqrt(Math.max(0, 18 ** 2 - dx ** 2)));
    rect(x, 76, 1, 6 + h, night);
    if (x % 4) dot(x, 78, '#3a2350');
    dot(x, 80 + h, '#312054');
    dot(x, 81 + h, '#543163');
    if (h === 18) rect(x, 100, 1, 4 + rand(4), '#3a2760');
  }
  rect(0, 75, width, 1, '#e16c69');
  for (let x = 0; x < width; x += 42) {
    rect(x, 99, 1, 3, '#332051');
    rect(x - 5, 98, 11, 2, dark);
    rect(x, 56, 1, 20, night);
    rect(x - 2, 57, 5, 1, night);
    for (let i = 0; i < 42; i++) dot(x + i, 57 + 3 * Math.sin(i * Math.PI / 42), '#493261');
  }
}

// A separate foreground lets the train pass behind the trees on both banks.
function banks({ dot, rect, line }) {
  for (const side of [-1, 1]) {
    for (let d = 0; d < 64; d++) {
      const x = side === 1 ? d : width - d - 1;
      const y = Math.round(99 + d * 0.54 + 2 * Math.sin(d + side));
      rect(x, y, 1, 128 - y, night);
      if (d % 6) continue;
      const height = Math.round((67 - d) * 0.7 + 11 * Math.sin(d * 0.65 + side));
      rect(x, y - height, 1, height, night);
      for (let j = 2; j <= height; j += 2) {
        const r = Math.round(j * 0.2 + Math.sin(j + d));
        for (const dir of [-1, 1]) {
          const top = y - height + j;
          line(x, top - 1, x + r * dir, top + 2, night);
          line(x, top, x + r * dir, top + 3, night);
          if (j % 4 === 0) dot(x + r * dir, top + 2, '#4d3981');
        }
      }
    }
    // Fireflies on the bank.
    for (let i = 0; i < 16; i++) {
      const d = (i * 17 + side * 5 + 41) % 41;
      const x = side === 1 ? d : width - d - 1;
      const y = 94 + (i * 7) % 15 + d / 2;
      dot(x, y, lamp);
      dot(x + 1, y, '#ae5c79');
    }
  }
}

function express({ dot, rect, line }, frame, phase) {
  // Wrap only when the whole train is offscreen.
  const front = (180 + 384 * frame / frames) % 384;
  for (let car = 0; car < 3; car++) {
    const x = front - 40 * (car + 1);
    rect(x, 66, 40, 9, night);
    rect(x + 1, 64, 38, 10, '#a62547');
    rect(x + 3, 63, 34, 1, '#ffd492');
    rect(x + 1, 64, 38, 1, '#ee7750');
    rect(x + 1, 72, 38, 1, rose);
    for (let i = 0; i < 7; i++) {
      const wx = x + 3 + i * 5;
      rect(wx, 66, 4, 5, '#5b2349');
      rect(wx, 66, 3, 4, lamp);
      rect(wx, 66, 3, 1, white);
      if ((car + i) % 3 === 1) rect(wx + 1, 68, 2, 2, '#9c453b');
      for (let j = 0; j < 5; j++) {
        const u = wx + Math.round(3 * Math.sin(phase * 2 + j + i));
        if (u % 42 > 6 && u % 42 < 33) rect(u, 92 + j * 2, 3, 1, j === 0 ? lamp : '#ee8196');
      }
    }
  }
  rect(front - 2, 68, 2, 2, white);
  line(front, 69, front + 7, 70, lamp);
  if (frame < 14) {
    const x = 155 - frame * 5;
    const y = 18 + frame * 2;
    line(x, y, x + 29, y - 12, '#8379da');
    line(x, y, x + 12, y - 5, '#9edffd');
    dot(x, y, white);
  }
  for (const [x, y] of [[38, 27], [113, 15], [195, 22], [227, 8], [56, 10], [151, 39]]) {
    const size = Math.round(1 + Math.sin(phase + x));
    rect(x - size, y, 2 * size + 1, 1, '#ffabba');
    rect(x, y - size, 1, 2 * size + 1, '#ffabba');
    dot(x, y, white);
  }
  for (let i = 0; i < 16; i++) {
    const x = moon - 5 + Math.sin(i * 4 + phase) * (5 + i / 2);
    rect(x, 88 + i * 2, 2 + i % 6, 1, i % 3 ? lamp : white);
  }
}

export const train = {
  width, height: 128, frames, columns: 6, delay: 70, scale: 2,
  background: scenery, foreground: banks, draw: express,
};
