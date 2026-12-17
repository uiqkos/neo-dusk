// The engine loops, weather, percussion and impulse response are synthesized locally.
const TAU = Math.PI * 2;
const step = 60 / 104 / 4; // sixteenth notes
// Redline speeds before applying the final drive. Also used by the tachometer.
export const gears = [
  [22, 36, 52, 69, 87, 109, 136.5],
  [30, 47, 65, 86, 108, 136.5],
];
const hz = note => 440 * 2 ** ((note - 69) / 12);
const clamp = x => Math.min(1, Math.max(0, x));
const glide = (param, value, t, lag = 0.05) => param.setTargetAtTime(value, t, lag);
function zone(s, from, to, ramp) {
  const x = clamp(0.5 + Math.min(s - from, to - s) / ramp);
  return x * x * (3 - 2 * x);
}

function gain(out, level = 1) {
  const g = out.context.createGain();
  g.gain.value = level;
  g.connect(out);
  return g;
}

function filter(out, type, hz, q = 0.65) {
  const f = out.context.createBiquadFilter();
  f.type = type;
  f.frequency.value = hz;
  f.Q.value = q;
  f.connect(out);
  return f;
}

function source(out, buffer, loop, start = 0, rate = 1, offset = 0) {
  const s = out.context.createBufferSource();
  s.buffer = buffer;
  s.playbackRate.value = rate;
  s.loop = loop;
  s.connect(out);
  s.start(start, offset);
  return s;
}

function wave(ctx, partials) {
  return ctx.createPeriodicWave(new Float32Array(partials.length), new Float32Array(partials));
}

// Each note owns its envelope. The audio clock runs independently of the frame rate.
function note(out, timbre, pitch, t, level, release, attack = 0.005, hold = 0, end = pitch) {
  const v = gain(out, 0),
    osc = out.context.createOscillator();
  if (typeof timbre === 'string') osc.type = timbre;
  else osc.setPeriodicWave(timbre);
  osc.frequency.value = pitch;
  if (end !== pitch) osc.frequency.exponentialRampToValueAtTime(end, t + release);
  v.gain.setValueAtTime(0, t);
  v.gain.linearRampToValueAtTime(level, t + attack);
  v.gain.setTargetAtTime(0, t + attack + hold, release / 6);
  osc.connect(v);
  osc.start(t);
  osc.stop(t + attack + hold + release);
}

function samples(c, seconds, channels, render) {
  const b = c.createBuffer(channels, Math.round(c.sampleRate * seconds), c.sampleRate);
  for (let k = 0; k < channels; k++) render(b.getChannelData(k), c.sampleRate);
  return b;
}

// Model individual combustion events over complete four-stroke cycles. Unequal
// exhaust paths and small timing fluctuations break up the pure harmonics.
function engine(c, bike, random) {
  const cycles = 64;
  const interval = 120 / (bike ? 6600 : 4200);
  const timing = bike ? [0, 0.25, 0.43, 0.68] : [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875];
  const bank = bike ? [1, 0.78, 0.54, 0.83] : [1, 0.33, 0.85, 0.4, 0.44, 0.99, 0.32, 0.94];
  return samples(c, cycles * interval, 1, (a, sr) => {
    // Reuse matched impulse shapes, varying their pressure and air turbulence.
    const tail = Math.round(0.026 * sr);
    const decay = new Float32Array(tail);
    const pulses = bank.map(() => {
      const center = TAU * (bike ? 232 : 125) * (0.93 + 0.14 * random());
      const pulse = new Float32Array(tail);
      for (let i = 0; i < tail; i++) {
        const t = i / sr;
        decay[i] = Math.exp(-390 * t);
        const body = Math.sin(t * center) * Math.exp(-185 * t);
        pulse[i] = body + 0.44 * Math.sin(t * center * 4.1) * Math.exp(-860 * t);
      }
      return pulse;
    });
    for (let n = 0; n < cycles; n++)
      for (let j = 0; j < timing.length; j++) {
        const start = Math.round(((n + timing[j] + random() * 0.004) * a.length) / cycles);
        const pressure = bank[j] * (0.82 + 0.35 * random());
        let noise = 0;
        for (let i = 0; i < tail; i++) {
          noise = 0.74 * noise + random() - 0.5;
          a[(start + i) % a.length] += pressure * (pulses[j][i] + noise * 0.51 * decay[i]);
        }
      }
    const mean = a.reduce((sum, v) => sum + v, 0) / a.length;
    for (let i = 0; i < a.length; i++) a[i] = Math.tanh((a[i] - mean) * 1.65);
  });
}

