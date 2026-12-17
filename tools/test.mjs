import {test} from 'node:test';
import assert from 'node:assert/strict';
import {center, frame, bend, END, SEG, sector, sectors} from '../src/core/route.js';
import {step, reset} from '../src/core/race.js';
import {MAX_SPEED, SPEED_SCALE} from '../src/core/pace.js';

test('route uses physical metres, with continuous road frames', () => {
  let prev = frame(0);
  for (let i = 1; i <= END; i++) {
    const pose = frame(i);
    assert(Math.abs(pose.v.distanceTo(prev.v) - 1) < 1e-8);
    assert(pose.f.dot(prev.f) > 0.9999 && pose.y.dot(prev.y) > 0.9999);
    assert(Math.abs(pose.x.dot(pose.y)) < 1e-9);
    prev = pose;
  }
  assert.equal(END, SEG * sectors.length);
  for (let i = 0; i < sectors.length; i++) {
    assert.equal(sector(i * SEG), i);
    assert.equal(sector((i + 1) * SEG - 0.01), i);
  }
  assert.equal(sector(END), sectors.length - 1);
  assert(center(0).z - center(END).z > END * 0.8);
});
const dt = 1 / 120;
for (const bike of [false, true])
  test('full race, ' + (bike ? 'motorcycle' : 'car'), () => {
    let p = reset(bike),
      crossings = 0,
      finish = 0;
    const cue = e => {
      if (e === 'sector') crossings++;
      if (e === 'finish') finish++;
    };
    let turn = 0;
    for (let i = 0; !p.finished && i < END * 2; i++) {
      if (i % 18 === 0) {
        const desired = bend(p.s + 15) * p.speed * p.speed * 0.29 - p.x * 2.7;
        turn = Math.abs(desired) > 3.4 ? Math.sign(desired) : 0;
      }
      step(p, {turn, gas: true, boost: true}, dt, cue);
      assert(p.charge >= 0 && p.charge <= 1);
      assert(Math.abs(p.x) < 8.2);
      assert(p.speed >= 0 && p.speed <= MAX_SPEED);
      assert(
        p.rivals.every(
          a => a.speed >= 0 && a.speed <= MAX_SPEED && Number.isFinite(a.s + a.x + a.boost + a.brake),
        ),
      );
    }
    step(p, {turn: 0, gas: true}, dt, cue);
    assert.equal(p.s, END);
    assert.equal(crossings, sectors.length - 1);
    assert.equal(finish, 1);
    assert(p.rank >= 1 && p.rank <= 8);
    assert(p.peak > 125 * SPEED_SCALE);
  });
test('hands-free runs from all districts keep formation and reach the finish', () => {
  for (let start = 0; start < sectors.length; start++) {
    let p = reset(false, start, true);
    assert.equal(p.s, SEG * start);
    for (let i = 0; i < (END - start * SEG) * 2 && !p.finished; i++) {
      step(p, {}, dt);
      if (i % 12 === 0) {
        const cars = [p, ...p.rivals];
        for (let i = 1; i < cars.length; i++)
          for (let j = 0; j < i; j++) {
            assert(Math.abs(cars[i].x - cars[j].x) > 2.15 || Math.abs(cars[i].s - cars[j].s) > 4.8);
          }
      }
    }
    assert.equal(p.s, END);
    assert.equal(p.section, sectors.length - 1);
    if (start === 0) assert(Math.abs(720.92 / p.elapsed - 1.3) < 0.01);
  }
});
test('throttle, braking, drafting, barrier slowdown and recovery', () => {
  let p = reset();
  p.rivals = [];
  for (let i = 0; i < 240; i++) step(p, {gas: true, turn: 0}, dt);
  assert(p.speed > 20);
  for (let i = 0; i < 240; i++) step(p, {brake: true, turn: 0}, dt);
  assert.equal(p.speed, 0);
  p.x = 7.76;
  p.speed = 87;
  p.vx = 10;
  step(p, {turn: 1, gas: true}, dt);
  assert(p.hit && p.speed < 82 && p.vx < 0);
  p = reset();
  p.speed = 60;
  p.charge = 0.1;
  p.rivals[0].x = p.x;
  step(p, {turn: 0, gas: true}, dt);
  assert(p.draft && p.charge > 0.101);
});
