const icons = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  share:
    '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7m2.2 5.8a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  ruler: '<path d="m3 15 12-12 6 6-12 12-6-6Zm4-4 2 2m1-5 2 2m1-5 2 2"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.3"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>',
  upload: '<path d="M12 15V3m-5 5 5-5 5 5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>',
  eye: '<path d="M2 12Q12-3 22 12 12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  split: '<path d="M12 2v20m-3-17H5q-2 0-2 2v10q0 2 2 2h4m6 0h4q2 0 2-2V7q0-2-2-2h-4"/>',
  image:
    '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.5"/><path d="m21 15-5-5-11 11"/>',
  expand: '<path d="M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6"/>',
  collapse: '<path d="M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6"/>',
  minus: '<path d="M5 12h14"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  arrows: '<path d="m9 8-4 4 4 4m6-8 4 4-4 4"/>',
  pen: '<path d="m16 4 4 4M4 16 17 3q1-1 3 1t1 3L8 20l-5 1Z"/>',
  reset: '<path d="M4 10a8 8 0 1 1 .6 6M4 4v6h6"/>',
  x: '<path d="M6 6l12 12M6 18 18 6"/>',
  dice: '<rect x="3" y="3" width="18" height="18" rx="4"/><path stroke-width="3" d="M8 8h.1M12 12h.1M16 16h.1"/>',
  pupil: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>',
  tilt: '<ellipse cx="12" cy="12" rx="6" ry="10" transform="rotate(29 12 12)"/>',
  edge: '<path d="M9 3q3-2 6 1 6-1 5 5 4 4-1 7 0 5-6 4-4 4-7-1-6-1-3-7-2-5 4-6Z"/>',
  softness: '<circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="9" stroke-dasharray="1 4"/>',
  contrast: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 0 0 18Z" fill="currentColor"/>',
  texture: '<path d="M3 7q4-5 9-1t9-1M3 13q4-5 9-1t9-1M3 19q4-5 9-1t9-1"/>',
  glow: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>',
};
const icon = (key) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' +
  icons[key] +
  '</svg>';
all('[data-i]').forEach((el) => (el.outerHTML = icon(el.dataset.i)));
all('dialog a').forEach((a) => {
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
});
const initialRx = __DEFAULT_RX__;
const defaults = {
  pupil: 6,
  tilt: 0,
  edge: 58,
  texture: 74,
  glow: 40,
  seed: 23,
  pattern: 'linked',
  version: 2,
  contrast: 87,
  softness: 84,
  only: false,
};
const state = { ...defaults, rx: initialRx, eye: 'right' };
const storeKey = 'afterimage.v1';
let sharedFrame = null,
  sharedSession = false,
  fixedAngle = 0,
  renderedMs = 0;
try {
  const saved = JSON.parse(localStorage.getItem(storeKey));
  Object.assign(state, saved);
  if (saved && !saved.version && saved.pattern === 'micro') state.pattern = 'linked';
} catch {}
const viewer = $('#viewer'),
  output = $('#output');
let scene = 'tree',
  zoom = 1,
  mode = 'sim',
  result = null,
  holding = false,
  serial = 0,
  fromX = 0,
  fromY = 0,
  uploadID = 0;
let noticeTimer,
  cachedSource,
  ready = false;
function notice(msg) {
  const el = $('#notice');
  el.hidden = false;
  el.textContent = msg;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => (el.hidden = true), 2400);
}
const worker = new Worker(
  URL.createObjectURL(new Blob([$('#engine').textContent], { type: 'text/javascript' })),
);
let pending = false,
  busy = false,
  job;
