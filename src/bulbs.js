// A single, monochrome optical response for the entire strand. No browser
// color conversions or mutable per-color canvas snapshots between lights.
function softenLight(source, n, sigma) {
  const r = Math.max(1, Math.round(sigma));
  const weight = 1 / (2 * r + 1);
  const scratch = new Float32Array(n * n),
    out = new Float32Array(n * n);
  // Transpose each pass to keep both horizontal and vertical reads contiguous.
  function pass(input, output) {
    for (let y = 0; y < n; y++) {
      const row = y * n;
      let sum = 0;
      for (let i = 0; i < r; i++) sum += input[row + i];
      for (let x = 0; x < n; x++) {
        if (x + r < n) sum += input[row + x + r];
        if (x > r) sum -= input[row + x - r - 1];
        output[x * n + y] = Math.max(0, sum * weight);
      }
    }
  }
  for (let pair = 0; pair < 3; pair++) {
    pass(pair ? out : source, scratch);
    pass(scratch, out);
  }
  return out;
}

function sampleLight(field, n, x, y) {
  const i = x | 0,
    j = y | 0,
    u = x - i,
    v = y - j,
    q = j * n + i;
  return (
    (1 - v) * (field[q] * (1 - u) + field[q + 1] * u) + v * (field[q + n] * (1 - u) + field[q + n + 1] * u)
  );
}

let accumulated;
function renderLights(spread, lights, width, glow) {
  const { data, size: n, meanArea, radius } = spread;
  const height = (width * 5) / 8;
  const pixels = new Uint8ClampedArray(width * height * 4);
  // Retain headroom where two bulbs overlap. Clamp only after the entire
  // strand is combined, using a shared multiplier for all three channels.
  const length = width * height * 3;
  if (accumulated?.length !== length) accumulated = new Float32Array(length);
  else accumulated.fill(0);
  const rgbSum = accumulated;
  for (let i = 0; i < data.length; i++) {
    data[i] = 1.26 * (1 - Math.exp(-0.64 * data[i] * meanArea));
  }
  const soft = lights.length > 1 ? softenLight(data, n, n * 0.02) : null;
  if (glow) {
    // Combine the optical core, halo and bloom before applying any color.
    const bloom = softenLight(data, n, Math.min(n * 0.15, width * 0.012));
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const q = j * n + i;
        const r = Math.sqrt((j - radius) ** 2 + (i - radius) ** 2) / radius;
        const halo = Math.max(0, Math.exp(-4 * r) - Math.exp(-4));
        const light = glow * (0.31 * bloom[q] + 0.61 * halo);
        data[q] += light;
        if (soft) soft[q] += light;
      }
  }
  for (const light of lights) {
    const { x, y, rgb, power, sx, sy, shearX, shearY } = light;
    const field = light.soft ? soft : data;
    const det = sx * sy - shearX * shearY;
    const halfW = radius * (Math.abs(sx) + Math.abs(shearX));
    const halfH = radius * (Math.abs(sy) + Math.abs(shearY));
    const x0 = Math.max(0, Math.floor(x - halfW)),
      x1 = Math.min(width, Math.ceil(x + halfW));
    const y0 = Math.max(0, Math.floor(y - halfH)),
      y1 = Math.min(height, Math.ceil(y + halfH));
    const [red, green, blue] = rgb;
    const alpha = Math.min(1, power),
      gain = Math.max(1, power);
    for (let j = y0; j < y1; j++) {
      const dy = j + 0.5 - y;
      for (let i = x0; i < x1; i++) {
        const dx = i + 0.5 - x;
        const u = radius + (sy * dx - shearX * dy) / det;
        const v = radius + (sx * dy - shearY * dx) / det;
        if (u < 0 || u >= n - 1 || v < 0 || v >= n - 1) continue;
        let lum = sampleLight(field, n, u, v);
        if (lum < 0.001) continue;
        // Blend toward white at the peak rather than clipping channels separately.
        // Keep the color and neutral components scalar to avoid per-pixel allocations.
        lum = Math.min(1.26, lum * gain);
        const white = Math.max(0, lum - 0.84) * 235;
        const chroma = Math.min(lum, 1 - white / 255);
        const q = 3 * (j * width + i);
        rgbSum[q] += (red * chroma + white) * alpha;
        rgbSum[q + 1] += (green * chroma + white) * alpha;
        rgbSum[q + 2] += (blue * chroma + white) * alpha;
      }
    }
  }
  for (let i = 0, q = 0; i < length; i += 3, q += 4) {
    const scale = 255 / Math.max(255, rgbSum[i], rgbSum[i + 1], rgbSum[i + 2]);
    pixels[q] = rgbSum[i] * scale;
    pixels[q + 1] = rgbSum[i + 1] * scale;
    pixels[q + 2] = rgbSum[i + 2] * scale;
    pixels[q + 3] = 255;
  }
  return { pixels, width, height };
}
