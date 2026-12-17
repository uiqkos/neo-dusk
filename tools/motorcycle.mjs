import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3, Matrix4} from 'three';
import {createBike} from '../src/vehicles/bike.js';
import {Joint, Finish} from '../src/vehicles/bike-finish.js';

function setup(lite = false) {
  const bike = createBike(0x48545e, lite);
  const hull = bike.userData.lightFrame,
    shader = {vertexShader: '', fragmentShader: '', uniforms: {}};
  hull.material.onBeforeCompile(shader);
  return {bike, hull, joints: shader.uniforms.joints.value, animate: bike.userData.animate};
}

for (const lite of [false, true])
  test('wheel phase, continuous tyre contact and suspension, ' + (lite ? 'rival' : 'player'), () => {
    const {hull, joints, animate} = setup(lite);
    const {pose, position} = hull.geometry.attributes;
    const marker = new Vector3(0, 1, 0);
    const frame = new Matrix4(),
      step = 1 / 60;
    for (let i = 0; i < 60; i++) animate(4, 0, 0, 0, step);
    for (const [id, r] of [
      [Joint.front, 0.339],
      [Joint.rear, 0.373],
    ]) {
      const rotated = marker.clone().transformDirection(joints[id]);
      assert(Math.abs(rotated.y - Math.cos(4 / r)) < 1e-6);
      assert(Math.abs(rotated.z + Math.sin(4 / r)) < 1e-6);
    }
    const tyres = [Joint.front, Joint.rear].map(id => {
      const vertices = [];
      for (let i = 0; i < position.count; i++) {
        if (pose.getX(i) === id && pose.getZ(i) === Finish.tyre)
          vertices.push(new Vector3().fromBufferAttribute(position, i));
      }
      assert(vertices.length > 60);
      return {id, vertices};
    });
    const prev = joints[Joint.fork].clone(),
      helmet = joints[Joint.head].clone();
    for (let i = 0; i < 120; i++) {
      const steer = Math.sin(i * 0.08),
        impact = i === 76 ? 1 : 0;
      animate(72, steer, +(i > 45 && i < 72), 0, step, {
        accel: Math.cos(i * 0.063),
        lateral: steer,
        bump: Math.sin(i * 0.2),
        shock: impact,
        side: 1,
      });
      hull.updateMatrix();
      for (const {id, vertices} of tyres) {
        frame.multiplyMatrices(hull.matrix, joints[id]);
        const e = frame.elements;
        let low = Infinity;
        for (const v of vertices) low = Math.min(low, v.x * e[1] + v.y * e[5] + v.z * e[9] + e[13]);
        assert(Math.abs(low) < 0.006, 'tyre contact error ' + low + ' m');
      }
      for (const m of joints) assert(m.elements.every(Number.isFinite));
    }
    assert(!prev.equals(joints[Joint.fork]));
    assert(!helmet.equals(joints[Joint.head]));
  });