let pixelsPerRadian = 0;
function displayWidth() {
  const src = scenes[scene];
  return Math.max(viewer.clientWidth, (viewer.clientHeight * src.width) / src.height);
}
function widthInRadians() {
  if (fixedAngle) return fixedAngle;
  return pixelsPerRadian
    ? Math.min(3, Math.max(0.17, displayWidth() / pixelsPerRadian))
    : (Math.PI * (catalog.find((item) => item.id === scene)?.widthDeg ?? 21)) / 180;
}
function setCalibration(value) {
  fixedAngle = 0;
  sharedFrame = null;
  pixelsPerRadian = value;
  $('#calibrate span').textContent = value ? 'Size calibrated' : 'Calibrate size';
  $('#calibrate').classList.toggle('active', !!value);
  setZoom(1);
  resize();
}
function calibrated(value) {
  setCalibration(value);
  $('#scale').close();
  request();
}
viewer.append($('#scale'));
const sizeTip = $('#sizing').textContent;
$('#calibrate').onclick = () => {
  $('#sizing').textContent = sizeTip;
  $('#scale').showModal();
};
$('#standard').onclick = () => calibrated(0);
$('#scaleform').onsubmit = (e) => {
  e.preventDefault();
  const scale = (viewer.clientWidth * Number($('#distance').value)) / Number($('#physical').value);
  if (displayWidth() / scale < 0.17 || displayWidth() / scale > 3) {
    $('#sizing').textContent =
      'This scale is outside the available range. Try a wider view or move closer if the image looks small. For a very wide view, try moving farther away.';
    return;
  }
  calibrated(scale);
};
let playing = false,
  elapsed = 0,
  started = 0,
  lastTick = 0;
