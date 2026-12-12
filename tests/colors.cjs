// Run with Playwright WebKit installed. Set BROWSER=chrome for a second engine.
const { webkit, chromium, devices } = require('playwright');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');

(async () => {
  const browser =
    process.env.BROWSER === 'chrome'
      ? await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
      : await webkit.launch();
  try {
    const page = await browser.newPage(devices['iPhone 15 Pro']);
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await page.goto(process.argv[2] || pathToFileURL(process.cwd() + '/docs/index.html').href);
    await page.waitForSelector('#save:enabled');
    const results = await page.evaluate(async () => {
      const paintFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
      const settled = async () => {
        const deadline = performance.now() + 20000;
        while (document.querySelector('#save').disabled) {
          if (performance.now() > deadline) throw Error('Render timed out');
          await paintFrame();
        }
      };
      const probe = document.createElement('canvas');
      probe.width = 1000;
      probe.height = 625;
      const ctx = probe.getContext('2d', { willReadFrequently: true });
      // Measure settled light centers in scene coordinates, independent of device crop.
      const centers = [
        [104, 74],
        [433, 78],
        [536, 129],
        [724, 140],
        [829, 66],
        [93, 233],
        [189, 275],
        [365, 195],
        [467, 331],
        [539, 375],
        [646, 411],
        [731, 346],
        [841, 489],
      ];
      function hues() {
        ctx.drawImage(result, 0, 0, 1000, 625);
        const image = ctx.getImageData(0, 0, 1000, 625).data;
        return centers.map(([x, y]) => {
          let r = 0,
            g = 0,
            b = 0;
          for (let j = y - 12; j < y + 12; j++)
            for (let i = x - 12; i < x + 12; i++) {
              const p = 4 * (j * 1000 + i);
              r += image[p];
              g += image[p + 1];
              b += image[p + 2];
            }
          const hi = Math.max(r, g, b),
            d = hi - Math.min(r, g, b);
          if (d < 0.1 * hi || hi === 0) throw Error('Lost bulb at ' + x + ',' + y);
          return 60 * (hi === r ? (g - b) / d : hi === g ? 2 + (b - r) / d : 4 + (r - g) / d);
        });
      }
      const baseline = hues(),
        initial = document.querySelector('#output').toDataURL();
      const frames = [];
      const render = worker.onmessage;
      worker.onmessage = (e) => {
        render(e);
        frames.push(hues());
      };
      const observed = {};
      for (const input of document.querySelectorAll('#sliders input')) {
        const original = input.value;
        const move = (value) => {
          input.value = value;
          input.dispatchEvent(new Event('input', { bubbles: true }));
        };
        const delta = (hues) =>
          Math.max(
            ...hues.map((h, i) => {
              const diff = Math.abs(h - baseline[i]);
              return Math.min(diff, 360 - diff);
            }),
          );
        for (const value of [input.min, input.max, original]) {
          move((Number(input.value) + Number(value)) / 2);
          await paintFrame();
          move(value);
          await settled();
          const frameCount = frames.length;
          input.dispatchEvent(new Event('change', { bubbles: true }));
          await settled();
          if (frameCount !== frames.length) throw Error('Release redrew ' + input.id);
        }
        if (document.querySelector('#output').toDataURL() !== initial)
          throw Error('Changed pixels after restoring ' + input.id);
        observed[input.id] = Math.max(...frames.splice(0).map(delta));
      }
      return observed;
    });
    console.log('Largest per-bulb hue change across drag frames (degrees)', results);
    assert.equal(Object.keys(results).length, 7);
    for (const [name, difference] of Object.entries(results)) {
      // Some additive color mixing is expected where enlarged bulbs overlap.
      assert.ok(difference <= (name === 'pupil' ? 14 : 6), name + ' hue changed by ' + difference);
    }
    assert.deepEqual(errors, []);
    console.log('All seven controls restored identical pixels without a release redraw.');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
