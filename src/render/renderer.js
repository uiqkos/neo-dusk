import {LightTrails} from './light-trails.js';
import {SPEED_SCALE} from '../core/pace.js';
import {Photography} from './photography.js';
import {Cockpit} from './cockpit.js';
import {Impacts} from './impacts.js';
import {Rig, Rotors} from './camera-rig.js';
import {Weather} from './weather.js';
import {Skyways} from '../world/skyways.js';
import {Transit} from '../world/transit.js';
import * as T from 'three';
import {surfaces, reflections} from './materials/surfaces.js';
import {World} from '../world/world.js';
import {frame, place, bend, tunnel, END} from '../core/route.js';
import {clamp} from '../core/math.js';
import {
  quadVertex,
  blurFragment,
  dispersionFragment,
  skylightFragment,
  scatterFragment,
  finishFragment,
} from './post-shaders.js';
import {createCar} from '../vehicles/car.js';
import {createBike} from '../vehicles/bike.js';

function pass(uniforms, fragmentShader) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      vertexShader: quadVertex,
      fragmentShader,
      uniforms,
      depthWrite: false,
      depthTest: false,
    }),
  );
  mesh.frustumCulled = false;
  return mesh;
}
function target(msaa = false, depth = true) {
  return new T.WebGLRenderTarget(1, 1, {type: T.HalfFloatType, depthBuffer: depth, samples: msaa ? 4 : 0});
}
const vector = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const palette = [0x545c61, 0x232c3f, 0x6e2f1f, 0x3f4650, 0x1b2029, 0x63665f, 0x2f3d42];
export class Renderer {
  constructor(canvas, {deepDepth = true} = {}) {
    const r = (this.r = new T.WebGLRenderer({
      canvas,
      alpha: false,
      antialias: false,
      powerPreference: 'high-performance',
      reversedDepthBuffer: deepDepth,
    }));
    this.deepDepth = r.capabilities.reversedDepthBuffer;
    r.info.autoReset = false;
    const scene = (this.scene = new T.Scene());
    scene.environment = reflections();
    scene.environmentIntensity = 0.86;
    this.hemi = new T.HemisphereLight(0xd0e7ff, 0x474454, 1.26);
    this.key = new T.DirectionalLight(0xe1ecfc, 1.65);
    this.key.position.set(6, 9, -3);
    this.rim = new T.DirectionalLight(0xffdbc3, 1.2);
    this.rim.position.set(-6, 4, 0);
    scene.add(this.hemi, this.key, this.rim);
    this.photo = new Photography(scene);
    this.previous = new T.Matrix4();
    this.view = new T.Matrix4();
    this.lastS = -10000;
    this.lastCam = -1;
    this.cam = new T.PerspectiveCamera(58, 1, 0.09, 4500);
    this.cam.layers.enable(1);
    scene.add(this.cam);
    this.rig = new Rig();
    this.cockpit = new Cockpit(this.cam);
    this.mirrorCam = new T.PerspectiveCamera(58, 1, 0.1, 4500);
    this.mat = surfaces(scene);
    this.world = new World(scene, this.mat);
    this.rotors = new Rotors(scene);
    this.impacts = new Impacts(scene);
    this.trails = new LightTrails(scene);
    this.weather = new Weather(scene, this.mat.u);
    this.transit = new Transit(scene);
    this.air = new Skyways(scene, this.mat.u);
    this.mirror = target();
    this.mirror.depthTexture = new T.DepthTexture(1, 1, T.FloatType);
    this.mat.u.mirrorMap.value = this.mirror.texture;
    this.hdr = target(true);
    this.hdr.depthTexture = new T.DepthTexture(1, 1, T.FloatType);
    this.streaks = target(false, false);
    this.near = target(false, false);
    this.temp = target(false, false);
    this.optics = pass({src: {value: this.near.texture}}, dispersionFragment);
    this.far = target(false, false);
    this.temp2 = target(false, false);
    this.blur = pass(
      {src: {value: null}, stepSize: {value: new T.Vector2()}, threshold: {value: 0.4}},
      blurFragment,
    );
    this.final = pass(
      {
        hdr: {value: this.hdr.texture},
        glare: {value: this.near.texture},
        halo: {value: this.far.texture},
        ...this.photo.uniforms,
        streaks: {value: this.streaks.texture},
        depth: {value: this.hdr.depthTexture},
        prevClip: {value: new T.Matrix4()},
        shutter: {value: 0},
        radial: {value: 1},
        tracking: {value: 0},
        toVehicle: {value: new T.Matrix4()},
        bounds: {value: new T.Vector3()},
        speed: {value: 0},
        time: {value: 0},
        boost: {value: 0},
        hit: {value: 0},
        motion: {value: 1},
        cockpit: {value: 0},
        focus: {value: new T.Vector2(0.5, 0.5)},
        humidity: this.mat.u.humidity,
        noiseMap: this.mat.u.noiseMap,
        film: {value: new T.Vector4(0.3, 0.62, 0.3, 0.05)},
        grainSize: {value: 1},
        shafts: {value: null},
        air: {value: new T.Vector2()},
      },
      finishFragment,
    );
    this.sky = target(false, false);
    this.rays = target(false, false);
    this.rays2 = target(false, false);
    this.sun = {value: new T.Vector4(0.5, 0.5, 0, 1)};
    this.skylight = pass(
      {src: {value: this.hdr.texture}, depth: {value: this.hdr.depthTexture}, sun: this.sun},
      skylightFragment,
    );
    this.scatter = pass(
      {src: {value: null}, sun: this.sun, reach: {value: new T.Vector3()}},
      scatterFragment,
    );
    this.final.material.uniforms.shafts.value = this.rays2.texture;
    this.lights = [
      [vector(-0.249, 0.217, -1).normalize(), 1],
      [vector(0.554, 0.415, -1).normalize(), 1],
      [vector(0.1, 0.197, -1).normalize(), 1.1],
      [vector(0.12, 0.165, -1).normalize(), 1],
    ];
    this.hero = [createCar(), createBike()];
    this.fleets = [createCar, createBike].map(make => palette.map(color => make(color, true)));
    for (const set of this.fleets) for (let car of set) car.visible = false;
    scene.add(...this.hero, ...this.fleets.flat());
    this.quality = 'auto';
    this.scale = 1;
    this.resize();
  }
  resize() {
    let w = innerWidth,
      h = innerHeight;
    const q = this.quality;
    const max = this.mobile
      ? q === 'eco'
        ? 0.62e6
        : q === 'ultra'
          ? 2e6
          : 1.15e6
      : q === 'eco'
        ? 1.04e6
        : q === 'ultra'
          ? 4.8e6
          : 2.55e6;
    const scale = Math.min(devicePixelRatio, Math.sqrt(max / (w * h))) * (q === 'auto' ? this.scale : 1);
    const a = Math.round(w * scale),
      b = Math.round(h * scale);
    this.r.setSize(a, b, false);
    this.cam.aspect = w / h;
    this.hdr.setSize(a, b);
    this.hdr.samples = q === 'eco' || (q === 'auto' && this.scale < 0.8) ? 0 : 4;
    this.mirror.setSize(Math.ceil(a * 0.52), Math.ceil(b * 0.52));
    for (let t of [this.near, this.temp]) t.setSize(Math.ceil(a / 4), Math.ceil(b / 4));
    for (let t of [this.far, this.temp2]) t.setSize(Math.ceil(a / 12), Math.ceil(b / 12));
    for (let t of [this.sky, this.rays, this.rays2]) t.setSize(Math.ceil(a / 5), Math.ceil(b / 5));
    this.streaks.setSize(Math.ceil(a / 6), Math.ceil(b / 5));
    this.final.material.uniforms.grainSize.value = Math.max(0.75, (b / 1080) * 1.35);
    this.mat.u.viewport.value = b;
  }

