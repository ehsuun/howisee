import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from 'node:fs';
const source = (name) => readFileSync('src/' + name, 'utf8');
const base64 = (name) => readFileSync('assets/' + name, 'base64');
const catalog = JSON.parse(source('catalog.json'));
const photos = Object.fromEntries(
  catalog
    .filter((s) => s.credit)
    .map((s) => s.asset || s.id)
    .map((name) => [name, 'data:image/jpeg;base64,' + base64(name + '.jpg')]),
);
const credits = catalog
  .filter((s) => s.credit)
  .map((s) => `<a href="https://unsplash.com/photos/${s.credit}">${s.label} · ${s.author}</a>`)
  .join('\n');
const cards = catalog
  .map(
    (s) =>
      `<button data-scene="${s.id}" aria-pressed="${s.id === 'tree'}"><canvas></canvas><span>${s.label}</span></button>`,
  )
  .join('\n');
const shader = source('shader.js').replace('__GRAIN_SHADER__', () => JSON.stringify(source('grain.frag')));
const html = source('page.html')
  .replace('/*STYLE*/', () => source('style.css').replace('FONT64', base64('inter.woff2')))
  .replace('/*OPTICS*/', () => [shader, source('bulbs.js'), source('optics.js')].join('\n'))
  .replace('__IMAGES__', () => JSON.stringify(photos))
  .replace('__CATALOG__', () => JSON.stringify(catalog))
  .replace('<!--CREDITS-->', () => credits)
  .replace('<!--CARDS-->', () => cards)
  .replace('/*APP*/', () => ['scenes.js', 'links.js', 'app.js'].map(source).join('\n'));
const demo = { right: [-4.25, -3.25, 14], left: [-4, -3, 171] };
function build(profile) {
  return html.replace('__DEFAULT_RX__', () => JSON.stringify(profile).replaceAll('<', '\\u003c'));
}
mkdirSync('docs', { recursive: true });
writeFileSync('docs/.nojekyll', '');
writeFileSync('docs/index.html', build(demo));
copyFileSync('assets/Inter-LICENSE.txt', 'docs/Inter-LICENSE.txt');
// Only the ignored standalone file may use personal defaults.
const local = existsSync('profile.local.json')
  ? JSON.parse(readFileSync('profile.local.json', 'utf8'))
  : demo;
writeFileSync('index.html', build(local));
