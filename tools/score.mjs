// node tools/score.mjs [output.wav]
// Recreate the film's autopilot at 120 Hz, then drive the actual in-game
// Web Audio graph offline. The browser never opens a live sound device.
import {readFile, writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {Vector3} from 'three';
import {reset, step} from '../src/core/race.js';
import {SPEED_SCALE} from '../src/core/pace.js';
import {climate} from '../src/core/climate.js';
import {sector, tunnel} from '../src/core/route.js';
import {clamp} from '../src/core/math.js';

import {shots, seconds, thunder, motorcycle, entrySpeed} from './shots.mjs';
const fps = 40,
  sr = 48000;
const frames = [];
// Allocate climate's uniforms lazily, without instantiating the GPU renderer.
const u = new Proxy(
  {},
  {
    get(obj, key) {
      return (obj[key] ??= {value: new Vector3()});
    },
  },
);
for (const [i, [s, cam, elapsed, time, wave]] of shots.entries()) {
  const p = reset(motorcycle(i), sector(s), true);
  Object.assign(p, {s, cam, elapsed, time, wave, speed: entrySpeed});
  for (let j = 0; j < seconds * fps; j++) {
    for (let n = 0; n < 120 / fps; n++) {
      step(p, {}, 1 / 120);
      p.time += 1 / 120;
    }
    climate(u, p.s, p.time);
    const district = [4, 2, 0][p.section] ?? p.section - 3;
    frames.push({
      s: p.s,
      speed: p.speed,
      bike: p.bike,
      throttle: p.throttle,
      slip: p.slip,
      time: p.time,
      district,
      rain: clamp(u.rain.value),
      space: u.space.value,
      tunnel: tunnel(p.s),
      rivals: p.rivals.map(a => ({x: a.x - p.x, z: a.s - p.s, speed: a.speed})),
    });
  }
}

async function mix({src, frames, sr, fps, speedScale, flashes}) {
  const {Sound} = await import(URL.createObjectURL(new Blob([src], {type: 'text/javascript'})));
  // Start four bars early so the opening downbeat already has a full reverb tail.
  const lead = Math.floor(((16 * 60) / 104) * fps),
    samples = (frames.length * sr) / fps;
  const c = new OfflineAudioContext(2, samples + (lead * sr) / fps, sr);
  const engine = new Sound(speedScale);
  engine.ctx = c;
  engine.init();
  engine.score.count = 24 * 16;
  engine.music.gain.cancelScheduledValues(0);
  engine.music.gain.value = 1.58;
  // Deterministic thunder direction, delay and aftershocks in this isolated page.
  let seed = 843;
  Math.random = () => (seed = Math.imul(seed, 48271) >>> 0) / 4294967296;
  for (let i = -lead; i < frames.length; i++) {
    const f = frames[Math.max(0, i)];
    c.suspend((i + lead) / fps).then(() => {
      if (engine.options.bike !== f.bike) engine.set({bike: f.bike});
      engine.update(f);
      if (flashes.includes(i / fps)) engine.cue('thunder');
      return c.resume();
    });
  }
  const audio = await c.startRendering();
  const left = audio.getChannelData(0),
    right = audio.getChannelData(1);
  const pcm = new Int16Array(samples * 2);
  for (let i = 0; i < samples; i++) {
    const j = i + (lead * sr) / fps;
    const fade = Math.min(1, i / (0.018 * sr), (samples - 1 - i) / (0.68 * sr));
    const gain = 32767 * Math.sin(fade * Math.PI * 0.5) ** 2;
    if (!(Math.max(Math.abs(left[j]), Math.abs(right[j])) <= 1)) throw Error('Invalid sample ' + i);
    pcm[i * 2] = Math.round(gain * left[j]);
    pcm[i * 2 + 1] = Math.round(gain * right[j]);
  }
  // Chunked binary transport avoids a JSON representation of 4.6M samples.
  const bytes = new Uint8Array(pcm.buffer);
  let result = '';
  for (let i = 0; i < bytes.length; i += 49152)
    result += btoa(String.fromCharCode(...bytes.subarray(i, i + 49152)));
  return result;
}

function wave(pcm) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + pcm.length, 4);
  h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(2, 22);
  h.writeUInt32LE(sr, 24);
  h.writeUInt32LE(sr * 4, 28);
  h.writeUInt16LE(4, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

const output = process.argv[2] ?? '/tmp/neo-v4.wav';
const src = await readFile(new URL('../src/audio/sound.js', import.meta.url), 'utf8');
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const pcm = Buffer.from(
    await page.evaluate(mix, {src, frames, sr, fps, speedScale: SPEED_SCALE, flashes: thunder}),
    'base64',
  );
  if (pcm.length !== (frames.length * sr * 4) / fps) throw Error('Incomplete render');
  await writeFile(output, wave(pcm));
  console.log(output, frames.length / fps + ' s, stereo PCM, ' + sr + ' Hz');
} finally {
  await browser.close();
}