const seconds = () => elapsed + (playing ? (performance.now() - started) / 1000 : 0);
function showDrift() {
  const available = scene === 'point' && state.pattern !== 'folds' && !state.only && mode !== 'original';
  if (!available && playing) {
    elapsed = seconds();
    playing = false;
  }
  $('#drift').hidden = !available;
  $('#drift').textContent = playing ? 'Pause drift' : 'Play drift';
  $('#drift').setAttribute('aria-pressed', playing);
}
function tick(now) {
  if (!playing) return;
  if (!busy && now - lastTick > 55 && !document.hidden && !holding) {
    lastTick = now;
    request(false, true);
  }
  requestAnimationFrame(tick);
}
$('#drift').onclick = () => {
  elapsed = seconds();
  playing = !playing;
  started = performance.now();
  showDrift();
  if (playing) requestAnimationFrame(tick);
  else request();
};
// Coalesce intermediate slider positions, keeping the same sample grid and
// exposure for a drag, its settled frame, exports and replayed links.
function request(interactive = false, animation = false) {
  if (!ready) return;
  serial++;
  pending = { interactive, id: serial };
  if (!animation) $('#save').disabled = $('#share').disabled = true;
  if (!busy) run();
}
function run() {
  const { interactive, id } = pending;
  pending = false;
  busy = true;
  job = {
    interactive,
    scene,
    uploadID,
    state: structuredClone(state),
    ms: Math.round(seconds() * 1000) % 86400000,
  };
  let radians = widthInRadians();
  if (pixelsPerRadian && Math.abs(displayWidth() / pixelsPerRadian - radians) > 0.001) {
    setCalibration(0);
    radians = widthInRadians();
    notice('Scale reset for this view. Recalibrate to match size.');
  }
  const tree = scene === 'tree',
    point = scene === 'point';
  let photo;
  if (!point) {
    const src = tree ? scenes.base : scenes[scene];
    const max = tree ? 420 : 830;
    const ratio = max / Math.max(src.width, src.height);
    const w = Math.max(1, Math.round(src.width * ratio)),
      h = Math.max(1, Math.round(src.height * ratio));
    if (cachedSource?.src !== src) {
      const ctx = surface('input', w, h);
      ctx.fillStyle = 'black';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(src, 0, 0, w, h);
      cachedSource = { src, data: ctx.getImageData(0, 0, w, h).data };
    }
    const data = cachedSource.data.slice();
    photo = {
      data,
      width: w,
      height: h,
      scale: w / radians,
      id: scene + uploadID,
      highlights: scene === 'custom' ? 2 : (catalog.find((item) => item.id === scene)?.highlights ?? 0),
      compressHighlights: !!catalog.find((item) => item.id === scene)?.highlights && scene !== 'city',
    };
  }
  const width = 1920;
  const scale = point || tree ? width / radians : 0;
  job.lights = scale ? emitters(state, point, width) : null;
  worker.postMessage(
    { s: { ...state, time: job.ms / 1000 }, photo, width, id, scale, lights: job.lights },
    photo ? [photo.data.buffer] : [],
  );
}
worker.onmessage = ({ data: { id, layer, photo, gpu } }) => {
  if (layer) output.dataset.grain = gpu ? 'webgl2' : 'software';
  busy = false;
  if (
    id === serial ||
    (job.interactive && job.scene === scene && job.uploadID === uploadID && pending?.interactive)
  ) {
    result = compose(layer, photo, job.state);
    renderedMs = job.ms;
    $('#save').disabled = $('#share').disabled = decoding || id !== serial;
    paint();
  }
  if (pending) run();
};
worker.onerror = (e) => {
  console.error(e);
  notice('Rendering failed. Reload to retry.');
};
function paint() {
  if (!ready) return;
  const src = scenes[scene],
    ctx = output.getContext('2d'),
    w = output.width,
    h = output.height;
  const fit = Math.max(w / src.width, h / src.height) * zoom;
  const width = src.width * fit,
    height = src.height * fit;
  fromX = Math.min((width - w) / 2, Math.max((w - width) / 2, fromX));
  fromY = Math.min((height - h) / 2, Math.max((h - height) / 2, fromY));
  const draw = (img) => ctx.drawImage(img, (w - width) / 2 + fromX, (h - height) / 2 + fromY, width, height);
  ctx.fillStyle = '#030305';
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingQuality = 'high';
  const split = mode === 'split' && !holding;
  $('#divider').hidden = !split;
  const pct = +$('#wipe').value;
  $('#divider').style.setProperty('--wipe', pct + '%');
  if (mode === 'original' || holding || !result) draw(src);
  else {
    draw(result);
    if (split) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, (w * pct) / 100, h);
      ctx.clip();
      draw(src);
      ctx.restore();
      ctx.fillStyle = 'white';
      ctx.fillRect((w * pct) / 100 - 1, 0, 2, h);
    }
  }
}
function resize() {
  const factor = Math.min(
    2400 / Math.max(viewer.clientWidth, viewer.clientHeight),
    Math.max(1.5, window.devicePixelRatio),
  );
  const w = sharedFrame?.w || Math.round(viewer.clientWidth * factor);
  const h = sharedFrame?.h || Math.round(viewer.clientHeight * factor);
  const ratio = Math.min(viewer.clientWidth / w, viewer.clientHeight / h);
  for (const element of [output, $('#divider')]) {
    element.style.width = sharedFrame ? w * ratio + 'px' : '100%';
    element.style.height = sharedFrame ? h * ratio + 'px' : '100%';
    element.style.margin = 'auto';
  }
  output.width = w;
  output.height = h;
  paint();
  if (pixelsPerRadian) request();
}
new ResizeObserver(resize).observe(viewer);
function setZoom(z) {
  zoom = Math.max(1, Math.min(4, z));
  fromX = fromY = 0;
  $('#amount').textContent = Math.round(zoom * 100) + '%';
  $('#minus').disabled = zoom <= 1;
  $('#plus').disabled = zoom >= 4;
  output.style.cursor = zoom > 1 ? 'grab' : 'auto';
  output.style.touchAction = zoom > 1 ? 'none' : 'auto';
  paint();
}
$('#plus').onclick = () => setZoom(zoom + 0.25);
$('#minus').onclick = () => setZoom(zoom - 0.25);
$('#amount').onclick = () => setZoom(1);
output.onpointerdown = (e) => {
  if (zoom === 1) return;
  output.setPointerCapture(e.pointerId);
  const x = e.clientX,
    y = e.clientY,
    fx = fromX,
    fy = fromY;
  output.onpointermove = (ev) => {
    fromX = fx + ((ev.clientX - x) * output.width) / output.clientWidth;
    fromY = fy + ((ev.clientY - y) * output.height) / output.clientHeight;
    paint();
  };
};
output.onlostpointercapture = () => (output.onpointermove = null);
function press(key, value) {
  all('[data-' + key + ']').forEach((el) => el.setAttribute('aria-pressed', el.dataset[key] === value));
}
for (const b of all('[data-mode]'))
  b.onclick = () => {
    mode = b.dataset.mode;
    press('mode', mode);
    showDrift();
    paint();
  };
