// A geometrical point spread function (PSF) for distant objects.
// All angles projected into the image are in radians. Pupil coordinates
// are normalized to its radius. Positive rotation is clockwise on screen.
const rad = Math.PI / 180;
const power = (d) => d / (1 - 0.012 * d);
function model(s) {
  const eyes = s.eye === 'both' ? ['right', 'left'] : [s.eye];
  return eyes.map((eye) => {
    const [sphere, cylinder, axis] = s.rx[eye];
    const angle = (axis + (s.only ? 0 : s.tilt)) * rad;
    return {
      a: -power(sphere),
      b: -power(sphere + cylinder),
      c: Math.cos(angle),
      t: Math.sin(angle),
      seed: s.seed + (eye === 'right' ? 0 : 811),
    };
  });
}
function randomStream(seed) {
  let n = seed | 0;
  return () => ((n = (Math.imul(n, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
}

// Illustrative, unmeasured wavefront slopes. Superpose plane waves at
// several spatial scales. Each slope follows its wave vector, so bright
// folds arise from concentrated rays, not a texture painted onto the PSF.
const rayCache = new Map();
// A lookup table makes sampling millions of phase gradients practical
// during interactive editing. Add a whole number of cycles before truncation.
const turn = 65536 / (2 * Math.PI);
const sine = Float32Array.from({ length: 65536 }, (_, i) => Math.sin(i / turn));
function rayField(seed, n) {
  const key = seed + '-' + n;
  if (rayCache.has(key)) return rayCache.get(key);
  const rand = randomStream(seed),
    waves = [];
  for (let j = 0; j < 5; j++) {
    for (let i = 0; i < 13; i++) {
      const a = rand() * Math.PI * 2,
        k = (12 + rand() * 15) * Math.pow(1.86, j);
      const m = 1.13 / k / Math.pow(1.15, j);
      waves.push([Math.cos(a), Math.sin(a), k * turn, rand() * 65536 + 128 * 65536 + 0.5, m]);
    }
  }
  const phase = rand() * 6.28;
  const field = new Float32Array(n * n * 7);
  let p = 0;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.15 + 0.7 * rand()) * 2) / n - 1,
        y = ((j + 0.15 + 0.7 * rand()) * 2) / n - 1;
      const r = x * x + y * y;
      if (r > 1) continue;
      let dx = 0,
        dy = 0;
      for (let k = 0; k < waves.length; k++) {
        const w = waves[k],
          v = w[4] * sine[(w[2] * (x * w[0] + y * w[1]) + w[3]) & 65535];
        dx += w[0] * v;
        dy += w[1] * v;
      }
      // Coma, trefoil and spherical-like polynomial derivatives, in
      // equivalent diopters at the rim. Vary their orientation by seed.
      const h = Math.cos(phase),
        l = Math.sin(phase);
      const u = x * h + y * l,
        v = y * h - x * l;
      const limb = 0.6 * (r - 0.45) - 0.68 * r ** 7;
      const du = 0.25 * (3 * u * u + v * v - 1) + 0.35 * (u * u - v * v) + u * limb;
      const dv = 0.5 * u * v - 0.7 * u * v + v * limb;
      field[p++] = x;
      field[p++] = y;
      field[p++] = du * h - dv * l;
      field[p++] = du * l + dv * h;
      field[p++] = dx;
      field[p++] = dy;
      field[p++] = r;
    }
  const rays = field.subarray(0, p);
  if (rayCache.size >= 4) rayCache.delete(rayCache.keys().next().value);
  rayCache.set(key, rays);
  return rays;
}
// A subjective texture matched to the appearance of a wet microscope slide.
// Build a relative intensity map inside each eye's light footprint, then
// normalize it. The same translucent inclusions recur in every light.
function suspension(data, n, eye, unit, amount, time) {
  const rng = randomStream(eye.seed + 7261),
    mid = n >> 1;
  const a = unit * Math.abs(eye.a),
    b = unit * Math.abs(eye.b);
  const scale = Math.sqrt(a * b);
  if (scale < 3) return;
  const density = new Float32Array(n * n);
  const dist = new Float32Array(n * n);
  const tau = 2 * Math.PI;
  function center() {
    const theta = tau * rng(),
      r = Math.sqrt(rng()) * 0.99;
    const phase = tau * rng(),
      speed = 0.26 + 0.24 * rng();
    const x = a * r * Math.cos(theta) + 0.11 * scale * (Math.sin(time * speed + phase) - Math.sin(phase));
    const y = b * r * Math.sin(theta) + 0.16 * scale * (Math.cos(time * speed + phase) - Math.cos(phase));
    return [mid + x * eye.c - y * eye.t, mid + x * eye.t + y * eye.c];
  }
  // Clear center, soft shadow and a bright offset rim around each inclusion.
  function grain(x, y, r, gain, tilt = 0) {
    const w = 1.75 * r;
    for (let j = Math.max(0, Math.floor(y - w)); j <= Math.min(n - 1, y + w); j++)
      for (let i = Math.max(0, Math.floor(x - w)); i <= Math.min(n - 1, x + w); i++) {
        const u = (i - x) / r,
          v = (j - y) / r;
        const d = Math.sqrt(u * u + v * v + tilt * u * v);
        const shade = 1.5 * Math.exp(-((d - 1.1) ** 2) * 21) - 1.27 * Math.exp(-((d - 0.74) ** 2) * 15);
        density[j * n + i] += gain * (shade * (1 + 0.24 * v) - 0.32 * Math.exp(-5 * d * d));
      }
  }
  // Swept, slightly beaded membranes with independent granules inside.
  for (let k = 0; k < 14; k++) {
    const [cx, cy] = center(),
      wide = k < 5;
    const width = scale * (wide ? 0.049 + 0.026 * rng() : 0.014 + 0.016 * rng());
    const length = scale * (wide ? 0.19 + 0.22 * rng() : 0.28 + 0.52 * rng());
    const samples = Math.ceil((length / width) * 3);
    const angle = tau * rng(),
      curve = (rng() - 0.5) * 5,
      phase = rng() * tau;
    const amp = 0.45 + rng() * 0.6,
      points = [];
    let x = cx,
      y = cy;
    for (let l = 0; l <= samples; l++) {
      const t = l / samples;
      const direction = angle + curve * t + 0.51 * Math.sin(t * 7 + phase + time * 0.16);
      const radius = width * (0.84 + 0.14 * Math.sin(t * 24 + phase) + 0.1 * Math.sin(t * 13));
      points.push([x, y, radius]);
      x += (length / samples) * Math.cos(direction);
      y += (length / samples) * Math.sin(direction);
    }
    const [mx, my] = points[Math.floor(samples / 2)];
    let left = n,
      right = 0,
      top = n,
      bottom = 0;
    dist.fill(2);
    for (const p of points) {
      const x = (p[0] += cx - mx),
        y = (p[1] += cy - my),
        r = p[2],
        extent = 1.7 * r;
      const x0 = Math.max(0, Math.floor(x - extent)),
        x1 = Math.min(n - 1, Math.ceil(x + extent));
      const y0 = Math.max(0, Math.floor(y - extent)),
        y1 = Math.min(n - 1, Math.ceil(y + extent));
      left = Math.min(left, x0);
      right = Math.max(right, x1);
      top = Math.min(top, y0);
      bottom = Math.max(bottom, y1);
      for (let j = y0; j <= y1; j++)
        for (let i = x0; i <= x1; i++) {
          const q = j * n + i;
          dist[q] = Math.min(dist[q], Math.hypot(i - x, j - y) / r);
        }
    }
    for (let j = top; j <= bottom; j++)
      for (let i = left; i <= right; i++) {
        const q = j * n + i,
          d = dist[q];
        if (d < 1.7)
          density[q] +=
            amp *
            (1.72 * Math.exp(-((d - 1.13) ** 2) * 20) -
              1.5 * Math.exp(-((d - 0.77) ** 2) * 18) -
              0.23 * Math.exp(-d * d * 4));
      }
    for (let l = 0; l < points.length; l += wide ? 2 : 4) {
      const [x, y, r] = points[l];
      grain(x + (rng() - 0.5) * r, y + (rng() - 0.5) * r, r * (0.27 + 0.39 * rng()), 0.54 + rng() * 0.64);
    }
  }
  for (let i = 0; i < 125; i++) {
    const [x, y] = center();
    const r = scale * (i < 20 ? 0.038 + 0.047 * rng() : 0.009 + 0.022 * rng());
    grain(x, y, r, 0.28 + 0.92 * rng(), (rng() - 0.5) * 1.1);
    if (i < 20) grain(x + 0.15 * r, y - 0.1 * r, r * (0.22 + 0.26 * rng()), 0.6 + rng() * 0.5);
  }
  let original = 0,
    total = 0;
  for (let i = 0; i < data.length; i++)
    if (data[i]) {
      original += data[i];
      data[i] *= Math.exp(Math.min(1.35, Math.max(-2.3, amount * density[i])));
      total += data[i];
    }
  if (total) for (let i = 0; i < data.length; i++) data[i] *= original / total;
}
// Two independent fields control the subjective brightness and the
// outline. The outer light falls away progressively, without a ring.
function mottling(data, n, o, unit, strength, time, linked = false) {
  const mid = n >> 1,
    scale = Math.sqrt(Math.abs(o.a * o.b)) * unit;
  if (scale < 2 || !strength) return;
  const rand = randomStream(6683 + o.seed),
    pair = randomStream(391 + o.seed);
  const map = new Float32Array(data.length);
  function spot(x, y, w, h, level) {
    const x0 = Math.max(0, Math.floor(x - 2.5 * w)),
      x1 = Math.min(n - 1, Math.ceil(x + 2.5 * w));
    const y0 = Math.max(0, Math.floor(y - 2.5 * h)),
      y1 = Math.min(n - 1, Math.ceil(y + 2.5 * h));
    for (let j = y0; j <= y1; j++)
      for (let i = x0; i <= x1; i++) {
        const dx = (i - x) / w,
          dy = (j - y) / h;
        map[j * n + i] += level * Math.exp(-dx * dx - dy * dy);
      }
  }
  for (let layer = 0; layer < 4; layer++) {
    const width = 0.4 * 0.51 ** layer,
      count = [16, 39, 86, 180][layer];
    for (let k = 0; k < count; k++) {
      const phase = rand() * Math.PI * 2,
        r = Math.sqrt(rand()) * 1.12;
      const x = mid + scale * (r * Math.cos(phase) + 0.022 * Math.sin(phase * 9 + time * 0.4));
      const y = mid + scale * (r * 1.4 * Math.sin(phase) + 0.025 * Math.cos(phase * 7 + time * 0.35));
      const w = scale * width * (0.6 + rand() * 0.58);
      const level = (rand() - 0.53) * [2.6, 2.15, 1.65, 1.3][layer];
      spot(x, y, w, w * (0.52 + rand()), level);
      if (!linked && level > 0.28 && layer > 0) {
        const size = scale * (0.013 + rand() * 0.023);
        spot(x, y, size * 1.4, size, 2.45);
        const direction = pair() * Math.PI * 2;
        if (pair() > 0.52)
          spot(
            x + size * 2.3 * Math.cos(direction),
            y + size * 2.3 * Math.sin(direction),
            size * 0.75,
            size * 0.65,
            1.45,
          );
      }
    }
  }
  for (let i = 0; i < data.length; i++) {
    data[i] *= Math.exp(Math.max(-2.75, Math.min(2.45, strength * map[i])));
  }
}
// A common grain field crosses the dim pools, filaments and hot cores.
// Smooth interpolation keeps it attached to the pattern during drift.
function microscopeGrain(seed) {
  const r = randomStream(seed + 1475);
  const grid = Float32Array.from({ length: 16384 }, () => 2 * r() - 1);
  return (x, y) => {
    const ix = Math.floor(x),
      iy = Math.floor(y);
    let u = x - ix,
      v = y - iy;
    u *= u * (3 - 2 * u);
    v *= v * (3 - 2 * v);
    const row = (iy & 127) * 128,
      next = (row + 128) & 16383;
    const col = ix & 127,
      right = (ix + 1) & 127;
    return (
      (1 - v) * ((1 - u) * grid[row + col] + u * grid[row + right]) +
      v * ((1 - u) * grid[next + col] + u * grid[next + right])
    );
  };
}

// Positions in the eye's principal meridians. The paths form one connected
// structure with uneven spacing, a few closed loops and short open tips.
const knots = [
  [-0.18, -0.79],
  [0.32, -0.62],
  [-0.48, -0.43],
  [0.06, -0.32],
  [0.64, -0.18],
  [-0.66, 0.01],
  [-0.22, 0.1],
  [0.27, 0.04],
  [0.54, 0.39],
  [-0.45, 0.49],
  [0.06, 0.48],
  [0.19, 0.73],
];
const threads = [
  [0, 1],
  [0, 2],
  [1, 3],
  [2, 3],
  [1, 4],
  [2, 5],
  [3, 6],
  [3, 7],
  [4, 7],
  [5, 6],
  [6, 7],
  [7, 8],
  [6, 9],
  [7, 10],
  [8, 10],
  [9, 10],
  [10, 11],
  [9, 11],
];
function filaments(data, n, o, unit, contrast, texture, time) {
  const mid = n >> 1,
    a = Math.abs(o.a) * unit,
    b = Math.abs(o.b) * unit;
  const scale = Math.sqrt(a * b);
  if (scale < 2) return;
  const rand = randomStream(o.seed + 8647),
    noise = microscopeGrain(o.seed);
  const core = new Float32Array(data.length),
    line = new Float32Array(data.length);
  const points = knots.map(([u, v]) => {
    const phase = rand() * 6.28;
    const x = a * (u + 0.19 * (rand() - 0.5) + 0.047 * Math.sin(time * 0.52 + phase));
    const y = b * (v + 0.14 * (rand() - 0.5) + 0.038 * Math.cos(time * 0.38 + phase));
    return [mid + x * o.c - y * o.t, mid + y * o.c + x * o.t];
  });
  // Deposit an irregular glint with two scales of falloff. A max along
  // the curve preserves narrow necks even where sampled strokes overlap.
  function deposit(field, x, y, w, amount) {
    const r = w * 3.2;
    const left = Math.max(0, Math.floor(x - r)),
      right = Math.min(n - 1, Math.ceil(x + r));
    const top = Math.max(0, Math.floor(y - r)),
      bottom = Math.min(n - 1, Math.ceil(y + r));
    for (let j = top; j <= bottom; j++)
      for (let i = left; i <= right; i++) {
        const p = j * n + i,
          d = ((x - i) ** 2 + (y - j) ** 2) / (w * w);
        const value = amount * (0.8 * Math.exp(-d) + 0.2 * Math.exp(-0.26 * d));
        field[p] = Math.max(field[p], value);
      }
  }
  for (const [i, j] of threads) {
    const [x, y] = points[i],
      [x2, y2] = points[j];
    const dx = x2 - x,
      dy = y2 - y,
      length = Math.hypot(dx, dy);
    const phase = 6.28 * rand(),
      arc = (rand() - 0.5) * 0.47;
    const steps = Math.max(6, Math.ceil(length * 1.6));
    const energy = 0.8 + 0.46 * rand();
    for (let k = 0; k <= steps; k++) {
      const t = k / steps,
        envelope = Math.sin(Math.PI * t);
      const offset =
        envelope *
        (arc +
          0.053 * Math.sin(8 * t + phase + time * 0.38) +
          0.034 * noise(phase, 7 * t + time * 0.12) +
          0.012 * noise(23 * t, phase));
      const px = x + dx * t - dy * offset,
        py = y + dy * t + dx * offset;
      const width = Math.max(
        0.66,
        scale * (0.018 + 0.0045 * Math.cos(14 * t + phase) + 0.005 * noise(12 * t, phase)),
      );
      deposit(line, px, py, width, energy * (0.94 + 0.23 * noise(t * 6 + phase, 1)));
      // A weaker parallel glint splits away then rejoins the same thread.
      const split = envelope * (0.062 + 0.042 * Math.sin(t * 10 + phase));
      deposit(line, px + dy * split, py - dx * split, width * 0.65, 0.35 * energy);
    }
  }
  for (const [x, y] of points) {
    const w = scale * (0.035 + 0.018 * rand());
    deposit(core, x, y, Math.max(1, w), 0.92 + 0.35 * rand());
    for (let j = 0; j < 5; j++) {
      const phi = rand() * 6.28,
        d = w * (0.6 + 1.1 * rand());
      deposit(
        core,
        x + d * Math.cos(phi),
        y + d * Math.sin(phi),
        Math.max(0.65, w * rand() * 0.67),
        0.3 + 0.42 * rand(),
      );
    }
  }
  const shader = grainField(o.seed, n, scale, time);
  // Modulate small ridges and grain independently of the light's outline.
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const p = j * n + i;
      if (!data[p]) continue;
      const x = (i - mid) / scale,
        y = (j - mid) / scale;
      const grain = shader[p] / 4096;
      const edge = Math.min(1, Math.hypot(x, y) * 0.81);
      const veins = contrast * (2.55 * line[p] + 6.1 * core[p]) * (0.84 + 0.95 * edge ** 3);
      const shadow = Math.exp(-((line[p] - 0.115) ** 2) * 220) * Math.min(1, line[p] * 11);
      const strength = texture * (grain * (1 - 0.2 * line[p]) - 0.62 * shadow);
      // Compress the hottest cores slightly so some grain survives there.
      const illumination = data[p] * Math.PI * a * b;
      const boost = veins / Math.max(0.58, Math.sqrt(illumination));
      data[p] *= (1 + boost) * Math.exp(strength);
    }
}
function contour(seed, t, edge, soft) {
  const shape = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) {
    const a = (i * Math.PI) / 512;
    const bulge =
      0.146 * Math.sin(3 * a + seed + 0.4 * Math.sin(t * 0.64)) +
      0.103 * Math.sin(5 * a + seed * 0.5 + 0.61 * Math.sin(t * 0.41)) +
      0.072 * Math.sin(8 * a + t * 0.35 - seed) +
      0.043 * Math.sin(13 * a + seed * 2 - t * 0.36);
    shape[i] = (1 + edge * bulge) * (1 + soft * 0.5);
  }
  return shape;
}
function pointSpread(s, scale) {
  const eyes = model(s),
    unit = s.pupil * 0.0005 * scale;
  const edge = s.only ? 0 : ((s.edge / 100) * s.pupil) / 6;
  const texture = s.only ? 0 : (s.texture / 100) * Math.pow(s.pupil / 6, 1.5);
  const linked = s.pattern === 'linked';
  const fluid = (s.pattern === 'micro' || linked) && !s.only;
  const micro = fluid && texture > 0;
  const soft = fluid ? (s.softness ?? 80) / 100 : 0;
  const ripple = micro ? texture * 0.19 : texture;
  const peak = Math.max(...eyes.flatMap((o) => [Math.abs(o.a), Math.abs(o.b)]));
  const radius =
    Math.ceil(unit * (peak * (fluid ? 1 + 0.52 * soft + 0.37 * edge : 1) + 2.6 * edge + 1.5 * texture)) + 4;
  const size = 2 * radius + 1,
    sum = new Float32Array(size * size);
  let meanArea = 0;
  for (const o of eyes) {
    const data = fluid ? new Float32Array(size * size) : sum;
    const shape = fluid ? contour(o.seed, s.time || 0, edge, soft) : null;
    const rays = rayField(o.seed, 512);
    const weight = 7 / (rays.length * eyes.length);
    meanArea +=
      (Math.PI * Math.max(1, Math.abs(unit * o.a)) * Math.max(1, Math.abs(unit * o.b))) / eyes.length;
    for (let i = 0; i < rays.length; i += 7) {
      let factor = 1,
        energy = weight;
      if (fluid) {
        const angle = Math.round((Math.atan2(rays[i + 1], rays[i]) * 512) / Math.PI) & 1023;
        factor = shape[angle];
        const r = Math.sqrt(rays[i + 6]);
        const fade = Math.min(1, (1 - r) / Math.max(0.00001, 0.93 * soft));
        energy *= factor * factor * fade * fade * (3 - 2 * fade);
      }
      const x = unit * (factor * rays[i] * o.a + edge * rays[i + 2] + ripple * rays[i + 4]);
      const y = unit * (factor * rays[i + 1] * o.b + edge * rays[i + 3] + ripple * rays[i + 5]);
      const px = radius + o.c * x - o.t * y,
        py = radius + o.t * x + o.c * y;
      const ix = Math.floor(px),
        iy = Math.floor(py);
      if (ix < 0 || iy < 0 || ix >= size - 1 || iy >= size - 1) continue;
      const a = px - ix,
        b = py - iy,
        q = iy * size + ix;
      data[q] += energy * (1 - a) * (1 - b);
      data[q + 1] += energy * a * (1 - b);
      data[q + size] += energy * (1 - a) * b;
      data[q + size + 1] += energy * a * b;
    }
    if (fluid) {
      const contrast = (s.contrast ?? 80) / 100,
        detail = s.texture / 100,
        time = s.time || 0;
      if (micro) suspension(data, size, o, unit, detail * (linked ? 0.6 : 1), time);
      mottling(data, size, o, unit, contrast * (linked ? 0.56 : 1), time, linked);
      if (linked) filaments(data, size, o, unit, contrast, detail, time);
      let total = 0;
      for (let i = 0; i < data.length; i++) total += data[i];
      const gain = 1 / (total * eyes.length);
      if (total > 0) for (let i = 0; i < sum.length; i++) sum[i] += data[i] * gain;
    }
  }
  smooth(sum, size, Math.max(1, Math.round((scale / 5600) ** 2)));
  return { data: sum, size, radius, meanArea };
}
function smooth(d, n, times) {
  const tmp = new Float32Array(d.length);
  for (let pass = 0; pass < times; pass++) {
    for (let i = 1; i < d.length - 1; i++) tmp[i] = (d[i - 1] + 2 * d[i] + d[i + 1]) * 0.25;
    for (let i = n; i < d.length - n; i++) d[i] = (tmp[i - n] + 2 * tmp[i] + tmp[i + n]) * 0.25;
  }
}