  render(state, dt) {
    const {s, bike, time} = state;
    const c = this.cam,
      u = this.mat.u;
    this.r.info.reset();
    this.world.update(s, (state.cam === 4 && state.cruise && !state.reduced) || !!state.orbit?.yaw);
    this.mat.update(s, time, state.reduced);
    this.rotors.update(this.world, s, time);
    u.goal.value = state.finishAt || END;
    this.fleet = this.fleets[+bike];
    this.fleets[+!bike].forEach(m => (m.visible = false));
    const f = frame(s);
    if (!this.deepDepth) c.near = state.menu || state.cam > 1 ? 0.09 : 0.3;
    this.rig.update(state, c, f, dt);
    this.cockpit.update(state, dt, u);
    this.impacts.update(state, f, dt);
    u.player.value.set(state.x, s, +bike, state.brake);
    u.boost.value = state.boost;
    const dark = tunnel(s);
    this.updateLights(s, dark);
    this.photo.update(s, f, u, state.x, state, this.hemi);
    const hero = this.placeHero(state, f, dt);
    this.placeRivals(state, dt);
    this.transit.update(state);
    this.air.update(state);
    this.trails.update(state, hero, this.fleet, u, c, this.rig.aerial, dt);
    this.renderReflection(f);
    this.hideNearCamera(state, hero);
    this.weather.update(state, f, hero, this.fleet);
    this.r.setRenderTarget(this.hdr);
    this.r.render(this.scene, c);
    this.renderGlare();
    this.final.material.uniforms.speed.value = state.speed / (125 * SPEED_SCALE);
    this.renderLightShafts(state, dark);
    this.updateMotionBlur(state, hero, dt);
    this.r.setRenderTarget(null);
    this.r.render(this.final, c);
  }

