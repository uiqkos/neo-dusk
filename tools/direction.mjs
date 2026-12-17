import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera} from 'three';
import {Rig} from '../src/render/camera-rig.js';
import {frame, END, SEG, sector, sectors} from '../src/core/route.js';
import {cues} from '../src/core/direction.js';
import {reset, step} from '../src/core/race.js';

test('camera cues have easing room, stay ordered and visit every district', () => {
  let prev = -Infinity;
  const districts = new Set();
  for (const [a, b, c, d, r] of cues) {
    assert(a >= prev && b - a >= 200 && b < c && d - c >= 200 && r > 0);
    districts.add(sector(b));
    prev = d;
  }
  assert.equal(districts.size, sectors.length);
  assert(prev < END && END === SEG * districts.size);
});

for (const bike of [false, true])
  test('cinema framing, ' + (bike ? 'motorcycle' : 'car'), () => {
    const p = reset(bike, 0, true),
      rig = new Rig(),
      c = new PerspectiveCamera(58, 16 / 9, 0.09, 4500);
    p.cam = 3;
    const last = c.quaternion.clone();
    let wide = 0;
    while (!p.finished) {
      step(p, {}, 1 / 120);
      step(p, {}, 1 / 120);
      p.time = p.elapsed;
      const f = frame(p.s);
      rig.update(p, c, f, 1 / 60);
      const target = f.at(p.x, bike ? 0.85 : 0.78);
      wide = Math.max(wide, target.distanceTo(c.position));
      target.project(c);
      assert(Math.abs(target.x) < 0.72 && Math.abs(target.y) < 0.77 && target.z > 0 && target.z < 1);
      if (p.s > 1) assert(c.quaternion.angleTo(last) < 0.023);
      last.copy(c.quaternion);
    }
    assert(wide > 90);
  });

test('manual cinema keeps the same orientation and lens throughout a lane change', () => {
  for (const bike of [false, true])
    for (const reduced of [false, true]) {
      const drivers = [0, 1, -1].map(turn => ({
        turn,
        rig: new Rig(),
        cam: new PerspectiveCamera(58, 16 / 9, 0.09, 4500),
        state: {...reset(bike), speed: 130, cam: 3, reduced},
      }));
      for (let i = 0; i < 600; i++) {
        const s = 940 + (i * 130) / 60,
          f = frame(s);
        for (const {turn, rig, cam, state} of drivers) {
          const phase = i / 45;
          Object.assign(state, {
            s,
            time: i / 60,
            elapsed: i / 60,
            x: turn * 7.7 * Math.sin(phase),
            steer: turn * Math.cos(phase),
            vx: turn * 10 * Math.cos(phase),
            lateral: -turn * Math.sin(phase),
            suspension: turn * 0.004,
          });
          rig.update(state, cam, f, 1 / 60);
          const ref = drivers[0].cam;
          assert(cam.quaternion.angleTo(ref.quaternion) < 1e-6);
          assert(Math.abs(cam.fov - ref.fov) < 1e-7);
          assert(Math.abs(cam.position.clone().sub(f.v).dot(f.x)) <= 8.461);
          assert(Math.abs(f.at(state.x, 0.85).project(cam).x) < 0.92);
        }
      }
    }
});

test('cockpit and reduced-motion views stay close during the longest crane move', () => {
  for (const [cam, reduced] of [
    [2, false],
    [3, true],
  ]) {
    const p = reset(false, 0, true),
      rig = new Rig(),
      c = new PerspectiveCamera(58, 16 / 9, 0.09, 4500);
    Object.assign(p, {cam, reduced, s: 1530, time: 10, elapsed: 10, speed: 110});
    const f = frame(p.s);
    rig.update(p, c, f, 1 / 60);
    assert.equal(rig.aerial, 0);
    assert(c.position.distanceTo(f.v) < 10);
  }
});
