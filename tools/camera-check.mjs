// node tools/camera-check.mjs          Car on the centreline, every 2 m.
// node tools/camera-check.mjs --full   Car and bike at 0 and ±0.8 m, every metre.
// node tools/camera-check.mjs --edges  Manual cinema on the two outer lanes.
import {Box3, MeshBasicMaterial, PerspectiveCamera, Ray, Scene, Vector3} from 'three';
import {Rig} from '../src/render/camera-rig.js';
import {reset} from '../src/core/race.js';
import {END, frame, sector, sectors} from '../src/core/route.js';
import {World} from '../src/world/world.js';

const edges = process.argv.includes('--edges');
const detail = process.argv.includes('--detail');
const full = edges || process.argv.includes('--full'),
  stride = full ? 1 : 2,
  speed = 112;
const paths = [];
for (const bike of full ? [false, true] : [false]) {
  const width = bike ? 8.15 : 7.76;
  for (const x of edges ? [-width, width] : full ? [0, -0.8, 0.8] : [0]) {
    const state = reset(bike, 0, !edges);
    Object.assign(state, {cam: detail ? 4 : 3, speed, x, menu: false, reduced: false});
    paths.push({
      state,
      rig: new Rig(),
      camera: new PerspectiveCamera(58, 16 / 9, 0.09, 4500),
      label: (bike ? 'bike' : 'car') + (x > 0 ? '+' : '') + x,
    });
  }
}

// Keep independent damping histories, but group rays at the same distance
// into a single spatial leaf. Limit each ray to the visible segment from the
// optical near plane to the centre of the vehicle in its own lane.
const samples = [],
  forward = new Vector3();
for (let s = 0; s <= END; s += stride) {
  const f = frame(s),
    bounds = new Box3(),
    views = [];
  for (const {state, rig, camera, label} of paths) {
    state.s = s;
    state.time = state.elapsed = s / speed;
    state.section = sector(s);
    rig.update(state, camera, f, stride / speed);
    const eye = camera.position.clone(),
      target = f.at(state.x, 0.92);
    const ray = new Ray(eye).lookAt(target);
    const depth = ray.direction.dot(camera.getWorldDirection(forward));
    const length = eye.distanceTo(target);
    if (!Number.isFinite(length) || !(length * depth > camera.near)) {
      throw new Error(`Invalid view of ${label} at ${s} m`);
    }
    ray.recast(camera.near / depth);
    bounds.expandByPoint(ray.origin).expandByPoint(target);
    views.push({label, ray, limit: ray.origin.distanceToSquared(target), hit: null});
  }
  samples.push({s, bounds, views});
}

// A hierarchy over the short camera segments lets every scenery triangle be
// processed just once, even when it extends far outside its streaming chunk.
function build(start, end) {
  if (end === start + 1) return samples[start];
  const mid = (start + end) >> 1;
  const left = build(start, mid),
    right = build(mid, end);
  return {left, right, bounds: left.bounds.clone().union(right.bounds)};
}
const root = build(0, samples.length);
const a = new Vector3(),
  b = new Vector3(),
  c = new Vector3(),
  point = new Vector3();
const triangleBounds = new Box3();
let triangles = 0;

function check(node, mesh, index) {
  if (!node.bounds.intersectsBox(triangleBounds)) return;
  if (node.left) {
    check(node.left, mesh, index);
    check(node.right, mesh, index);
    return;
  }
  // Match the active chunk window and distant trim selection in World.update.
  const behind = Math.floor(node.s / 240) - mesh.chunk;
  if (behind > (detail && !edges ? 7 : 2) || behind < -12) return;
  if (Math.abs(mesh.chunk * 240 - node.s) > 840 && index >= mesh.large) return;
  for (const view of node.views) {
    if (!view.ray.intersectTriangle(a, b, c, false, point)) continue;
    const d2 = point.distanceToSquared(view.ray.origin);
    if (d2 >= view.limit) continue;
    view.limit = d2;
    view.hit = {s: node.s, source: mesh.source, chunk: mesh.chunk, face: index / 3};
  }
}

function scan(geometry, chunk, source) {
  const pos = geometry.attributes.position,
    indices = geometry.index.array;
  const mesh = {chunk, source, large: geometry.userData.large};
  triangles += indices.length / 3;
  for (let i = 0; i < indices.length; i += 3) {
    a.fromBufferAttribute(pos, indices[i]);
    b.fromBufferAttribute(pos, indices[i + 1]);
    c.fromBufferAttribute(pos, indices[i + 2]);
    triangleBounds.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c);
    check(root, mesh, i);
  }
}

const material = new MeshBasicMaterial();
const world = new World(new Scene(), {solid: material, road: material});
const seen = new Set();
for (let s = 0; s <= END; s += 240) {
  world.update(s);
  for (const [chunk, group] of world.groups) {
    if (seen.has(chunk)) continue;
    seen.add(chunk);
    const [solid, road] = group.children;
    scan(solid.geometry, chunk, 'solid');
    scan(road.geometry, chunk, 'road');
  }
}

// Report inclusive ranges of affected samples, even if an obstruction spans
// a chunk boundary. Use the nearest blocker as a reproducible example.
const ranges = [];
let blocked = 0;
for (const {s, views} of samples) {
  for (const view of views) {
    if (!view.hit) continue;
    blocked++;
    let range = ranges.at(-1);
    if (!range || s > range.end + stride) {
      range = {start: s, closest: view, paths: new Set(), sources: new Set()};
      ranges.push(range);
    }
    range.end = s;
    range.paths.add(view.label);
    range.sources.add(view.hit.source);
    if (view.limit < range.closest.limit) range.closest = view;
  }
}
for (const {start, end, paths: affected, sources, closest} of ranges) {
  const {ray, limit, hit, label} = closest;
  const f = frame(hit.s);
  const p = ray.at(Math.sqrt(limit), point).sub(f.v);
  const offset = [f.x, f.y, f.f].map(axis => p.dot(axis).toFixed(2)).join(', ');
  console.error(
    `${start}–${end} m (${sectors[sector(hit.s)]}) ${[...sources].join('+')} [${[...affected].join(', ')}]. Closest at ${hit.s} m for ${label}, ${hit.source} chunk ${hit.chunk}, triangle ${hit.face}, road offset [right, up, forward] [${offset}] m`,
  );
}
console.log(
  `${samples.length * paths.length} ${detail ? 'close-up' : 'cinematic'} views at ${stride} m spacing, ${triangles} triangles, ${blocked} blocked views in ${ranges.length} ranges`,
);
if (ranges.length) process.exitCode = 1;