function textures(c) {
  let seed = 7501;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const noise = () => 2 * random() - 1;
  const engines = [engine(c, false, random), engine(c, true, random)];
  const rain = samples(c, 4.7, 2, (a, sr) => {
    let splash = 0,
      low = 0;
    const decay = Math.exp(-225 / sr);
    for (let i = 0; i < a.length; i++) {
      if (random() < 250 / sr) splash += 0.5 * random() ** 3;
      splash *= decay;
      low = 0.6 * low + 0.4 * noise();
      a[i] = (0.34 + splash) * low;
    }
  });
  const air = samples(c, 2.8, 2, a => {
    for (let i = 0; i < a.length; i++) a[i] = noise();
  });
  const hall = samples(c, 2.6, 2, (a, sr) => {
    let energy = 0,
      low = 0;
    for (let i = 0; i < a.length; i++) {
      const t = i / sr;
      low = 0.72 * low + 0.28 * noise();
      a[i] = low * Math.exp(-2.8 * t) * clamp((t - 0.023) * 36);
      energy += a[i] ** 2;
    }
    for (let i = 0; i < a.length; i++) a[i] /= Math.sqrt(energy);
  });
  const kick = samples(c, 0.55, 1, (a, sr) => {
    for (let i = 0; i < a.length; i++) {
      const t = i / sr;
      const phase = TAU * (46 * t + 2.4 * (1 - Math.exp(-68 * t)));
      a[i] = Math.tanh(1.7 * Math.sin(phase)) * Math.exp(-9 * t);
    }
  });
  const snare = samples(c, 0.47, 1, (a, sr) => {
    let low = 0;
    for (let i = 0; i < a.length; i++) {
      const t = i / sr,
        n = noise();
      low = 0.67 * low + 0.33 * n;
      a[i] = (0.45 * n + low) * Math.exp(-15 * t) + 0.65 * Math.sin(1140 * t) * Math.exp(-30 * t);
    }
  });
  const hat = samples(c, 0.2, 1, (a, sr) => {
    let prev = 0;
    for (let i = 0; i < a.length; i++) {
      const n = noise();
      a[i] = (n - prev) * Math.exp((-34 * i) / sr);
      prev = n;
    }
  });
  return {engines, rain, air, hall, kick, snare, hat};
}

function layer(out, buffer, type, center, q, rate = 1, offset = 0) {
  const v = gain(out, 0);
  const f = filter(v, type, center, q);
  const s = source(f, buffer, true, 0, rate, offset);
  return {volume: v.gain, freq: f.frequency, rate: s.playbackRate, source: s};
}

function sustained(out, wave, pitch) {
  const osc = out.context.createOscillator();
  const v = gain(out, 0);
  osc.setPeriodicWave(wave);
  osc.frequency.value = pitch;
  osc.connect(v);
  osc.start();
  return {volume: v.gain, freq: osc.frequency, source: osc};
}

// Each district has a progression, drum arrangement and pad filter.
// Changes are locked to two-bar boundaries to keep the route seamless.
const scores = [
  ['FDBEFDAC', 'city', 1480],
  ['BDFEBFDC', 'deep', 1040],
  ['DAFEBAEC', 'glass', 2600],
  ['FBCDFBEC', 'machine', 1170],
  ['CBFDEBFC', 'deep', 840],
  ['FAEDFBAC', 'neon', 3000],
  ['BDFCBEDC', 'drift', 620],
  ['FCEBFDEC', 'machine', 1960],
  ['ADFEABDC', 'glass', 2780],
  ['DAEFAEDC', 'neon', 2380],
  ['FDBEADFC', 'drift', 1180],
];
const chords = {
  F: [30, 54, 57, 61, 68],
  D: [26, 54, 57, 61, 64],
  B: [35, 50, 54, 57, 61],
  E: [28, 52, 56, 59, 66],
  A: [33, 52, 57, 61, 68],
  C: [37, 52, 56, 59, 64],
};
const arp = [1, 3, 2, 4, 3, 2, 1, 3, 2, 3, 4, 1, 3, 2, 4, 3];
const melody = [73, 71, 68, 64, 69, 68, 64, 61, 66, 64, 61, 57, 59, 61, 64, 68];
const refrain = [
  [68, 69, 73, 71],
  [69, 68, 64, 61],
  [66, 69, 73, 76],
  [71, 68, 66, 64],
  [68, 69, 73, 76],
  [78, 76, 73, 69],
  [68, 69, 73, 71],
  [68, 64, 61, 59],
];
const accents = [2, 8, 11, 19];
const pattern = [0, 3, 6, 7, 10, 12, 14];
const syncopated = [0, 2, 5, 6, 8, 10, 13, 15];

