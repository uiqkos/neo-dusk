import * as T from 'three';
import {frame, pitch, bend} from '../core/route.js';
import {clamp, damp, smooth} from '../core/math.js';
import {direct} from '../core/direction.js';
import {SPEED_SCALE} from '../core/pace.js';

// Smooth the look-ahead independently of the vehicle. The bike rolls immediately,
// but the camera carries some of its angular velocity through the apex.
export class Rig {
  constructor() {
    this.look = new T.Vector3();
    this.lastS = -1e5;
  }
  update(state, c, f, dt) {
    const {s, x, bike, steer, speed, boost, time, hit, menu, cam, reduced} = state;
    const first = cam === 2,
      cinema = cam === 3,
      high = cam === 1,
      close = cam === 4;
    const manualCinema = cinema && !state.cruise && !menu;
    const reset = Math.abs(s - this.lastS) > 25 || this.mode !== cam || this.inMenu !== menu;
    this.mode = cam;
    this.inMenu = menu;
    this.lastS = s;
    const soft = (name, to, rate) =>
      (this[name] = reset || this[name] === undefined ? to : damp(this[name], to, rate, dt));
    const pace = speed / SPEED_SCALE;
    const k = soft('speed', smooth(pace / 134), 4.3);
    const boostLens = soft('turbo', boost, 6.2),
      motion = reduced ? 0.17 : 1;
    const load = soft('gas', state.load || 0, 5),
      rack = manualCinema ? 0 : soft('steering', steer, 5.5);
    const lat = manualCinema ? 0 : soft('g', state.lateral || 0, 6.9);
    const side = manualCinema ? 0 : soft('side', clamp((state.vx || 0) * 0.055, -1, 1), 6.2);
    const radius = bend(s + 27),
      lead = soft('turn', clamp(radius * pace * pace * 0.021, -1, 1), 5.5);
    const bump = manualCinema ? 0 : state.suspension || 0;
    const anchorX = manualCinema ? 0 : x;
    this.orbit = 0;
    let aim,
      tilt = 0;
    if (menu) {
      let a = Math.sin(time * 0.22) * 0.16;
      const bay = s < 4680;
      const orbit = state.orbit;
      const azimuth = soft('azimuth', orbit?.yaw || 0, 19);
      const lift = soft('elevation', orbit?.lift || 0, 17),
        zoom = soft('zoom', orbit?.zoom || 1, 13);
      const rest = soft('margin', orbit?.clean ? 0 : 1, 9);
      const dx = (bay ? 1 : -1) * (bike ? 1.61 : 2.55) + a * rest,
        back = bike ? 3.95 : 6.48;
      const theta = Math.atan2(dx, back) + azimuth;
      const radius = Math.hypot(dx, back) * Math.cos(lift);
      const h = (bay ? (bike ? 1.12 : 1.31) : bike ? 1.31 : 1.64) + Math.hypot(dx, back) * Math.sin(lift);
      c.position.copy(f.at(x + Math.sin(theta) * radius, Math.max(0.34, h), -Math.cos(theta) * radius));
      aim = f.at(x, (bike ? 0.82 : 0.7) + rest * (bike ? 0.12 : 0.37), 0);
      c.fov = (bike ? 47 : 43) * zoom;
    } else if (close) {
      // A tracking arm for low side-on shots. Retract toward the rear wheel
      // near the barrier so the bike stays in view even in a narrow tunnel.
      const clock = state.elapsed || 0;
      const phase = clock % 32;
      this.orbit = state.cruise && !reduced ? smooth((phase - 16) / 5) * smooth((30 - phase) / 4) : 0;
      const swing =
        motion * (0.86 * Math.cos(clock * 0.321 - 1.6) + 0.19 * Math.sin(clock * 0.53)) * (1 - this.orbit) +
        (2.56 + 0.31 * Math.sin(clock * 0.84)) * this.orbit;
      const radius = (bike ? 3.04 : 5.72) + motion * (0.17 * boost + 0.12 * load + 0.18 * hit);
      const dx = clamp(radius * Math.sin(swing), -8.47 - x, 8.47 - x);
      const height =
        (bike ? 0.76 : 0.85) + motion * (0.12 * Math.cos(clock * 0.59) + 0.12 * lat * lat + 0.59 * bump);
      const shake = motion * (0.004 * k + 0.008 * boost + 0.07 * hit);
      const back = state.cruise
        ? radius * Math.cos(swing)
        : Math.sqrt(Math.max(0.01, radius * radius - dx * dx));
      c.position.copy(
        f.at(
          x + dx + shake * Math.sin(clock * 41),
          height + shake * Math.sin(clock * 52) + this.orbit * 0.24,
          -back,
        ),
      );
      aim = f.at(
        x + 0.19 * lat,
        (bike ? 0.76 : 0.81) + 0.04 * k,
        ((bike ? 0.54 : 0.71) + 0.27 * boostLens) * Math.cos(swing),
      );
      tilt = -motion * (0.053 * lat + 0.016 * lead + 0.03 * state.hitX * hit);
      c.fov = (bike ? 42 : 36) + k * 5 + boostLens * motion * 8;
    } else {
      const velocity = pace / 110,
        drift = motion * (0.42 * side + 0.24 * rack);
      // On autopilot the boom can pull further back and glide off the
      // racing line. Limit height to the guaranteed clearance of the tunnels.
      const show = cinema && state.cruise && !reduced;
      const beat = (state.elapsed || 0) + 0.71;
      const climb = show ? smooth((Math.sin(beat * 0.293 - 1.6) + 0.28) / 1.28) : 0;
      const pull = show ? smooth((Math.cos(beat * 0.186 - 2.61) + 0.51) / 1.51) : 0;
      const oscillation = cinema
        ? motion *
          (1.94 * Math.sin(beat * 0.39) +
            0.69 * Math.cos(beat * 0.251) +
            (show ? pull * 2.35 * Math.cos(beat * 0.204) : 0))
        : 0;
      const chase = !first && !high && !cinema;
      const lane = first ? x : anchorX - drift + oscillation - (cinema ? 0.81 : chase ? 0.6 : 0.37) * lead;
      const jolt = motion * (0.0102 * velocity * velocity + 0.009 * boost + 0.13 * hit);
      // Three unrelated wavelengths prevent a metronomic camera wobble.
      const microX =
        Math.sin(41 * time) + 0.45 * Math.sin(0.61 * s + 5.23 * time) + 0.39 * Math.cos(23 * time);
      const microY = Math.cos(54 * time + 0.2) + 0.55 * Math.cos(0.42 * s) + 0.3 * Math.sin(29 * time);
      let dist = first
        ? bike
          ? 0.72
          : 1.02
        : high
          ? bike
            ? -7.3
            : -10
          : cinema
            ? bike
              ? -5.93
              : -7.9
            : bike
              ? -3.72
              : -5.7;
      let lift = first
        ? bike
          ? 1.38
          : 1.17
        : high
          ? bike
            ? 3.26
            : 3.72
          : cinema
            ? 1.94 + motion * 0.59 * Math.cos(beat * 0.47)
            : bike
              ? 1.56
              : 1.6;
      if (show) {
        lift += (5.05 - lift) * climb;
        dist -= 5.9 * climb + pull * 2.45;
      }
      if (!first) {
        dist -= motion * (0.175 * load + 0.22 * boostLens + hit * (state.hitZ || 0) * 0.47);
        if (cinema) dist += motion * 0.68 * Math.sin(beat * 0.33);
        const bay = 1 - smooth((s - 460) / 340);
        lift += 0.22 * (1 - k) + 0.085 * lat * lat + bay * (high ? 1.48 : 0.47);
        dist -= bay * (high ? 1.36 : 0.52);
      }
      c.position.copy(
        f.at(
          clamp(lane + jolt * microX + motion * hit * state.hitX * 0.22, -8.55, 8.55),
          lift + jolt * microY + motion * (bump * 1.41 - 0.074 * load),
          dist,
        ),
      );
      const lookAhead = first ? 32 : cinema ? 14 + climb * 6 : high ? 26 : 18;
      const a = frame(s + lookAhead + speed * 0.04);
      const offset = first ? 0.18 : cinema ? 0.64 : 0.52;
      const curve = lead * (high ? 1.6 : chase ? 1.22 : 0.97);
      aim = a.at(
        anchorX * 0.91 + oscillation * 0.13 + offset * rack + curve,
        first ? 1.37 : high ? -0.55 : cinema ? 0.91 - climb * 0.69 : bike ? 1.16 : 0.98,
      );
      // On a crest, keep the visible descent in frame without pitching into the road.
      aim.addScaledVector(f.y, clamp((pitch(s + 76) - pitch(s)) * 2.3, -0.48, 0.46));
      tilt =
        -motion *
        (rack * 0.018 +
          lat * (chase ? (bike ? 0.162 : 0.074) : bike ? 0.073 : 0.044) +
          lead * (chase ? 0.064 : 0.047) +
          state.hitX * hit * 0.056);
      tilt += jolt * 0.109 * (Math.sin(time * 28) + 0.5 * Math.sin(time * 72));
      if (chase) tilt += motion * k * (0.0052 * Math.sin(time * 0.83) + 0.0034 * Math.sin(time * 1.47 + 1.3));
      const wide = first ? 66 : high ? 55 : cinema ? 49 : bike ? 55 : 52;
      c.fov =
        wide -
        2.8 * pull +
        k * (reduced ? 5 : first ? 14 : cinema ? 9 : 13) +
        boostLens * motion * (cinema ? 7 : 10.4);
    }
    c.up.copy(f.y);
    this.aerial = first || close || menu || reduced ? 0 : direct(state, c, f, aim, anchorX);
    if (manualCinema) {
      // Compose the shot on the centreline. Truck the lens and its target
      // together, even when the outside rail limits the lateral travel.
      const offset = c.position.dot(f.x) - f.v.dot(f.x);
      const travel = clamp(soft('lane', x, 10), -8.46 - offset, 8.46 - offset);
      c.position.addScaledVector(f.x, travel);
      aim.addScaledVector(f.x, travel);
    }
    c.fov = Math.max(c.fov, Math.min(96, (c.fov / Math.max(0.5, c.aspect)) * 1.14));
    c.lookAt(aim);
    if (menu)
      c.rotateY(Math.atan(Math.tan((c.fov * Math.PI) / 360) * c.aspect * (bike ? 0.3 : 0.268) * this.margin));
    else c.rotateZ(tilt * (1 - this.aerial * 0.98));
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    // Direction of travel projected onto the film plane is the blur origin.
    if (menu) this.look.set(0, 0, 0);
    else {
      this.look.copy(f.v).addScaledVector(f.f, 60).project(c);
      if (close) this.look.clampScalar(-1.3, 1.3);
    }
  }
}
export class Rotors {
  constructor(scene) {
    const shape = new T.Shape();
    shape.moveTo(-0.027, 0);
    shape.lineTo(-0.062, 0.22);
    shape.lineTo(-0.011, 1);
    shape.lineTo(0.013, 1);
    shape.lineTo(0.041, 0.35);
    shape.lineTo(0.024, 0);
    shape.closePath();
    const g = new T.ExtrudeGeometry(shape, {depth: 0.014, bevelEnabled: false});
    this.mesh = new T.InstancedMesh(g, new T.MeshStandardMaterial({roughness: 0.65, color: 0x555f70}), 90);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.tmp = new T.Object3D();
  }
  update(world, s, t) {
    const mesh = this.mesh;
    let idx = 0;
    for (let [i, g] of world.groups) {
      for (let [p, size, phase] of g.userData.turbines) {
        let d = i * 240 - s;
        if (d > 1390 || d < -420) continue;
        const o = this.tmp;
        o.position.copy(p);
        o.scale.setScalar(size);
        for (let n = 0; n < 3; n++) {
          o.rotation.z = phase * 6.28 - t * (0.61 + phase * 0.14) + n * 2.0943951;
          o.updateMatrix();
          mesh.setMatrixAt(idx++, o.matrix);
        }
      }
    }
    mesh.count = idx;
    mesh.visible = !!idx;
    if (idx) mesh.instanceMatrix.needsUpdate = true;
  }
}
