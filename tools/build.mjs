import {build} from 'esbuild';
import {readFile, writeFile} from 'node:fs/promises';
import {loaders} from './lib/source.mjs';

const OUTPUT = 'Neo Dusk.html';

const [page, css, license] = await Promise.all([
  readFile('src/app/index.html', 'utf8'),
  readFile('src/app/style.css', 'utf8'),
  readFile('node_modules/three/LICENSE', 'utf8'),
]);
const bundle = await build({
  loader: loaders,
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  target: 'safari16',
  minify: true,
  write: false,
  legalComments: 'inline',
});
if (bundle.warnings.length) throw Error('Bundle contains warnings. Keeping the last successful release.');

const script = bundle.outputFiles[0].text.replaceAll(/<\/script/gi, '<\\/script');
const html = page
  .replace('/*css*/', () => css)
  .replace('/*js*/', () => script)
  .replace('<!--license-->', () => '<!-- Three.js\n' + license + '-->');
await writeFile(OUTPUT, html);
console.log(OUTPUT + ' · ' + Math.round(Buffer.byteLength(html) / 1024) + ' KiB');
