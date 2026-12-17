import {bend, sector, END, SEG, pitch} from './route.js';
import {clamp, damp, smooth} from './math.js';
import {SPEED_SCALE, MAX_SPEED as topSpeed} from './pace.js';

const lanes = [-6.46, -2.16, 2.16, 6.46];
const startLane = [3, 0, 1, 2, 3, 0, 1];
const startGap = [7, 10, 19, 23, 34, 38, 51];

// SI units throughout. Width and length are combined contact distances between
// two vehicles of the same class. The bike has a little space for rider lean.
const car = {
  max: 99,
  turbo: 33,
  accel: 17.2,
  turn: 10.2,
  rack: 5.25,
  release: 10.8,
  grip: 8.8,
  drift: 0.188,
  edge: 7.76,
  width: 2.2,
  length: 4.96,
};
const bikeSpec = {
  max: 102,
  turbo: 33,
  accel: 19.1,
  turn: 11.3,
  rack: 6.9,
  release: 14.4,
  grip: 12,
  drift: 0.168,
  edge: 8.15,
  width: 1.13,
  length: 2.56,
};
const signed = x => clamp(x, -1, 1);

// Districts change how the field races. Attack frequency, phase between
// rivals, passing distance, corner caution, scenic spacing, free lane changes.
const tactics = [
  [0.25, 2.1, 49, 4.6, 34, 14], // bay
  [0.36, 1.52, 52, 5.1, 30, 11], // upper city
  [0.23, 2.12, 57, 6.1, 35, 15], // twin skyline
  [0.27, 1.53, 54, 4.8, 31, 14], // lower levels
  [0.19, 0.76, 66, 5.9, 42, 19], // long trains along the dam
  [0.36, 2.52, 49, 6.1, 23, 9], // alternate sides through the towers
  [0.23, 0.42, 62, 7.8, 24, 16], // coordinated push out of the tunnels
  [0.17, 2.25, 69, 4.1, 47, 18],
  [0.43, 1.75, 43, 4.9, 21, 6], // short attacks through Shinjuku
  [0.26, 2.84, 59, 7.5, 35, 13],
  [0.21, 0.6, 63, 8.2, 28, 21], // conservative in the storm
  [0.31, 1.91, 52, 5.1, 41, 12],
  [0.2, 1.12, 71, 4.7, 46, 15],
  [0.34, 2.24, 57, 3.8, 25, 8], // final sprint
];

export function reset(bike = false, start = 0, cruise = false, sprint = false) {
  const s = start * SEG;
  const profile = tactics[start % tactics.length];
  const rivals = startLane.map((lane, i) => ({
    x: lanes[lane] * 1.17,
    s: s + startGap[i],
    speed: 0,
    steer: 0,
    brake: 0,
    boost: 0,
    vx: 0,
    bike,
    lane,
    nextMove: 6 + i * 2.7,
    cool: 0,
    kick: 0,
    passLock: 0,
    prevGap: startGap[i],
  }));
  const p = {
    s,
    x: 0,
    speed: 0,
    bike,
    start,
    cruise,
    sprint,
    finishAt: sprint ? (start + 1) * SEG : END,
    wave: 0,
    rate: profile[0],
    spacing: profile[4],
    rivals,
    rank: 8,
    cam: 0,
    steer: 0,
    throttle: 0,
    vx: 0,
    brake: 0,
    boost: 0,
    hit: 0,
    hitX: 0,
    hitZ: 0,
    hitType: '',
    wallTime: 0,
    kick: 0,
    load: 0,
    lateral: 0,
    slip: 0,
    suspension: 0,
    springV: 0,
    time: 0,
    elapsed: 0,
    charge: 1,
    spent: false,
    draft: false,
    peak: 0,
    contacts: 0,
    bonus: 0,
    section: start,
    finished: false,
  };
  if (cruise) formation(p);
  return p;
}

function openLane(p, a, l) {
  return (
    l >= 0 &&
    l < lanes.length &&
    p.rivals.every(b => b === a || Math.abs(b.s - a.s) > 38 || (Math.abs(b.x - lanes[l]) > 3 && b.lane !== l))
  );
}