class Score {
  constructor(out, kit) {
    this.kit = kit;
    this.out = out;
    this.count = 0;
    this.next = 0;
    const c = out.context;
    this.pad = wave(c, [0, 1, 0.47, 0.28, 0.17, 0.12, 0.09, 0.04, 0.02, 0.036, 0.01, 0.014]);
    this.pluck = wave(c, [0, 1, 0.19, 0.035, 0.12, 0.025, 0, 0.03]);
    this.bass = wave(c, [0, 1, 0.56, 0.26, 0.13, 0.11, 0.018, 0.035]);
    this.bell = wave(c, [0, 1, 0.05, 0.39, 0, 0.13, 0.06, 0, 0.095, 0.03]);
    this.space = gain(out);
    const reverb = c.createConvolver();
    reverb.normalize = false;
    reverb.buffer = kit.hall;
    reverb.connect(gain(out, 0.22));
    this.space.connect(filter(reverb, 'highpass', 240));
    this.pads = [-0.67, 0.67].map((x, i) => {
      const pan = c.createStereoPanner();
      pan.pan.value = x;
      pan.connect(out);
      pan.connect(gain(reverb, 0.45));
      const echo = c.createDelay();
      echo.delayTime.value = step * (i ? 5 : 3);
      echo.connect(gain(pan, 0.31));
      echo.connect(gain(echo, 0.29));
      this.space.connect(filter(echo, 'bandpass', 1320, 0.48));
      return filter(pan, 'lowpass', 1750);
    });
  }

  update(now, district = 0) {
    if (this.next <= now) this.next = now + 0.01;
    while (this.next < now + 0.18) {
      if (this.count % 32 === 0 || !this.scene) this.scene = scores[district] || scores[0];
      this.play(this.count++, this.next);
      this.next += step;
    }
  }

  play(n, t) {
    const bar = Math.floor(n / 16) % 128;
    const beat = n % 16;
    const [sequence, style, cutoff] = this.scene;
    const chord = chords[sequence[Math.floor(bar / 2) % 8]];
    const drift = style === 'drift',
      industrial = style === 'machine',
      neon = style === 'neon';
    const drums = !drift && (industrial || neon || (bar >= 4 && (bar < 60 || bar >= 72) && bar < 124));
    const drive = drums && (industrial || neon || (bar % 64 >= 16 && bar % 64 < 56));
    const chorus = !drift && bar % 64 >= 32 && bar % 64 < 48;
    const {out, space, kit} = this;

    if (n % 32 === 0) {
      for (const f of this.pads) glide(f.frequency, cutoff * (drive ? 1 : 0.72), t, 1.25);
      for (let i = 1; i < chord.length; i++) {
        for (let side = 0; side < 2; side++) {
          const pitch = hz(chord[i]) * (1 + (side ? 0.003 : -0.003) * (i % 2 ? 1 : 0.59));
          note(
            this.pads[side],
            this.pad,
            pitch,
            t,
            drift ? 0.046 : 0.029,
            drift ? 4.7 : 2.6,
            0.68,
            32 * step - 0.82,
          );
        }
      }
      if (!drums) note(out, this.bass, hz(chord[0]), t, 0.085, 2.9, 0.57, 1.75);
      if (drift) note(space, this.bell, hz(chord[3] + 12), t, 0.049, 7.6, 1.07);
    }
    if (drums) {
      if (beat % (drive ? 4 : 8) === 0) source(gain(out, 0.35), kit.kick, false, t);
      if (beat % 8 === 4) source(gain(space, 0.125), kit.snare, false, t + 0.008, industrial ? 0.77 : 1);
      if ((industrial || style === 'deep') && (beat === 7 || beat === 13)) {
        note(space, this.bass, hz(chord[2]), t, 0.084, 0.49, 0.003, 0, hz(chord[0]));
      }
      if (bar % 16 === 15 && beat >= 13)
        source(gain(space, 0.037 + 0.018 * (beat - 13)), kit.snare, false, t, 0.91);
      if (beat % 4 === 2 || (drive && beat % 8 === 7)) {
        source(gain(out, beat % 4 === 2 ? 0.047 : 0.023), kit.hat, false, t, beat % 8 === 2 ? 0.9 : 1.17);
      }
      if (drive ? (industrial || neon ? syncopated : pattern).includes(beat) : beat % 4 === 2) {
        const octave = beat === 7 || (bar % 4 === 3 && beat === 14);
        note(
          out,
          this.bass,
          hz(chord[0] + (octave ? 12 : 0)),
          t,
          beat % 4 ? 0.154 : 0.085,
          0.34,
          0.01,
          0.047,
        );
      }
    }
    if (style === 'glass' && (beat === 3 || beat === 9 || beat === 14)) {
      const pitch = hz(chord[1 + ((bar + beat) % 4)] + 12);
      note(space, this.bell, pitch, t, 0.034, 2.1, 0.016);
      note(space, 'sine', pitch * 2.004, t, 0.009, 1.1, 0.007);
    }
    if (drive && beat % 2 === 0 && bar % 8 < 6 && (!chorus || bar % 2)) {
      const i = arp[Math.floor(n / 2) % arp.length];
      note(space, neon ? this.pad : this.pluck, hz(chord[i] + 12), t, i === 4 ? 0.027 : 0.046, 0.72, 0.018);
    }
    if (chorus) {
      const accent = accents.indexOf(n % 32);
      if (accent !== -1) {
        const key = refrain[Math.floor(bar / 2) % 8][accent];
        note(space, this.pluck, hz(key), t, 0.062, 1.67, 0.045);
        note(space, this.pad, hz(key) * 0.996, t, 0.026, 1.4, 0.11);
      }
    } else if ((bar % 32 < 16 || !drive) && (beat === 0 || beat === 11) && bar % 2 === 0) {
      const key = melody[(bar + (beat ? 1 : 0)) % melody.length];
      note(space, this.pluck, hz(key), t, 0.074, 3.2, 0.085);
      note(space, 'sine', hz(key) * 1.005, t, 0.021, 2.5, 0.11);
    }
  }
}

