import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reset, step} from '../src/core/race.js';
import {MAX_SPEED, SPEED_SCALE} from '../src/core/pace.js';
import {END, SEG, bend} from '../src/core/route.js';
import {rng} from '../src/core/math.js';

const dt = 1 / 120;
function solo(bike = false) {
  const p = reset(bike);
  p.s = 600;
  p.speed = 100;
  p.rivals = [];
  return p;
}
function advance(p, frames, input, emit) {
  for (let i = 0; i < frames; i++) step(p, input, dt, emit);
}
function assertClear(p) {
  const width = p.bike ? 1.1 : 2.17,
    length = p.bike ? 2.49 : 4.86;
  const group = [p, ...p.rivals];
  for (let i = 0; i < group.length; i++) {
    const a = group[i];
    assert.equal(a.bike, p.bike);
    assert(Number.isFinite(a.s + a.x + a.speed + a.boost + a.vx));
    assert(Math.abs(a.x) <= 8.15);
    for (let j = 0; j < i; j++) {
      const b = group[j];
      assert(
        Math.abs(a.x - b.x) > width || Math.abs(a.s - b.s) > length,
        'Overlapping vehicles at ' + p.s.toFixed(1) + ' m',
      );
    }
  }
}

test('weight transfer, steering lag and quicker bike response', () => {
  const car = solo(),
    bike = solo(true);
  for (const p of [car, bike]) {
    advance(p, 24, {gas: true, turn: 1});
    assert(p.lateral > 0.2 && p.slip > 0.05 && p.steer > 0);
    assert(Math.abs(p.suspension) > 0.0001);
  }
  assert(bike.x > car.x * 1.25);
  const before = car.x;
  step(car, {}, dt);
  assert(car.x > before);
  advance(car, 45, {brake: true});
  assert(car.load < -0.6 && car.speed < 90);
  advance(car, 480, {brake: true});
  assert.equal(car.speed, 0);
  advance(car, 120, {gas: true});
  assert(car.load > 0.5);
});

test('short steering taps allow fine adjustment and a held key changes one lane smoothly', () => {
  for (const bike of [false, true])
    for (const turn of [-1, 1]) {
      // Subtract the small residual camber drift on the finish straight.
      const p = solo(bike),
        coast = solo(bike);
      p.s = coast.s = 66900;
      p.speed = coast.speed = 130;
      advance(coast, 144, {gas: true});
      advance(p, 12, {gas: true, turn});
      advance(p, 132, {gas: true});
      assert((p.x - coast.x) * turn > 0.5 && (p.x - coast.x) * turn < 0.8);
      assert(Math.abs(p.vx - coast.vx) < 0.005);
      const lane = solo(bike);
      lane.s = 66900;
      lane.speed = 130;
      while (lane.x * turn < 4.3 && lane.elapsed < 1) step(lane, {gas: true, turn}, dt);
      assert(lane.elapsed > (bike ? 0.55 : 0.66) && lane.elapsed < (bike ? 0.7 : 0.8));
    }
});

test('directional wall rebound and recovery, no repeated hit every frame', () => {
  const strengths = [];
  for (const approach of [3, 14]) {
    const p = solo();
    p.x = 7.76;
    p.vx = approach;
    const events = [];
    advance(p, 24, {gas: true}, (e, value) => events.push([e, value]));
    assert.equal(p.hitType, 'wall');
    assert.equal(p.hitX, -1);
    assert.equal(events.length, 1);
    assert.equal(events[0][0], 'hit');
    strengths.push(events[0][1]);
    assert(p.x < 7 && p.speed < 90 && p.vx < 0);
    advance(p, 72, {gas: true});
    assert.equal(p.hit, 0);
    assert(p.x < 7 && p.vx > -5);
  }
  assert(strengths[1] > strengths[0]);
});