function ai(a, i, p, spec, dt) {
  const profile = tactics[p.section % tactics.length];
  const gap = p.s - a.s,
    settled = Math.abs(a.x - lanes[a.lane]) < 0.87;
  // Pick a lane once, then commit until the vehicle has nearly reached it.
  const following = gap > 0 && gap < 36 && Math.abs(a.x - p.x) < spec.width + 0.42;
  if (following && settled) {
    const dir = a.x < p.x ? -1 : 1;
    if (openLane(p, a, a.lane + dir)) a.lane += dir;
    else if (openLane(p, a, a.lane - dir)) a.lane -= dir;
  } else if (p.elapsed > a.nextMove) {
    const dir = Math.cos(3 * i + p.elapsed) > 0 ? 1 : -1;
    const l = clamp(a.lane + dir, 0, 3);
    if (settled && Math.abs(gap) > 42 && openLane(p, a, l)) a.lane = l;
    a.nextMove += profile[5] + i * 0.84;
  }
  // Leave a central opening in the starting grid during the launch.
  const spread = smooth((p.elapsed - 3) / 4);
  const dx =
    lanes[a.lane] * (1.17 - 0.17 * spread) + Math.sin(0.78 * p.elapsed + i * 3.1) * 0.52 * spread - a.x;
  a.steer = damp(a.steer, signed(dx * 0.45), 6, dt);
  a.vx = a.steer * (a.bike ? 5.3 : 4.65) + a.kick;
  a.kick = damp(a.kick, 0, 6, dt);
  a.x = clamp(a.x + a.vx * dt, -spec.edge, spec.edge);
  const curve = clamp(Math.abs(bend(a.s + 44)) * 288);
  const phase = Math.sin(p.wave + profile[1] * i);
  // Rotate the attacks. Pace assistance fades before the final straight.
  const closing = smooth((p.finishAt - p.s) / (p.sprint ? 1420 : 2100));
  const attack =
    clamp((gap + 12 + profile[2] * phase) * 0.27, 0, 18) * closing * smooth(p.elapsed / (p.sprint ? 6 : 9));
  // Sprint leaders keep most of their pace even when the player drops back.
  // The endurance field regroups more readily between districts.
  const regroup = p.sprint ? 0.01 : 0.075;
  const pack = clamp(gap * (gap < 0 ? regroup : 0.112), -33 + i * 3, 26 - i * 2.35) * closing;
  const launch = p.sprint ? 2.4 * smooth((p.finishAt - p.s) / 3100) : 0;
  const base = p.sprint ? spec.max - (5 - i) : spec.max - 10.4 + i * 1.72;
  const pace = base - curve * profile[3] + Math.sin(0.42 * p.elapsed + i) * 4 + pack + launch;
  const burst = attack + 9 * smooth((phase - 0.68) / 0.27);
  let target = Math.min(spec.max + 29, pace + burst) * SPEED_SCALE;
  // Time headway control looks at closing speed, not just distance.
  for (const b of p.rivals) {
    if (b !== a && b.s > a.s && Math.abs(a.x - b.x) < spec.width + 0.65) {
      target = Math.min(target, b.speed + (b.s - a.s - spec.length - 6) * 0.87);
    }
  }
  if (following) target = Math.min(target, p.speed + gap - spec.length - 5);
  const accel =
    (spec.accel - 1.6) * (1 - 0.55 * clamp(a.speed / (107 * SPEED_SCALE))) + clamp(burst * 0.43, 0, 9);
  a.boost = damp(a.boost, +(burst > 10 && target > a.speed - 1 && a.speed > 74 * SPEED_SCALE), 4, dt);
  a.brake = damp(a.brake, +(target < a.speed - 6), 7, dt);
  a.speed = clamp(
    a.speed + clamp(target - a.speed, -28 * dt * SPEED_SCALE, accel * dt * SPEED_SCALE),
    0,
    topSpeed,
  );
  a.s += a.speed * dt;
  a.cool = Math.max(0, a.cool - dt);
  a.passLock = Math.max(0, a.passLock - dt);
}

