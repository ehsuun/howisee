const { chromium } = require('playwright'),
  assert = require('assert/strict'),
  crypto = require('node:crypto');
(async () => {
  require('node:fs').mkdirSync('.checks', { recursive: true });
  const url = process.argv[2] || require('url').pathToFileURL(process.cwd() + '/docs/index.html').href;
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader'],
  });
  async function page(width, height, software) {
    const p = await browser.newPage({ viewport: { width, height } });
    if (software)
      await p.addInitScript(() => {
        const B = window.Blob;
        window.Blob = class extends B {
          constructor(parts, opt) {
            super(
              opt?.type === 'text/javascript' ? ['self.OffscreenCanvas=undefined;', ...parts] : parts,
              opt,
            );
          }
        };
      });
    p.on('console', (msg) => console.log(msg.text().slice(0, 180)));
    p.on('pageerror', (e) => console.log('ERROR', e.message.slice(0, 180)));
    p.setDefaultTimeout(10000);
    return p;
  }
  const ready = async (p) => {
    await p.waitForSelector('#share:enabled');
    console.log('rendered', await p.getAttribute('#output', 'data-grain'));
  };
  const hash = async (p) =>
    crypto
      .createHash('sha256')
      .update(await p.evaluate(() => document.querySelector('#output').toDataURL()))
      .digest('hex');
  const share = async (p) => {
    await p.click('#share');
    const link = await p.inputValue('#shareURL');
    await p.keyboard.press('Escape');
    return link;
  };
  const p = await page(1440, 900);
  await p.goto(url);
  await ready(p);
  await p.screenshot({ path: '.checks/desktop.png' });
  const initial = await hash(p);
  await p.click('#shuffle');
  await ready(p);
  const r = await hash(p);
  assert.notEqual(initial, r);
  await p.fill('#seed', '23');
  await p.press('#seed', 'Enter');
  await ready(p);
  assert.equal(await hash(p), initial);
  console.log('restored seed 23', initial);
  await p.click('[data-scene=point]');
  await ready(p);
  await p.fill('#seed', '3242754069');
  await p.press('#seed', 'Enter');
  await ready(p);
  await p.locator('#tilt').fill('12');
  await ready(p);
  await p.click('#drift');
  await p.waitForTimeout(600);
  const link = await share(p);
  const expected = await hash(p);
  console.log('shared', link, expected);
  const q = await page(390, 844);
  await q.goto(url + new URL(link).hash);
  await ready(q);
  await q.screenshot({ path: '.checks/sharedphone.png' });
  const actual = await hash(q);
  console.log('rendered', actual);
  assert.equal(actual, expected);
  await q.click('#shuffle');
  await ready(q);
  await q.goto(url);
  await q.reload();
  await ready(q);
  assert.equal(await q.inputValue('#seed'), '23');
  await q.screenshot({ path: '.checks/mobile2.png' });
  const z = await page(1100, 750, true);
  await z.goto(url + new URL(link).hash);
  await ready(z);
  console.log('CPU checksum', await hash(z));
  assert.equal(await hash(z), expected);
  await p.click('[data-scene=tree]');
  await ready(p);
  await p.click('[data-mode=split]');
  await p.locator('#wipe').fill('27');
  await p.click('#plus');
  const drag = await p.locator('#viewer').boundingBox();
  await p.click('[data-mode=sim]');
  await p.mouse.move(drag.x + 350, drag.y + 230);
  await p.mouse.down();
  await p.mouse.move(drag.x + 413, drag.y + 249);
  await p.mouse.up();
  await p.click('[data-mode=split]');
  const comparison = await share(p);
  const splitHash = await hash(p);
  await q.goto(url + new URL(comparison).hash);
  await q.waitForSelector('[data-mode=split][aria-pressed=true]');
  await ready(q);
  assert.equal(await hash(q), splitHash);
  console.log('Comparison matched', splitHash);
  await p.click('[data-mode=sim]');
  await p.click('#browse');
  assert.equal(await p.locator('#galleryCards button').count(), 12);
  await p.click('[data-choice=vegas]');
  await ready(p);
  await p.keyboard.press('ArrowRight');
  await ready(p);
  assert.equal(await p.getAttribute('[data-scene=baby]', 'aria-pressed'), 'true');
  const portrait = await share(p);
  assert(portrait.includes('/baby/sim/'));
  await q.goto(url + new URL(portrait).hash);
  await q.waitForSelector('[data-scene=baby][aria-pressed=true]');
  await ready(q);
  assert.equal(await hash(q), await hash(p));
  console.log('Gallery, keyboard selection and shared portrait matched');
  await p.setInputFiles('#file', 'assets/lake.jpg');
  await p.waitForSelector('#upload.active');
  await ready(p);
  assert((await share(p)).includes('/tree/'));
  await browser.close();
})().catch((err) => {
  console.error(err.message.slice(0, 400));
  process.exit(1);
});