export class Sound {
  constructor(speedScale = 1) {
    this.speedScale = speedScale;
    this.options = {muted: false, music: true, paused: false, bike: false};
    this.gear = 0;
    this.lastShift = this.lastHit = this.previous = -1;
    this.speed = this.boost = this.throttle = 0;
    this.lastLift = this.lastThunder = -10;
    this.space = 0;
  }

  unlock() {
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext({latencyHint: 'interactive'});
        this.init();
      } catch {
        this.ctx?.close().catch(() => {});
        this.ctx = null;
        return;
      }
    }
    if (!this.options.paused && !this.options.muted && this.ctx.state !== 'running')
      this.ctx.resume().catch(() => {});
  }

  init() {
    const c = this.ctx;
    this.master = gain(c.destination, 0);
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.knee.value = 8;
    comp.ratio.value = 5;
    comp.attack.value = 0.004;
    comp.release.value = 0.21;
    comp.connect(this.master);
    this.out = filter(comp, 'highpass', 34);
    this.kit = textures(c);
    this.musicFilter = filter(this.out, 'lowpass', 16800);
    this.music = gain(this.musicFilter, this.options.music ? 1 : 0);
    this.score = new Score(this.music, this.kit);
    // Chassis vibrations stay audible as exterior sounds fade in space.
    this.road = filter(this.out, 'lowpass', 16800);
    const body = gain(this.road);
    this.reflections = gain(this.road, 0);
    this.valley = gain(this.road, 0);
    for (const [seconds, side] of [
      [0.055, -0.8],
      [0.086, 0.8],
    ]) {
      const pan = c.createStereoPanner();
      pan.pan.value = side;
      pan.connect(this.reflections);
      const echo = c.createDelay();
      echo.delayTime.value = seconds;
      echo.connect(pan);
      echo.connect(gain(echo, 0.42));
      body.connect(filter(echo, 'lowpass', 985));
      // The distant wall of the hanging garden returns a much later,
      // softer copy of the motor than the tunnel walls.
      const returnPath = c.createDelay();
      returnPath.delayTime.value = seconds * 3.7;
      pan.connect(returnPath);
      returnPath.connect(this.valley);
    }
    this.motors = this.kit.engines.map(b => layer(body, b, 'lowpass', 460, 0.71, 0.24));
    this.gearbox = sustained(body, wave(c, [0, 1, 0.34, 0.18, 0.12, 0.02]), 160);
    this.rain = layer(this.road, this.kit.rain, 'highpass', 1120, 0.55);
    this.wind = layer(this.road, this.kit.air, 'lowpass', 215, 0.72);
    this.wet = layer(this.road, this.kit.air, 'bandpass', 1020, 0.65, 0.71, 1);
    this.turbo = layer(this.road, this.kit.air, 'bandpass', 1800, 2.9, 0.92, 0.57);
    this.tire = layer(body, this.kit.air, 'bandpass', 1100, 16, 0.6, 1.4);
    this.scrape = layer(body, this.kit.rain, 'bandpass', 490, 1.8, 0.83, 1.8);
    this.howl = layer(this.road, this.kit.air, 'bandpass', 216, 6.8, 0.34);
    const drone = wave(c, [0, 1, 0.28, 0.52, 0.12, 0.05, 0.09, 0, 0.025, 0.04]);
    this.abyss = [-1, 1].map(side => {
      const pan = c.createStereoPanner();
      pan.pan.value = side * 0.76;
      pan.connect(this.road);
      return sustained(pan, drone, 46);
    });
    this.others = [0, 1].map(i => {
      const p = c.createStereoPanner();
      p.connect(this.road);
      return {
        pan: p.pan,
        motors: this.kit.engines.map(b => layer(p, b, 'lowpass', 950, 0.68, 1, 0.28 + i * 0.29)),
        wash: layer(p, this.kit.air, 'bandpass', 780, 0.7, 0.61 + i * 0.12),
      };
    });
    this.set(this.options);
  }

  set(opts) {
    Object.assign(this.options, opts);
    const c = this.ctx;
    if (!c) return;
    if ('music' in opts) glide(this.music.gain, opts.music ? 1 : 0, c.currentTime, 0.14);
    if ('muted' in opts || 'paused' in opts) {
      const silent = this.options.muted || this.options.paused;
      glide(this.master.gain, silent ? 0 : 0.75, c.currentTime, 0.024);
      clearTimeout(this.sleep);
      if (silent) this.sleep = setTimeout(() => c.suspend().catch(() => {}), 210);
      else if (c.state !== 'running') c.resume().catch(() => {});
    }
  }

  update({
    speed = 0,
    throttle = 0,
    brake = 0,
    boost = 0,
    time = 0,
    s = 0,
    rivals = [],
    tunnel = 0,
    district = 0,
    rain = 1,
    space = 0,
    slip = 0,
    hit = 0,
  }) {
    if (!this.ctx || this.options.paused || this.options.muted) return;
    const t = this.ctx.currentTime;
    if (t - this.previous < 0.021) return;
    // Keep world velocities for trains and Doppler, and scale shaft load and RPM.
    const acceleration = (speed - this.speed) / ((t - this.previous) * this.speedScale);
    this.speed = speed;
    this.previous = t;
    this.space = space;
    if (this.options.music) this.score.update(t, district);

    const bike = this.options.bike ? 1 : 0;
    const v = clamp(speed / (136.5 * this.speedScale));
    const gust = Math.sin(0.85 * time) + 0.4 * Math.cos(1.37 * time) + 0.17 * Math.sin(5.3 * time);
    this.powertrain(t, bike, v, throttle, boost, acceleration, gust, Math.abs(slip));
    this.environment(t, v, gust, brake, Math.abs(slip), hit, tunnel, rain, district, s);
    this.station(t, time, s);
    this.temple(t, s);
    this.traffic(t, bike, v, rivals);
  }

  powertrain(t, bike, v, throttle, boost, acceleration, gust, slip) {
    const table = gears[bike],
      speed = this.speed / this.speedScale;
    const old = this.gear;
    while (this.gear < table.length - 1 && speed > table[this.gear]) this.gear++;
    while (this.gear > 0 && (this.gear >= table.length || speed < table[this.gear - 1] * 0.83)) this.gear--;
    if (old !== this.gear && speed > 8) {
      this.lastShift = t;
      this.blip = old > this.gear;
      this.burst(this.blip ? 325 : 233, 0.31, 0.19);
    }
    // A hot exhaust spits on lift-off, with a shorter pop on the bike.
    if (this.throttle >= 0.42 && throttle < 0.42 && v > 0.34 && t - this.lastLift > 0.75) {
      this.lastLift = t;
      for (let i = 0; i < (bike ? 1 : 2); i++) {
        const delay = 0.048 + i * 0.082,
          level = v * (1 - i * 0.47);
        this.burst(bike ? 480 : 260, level * 0.66, 0.18, 110, t + delay);
        note(this.road, 'triangle', bike ? 196 : 123, t + delay, 0.135 * level, 0.146, 0.002, 0, 57);
      }
    }
    this.throttle = throttle;
    if (boost > 0.5 && this.boost <= 0.5) {
      this.burst(310, 0.55, 1.39, 2190);
      note(this.out, 'sine', 57, t, 0.15, 1.14, 0.065, 0, 161);
    } else if (boost <= 0.5 && this.boost > 0.5 && speed > 1) {
      for (let i = 0; i < 3; i++) this.burst(2240 - i * 385, 0.15 - 0.03 * i, 0.43, 710, t + i * 0.092);
    }
    this.boost = boost;
    const shift = 1 - clamp((t - this.lastShift - 0.025) / (bike ? 0.096 : 0.143));
    const gas = Math.max(throttle, boost);
    const rev =
      Math.max(0.145 + 0.24 * gas, speed / table[this.gear]) +
      slip * 0.097 * gas +
      (this.blip ? shift * 0.135 : 0);
    const cruise = clamp(1 - 0.25 * Math.abs(acceleration)) * v * (1 - boost);
    const load = (0.27 + 0.73 * gas) * (1 - 0.66 * shift) * (1 - 0.37 * cruise);
    const jitter = 1 + 0.004 * Math.sin(17 * t) + 0.002 * Math.sin(27 * t) + 0.002 * gust;
    const motor = this.motors[bike];
    glide(this.motors[1 - bike].volume, 0, t);
    glide(motor.rate, rev * (bike ? 2.14 : 1.84) * jitter, t, bike ? 0.052 : 0.084);
    glide(motor.freq, 340 + (bike ? 2160 : 1510) * load + 470 * rev + 95 * gust, t);
    glide(
      motor.volume,
      (0.089 + 0.154 * load + 0.018 * boost) * (1 - 0.23 * v) * (bike ? 0.49 : 1),
      t,
      0.025,
    );
    glide(this.gearbox.freq, (119 + v * (bike ? 1130 : 796)) * jitter, t);
    glide(this.gearbox.volume, v * (0.002 + 0.009 * load + 0.013 * boost), t);
    glide(this.turbo.freq, 645 + 1450 * rev + 1620 * boost, t, 0.17);
    glide(this.turbo.volume, 0.032 * rev * load + 0.099 * boost, t, 0.1);
  }

  environment(t, v, gust, brake, slip, hit, tunnel, rain, district, s) {
    const {boost, space} = this;
    const storm = district === 7;
    const shadow = zone(s, 33600, 36100, 580);
    const valley = zone(s, 7180, 8390, 270);
    const station = zone(s, 41040, 41760, 110);
    const abyss = Math.max(space, shadow * 0.84, district === 6 ? 0.73 : district === 4 ? 0.43 : 0);
    const air = (1 - space) * (1 - 0.73 * tunnel);
    glide(this.road.frequency, 16800 * 0.057 ** space * 0.073 ** hit, t, hit > 0.4 ? 0.018 : 0.19);
    glide(this.musicFilter.frequency, 16800 * 0.036 ** hit, t, hit > 0.4 ? 0.017 : 0.22);
    glide(this.reflections.gain, 0.04 + tunnel * 0.45 + station * 0.32, t, 0.16);
    glide(this.valley.gain, valley * 0.2, t, 0.26);
    glide(this.rain.volume, (0.087 - 0.03 * v) * rain * air * (storm ? 1.46 : 1), t);
    glide(this.wind.volume, 0.54 * v ** 1.43 * (1 - 0.92 * space), t, 0.15);
    glide(this.wind.freq, 116 + 210 * v + 105 * boost + 32 * gust, t);
    glide(this.wet.volume, v * (0.04 + rain * 0.064 + 0.115 * brake + 0.031 * boost) * (1 - 0.89 * space), t);
    glide(this.wet.freq, 510 + 1430 * v + brake * 1170, t);
    // A wandering narrow resonance above a rough sliding contact sound.
    const skid = clamp((slip - 0.07) * 1.14 + brake * v * 0.32);
    const chatter = Math.sin(31 * t) * 42 + Math.sin(67 * t) * 21;
    glide(this.tire.freq, 680 + v * 596 - skid * 231 + gust * 92 + chatter, t, 0.019);
    glide(this.tire.volume, skid * Math.sqrt(v) * (0.95 - 0.37 * rain), t, 0.036);
    glide(this.scrape.freq, 390 + v * 529 + hit * 676 + chatter, t, 0.023);
    glide(this.scrape.volume, 0.43 * skid * v + 1.1 * hit, t, 0.032);
    glide(this.howl.freq, (storm ? 315 : 163) + 60 * gust + 50 * v - shadow * (70 + 42 * gust), t, 0.3);
    glide(this.howl.volume, (storm ? 1.29 : 0.57) * air * (0.49 + 0.54 * v + 0.17 * gust), t, 0.31);
    for (let i = 0; i < this.abyss.length; i++) {
      const tone = this.abyss[i];
      glide(tone.freq, (i ? 69.3 : 46.25) + 0.38 * Math.sin(t * (0.29 + 0.15 * i)), t, 0.43);
      glide(tone.volume, abyss * (0.105 + 0.032 * Math.sin(i * 2 + t * 0.38)), t, 0.84);
    }
    // The falls on opposite sides of the road are 86 metres apart.
    const falls = zone(s, 7240, 8020, 230);
    if (falls > 0) {
      if (!this.water) {
        const pan = this.ctx.createStereoPanner();
        pan.connect(this.road);
        this.water = {pan: pan.pan, wash: layer(pan, this.kit.air, 'bandpass', 835, 0.7, 0.56, 0.42)};
      }
      const {pan, wash} = this.water;
      const phase = (TAU * (s - 7251)) / 240;
      glide(pan, -0.64 * Math.cos(phase + 0.42), t, 0.12);
      glide(wash.volume, falls * (0.082 + 0.027 * Math.cos(2 * phase)), t, 0.09);
      glide(wash.freq, 850 + 225 * Math.sin(2 * phase), t, 0.15);
    } else if (this.water) {
      glide(this.water.wash.volume, 0, t);
      this.water.wash.source.stop(t + 0.42);
      this.water = null;
    }
  }

  // Both trains share the head spacing, car length and phase from
  // Transit.update. A player keeping pace with a carriage hears a steady hum.
  station(t, time, s) {
    if (s < 40910 || s > 41890) {
      if (this.trains) {
        for (const {wash, rail, motor} of this.trains)
          for (const voice of [wash, rail, motor]) {
            glide(voice.volume, 0, t, 0.03);
            voice.source.stop(t + 0.3);
          }
        this.trains = null;
      }
      return;
    }
    if (!this.trains) {
      const traction = wave(this.ctx, [0, 1, 0.07, 0.11, 0.26, 0.02, 0.13]);
      this.trains = [-1, 1].map(side => {
        const pan = this.ctx.createStereoPanner();
        pan.pan.value = side * 0.74;
        pan.connect(this.road);
        return {
          side,
          pace: side > 0 ? 64 : 49,
          wash: layer(pan, this.kit.air, 'bandpass', 445, 0.86, 1 + 0.21 * side, 1.4),
          rail: layer(pan, this.kit.air, 'bandpass', 1450, 3.5, 0.76 + 0.11 * side, 0.27),
          motor: sustained(pan, traction, 145),
        };
      });
    }
    for (const {side, pace, wash, rail, motor} of this.trains) {
      const phase = (time * pace + side * 142) % 386;
      const center = 41040 + (54 - phase) * side;
      const z = center + Math.round((s - center) / 386) * 386 - s;
      const gap = Math.max(0, Math.abs(z) - 54);
      const strength = (zone(s, 41040, 41760, 148) * clamp((139 - gap) / 60)) / (1 + (gap / 32) ** 2);
      const relative = this.speed + pace * side;
      const doppler = 343 / (343 - (relative * z) / Math.hypot(z, 69));
      const joint = 0.5 + 0.5 * Math.cos((z * TAU) / 12);
      glide(wash.freq, (305 + 257 * strength) * doppler, t);
      glide(wash.volume, 0.34 * strength, t);
      glide(rail.freq, 1490 * doppler, t);
      glide(rail.volume, 0.16 * strength * (0.41 + joint), t, 0.022);
      glide(motor.freq, (75 + pace) * doppler, t, 0.068);
      glide(motor.volume, 0.047 * strength, t);
    }
  }

  // A single cast bell. Its two nearly unison modes beat against each
  // other for several seconds while the brighter upper modes decay.
  temple(t, s) {
    if (s < 41850 || s > 42600) {
      if (this.bell) {
        glide(this.bell.gain, 0, t, 0.25);
        this.bell = null;
      }
      return;
    }
    if (this.bell) return;
    const bell = (this.bell = gain(this.road));
    this.burst(517, 0.13, 0.32, 174, t, bell, 0.023);
    const modes = [
      [92.5, 0.043, 15],
      [184.7, 0.076, 15],
      [185.37, 0.041, 13],
      [278, 0.028, 10],
      [381.6, 0.027, 8],
      [465.4, 0.015, 8],
      [554.37, 0.026, 8],
      [558.4, 0.017, 7],
      [738.4, 0.023, 6],
      [849, 0.011, 4],
      [1194, 0.008, 2],
    ];
    for (const [pitch, level, tail] of modes) {
      note(bell, 'sine', pitch, t, level, tail, pitch > 500 ? 0.018 : 0.042);
    }
    for (const side of [-1, 1]) {
      const pan = this.ctx.createStereoPanner();
      pan.pan.value = side * 0.85;
      pan.connect(this.road);
      const echo = this.ctx.createDelay();
      echo.delayTime.value = 0.281 + 0.093 * side;
      bell.connect(echo);
      echo.connect(gain(pan, 0.28));
    }
  }

  traffic(t, bike, v, rivals) {
    // Keep only the nearest two cars audible. Radial relative speed controls
    // Doppler pitch, and attenuation falls off rapidly beyond the next lane.
    let first,
      second,
      d1 = 60,
      d2 = 60;
    for (const r of rivals) {
      const d = Math.hypot(r.x, r.z);
      if (d < d1) {
        d2 = d1;
        second = first;
        d1 = d;
        first = r;
      } else if (d < d2) {
        d2 = d;
        second = r;
      }
    }
    for (let i = 0; i < 2; i++) {
      const {motors, wash, pan} = this.others[i];
      const motor = motors[bike];
      const r = i ? second : first;
      const d = Math.max(1, i ? d2 : d1);
      const near = 4 / (4 + d) - 0.0625;
      if (r) {
        const doppler = 343 / (343 + ((r.speed - this.speed) * r.z) / d);
        glide(pan, Math.max(-1, Math.min(1, (1.8 * r.x) / d)), t, 0.034);
        glide(
          motor.rate,
          (0.35 + (bike ? 1.72 : 1.42) * clamp(r.speed / (117 * this.speedScale))) * doppler,
          t,
        );
        glide(motor.freq, 620 + 2350 * near, t);
        glide(wash.freq, 485 + 1500 * near, t);
      }
      glide(motors[1 - bike].volume, 0, t);
      glide(motor.volume, (bike ? 0.115 : 0.227) * near * (1 - 0.85 * this.space), t);
      glide(wash.volume, 0.32 * near * v * (1 - this.space), t);
    }
  }

  burst(center, level, decay, end = center, t = this.ctx.currentTime, out = this.out, attack = 0.002) {
    const v = gain(out, 0);
    const f = filter(v, 'bandpass', center, 0.56);
    if (end !== center) {
      f.frequency.setValueAtTime(center, t);
      f.frequency.exponentialRampToValueAtTime(end, t + decay * 0.45);
    }
    v.gain.setValueAtTime(0, t);
    v.gain.linearRampToValueAtTime(level, t + attack);
    v.gain.setTargetAtTime(0, t + attack, decay / 6);
    source(f, this.kit.air, true, t, 1, t % 2).stop(t + decay + attack);
  }

  thunder(t) {
    if (t - this.lastThunder < 1.8) return;
    this.lastThunder = t;
    // A delayed crack gives way to several lower, slower rolls crossing the sky.
    const start = t + 0.26 + Math.random() * 0.52;
    const side = Math.random() < 0.5 ? -1 : 1;
    const pan = this.ctx.createStereoPanner();
    pan.pan.setValueAtTime(0.72 * side, start);
    pan.pan.linearRampToValueAtTime(-0.48 * side, start + 3.8);
    pan.connect(this.road);
    this.burst(735, 0.59, 0.54, 234, start, pan);
    this.burst(233, 1.31, 1.8, 77, start + 0.035, pan, 0.046);
    for (let i = 0; i < 5; i++) {
      const delay = 0.24 + i * 0.61 + Math.random() * 0.32;
      this.burst(88 + Math.random() * 61, 1.33 - i * 0.18, 3.7, 46, start + delay, pan, 0.12 + i * 0.085);
    }
  }

  cue(name, strength = 1, hitType = '', hitX = 0) {
    if (!this.ctx || this.options.paused || this.options.muted) return;
    const t = this.ctx.currentTime;
    if (name === 'thunder') return this.thunder(t);
    if (name === 'hit') {
      if (t - this.lastHit < 0.18 || strength <= 0) return;
      this.lastHit = t;
      const speed = clamp(this.speed / (125 * this.speedScale));
      const energy = Math.sqrt(clamp(strength)) * (0.44 + 0.65 * speed);
      const impact = this.ctx.createStereoPanner();
      impact.pan.value = -0.74 * hitX;
      impact.connect(this.out);
      note(this.out, 'triangle', 104 + 58 * speed, t, 0.49 * energy, 0.41, 0.002, 0, 36);
      note(impact, 'triangle', 475 + 271 * speed, t, 0.1 * energy, 0.39, 0.002, 0, 215);
      this.burst(315, 1.4 * energy, 0.47, 134, t, impact);
      this.burst(1870 + 1080 * speed, 0.42 * energy, 0.51, 620, t, impact);
      if (hitType === 'wall') {
        this.burst(537, 0.71 * energy, 1.28, 2063, t + 0.078, impact, 0.045);
        note(impact, this.score.bell, 953, t + 0.025, 0.097 * energy, 0.74, 0.005, 0, 532);
      }
      for (let i = 0; i < 4; i++) {
        const delay = 0.042 + 0.051 * i + 0.03 * Math.random();
        this.burst(1050 + Math.random() * 940, energy * (0.25 - 0.055 * i), 0.097, 540, t + delay, impact);
      }
      return;
    }
    const chime = (key, delay, level, tail) =>
      note(this.out, this.score.pluck, hz(key), t + delay, level, tail);
    if (name === 'tick') chime(80, 0.01, 0.16, 0.29);
    if (name === 'go') {
      chime(85, 0, 0.17, 0.94);
      chime(78, 0.03, 0.12, 0.76);
      this.burst(450, 0.35, 0.59);
    }
    if (name === 'sector') {
      chime(78, 0, 0.087, 0.47);
      chime(85, 0.113, 0.081, 0.93);
    }
    if (name === 'finish') {
      [66, 73, 76, 80, 85].forEach((key, i) => chime(key, i * 0.107, 0.135, 2.7));
      source(gain(this.out, 0.49), this.kit.kick, false, t);
    }
  }
}
