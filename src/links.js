// A versioned fragment captures every input to a still render. Never hydrate
// arbitrary object keys or use a remote asset specified by a shared URL.
function encodeView(s, view) {
  const light = [s.pupil, s.tilt, s.edge, s.softness, s.contrast, s.texture, s.glow, Number(s.only)];
  const frame = [view.zoom, view.wipe, view.x, view.y, view.w, view.h];
  return (
    '#' +
    [
      'v1',
      s.seed,
      s.pattern,
      s.eye,
      s.rx.right,
      s.rx.left,
      light,
      view.scene,
      view.mode,
      frame,
      view.radians,
      view.ms,
    ].join('/')
  );
}
function decodeView(hash) {
  function require(condition) {
    if (!condition) throw Error('Invalid or unsupported view');
  }
  require(typeof hash === 'string' && hash.length <= 512 && hash.startsWith('#v1/'));
  const parts = hash.slice(1).split('/');
  require(parts.length === 12);
  function num(raw, min, max, step = 0) {
    require(/^-?\d+(?:\.\d+)?$/.test(raw));
    const v = Number(raw);
    require(v >= min && v <= max && (!step || Math.abs(v / step - Math.round(v / step)) < 1e-8));
    return v;
  }
  function tuple(raw, ranges) {
    const values = raw.split(',');
    require(values.length === ranges.length);
    return values.map((v, i) => num(v, ...ranges[i]));
  }
  const [, seed, pattern, eye, right, left, light, scene, mode, frame, radians, ms] = parts;
  require(['tree', 'point', 'lake', 'city'].includes(scene));
  require(['sim', 'split', 'original'].includes(mode));
  require(['both', 'right', 'left'].includes(eye));
  require(['micro', 'folds', 'linked'].includes(pattern));
  const pct = [0, 100, 1],
    degrees = [-90, 90, 1],
    power = [
      [-20, 15, 0.01],
      [-10, 10, 0.01],
      [0, 180, 1],
    ];
  const [pupil, tilt, edge, softness, contrast, texture, glow, only] = tuple(light, [
    [2, 8, 0.1],
    degrees,
    pct,
    pct,
    pct,
    pct,
    pct,
    [0, 1, 1],
  ]);
  const dim = [1, 2400, 1],
    offset = [-20000, 20000];
  const [zoom, wipe, x, y, w, h] = tuple(frame, [[1, 4, 0.25], pct, offset, offset, dim, dim]);
  return {
    state: {
      seed: num(seed, 0, 4294967295, 1),
      pattern,
      eye,
      pupil,
      tilt,
      edge,
      softness,
      contrast,
      texture,
      glow,
      only: !!only,
      rx: { right: tuple(right, power), left: tuple(left, power) },
    },
    view: {
      scene,
      mode,
      zoom,
      wipe,
      x,
      y,
      w,
      h,
      radians: num(radians, 0.17, 3),
      ms: num(ms, 0, 86400000, 1),
    },
  };
}
