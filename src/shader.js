// V1. Integer shader and CPU reference share the same seeded input tables.
// Use the exact same fixed-point expression tree if WebGL2 is unavailable.
const fragmentSource = __GRAIN_SHADER__;
const waveQ = Int32Array.from({ length: 4096 }, (_, i) =>
  Math.round(4096 * Math.sin((i * 2 * Math.PI) / 4096)),
);
function makeGrainInput(seed, n, scale, time) {
  const next = randomStream(seed + 1475);
  const grid = Int32Array.from({ length: 16384 }, () => Math.round((2 * next() - 1) * 4096));
  return {
    seed: seed >>> 0,
    n,
    grid,
    mid: n >> 1,
    step: Math.round(1048576 / scale),
    phase: Math.round(time * 409.6),
  };
}
function referenceGrain({ grid, seed, n, mid, step, phase }) {
  const dx = (seed - 23) & 127,
    dy = ((seed - 23) >>> 7) & 127;
  const ease = (t) => (((t * t) >> 12) * (12288 - 2 * t)) >> 12;
  const blend = (a, b, f) => a + (((b - a) * f) >> 12);
  const at = (x, y) => grid[((x + dx) & 127) + 128 * ((y + dy) & 127)];
  function field(x, y) {
    const i = x >> 12,
      j = y >> 12,
      s = ease(x & 4095),
      t = ease(y & 4095);
    return blend(blend(at(i, j), at(i + 1, j), s), blend(at(i, j + 1), at(i + 1, j + 1), s), t);
  }
  const out = new Int32Array(n * n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = ((i - mid) * step) >> 8,
        y = ((j - mid) * step) >> 8;
      const u = x + ((266 * field(5 * x + phase, 5 * y)) >> 12);
      const v = y + ((225 * field(5 * x, 5 * y + 32768 + phase)) >> 12);
      const ridge = field(10 * u, 13 * v) + ((2130 * field(21 * u, 24 * v)) >> 12);
      const angle = 8 * ridge + 2 * field(32 * u, 32 * v);
      const fiber = waveQ[((angle * 652) >> 12) & 4095];
      const fine = field(60 * u, 58 * v) + ((2949 * field(103 * x, 103 * y)) >> 12);
      out[j * n + i] = (1802 * ridge + 2089 * fiber + 2335 * fine) >> 12;
    }
  return out;
}
function createGrainShader() {
  if (typeof OffscreenCanvas === 'undefined') return null;
  const gl = new OffscreenCanvas(1, 1).getContext('webgl2', { antialias: false, depth: false });
  if (!gl) return null;
  const program = gl.createProgram();
  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  compile(
    gl.VERTEX_SHADER,
    `#version 300 es
    void main(){
      vec2 p=vec2(gl_VertexID==1?3.0:-1.0,gl_VertexID==2?3.0:-1.0);
      gl_Position=vec4(p,0.,1.);
    }`,
  );
  compile(gl.FRAGMENT_SHADER, fragmentSource);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.disable(gl.DITHER);
  const uniform = (key) => gl.getUniformLocation(program, key);
  const textures = Array.from({ length: 3 }, () => gl.createTexture());
  function bind(slot, w, h, values) {
    gl.activeTexture(gl.TEXTURE0 + slot);
    gl.bindTexture(gl.TEXTURE_2D, textures[slot]);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32I, w, h, 0, gl.RED_INTEGER, gl.INT, values);
  }
  bind(1, 256, 16, waveQ);
  gl.uniform1i(uniform('uGrid'), 0);
  gl.uniform1i(uniform('uSine'), 1);
  gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
  return ({ seed, grid, n, step, mid, phase }) => {
    bind(0, 128, 128, grid);
    bind(2, n, n, null);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, textures[2], 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
      throw Error('Integer framebuffer unavailable');
    gl.uniform1i(uniform('uMid'), mid);
    gl.uniform1i(uniform('uStep'), step);
    gl.uniform1i(uniform('uPhase'), phase);
    gl.uniform1ui(uniform('uSeed'), seed);
    gl.viewport(0, 0, n, n);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const out = new Int32Array(n * n);
    gl.readPixels(0, 0, n, n, gl.RED_INTEGER, gl.INT, out);
    if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw Error('Integer readback unavailable');
    return out;
  };
}
let grainGPU;
function grainField(seed, n, scale, time) {
  const input = makeGrainInput(seed, n, scale, time);
  try {
    if (grainGPU === undefined) {
      grainGPU = createGrainShader();
      if (grainGPU) {
        // Driver check before the first real frame.
        const test = makeGrainInput(0xfedcba98, 39, 12.7, 2.1);
        const actual = grainGPU(test),
          expected = referenceGrain(test);
        if (!actual.every((v, i) => v === expected[i])) throw Error('Grain parity check failed');
      }
    }
    if (grainGPU) return grainGPU(input);
  } catch (error) {
    console.warn('Using software grain renderer.', error.message);
    grainGPU = null;
  }
  return referenceGrain(input);
}