function scenic(p, dt) {
  const t = p.elapsed;
  p.speed = damp(p.speed, (94 + 8 * Math.sin(t * 0.21) - 18 * pitch(p.s)) * SPEED_SCALE, 0.39, dt);
  p.throttle = 0.84;
  p.x = Math.sin(t * 0.35) * 0.8;
  p.vx = 0.28 * Math.cos(t * 0.35);
  p.steer = signed(bend(p.s + 12) * (p.speed / SPEED_SCALE) ** 2 * 0.011 + p.vx * 0.06);
  p.s += p.speed * dt;
  formation(p);
}
function formation(p) {
  const t = p.elapsed;
  p.rivals.forEach((a, i) => {
    // Two columns take turns passing. The trailing waves are offset by at
    // most 12 m per rank, so even the tightest formation keeps a clear gap.
    const row = Math.floor(i / 2),
      side = i % 2 === 0 ? 1 : -1;
    const z = p.wave * 0.81 + (side < 0 ? 2.36 : 0) + row * 0.49;
    const arc = 0.32 * t + 0.82 * i + 0.16 * p.wave;
    a.x = side * (4.97 + 1.62 * Math.sin(arc));
    a.speed = Math.max(0, p.speed + 24 * p.rate * 0.81 * Math.cos(z));
    a.s = p.s + 13 + row * p.spacing + 24 * Math.sin(z);
    a.steer = side * 0.102 * Math.cos(arc);
    a.boost = clamp(Math.cos(z) - 0.7) * 1.8;
  });
}

// Signed values drive the chassis and camera independently of input, including
// carry-through on release and the short settling motion after a collision.
function suspension(p, oldSpeed, oldVX, dt) {
  const v = p.speed / SPEED_SCALE,
    latAccel = (p.vx - oldVX) / dt;
  const accel = (p.speed - oldSpeed) / (dt * SPEED_SCALE);
  p.load = damp(p.load, signed(accel / (accel > 0 ? 21 : 32)), p.bike ? 8 : 6.7, dt);
  p.lateral = damp(p.lateral, signed(bend(p.s) * v * v * 0.022 + latAccel * 0.014), p.bike ? 10 : 7.5, dt);
  const compression = ((pitch(p.s + 9) - pitch(p.s - 9)) * v * v) / 18;
  const road = (Math.sin(p.s * 0.16) + 0.54 * Math.sin(p.s * 0.33)) * 0.003 * clamp(v / 65);
  const rest = road - signed(compression * 0.032) * 0.018 - 0.004 * Math.abs(p.lateral);
  const freq = p.bike ? 21 : 17;
  p.springV += ((rest - p.suspension) * freq * freq - 1.36 * freq * p.springV) * dt;
  p.suspension = clamp(p.suspension + p.springV * dt, -0.035, 0.035);
}