// Radix-2 FFT. Keep the source spectrum between slider changes. The
// first complex channel carries red and green. The second carries blue.
function fft1(re, im, start, step, n, sign) {
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    while (j & bit) {
      j ^= bit;
      bit >>= 1;
    }
    j ^= bit;
    if (i < j) {
      const a = start + i * step,
        b = start + j * step;
      let t = re[a];
      re[a] = re[b];
      re[b] = t;
      t = im[a];
      im[a] = im[b];
      im[b] = t;
    }
  }
  for (let m = 1; m < n; m *= 2) {
    const co = Math.cos(Math.PI / m),
      si = sign * Math.sin(Math.PI / m);
    for (let j = 0; j < n; j += m * 2) {
      let c = 1,
        s = 0;
      for (let k = 0; k < m; k++) {
        const a = start + (j + k) * step,
          b = a + m * step;
        const u = c * re[b] - s * im[b],
          v = c * im[b] + s * re[b];
        re[b] = re[a] - u;
        im[b] = im[a] - v;
        re[a] += u;
        im[a] += v;
        const nc = c * co - s * si;
        s = s * co + c * si;
        c = nc;
      }
    }
  }
}
function fft(re, im, w, h, sign) {
  for (let i = 0; i < h; i++) fft1(re, im, i * w, 1, w, sign);
  for (let i = 0; i < w; i++) fft1(re, im, i, w, h, sign);
}
const pow2 = (n) => 2 ** Math.ceil(Math.log2(n));
let sourceCache;
function convolve(photo, k) {
  const { width: iw, height: ih, data } = photo;
  const w = pow2(iw + k.size),
    h = pow2(ih + k.size),
    n = w * h;
  const key = [photo.id, w, h, iw, ih].join('/');
  if (sourceCache?.key !== key) {
    const ch = Array.from({ length: 4 }, () => new Float32Array(n));
    // Extend the nearest edge pixel into the padding to avoid FFT wrap.
    for (let y = 0; y < h; y++) {
      const iy = y < ih ? y : y < (h + ih) / 2 ? ih - 1 : 0;
      for (let x = 0; x < w; x++) {
        const ix = x < iw ? x : x < (w + iw) / 2 ? iw - 1 : 0;
        const i = (iy * iw + ix) * 4,
          p = y * w + x;
        const hi = Math.max(data[i], data[i + 1], data[i + 2]) / 255;
        const gain = 1 + photo.highlights * Math.pow(hi, 26);
        for (let c = 0; c < 3; c++) ch[c][p] = gain * (data[i + c] / 255) ** 2.2;
      }
    }
    fft(ch[0], ch[1], w, h, -1);
    fft(ch[2], ch[3], w, h, -1);
    sourceCache = { key, ch };
  }
  const { ch } = sourceCache;
  // Roll off expanded light sources so large highlights retain gradation.
  function display(value) {
    let x = Math.max(0, value);
    if (photo.compressHighlights && x > 0.24) x = 0.24 + (0.76 * (x - 0.24)) / (x + 0.52);
    return 255 * Math.pow(x, 1 / 2.2);
  }
  const kr = new Float32Array(n),
    ki = new Float32Array(n);
  for (let y = 0; y < k.size; y++)
    for (let x = 0; x < k.size; x++)
      kr[((y + h - k.radius) % h) * w + ((x + w - k.radius) % w)] = k.data[y * k.size + x] / n;
  fft(kr, ki, w, h, -1);
  const r = new Float32Array(n),
    g = new Float32Array(n);
  for (let c = 0; c < 3; c += 2) {
    for (let i = 0; i < n; i++) {
      r[i] = ch[c][i] * kr[i] - ch[c + 1][i] * ki[i];
      g[i] = ch[c][i] * ki[i] + ch[c + 1][i] * kr[i];
    }
    fft(r, g, w, h, 1);
    for (let y = 0; y < ih; y++)
      for (let x = 0; x < iw; x++) {
        const i = y * w + x,
          p = (y * iw + x) * 4 + c;
        data[p] = display(r[i]);
        if (!c) data[p + 1] = display(g[i]);
      }
  }
  return photo;
}
onmessage = ({ data: { s, photo, scale, lights, width, id } }) => {
  const layer = scale ? renderLights(pointSpread(s, scale), lights, width, s.only ? 0 : s.glow / 100) : null;
  if (photo) convolve(photo, pointSpread(s, photo.scale));
  postMessage({ layer, photo, id, gpu: !!grainGPU }, [
    ...(layer ? [layer.pixels.buffer] : []),
    ...(photo ? [photo.data.buffer] : []),
  ]);
};
