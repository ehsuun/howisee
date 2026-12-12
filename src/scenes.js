const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}
const color = {
  a: [255, 102, 9],
  w: [255, 181, 66],
  r: [255, 11, 33],
  p: [255, 41, 114],
  c: [23, 170, 255],
  b: [37, 70, 255],
  g: [4, 231, 123],
  v: [150, 75, 255],
  i: [255, 228, 167],
};
// The bulbs are explicit HDR emitters. Photographs usually clip their
// highlights, so retain a scene description for these light sources.
const strings = [
  [
    [-10, 141, 'w', 0.4],
    [104, 74, 'r', 0.65],
    [214, 8, 'a', 1.1],
    [317, -36, 'g', 0.54],
  ],
  [
    [342, -50, 'w', 0.9],
    [433, 78, 'c', 0.5],
    [536, 129, 'a', 0.94],
    [606, 162, 'w', 1.23],
    [724, 140, 'r', 1],
    [829, 66, 'g', 0.79],
    [952, -7, 'i', 0.86],
  ],
  [
    [-12, 166, 'b', 0.55],
    [93, 233, 'g', 0.8],
    [189, 275, 'a', 1.23],
    [250, 239, 'w', 0.94],
    [365, 195, 'r', 1.03],
    [487, 227, 'v', 0.42],
  ],
  [
    [-31, 291, 'r', 0.95],
    [60, 401, 'a', 0.42],
    [157, 419, 'c', 0.75],
    [285, 407, 'g', 0.44],
    [371, 353, 'i', 0.95],
    [467, 331, 'a', 1.2],
    [539, 375, 'r', 1.17],
    [646, 411, 'b', 0.83],
    [731, 346, 'g', 0.83],
    [834, 250, 'w', 1.03],
    [920, 211, 'a', 0.86],
    [1011, 214, 'r', 0.85],
  ],
  [
    [-37, 503, 'i', 0.74],
    [61, 563, 'r', 1.05],
    [166, 632, 'w', 1.2],
    [262, 572, 'a', 1.05],
    [310, 520, 'r', 0.67],
    [429, 490, 'g', 0.85],
    [512, 569, 'w', 1.05],
    [620, 636, 'v', 0.68],
  ],
  [
    [658, 699, 'g', 0.59],
    [722, 572, 'r', 1.14],
    [841, 489, 'w', 1.18],
    [905, 435, 'a', 1.14],
    [965, 362, 'b', 0.77],
    [1040, 354, 'g', 0.91],
  ],
  [
    [861, 654, 'c', 0.8],
    [951, 576, 'g', 0.53],
    [1030, 483, 'r', 0.88],
  ],
];
const bulbs = strings.flat();
const distant = [
  [316, 87, 'w', 0.19],
  [170, 151, 'b', 0.25],
  [33, 26, 'c', 0.19],
  [496, 2, 'i', 0.26],
  [623, 54, 'b', 0.23],
  [712, 6, 'w', 0.37],
  [974, 114, 'c', 0.33],
  [765, 257, 'b', 0.22],
  [645, 277, 'w', 0.45],
  [593, 295, 'w', 0.18],
  [25, 330, 'w', 0.35],
  [213, 366, 'v', 0.23],
  [347, 627, 'b', 0.38],
  [100, 505, 'g', 0.21],
  [205, 521, 'i', 0.22],
  [416, 588, 'a', 0.35],
  [521, 451, 'r', 0.22],
  [601, 515, 'c', 0.32],
  [752, 428, 'r', 0.23],
  [948, 522, 'r', 0.18],
  [395, 268, 'a', 0.19],
  [891, 136, 'r', 0.26],
];
const scenes = {};
function halo(ctx, x, y, r, rgb, power) {
  const h = ctx.createRadialGradient(x, y, 0, x, y, r);
  for (const [stop, g] of [
    [0, 1],
    [0.16, 0.58],
    [0.38, 0.22],
    [0.65, 0.065],
    [1, 0],
  ])
    h.addColorStop(stop, 'rgba(' + rgb + ',' + Math.min(1, g * power) + ')');
  ctx.fillStyle = h;
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
}
function lights(ctx, list) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [x, y, k, b] of list) {
    const rgb = color[k];
    halo(ctx, x, y, 65, rgb, b * 0.77);
    halo(ctx, x, y, 23, rgb, b);
    ctx.fillStyle = 'rgba(' + rgb + ',' + Math.min(1, b * 1.2) + ')';
    ctx.beginPath();
    ctx.arc(x, y, 3 + b * 2, 0, Math.PI * 2);
    ctx.fill();
    halo(ctx, x, y, 8, [255, 246, 213], b * 2);
  }
  ctx.restore();
}
async function prepare() {
  await Promise.all(
    Object.entries(assets).map(async ([key, src]) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      scenes[key] = img;
    }),
  );
  const base = canvas(1800, 1125),
    ctx = base.getContext('2d');
  ctx.scale(1.8, 1.8);
  ctx.drawImage(scenes.pine, 0, 0, 1000, 625);
  ctx.fillStyle = '#04050b85';
  ctx.fillRect(0, 0, 1000, 625);
  for (const strand of strings) {
    ctx.beginPath();
    strand.forEach(([x, y], i) => {
      if (!i) ctx.moveTo(x, y);
      else {
        const [a, b] = strand[i - 1];
        ctx.quadraticCurveTo((a + x) / 2, (b + y) / 2 + 10 + (i % 3) * 9, x, y);
      }
    });
    ctx.strokeStyle = '#080f0c';
    ctx.lineWidth = 2.7;
    ctx.stroke();
    ctx.strokeStyle = '#283029';
    ctx.lineWidth = 0.6;
    ctx.stroke();
    for (const [x, y] of strand) {
      ctx.fillStyle = '#141d16';
      ctx.fillRect(x - 3, y - 9, 6, 10);
    }
  }
  scenes.base = base;
  scenes.tree = canvas(1800, 1125);
  const tree = scenes.tree.getContext('2d');
  tree.drawImage(base, 0, 0);
  tree.scale(1.8, 1.8);
  lights(tree, [...distant, ...bulbs]);
  scenes.point = canvas(1800, 1125);
  const single = scenes.point.getContext('2d');
  single.fillStyle = '#040406';
  single.fillRect(0, 0, 1800, 1125);
  single.scale(1.8, 1.8);
  lights(single, [[500, 312.5, 'i', 1]]);
  for (const button of all('[data-scene]')) {
    const name = button.dataset.scene,
      thumb = button.querySelector('canvas');
    thumb.width = 400;
    thumb.height = 250;
    const t = thumb.getContext('2d');
    t.drawImage(scenes[name], 0, 0, 400, 250);
    if (name === 'tree') {
      t.scale(0.4, 0.4);
      t.globalCompositeOperation = 'lighter';
      for (const [x, y, k, b] of [...bulbs, ...distant]) {
        halo(t, x, y, 96, color[k], b);
        halo(t, x, y, 41, color[k], 2 * b);
        halo(t, x, y, 21, [255, 248, 231], 1.5 * b);
      }
    } else if (name === 'point') {
      t.globalCompositeOperation = 'lighter';
      halo(t, 200, 108, 95, color.i, 0.5);
      halo(t, 200, 108, 38, color.i, 2);
    }
  }
}
function compose(spread, photo, name, state, fast) {
  let base;
  if (photo) {
    base = canvas(photo.width, photo.height);
    base.getContext('2d').putImageData(new ImageData(photo.data, photo.width, photo.height), 0, 0);
  }
  const single = name === 'point',
    glow = state.only ? 0 : state.glow / 100;
  if (!spread) {
    if (glow) {
      const ctx = base.getContext('2d');
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = glow * 0.36;
      ctx.filter = 'blur(' + base.width * 0.025 + 'px)';
      ctx.drawImage(base, 0, 0);
    }
    return base;
  }
  const w = fast ? 800 : 1920,
    h = (w * 5) / 8;
  const out = canvas(w, h),
    ctx = out.getContext('2d');
  if (base) ctx.drawImage(base, 0, 0, w, h);
  else {
    ctx.fillStyle = '#040406';
    ctx.fillRect(0, 0, w, h);
  }
  ctx.globalCompositeOperation = 'lighter';
  const list = single ? [[500, 312.5, 'i', 1]] : bulbs;
  const { data, size, radius, meanArea } = spread;
  const raw = canvas(size, size),
    r = raw.getContext('2d'),
    img = r.createImageData(size, size);
  const stamps = new Map();
  function stamp(k, soft) {
    const key = k + soft;
    if (stamps.has(key)) return stamps.get(key);
    const rgb = color[k];
    for (let i = 0; i < data.length; i++) {
      const t = data[i] * meanArea;
      const lum = 1.26 * (1 - Math.exp(-0.64 * t)),
        hot = Math.max(0, lum - 0.84);
      for (let j = 0; j < 3; j++) img.data[i * 4 + j] = rgb[j] * lum + hot * 235;
      img.data[i * 4 + 3] = 255;
    }
    r.putImageData(img, 0, 0);
    const pic = canvas(size, size),
      p = pic.getContext('2d');
    if (soft) p.filter = 'blur(' + Math.max(1, size * 0.02) + 'px)';
    p.drawImage(raw, 0, 0);
    stamps.set(key, pic);
    return pic;
  }
  function add(list, soft = false) {
    for (const [x, y, k, b] of list) {
      const a = (x * w) / 1000,
        d = (y * w) / 1000;
      const power = single ? 0.88 : soft ? b * 0.52 : Math.pow(b, 1.9) * 0.92;
      ctx.globalAlpha = Math.min(1, power);
      const pic = stamp(k, soft);
      ctx.save();
      ctx.translate(a, d);
      if (!single && !state.only && state.pattern !== 'folds') {
        // Small source-to-source differences preserve a shared silhouette.
        const strength = state.edge * 0.001;
        ctx.transform(
          1 + strength * Math.sin(x),
          strength * Math.sin(x + y),
          strength * Math.cos(y),
          1 + strength * Math.cos(x - y),
          0,
          0,
        );
      }
      ctx.drawImage(pic, -radius, -radius);
      if (power > 1) {
        ctx.globalAlpha = power - 1;
        ctx.drawImage(pic, -radius, -radius);
      }
      ctx.restore();
      ctx.globalAlpha = 1;
      if (glow) {
        halo(ctx, a, d, radius * 1.85, color[k], glow * power * 0.4);
        halo(ctx, a, d, radius * 1.12, color[k], glow * power * 0.21);
      }
    }
  }
  if (!single) add(distant, true);
  add(list);
  if (glow) {
    const bloom = canvas(w / 4, Math.round(h / 4)),
      b = bloom.getContext('2d');
    b.drawImage(out, 0, 0, bloom.width, bloom.height);
    b.filter = 'blur(' + w * 0.003 + 'px)';
    b.drawImage(bloom, 0, 0);
    ctx.globalAlpha = glow * 0.36;
    ctx.drawImage(bloom, 0, 0, w, h);
  }
  return out;
}