function drive(p, spec, input, dt) {
  const v = p.speed,
    turn = signed(input.turn ?? 0);
  p.hit = Math.max(0, p.hit - dt * 3);
  p.wallTime = Math.max(0, p.wallTime - dt);
  p.bonus = Math.max(0, p.bonus - dt);
  // Ease the wheel into a held key. Release and countersteer first unwind
  // the current angle, then build the opposite angle at the same gentle rate.
  const unwind = turn === 0 || turn * p.steer < 0;
  p.steer = damp(p.steer, turn, unwind ? spec.release : spec.rack, dt);
  p.throttle = damp(p.throttle, input.gas && !input.brake ? 1 : 0, p.bike ? 14 : 10, dt);
  p.brake = damp(p.brake, input.brake ? 1 : 0, 16, dt);
  p.draft = false;
  for (const a of p.rivals) {
    const gap = (a.prevGap = a.s - p.s);
    if (gap > spec.length && gap < 34 && Math.abs(a.x - p.x) < (p.bike ? 1.32 : 1.85) && v > 30)
      p.draft = true;
  }
  if (!input.boost || p.charge > 0.42) p.spent = false;
  const burn = !!input.boost && p.charge > 0 && !p.spent && !input.brake && (!p.sprint || !p.wallTime);
  p.boost = damp(p.boost, +burn, burn ? 5.5 : 7.2, dt);
  p.charge = clamp(p.charge + dt * (burn ? -0.203 : (v > 12 ? 0.046 : 0) + (p.draft ? 0.167 : 0)));
  if (p.charge === 0) p.spent = true;

  // Evaluate traction, drag and braking on the original engine curve.
  // Scaling the resulting acceleration keeps boost and brake response times.
  const roadSpeed = v / SPEED_SCALE,
    hill = Math.sin(pitch(p.s));
  const limit = spec.max + p.boost * spec.turbo - hill * 5.5 + (p.draft ? 2 : 0);
  const torque = spec.accel * (1 - 0.59 * clamp(roadSpeed / 112)) + 16 * p.boost;
  const drag = (3 + roadSpeed * 0.061) * (1 - p.throttle);
  const pull =
    torque * Math.max(p.throttle, p.boost) - drag - 30 * p.brake - hill * 5.2 * clamp(roadSpeed / 12);
  const scrub = clamp(roadSpeed / 100) * (0.76 * p.steer ** 2 + 2.7 * p.slip ** 2);
  const accel = Math.min(pull, (limit - roadSpeed) * (roadSpeed > limit ? 0.94 : 3.6)) - scrub;
  p.speed = clamp(v + accel * dt * SPEED_SCALE, 0, topSpeed);

  // Highway banking assists yaw. The unbalanced lateral acceleration grows
  // quadratically with speed, with a soft limit at the tightest turbo bends.
  const curve = bend(p.s) * roadSpeed * roadSpeed * spec.drift;
  const drift = (0.69 * curve) / Math.sqrt(1 + (curve * curve) / 260);
  const rack = p.steer * Math.min(spec.turn, p.speed * 0.61);
  const guard = smooth((Math.abs(p.x) - spec.edge + 2.2) / 2.2);
  const demand = rack - drift;
  // Let the car rebound before applying outward steering again. Steering
  // away from the rail stays responsive throughout the impact.
  const rebound = smooth((0.68 - p.wallTime) / 0.37);
  const target = demand * (p.x * demand > 0 ? (1 - 0.44 * guard) * rebound : 1) + p.kick;
  const lag = target - p.vx;
  const grip = spec.grip * (1 - 0.17 * Math.abs(p.slip) + 0.14 * p.brake);
  const traction = p.bike ? 115 : 88;
  p.vx += clamp(lag * (1 - Math.exp(-grip * dt)), -traction * dt, traction * dt);
  p.kick = damp(p.kick, 0, 6, dt);
  p.slip = damp(p.slip, signed((rack - p.vx) * clamp(v / 57) * 0.068), 10, dt);
  p.x += p.vx * dt;
  p.s += p.speed * dt * (1 - 0.011 * p.steer * p.steer - 0.008 * p.slip * p.slip);
}

function impact(p, type, strength, x, z, emit) {
  if (p.hit > strength) return;
  p.contacts++;
  p.hitType = type;
  p.hit = strength;
  p.hitX = x;
  p.hitZ = z;
  p.springV = 0.62 * strength;
  p.load = signed(p.load + 0.78 * z * strength);
  emit('hit', strength);
}

function barrier(p, spec, dt, emit) {
  if (Math.abs(p.x) <= spec.edge) return;
  const side = Math.sign(p.x);
  if (p.wallTime === 0) {
    const force = clamp(0.15 + Math.abs(p.vx) * 0.044 + p.speed * 0.0023);
    // In a sprint the rail interrupts boost until the vehicle rebounds.
    // Charge is lost once per impact, never per frame of scraping.
    if (p.sprint) {
      p.boost = 0;
      p.charge = clamp(p.charge - 0.4 * force);
      if (!p.charge) p.spent = true;
    }
    p.speed *= 1 - (p.sprint ? 0.4 : 0.255) * force;
    p.vx = -side * (3.4 + 7.6 * force);
    p.kick = p.vx;
    p.wallTime = 0.68;
    impact(p, 'wall', force, -side, -0.55, emit);
  } else {
    p.vx = -side * 1.4;
    p.speed *= Math.exp(-0.6 * dt);
  }
  p.x = (spec.edge - 0.055) * side;
}