  updateLights(s, dark) {
    const u = this.mat.u;
    const pool = Math.pow(0.5 + 0.5 * Math.cos((s * Math.PI) / 40), 5);
    const energy = clamp(
      0.24 +
        0.68 * u.exposure.value -
        0.22 * u.abyss.value -
        0.2 * u.space.value -
        0.23 * u.lunar.value +
        0.28 * u.day.value +
        0.43 * u.flash.value,
      0.4,
      1.52,
    );
    this.scene.environmentIntensity = (0.62 - dark * 0.4 + 0.26 * pool) * energy;
    this.hemi.intensity = (0.98 - dark * 0.42) * energy;
    this.key.intensity = (1.34 + 0.3 * Math.sin(s * 0.052) + 0.68 * pool) * (1 - dark * 0.75) * energy;
    this.rim.color.setRGB(...u.glow.value.toArray());
    this.key.color.setRGB(
      1 - u.neon.value * 0.71,
      0.91 - u.neon.value * 0.16 - 0.42 * u.ascent.value,
      1 - u.ascent.value * 0.71,
    );
    this.rim.intensity = 1.28 + u.neon.value * 0.79 + 0.68 * u.polar.value + 0.54 * u.space.value;
    if (u.neon.value > 0.0) this.rim.color.setRGB(0.83 + 0.16 * Math.cos(0.05 * s), 0.042, 0.31);
  }

  placeHero(state, f, dt) {
    const {s, x, bike, steer, brake, boost, speed, hit, time} = state;
    const u = this.mat.u;
    const roll = bend(s) * (speed / SPEED_SCALE) ** 2;
    const hero = this.hero[+bike];
    this.hero[+!bike].visible = false;
    hero.visible = true;
    place(hero, f, x, bike ? -0.003 : 0.013);
    const yaw = clamp((state.vx || 0) / Math.max(31, speed), -0.14, 0.14);
    hero.rotateY(
      -yaw * (bike ? 0.53 : 0.69) -
        state.slip * (bike ? 0.054 : 0.117) -
        0.019 * steer +
        state.hitX * hit * 0.052,
    );
    hero.userData.animate(speed, clamp(steer * 0.61 + roll * 0.012, -1, 1), brake, boost, dt, {
      lateral: state.lateral,
      accel: state.load,
      shock: hit,
      side: state.hitX,
      slip: Math.abs(state.slip),
      bump: state.suspension / 0.025,
      time,
      rain: u.humidity.value,
      lightColor: u.glow.value,
    });
    return hero;
  }

