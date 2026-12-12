import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from 'node:fs';
const source = (name) => readFileSync('src/' + name, 'utf8');
const base64 = (name) => readFileSync('assets/' + name, 'base64');
const photos = Object.fromEntries(
  ['pine', 'city', 'lake'].map((name) => [name, 'data:image/jpeg;base64,' + base64(name + '.jpg')]),
);
const shader = source('shader.js').replace('__GRAIN_SHADER__', () => JSON.stringify(source('grain.frag')));
const html = source('page.html')
  .replace('/*STYLE*/', () => source('style.css').replace('FONT64', base64('inter.woff2')))
  .replace('/*OPTICS*/', () => shader + '\n' + source('optics.js'))
  .replace('__IMAGES__', () => JSON.stringify(photos))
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