$('#wipe').oninput = paint;
function expandIcon() {
  const full = document.fullscreenElement || viewer.classList.contains('full');
  $('#expand').innerHTML = icon(full ? 'collapse' : 'expand');
  $('#expand').title = full ? 'Exit full screen' : 'Full screen';
  $('#expand').setAttribute('aria-label', $('#expand').title);
}
$('#expand').onclick = async () => {
  if (document.fullscreenElement) await document.exitFullscreen();
  else if (viewer.classList.contains('full')) viewer.classList.remove('full');
  else
    try {
      await viewer.requestFullscreen();
    } catch {
      viewer.classList.add('full');
    }
  expandIcon();
};
document.onfullscreenchange = expandIcon;
// Pointer activation should not claim Space after the click.
document.addEventListener('click', (e) => {
  if (e.detail && e.target.closest('button') && !$('dialog[open]')) e.target.closest('button').blur();
});
document.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    viewer.classList.remove('full');
    expandIcon();
  }
  if (
    e.code === 'Space' &&
    e.target !== $('#seed') &&
    !e.repeat &&
    !$('dialog[open]') &&
    e.target.tagName !== 'BUTTON' &&
    e.target.type !== 'checkbox'
  ) {
    e.preventDefault();
    holding = true;
    paint();
  }
});
function release() {
  if (holding) {
    holding = false;
    paint();
  }
}
document.addEventListener('keyup', (e) => {
  if (e.code === 'Space') release();
});
window.addEventListener('blur', release);
const filmstrip = $('#filmstrip');
function revealScene() {
  const active = filmstrip.querySelector('[aria-pressed=true]');
  if (!active) return;
  const left = active.offsetLeft - filmstrip.scrollLeft;
  if (left < 0 || left + active.offsetWidth > filmstrip.clientWidth + 1)
    filmstrip.scrollLeft = active.offsetLeft - (filmstrip.clientWidth - active.offsetWidth) / 2;
}
function buildGallery() {
  const gallery = $('#gallery');
  for (const source of all('[data-scene]')) {
    const card = source.cloneNode(true);
    const name = source.dataset.scene;
    card.removeAttribute('data-scene');
    card.dataset.choice = name;
    card.querySelector('canvas').getContext('2d').drawImage(source.querySelector('canvas'), 0, 0);
    card.onclick = () => {
      gallery.close();
      selectScene(name);
    };
    $('#galleryCards').append(card);
  }
  $('#browse').onclick = () => {
    press('choice', scene);
    gallery.showModal();
  };
  window.addEventListener('resize', revealScene);
}
document.addEventListener('keydown', (e) => {
  if (
    !ready ||
    !['ArrowLeft', 'ArrowRight'].includes(e.key) ||
    e.target.tagName === 'INPUT' ||
    $('dialog[open]') ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    e.shiftKey
  )
    return;
  e.preventDefault();
  const index = catalog.findIndex((s) => s.id === scene);
  const next = (index + (e.key === 'ArrowRight' ? 1 : -1) + catalog.length) % catalog.length;
  selectScene(catalog[next].id);
});
let decoding = false;
let selection = 0;
function selectScene(name) {
  selection++;
  decoding = false;
  scene = name;
  press('scene', name);
  revealScene();
  showDrift();
  $('#upload').classList.toggle('active', name === 'custom');
  result = null;
  output.setAttribute(
    'aria-label',
    'Vision preview of ' + (name === 'custom' ? 'your photo' : $('[data-scene="' + name + '"]').textContent),
  );
  if (sharedFrame) {
    sharedFrame = null;
    fixedAngle = 0;
    resize();
  }
  setZoom(name === 'point' && !pixelsPerRadian ? 2 : 1);
  request();
}
all('[data-scene]').forEach((b) => (b.onclick = () => selectScene(b.dataset.scene)));
async function upload(file) {
  if (!file) return;
  const token = ++selection;
  decoding = true;
  $('#save').disabled = $('#share').disabled = true;
  try {
    const image = await createImageBitmap(file);
    if (selection !== token) {
      image.close();
      return;
    }
    const scale = Math.min(1, 3000 / Math.max(image.width, image.height));
    const c = canvas(Math.max(1, image.width * scale), Math.max(1, image.height * scale));
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'black';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(image, 0, 0, c.width, c.height);
    image.close();
    scenes.custom = c;
    uploadID++;
    selectScene('custom');
  } catch {
    if (selection !== token) return;
    decoding = false;
    request();
    notice('Choose a readable image such as JPG or PNG.');
  }
}
$('#upload').onclick = () => $('#file').click();
$('#file').onchange = (e) => {
  upload(e.target.files[0]);
  e.target.value = '';
};
window.ondragover = (e) => e.preventDefault();
window.ondrop = (e) => {
  e.preventDefault();
  upload(e.dataTransfer.files[0]);
};
window.onpaste = (e) => {
  if (e.clipboardData.files[0]) upload(e.clipboardData.files[0]);
};
$('#save').onclick = () =>
  output.toBlob((blob) => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'How-I-See-' + scene + '-' + mode + '.png';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  });