  placeRivals({s, time, rivals}, dt) {
    const u = this.mat.u;
    this.fleet.forEach((car, i) => {
      const a = rivals[i],
        visible = !!a && a.s - s < 785 && a.s - s > -36;
      car.visible = visible;
      if (!visible) {
        u.racers.value[i].y = -5000;
        return;
      }
      place(car, frame(a.s), a.x, a.bike ? -0.003 : 0.016);
      car.rotateY(-Math.atan2(a.vx || 0, Math.max(a.speed, 33)) * 0.65);
      car.userData.animate(
        a.speed,
        clamp(bend(a.s) * (a.speed / SPEED_SCALE) ** 2 * 0.019 + (a.steer || 0), -1, 1),
        a.brake || 0,
        a.boost || 0,
        dt,
        {
          time,
          accel: clamp(
            (a.speed - (car.userData.lastSpeed ?? a.speed)) / Math.max(0.05, dt * 19 * SPEED_SCALE),
            -1,
            1,
          ),
          rain: u.humidity.value,
          lightColor: u.glow.value,
        },
      );
      car.userData.lastSpeed = a.speed;
      u.racers.value[i].set(a.x, a.s, +a.bike || 0, a.brake || 0);
    });
  }

  // Mirror the camera around the local tangent plane. The asphalt and
  // weather layers don't render into their own reflection.
  renderReflection(f) {
    const c = this.cam,
      m = this.mirrorCam;
    m.position.copy(c.position).addScaledVector(f.y, -2 * c.position.clone().sub(f.v).dot(f.y));
    m.up.set(0, 1, 0).applyQuaternion(c.quaternion).reflect(f.y);
    m.lookAt(c.getWorldDirection(vector()).reflect(f.y).add(m.position));
    m.aspect = c.aspect;
    m.fov = c.fov + 5;
    m.updateProjectionMatrix();
    m.updateMatrixWorld();
    this.mat.u.mirrorMatrix.value.multiplyMatrices(m.projectionMatrix, m.matrixWorldInverse);
    this.r.setRenderTarget(this.mirror);
    this.r.render(this.scene, m);
  }

  hideNearCamera(state, hero) {
    const {s, rivals} = state;
    hero.visible = state.menu || state.cam !== 2;
    for (let i = 0; i < this.fleet.length; i++) {
      const car = this.fleet[i];
      if (!car.visible) continue;
      const o = rivals[i];
      // A car behind the camera may still appear in the wet tarmac.
      if (
        (o.s < s - 1 || (state.cam === 4 && state.cruise)) &&
        car.position.distanceTo(this.cam.position) < (o.bike ? 2.45 : 3.67)
      )
        car.visible = false;
    }
  }

  renderGlare() {
    const blur = this.blur.material.uniforms;
    const filter = (input, output, x, y, threshold = 0) => {
      blur.src.value = input.texture;
      blur.stepSize.value.set(x / output.width, y / output.height);
      blur.threshold.value = threshold;
      this.r.setRenderTarget(output);
      this.r.render(this.blur, this.cam);
    };
    filter(this.hdr, this.temp, 0.73, 0, 0.4);
    filter(this.temp, this.near, 0, 0.8);
    filter(this.near, this.temp2, 1.48, 0);
    filter(this.temp2, this.far, 0, 1.48);
    this.r.setRenderTarget(this.streaks);
    this.r.render(this.optics, this.cam);
  }