test('side contact deflects, nose contact slows and rear contact pushes', () => {
  for (const type of ['front', 'rear', 'side']) {
    const p = solo();
    const a = reset().rivals[0];
    p.rivals = [a];
    a.s = p.s + (type === 'front' ? 4.98 : type === 'rear' ? -4.98 : 0);
    a.speed = type === 'front' ? 75 : type === 'rear' ? 123 : 100;
    a.x = type === 'side' ? 2.2 : 0;
    if (type === 'side') p.vx = 12;
    const cues = [];
    step(p, {gas: true}, dt, e => cues.push(e));
    assert.deepEqual(cues, ['hit']);
    assert.equal(p.hitType, type);
    if (type === 'front') assert(p.speed < 80 && p.hitZ === -1);
    if (type === 'rear') assert(p.speed > 100 && p.hitZ === 1);
    if (type === 'side') assert(p.speed < 94 && p.vx < 0 && a.kick > 0);
    for (let i = 0; i < 60; i++) {
      step(p, {gas: true}, dt, e => cues.push(e));
      assertClear(p);
    }
    assert.deepEqual(cues, ['hit']);
  }
});

test('only a clean close pass replenishes the tank, and only once', () => {
  for (const gap of [2.54, 5]) {
    const p = solo(),
      a = reset().rivals[0];
    Object.assign(a, {s: p.s + 0.11, x: gap, speed: 75});
    p.rivals = [a];
    p.charge = 0.2;
    const events = [];
    step(p, {gas: true}, dt, e => events.push(e));
    if (gap < 3) {
      assert.deepEqual(events, ['pass']);
      assert(p.charge > 0.439 && p.charge < 0.442);
      assert(p.bonus > 0);
      a.s = p.s + 0.11;
      step(p, {gas: true}, dt, e => events.push(e));
      assert.deepEqual(events, ['pass']);
    } else {
      assert.equal(events.length, 0);
      assert(p.charge < 0.21);
    }
  }
});

test('each district can finish as a standalone race without crossing to the next', () => {
  for (let start = 0; start < END / SEG; start++)
    for (const cruise of [true, false]) {
      const p = reset(!!(start % 2), start, cruise, true);
      const cues = [];
      assert.equal(p.finishAt, (start + 1) * SEG);
      let turn = 0;
      for (let i = 0; i < 12000 && !p.finished; i++) {
        if (i % 24 === 0) {
          const aim = bend(p.s + 20) * p.speed ** 2 * 0.18 - p.x * 2.7;
          turn = Math.abs(aim) > 3 ? Math.sign(aim) : 0;
        }
        step(p, {turn, gas: true, boost: true}, dt, e => {
          if (e === 'sector' || e === 'finish') cues.push(e);
        });
        if (i % 12 === 0) assertClear(p);
      }
      assert.deepEqual(cues, ['finish']);
      assert.equal(p.s, p.finishAt);
      assert.equal(p.section, start);
    }
});

// A digital driver with imperfect sight distance and steering cadence. Running
// the whole route catches late-sector pack gaps and persistent contact loops.
for (const bike of [false, true])
  test('full distance keyboard race, ' + (bike ? 'bike' : 'car'), () => {
    const p = reset(bike);
    const random = rng(7087);
    const seen = new Set();
    let turn = 0,
      change = 0,
      near = 0,
      frames = 0;
    while (!p.finished && frames < END * 2) {
      if (frames >= change) {
        const forecast = bend(p.s + 12 + random() * 21) * p.speed ** 2 * 0.18;
        const offset = p.x + 0.09 * p.vx + 0.95 * p.steer + random() * 0.7 - 0.35;
        const aim = forecast - offset * 3;
        turn = Math.abs(aim) > 3.1 ? Math.sign(aim) : 0;
        change = frames + 17 + Math.floor(random() * 13);
      }
      step(p, {turn, gas: true, boost: true}, dt);
      assertClear(p);
      assert(p.charge >= 0 && p.charge <= 1);
      assert(Math.abs(p.suspension) <= 0.035);
      assert(Number.isFinite(p.load + p.lateral + p.slip));
      if (p.rivals.some(a => a.s > p.s && a.s - p.s < 140)) {
        near++;
        seen.add(p.section);
      }
      frames++;
    }
    assert.equal(p.s, END);
    assert.equal(p.finishAt, END);
    assert(near / frames > 0.21);
    assert(seen.size >= END / SEG - 1);
    assert(p.peak > 125 * SPEED_SCALE && p.peak <= MAX_SPEED);
    const previousSeconds = bike ? 615.16 : 637.17;
    assert(Math.abs(previousSeconds / p.elapsed - 1.3) < 0.04);
  });
