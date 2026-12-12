import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const shader = readFileSync('src/shader.js', 'utf8').replace('__GRAIN_SHADER__', '""');
const code =
  shader + '\n' + readFileSync('src/optics.js', 'utf8') + '\n' + readFileSync('src/links.js', 'utf8');
const { pointSpread, convolve, knots, threads, encodeView, decodeView } = vm.runInNewContext(
  code + '\n;({pointSpread,convolve,knots,threads,encodeView,decodeView})',
  { Math, Float32Array, Int32Array, catalog: JSON.parse(readFileSync('src/catalog.json', 'utf8')) },
);
const model = {
  rx: { right: [-3, -2, 22], left: [-3, -2, 162] },
  pupil: 6,
  only: true,
  seed: 23,
  tilt: 0,
  glow: 40,
  edge: 58,
  texture: 74,
};
const near = (a, b, eps) => assert.ok(Math.abs(a - b) < eps, a + ' should be within ' + eps + ' of ' + b);
for (const eye of ['right', 'left', 'both']) {
  const spread = pointSpread({ ...model, eye }, 5000);
  let xx = 0,
    xy = 0,
    yy = 0,
    sum = 0;
  spread.data.forEach((v, i) => {
    const x = (i % spread.size) - spread.radius,
      y = Math.floor(i / spread.size) - spread.radius;
    xx += x * x * v;
    xy += x * y * v;
    yy += y * y * v;
    sum += v;
  });
  near(sum, 1, 0.001);
  if (eye === 'both') continue;
  // Uniform ellipse eigenvalues equal the squared semi-axes divided by 4.
  const diff = Math.hypot(xx - yy, 2 * xy);
  const a = 4 * Math.sqrt((xx + yy - diff) / 2),
    b = 4 * Math.sqrt((xx + yy + diff) / 2);
  const tilt = (Math.atan2(-2 * xy, yy - xx) * 90) / Math.PI;
  near(tilt, eye === 'right' ? 22 : -18, 0.05);
  near(a, (5000 * 0.006 * 3) / 1.036, 0.2);
  near(b, (5000 * 0.006 * 5) / 1.06, 0.2);
  console.log(eye, 'diameters (px) and tilt (deg)', a.toFixed(2), b.toFixed(2), tilt.toFixed(2));
}
const s = { ...model, only: false, eye: 'both' };
for (const pupil of [2, 6, 8]) {
  const k = pointSpread({ ...s, pupil }, 500);
  near(
    k.data.reduce((a, b) => a + b, 0),
    1,
    0.001,
  );
  // Padding and PSF normalization must preserve a uniform color.
  const data = new Uint8ClampedArray(67 * 91 * 4);
  const rgba = [100, 42, 217, 255];
  for (let i = 0; i < data.length; i++) data[i] = rgba[i % 4];
  convolve({ id: 'test', width: 67, height: 91, data, highlights: 0 }, k);
  assert.ok(data.every((val, i) => val === rgba[i % 4]));
}
console.log('Energy and constant-color tests passed');
const soft = { ...s, pattern: 'micro', eye: 'right', contrast: 87, softness: 84 };
const still = pointSpread(soft, 3000);
const moving = pointSpread({ ...soft, time: 3 }, 3000);
for (const frame of [still, moving]) {
  near(
    frame.data.reduce((a, b) => a + b, 0),
    1,
    0.001,
  );
  assert.ok(frame.data.every((v) => v >= 0 && Number.isFinite(v)));
}
assert.ok(still.data.some((v, i) => Math.abs(v - moving.data[i]) > 0.00001));
assert.deepEqual(
  pointSpread({ ...soft, only: true }, 1500).data,
  pointSpread({ ...soft, only: true, pattern: 'folds' }, 1500).data,
);
console.log('Microscopic texture, drift and prescription bypass passed');

assert.equal(knots.length, 12);
const seen = new Set([0]);
for (const point of seen)
  for (const [u, v] of threads) {
    if (point === u) seen.add(v);
    if (point === v) seen.add(u);
  }
assert.equal(seen.size, 12);
const linked = { ...soft, pattern: 'linked' };
for (const t of [0, 2.4]) {
  const image = pointSpread({ ...linked, time: t }, 3000);
  assert.ok(image.data.every((v) => v >= 0 && Number.isFinite(v)));
  near(
    image.data.reduce((a, b) => a + b, 0),
    1,
    0.001,
  );
  assert.ok(image.data.some((v, i) => Math.abs(v - still.data[i]) > 0.00001));
}
console.log('12 connected highlights, distinct texture and normalized energy passed');

const view = {
  scene: 'point',
  mode: 'split',
  zoom: 2.25,
  wipe: 37,
  x: -99,
  y: 17.25,
  w: 1505,
  h: 1025,
  radians: (Math.PI * 21) / 180,
  ms: 672,
};
const first = encodeView(linked, view);
const rendered = pointSpread({ ...linked, time: view.ms / 1000 }, 1200);
for (const seed of [0, 23, 4294967295]) {
  const url = encodeView({ ...linked, seed }, view);
  const decoded = decodeView(url);
  assert.equal(encodeView(decoded.state, decoded.view), url);
  const image = pointSpread({ ...decoded.state, time: decoded.view.ms / 1000 }, 1200);
  if (seed === 23) assert.deepEqual(rendered.data, image.data);
  else assert.ok(image.data.some((v, i) => v !== rendered.data[i]));
}
for (const bad of [
  '#',
  'bogus',
  first + '/more',
  first.replace('#v1/', '#v2/'),
  first.replace('point', 'custom'),
  first.replace('23/', '99999999999/'),
  first.replace('1505', '32000'),
  first.replace('point', 'https://example.org'),
  first.replace('linked', '__proto__'),
]) {
  assert.throws(() => decodeView(bad));
}
console.log('Share format, seed repeatability and malformed links passed');