  renderLightShafts(state, dark) {
    const c = this.cam,
      r = this.r,
      u = this.mat.u,
      v = this.final.material.uniforms;
    const open = (1 - dark) * (1 - u.space.value) * (1 - u.polar.value);
    const weights = [u.lunar.value, u.eclipse.value, u.ascent.value, 0];
    weights[3] =
      (0.5 + 0.5 * Math.max(u.day.value, u.citadel.value)) *
      (1 - Math.max(weights[0], weights[1], weights[2])) *
      (1 - 0.8 * u.storm.value) *
      (1 - u.lantern.value) *
      (1 - 0.7 * u.neon.value);
    let lead = 0,
      next = 0;
    for (let i = 1; i < 4; i++) if (weights[i] > weights[lead]) lead = i;
    for (let i = 0; i < 4; i++) if (i !== lead) next = Math.max(next, weights[i]);
    const [beam, gain] = this.lights[lead];
    const local = vector().copy(beam).transformDirection(c.matrixWorldInverse);
    const ahead = clamp((-local.z - 0.06) / 0.3);
    const px = (c.projectionMatrix.elements[0] * local.x) / Math.max(0.05, -local.z),
      py = (c.projectionMatrix.elements[5] * local.y) / Math.max(0.05, -local.z);
    const away = Math.max(0, Math.abs(px) - 1, Math.abs(py) - 1);
    const power =
      state.reduced || this.quality === 'eco'
        ? 0
        : (weights[lead] - next) * gain * open * ahead * clamp(1 - away / 1.1);
    v.air.value.set(
      (0.12 + u.mist.value * 0.75 + u.pool.value * 0.25) * (1 - u.space.value) * (1 - 0.6 * u.day.value),
      power,
    );
    if (power <= 0.004) return;
    this.sun.value.set(0.5 + 0.5 * px, 0.5 + 0.5 * py, power, c.aspect);
    r.setRenderTarget(this.sky);
    r.render(this.skylight, c);
    const reach = this.scatter.material.uniforms;
    reach.src.value = this.sky.texture;
    reach.reach.value.set(0.058, state.time % 1, 0.034);
    r.setRenderTarget(this.rays);
    r.render(this.scatter, c);
    reach.src.value = this.rays.texture;
    reach.reach.value.set(0.0145, 0.37 + (state.time % 1), 0.16);
    r.setRenderTarget(this.rays2);
    r.render(this.scatter, c);
  }

  updateMotionBlur(state, hero, dt) {
    const {s, bike} = state;
    const c = this.cam,
      v = this.final.material.uniforms;
    const continuous =
      dt > 0.001 && dt < 0.098 && Math.abs(s - this.lastS) < 20 && state.cam === this.lastCam && !state.menu;
    this.view.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    const inv = v.prevClip.value.copy(this.view).invert();
    v.toVehicle.value.copy(hero.matrixWorld).invert().multiply(inv);
    if (bike) v.bounds.value.set(1.23, 0.87, 1.37);
    else v.bounds.value.set(1.14, 0.73, 2.52);
    inv.premultiply(this.previous);
    v.shutter.value = continuous && this.quality !== 'eco' ? clamp(0.0081 / dt, 0.14, 1.08) : 0;
    // The lens can pass abeam on autopilot. At that angle motion is
    // lateral, the vanishing point lies at infinity and only reprojection applies.
    v.radial.value = clamp(1 - this.rig.orbit * 3);
    v.tracking.value = +(state.cam === 4 && !state.menu);
    this.previous.copy(this.view);
    this.lastS = s;
    this.lastCam = state.cam;
    v.focus.value.set(0.5 + 0.5 * this.rig.look.x, 0.5 + 0.5 * this.rig.look.y);
    v.cockpit.value = +this.cockpit.root.visible;
    v.motion.value = state.reduced ? 0.12 : 1 - this.rig.aerial * 0.89;
    v.boost.value = state.boost;
    v.time.value = state.time;
    v.hit.value = state.hit;
  }
}