function contact(p, a, spec, emit) {
  const z = a.s - p.s,
    x = a.x - p.x;
  const dx = spec.width - Math.abs(x),
    dz = spec.length - Math.abs(z);
  if (dx <= 0 || dz <= 0) return;
  const side = Math.sign(-x) || Math.sign(p.vx - a.vx) || 1;
  const front = z >= 0;
  const axial = dz < dx * 1.55;
  const closing = axial ? (front ? p.speed - a.speed : a.speed - p.speed) : side * (a.vx - p.vx);
  const force = clamp(0.12 + 0.0017 * p.speed + Math.max(0, closing) * (axial ? 0.017 : 0.042));
  a.passLock = 1.5;
  if (a.cool === 0) {
    a.cool = p.sprint ? 1.1 : 0.61;
    if (axial) {
      if (front) {
        a.speed = Math.min(topSpeed, a.speed + force * 5);
        p.speed = Math.max(0, Math.min(a.speed - 3, p.speed * (1 - 0.23 * force)));
      } else {
        a.speed = Math.max(0, p.speed - 5);
        p.speed = Math.min(topSpeed, p.speed + 5 * force);
      }
      // A glancing bumper hit sends the vehicles into different lines, so
      // holding the throttle does not immediately glue the bumpers together.
      p.kick = side * (2.5 + 4.8 * force);
      p.vx += p.kick * 0.64;
      a.kick = -p.kick * 0.47;
      impact(p, front ? 'front' : 'rear', force, side * 0.4, front ? -1 : 1, emit);
    } else {
      p.speed *= 1 - 0.136 * force;
      p.vx = p.kick = side * (2.5 + 7 * force);
      a.kick = -p.vx * 0.65;
      impact(p, 'side', force, side, -0.28, emit);
    }
  }
  if (axial) {
    if (front) a.s = p.s + spec.length + 0.02;
    else a.s = p.s - spec.length - 0.02;
  } else {
    const move = dx + 0.025;
    const old = p.x;
    p.x = clamp(p.x + side * move * 0.63, -spec.edge, spec.edge);
    a.x = clamp(a.x - side * (move - Math.abs(p.x - old)), -spec.edge, spec.edge);
  }
}

// A side shove can push a vehicle into the next one. Project out residual
// overlaps without applying a second impulse or awarding a near miss.
function separate(p, spec) {
  const cars = p.rivals;
  for (let pass = 0; pass < 6; pass++) {
    let overlap = false;
    for (let i = 0; i < cars.length; i++) {
      const a = cars[i];
      for (let j = -1; j < i; j++) {
        const b = j < 0 ? p : cars[j];
        const dz = a.s - b.s;
        if (Math.abs(dz) >= spec.length || Math.abs(a.x - b.x) >= spec.width) continue;
        overlap = true;
        const sign = Math.sign(dz) || 1;
        const shift = sign * (spec.length + 0.026 - Math.abs(dz));
        const share = b === p ? 1 : 0.5;
        a.s += shift * share;
        b.s -= shift * (1 - share);
        if (sign * (a.speed - b.speed) < 0) {
          if (b === p) a.speed = p.speed;
          else a.speed = b.speed = (a.speed + b.speed) * 0.5;
        }
      }
    }
    if (!overlap) break;
  }
}

function manual(p, spec, input, dt, emit) {
  drive(p, spec, input, dt);
  barrier(p, spec, dt, emit);
  for (let i = 0; i < p.rivals.length; i++) {
    const a = p.rivals[i];
    ai(a, i, p, spec, dt);
    contact(p, a, spec, emit);
  }
  separate(p, spec);
  for (const a of p.rivals) {
    if (
      a.prevGap > 0 &&
      a.s <= p.s &&
      !a.passLock &&
      p.speed > 55 &&
      Math.abs(a.x - p.x) < spec.width + 1.45
    ) {
      a.passLock = 3;
      p.charge = clamp(p.charge + 0.24);
      p.bonus = 1.1;
      emit('pass');
    }
  }
}

export function step(p, input, dt, emit = () => {}) {
  if (p.finished || dt <= 0) return;
  const oldSpeed = p.speed,
    oldVX = p.vx;
  p.elapsed += dt;
  const profile = tactics[p.section % tactics.length];
  p.rate = damp(p.rate, profile[0], 0.64, dt);
  p.spacing = damp(p.spacing, profile[4], 0.17, dt);
  p.wave += dt * p.rate;
  if (p.cruise) scenic(p, dt);
  else manual(p, p.bike ? bikeSpec : car, input, dt, emit);
  suspension(p, oldSpeed, oldVX, dt);
  p.peak = Math.max(p.speed, p.peak);
  p.rank = 1 + p.rivals.filter(a => a.s > p.s).length;
  const next = sector(Math.min(p.s, p.finishAt - 0.001));
  if (p.section !== next) {
    p.section = next;
    emit('sector');
  }
  if (p.s >= p.finishAt) {
    p.finished = true;
    p.s = p.finishAt;
    emit('finish');
  }
}
