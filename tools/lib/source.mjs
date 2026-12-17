import {existsSync} from 'node:fs';
import {join} from 'node:path';

export const loaders = {'.jpg': 'dataurl', '.webp': 'dataurl'};

const layouts = [
  {
    probe: 'src/render/renderer.js',
    modules: {
      renderer: './src/render/renderer.js',
      race: './src/core/race.js',
      pace: './src/core/pace.js',
      sound: 'src/audio/sound.js',
    },
  },
  {
    probe: 'src/render.js',
    modules: {
      renderer: './src/render.js',
      race: './src/race.js',
      pace: './src/pace.js',
      sound: 'src/sound.js',
    },
  },
];

export function sourceModules(root = process.cwd()) {
  const layout = layouts.find(({probe}) => existsSync(join(root, probe)));
  if (!layout) throw Error('No Neo Dusk sources found in ' + root);
  return layout.modules;
}

export async function bundleScene(contents, {root = process.cwd(), build} = {}) {
  build ??= (await import('esbuild')).build;
  const out = await build({
    loader: loaders,
    stdin: {resolveDir: root, contents},
    write: false,
    bundle: true,
    format: 'iife',
    minify: false,
    logLevel: 'warning',
  });
  return out.outputFiles[0].text;
}