const controls = [
  ['pupil', 'Pupil diameter', 2, 8, 0.1, (v) => v.toFixed(1) + ' mm'],
  ['tilt', 'Tilt offset', -90, 90, 1, (v) => (v > 0 ? '+' : '') + v + '°'],
  ['edge', 'Edge variation', 0, 100, 1, (v) => v + '%'],
  ['softness', 'Edge softness', 0, 100, 1, (v) => v + '%'],
  ['contrast', 'Light & shadow', 0, 100, 1, (v) => v + '%'],
  ['texture', 'Inner texture', 0, 100, 1, (v) => v + '%'],
  ['glow', 'Glow', 0, 100, 1, (v) => v + '%'],
];
function refresh() {
  for (const [name, , , , , format] of controls) {
    const el = $('#' + name);
    el.parentElement.hidden = (name === 'contrast' || name === 'softness') && state.pattern === 'folds';
    el.disabled = state.only && name !== 'pupil';
    const value = el.disabled ? 0 : state[name];
    el.value = value;
    el.style.setProperty('--v', (100 * (value - el.min)) / (el.max - el.min) + '%');
    $('#value-' + name).textContent = format(value);
    el.setAttribute('aria-valuetext', format(value));
  }
  $('#only').checked = state.only;
  $('#shuffle').disabled = $('#seed').disabled = state.only;
  $('#seed').value = String(state.seed);
  seedSize();
  press('eye', state.eye);
  press('pattern', state.pattern);
  showDrift();
  all('[data-pattern]').forEach((b) => (b.disabled = state.only));
  for (const name of ['right', 'left']) {
    all('#' + name + ' td').forEach((td, i) => {
      const v = state.rx[name][i];
      td.textContent = i === 2 ? v + '°' : v.toFixed(2).replace('-', '−');
    });
  }
}
function change(interactive = false) {
  refresh();
  request(interactive);
  if (!sharedSession)
    try {
      localStorage.setItem(storeKey, JSON.stringify(state));
    } catch {}
}
for (const [name, label, min, max, step] of controls) {
  const div = document.createElement('div');
  div.className = 'control';
  div.innerHTML =
    '<label for="' +
    name +
    '">' +
    icon(name) +
    label +
    '</label><output id="value-' +
    name +
    '" for="' +
    name +
    '"></output><input type="range" id="' +
    name +
    '" min="' +
    min +
    '" max="' +
    max +
    '" step="' +
    step +
    '">';
  $('#sliders').append(div);
  const slide = $('#' + name);
  slide.oninput = slide.onchange = () => {
    if (state[name] === +slide.value) return;
    state[name] = +slide.value;
    change(true);
  };
}
function seedSize() {
  $('#seed').style.width = Math.max(2, $('#seed').value.length) + 'ch';
}
function useSeed(value) {
  playing = false;
  elapsed = 0;
  state.seed = value;
  change();
}
$('#seed').oninput = seedSize;
$('#seed').onfocus = (e) => e.target.select();
$('#seed').onkeydown = (e) => {
  if (e.key === 'Escape') {
    $('#seed').value = String(state.seed);
    seedSize();
  }
  if (e.key === 'Enter' || e.key === 'Escape') e.target.blur();
};
$('#seed').onchange = (e) => {
  const raw = e.target.value.trim();
  if (!/^\d{1,10}$/.test(raw) || Number(raw) > 4294967295) {
    e.target.value = String(state.seed);
    seedSize();
    notice('Enter a seed from 0 to 4294967295.');
    return;
  }
  useSeed(Number(raw));
};
$('#shuffle').onclick = () => {
  let next;
  do {
    next = crypto.getRandomValues(new Uint32Array(1))[0];
  } while (next === state.seed);
  useSeed(next);
};
all('[data-pattern]').forEach(
  (b) =>
    (b.onclick = () => {
      state.pattern = b.dataset.pattern;
      change();
    }),
);
$('#reset').onclick = () => {
  playing = false;
  elapsed = 0;
  Object.assign(state, defaults);
  change();
};
$('#only').onchange = (e) => {
  state.only = e.target.checked;
  change();
};
all('[data-eye]').forEach(
  (b) =>
    (b.onclick = () => {
      state.eye = b.dataset.eye;
      change();
    }),
);
for (const name of ['right', 'left']) {
  const grid = $('.rxgrid');
  grid.insertAdjacentHTML('beforeend', '<span>' + (name === 'right' ? 'Right OD' : 'Left OS') + '</span>');
  ['sphere', 'cylinder', 'axis'].forEach((key, i) => {
    const input = document.createElement('input');
    input.type = 'number';
    input.required = true;
    input.min = [-20, -10, 0][i];
    input.max = [15, 10, 180][i];
    input.step = i === 2 ? 1 : 0.01;
    input.name = name + i;
    input.setAttribute('aria-label', name + ' ' + key);
    grid.append(input);
  });
}
function fill(rx) {
  for (const el of all('.rxgrid input')) el.value = rx[el.name.slice(0, -1)][el.name.at(-1)];
}
$('#edit').onclick = () => {
  fill(state.rx);
  $('#rx').showModal();
};
$('#restore').onclick = () => fill(initialRx);
$('#rxform').onsubmit = (e) => {
  e.preventDefault();
  const values = all('.rxgrid input').map((input) => +input.value);
  state.rx = { right: values.slice(0, 3), left: values.slice(3) };
  $('#rx').close();
  change();
};
$('#help').onclick = () => {
  $('#estimate').textContent = ['right', 'left']
    .map((name) => {
      const [sphere, cyl] = state.rx[name];
      const d = [sphere, sphere + cyl].map((v) =>
        ((Math.abs(v / (1 - 0.012 * v)) * state.pupil * 0.001 * 180) / Math.PI).toFixed(2),
      );
      return (
        'The ' +
        name +
        ' eye’s estimated blur at ' +
        state.pupil.toFixed(1) +
        ' mm spans ' +
        d.join('° × ') +
        '°.'
      );
    })
    .join(' ');
  $('#about').showModal();
};
all('[data-close]').forEach((b) => (b.onclick = () => b.closest('dialog').close()));
all('dialog').forEach(
  (d) =>
    (d.onclick = (e) => {
      const r = d.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
    }),
);
function viewFragment() {
  const custom = scene === 'custom';
  return encodeView(state, {
    scene: custom ? 'tree' : scene,
    mode: custom ? 'sim' : mode,
    zoom: custom ? 1 : zoom,
    wipe: +$('#wipe').value,
    x: custom ? 0 : fromX,
    y: custom ? 0 : fromY,
    w: output.width,
    h: output.height,
    radians: custom ? (Math.PI * 21) / 180 : widthInRadians(),
    ms: renderedMs,
  });
}
function shareAddress() {
  const url =
    location.protocol === 'file:' ? new URL('https://ehsuun.github.io/howisee/') : new URL(location.href);
  url.search = '';
  url.hash = viewFragment();
  return url.href;
}
$('#share').onclick = () => {
  if (playing) {
    // Capture the displayed frame, not a later wall-clock sample.
    playing = false;
    elapsed = renderedMs / 1000;
    serial++;
    pending = false;
    showDrift();
  }
  $('#shareDetails').textContent =
    scene === 'custom'
      ? 'Your uploaded photo stays private. This link shows your settings on Christmas lights instead.'
      : 'Seed ' +
        state.seed +
        ' · ' +
        $('[data-scene="' + scene + '"] span').textContent +
        ' · A paused copy of your current view.';
  $('#copyStatus').textContent = '';
  $('#shareURL').value = shareAddress();
  $('#sharing').showModal();
};
$('#shareURL').onfocus = (e) => e.target.select();
async function copyText(seedOnly) {
  const text = seedOnly ? String(state.seed) : $('#shareURL').value;
  try {
    await navigator.clipboard.writeText(text);
    $('#copyStatus').textContent = seedOnly
      ? 'Seed copied. Only the pattern number was copied.'
      : 'Link copied.';
  } catch {
    if (seedOnly) $('#copyStatus').textContent = 'Seed ' + state.seed + ' — select the number to copy it.';
    else {
      $('#shareURL').select();
      $('#copyStatus').textContent = 'Link selected. Use your device’s copy command.';
    }
  }
}
$('#copySeed').onclick = () => copyText(true);
$('#copyLink').onclick = () => copyText(false);
function openSharedView() {
  const { state: settings, view } = decodeView(location.hash);
  selection++;
  decoding = false;
  sharedSession = true;
  sharedFrame = view;
  fixedAngle = view.radians;
  pixelsPerRadian = 0;
  Object.assign(state, settings);
  playing = false;
  elapsed = view.ms / 1000;
  scene = view.scene;
  mode = view.mode;
  result = null;
  holding = false;
  press('scene', scene);
  revealScene();
  press('mode', mode);
  refresh();
  $('#calibrate span').textContent = 'Calibrate size';
  $('#calibrate').classList.remove('active');
  $('#upload').classList.remove('active');
  $('#wipe').value = view.wipe;
  output.setAttribute('aria-label', 'Shared view of ' + $('[data-scene="' + scene + '"] span').textContent);
  setZoom(view.zoom);
  fromX = view.x;
  fromY = view.y;
  resize();
  request();
}
function startView() {
  if (location.hash) {
    try {
      openSharedView();
      return;
    } catch {
      notice('This view link is invalid or from a newer version.');
    }
  }
  setZoom(1);
  request();
}
window.addEventListener('hashchange', () => {
  if (!ready) return;
  if (!location.hash) {
    location.reload();
    return;
  }
  try {
    openSharedView();
  } catch {
    notice('Unable to open this view link.');
  }
});
refresh();
$('#save').disabled = $('#share').disabled = true;
prepare()
  .then(() => {
    buildGallery();
    ready = true;
    startView();
  })
  .catch((err) => {
    console.error(err);
    notice('Could not load scenes.');
  });
