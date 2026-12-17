// Run with node tools/clearance.mjs. No GPU or browser required.
import {Box3, Matrix4, MeshBasicMaterial, Scene, Triangle, Vector3} from 'three';
import {World} from '../src/world/world.js';
import {END, frame} from '../src/core/route.js';

const halfWidth = 8.85,
  floor = 0.12,
  ceiling = 5.9;
const material = new MeshBasicMaterial();
const world = new World(new Scene(), {solid: material, road: material});

// Build a spatial tree over the swept road, independent of the scenery chunks.
// Each leaf encloses both banked end rectangles and the midpoint of a metre.
// Using the actual corners also accounts for outer lanes sweeping longer arcs.
function corridor(a, b) {
  if (b - a > 1) {
    const mid = Math.floor((a + b) / 2);
    const left = corridor(a, mid),
      right = corridor(mid, b);
    return {left, right, bounds: left.bounds.clone().union(right.bounds)};
  }
  const mid = frame(a + 0.5);
  const pose = new Matrix4().makeBasis(mid.x, mid.y, mid.f).setPosition(mid.v);
  const local = pose.clone().invert(),
    box = new Box3();
  for (const f of [frame(a), mid, frame(b)]) {
    for (const x of [-halfWidth, halfWidth])
      for (const y of [floor, ceiling]) {
        box.expandByPoint(f.at(x, y).applyMatrix4(local));
      }
  }
  return {s: a, local, box, bounds: box.clone().applyMatrix4(pose)};
}

const root = corridor(0, END);
const tri = new Triangle(),
  localTri = new Triangle(),
  bounds = new Box3();
const intersections = new Map();
let triangleCount = 0;

// Clip the intersecting polygon to obtain the real extent of the intrusion.
// The original triangle can span several hundred metres on megastructures.
function clippedBounds(tri, box) {
  let poly = [tri.a, tri.b, tri.c];
  for (const axis of ['x', 'y', 'z'])
    for (const sign of [-1, 1]) {
      const limit = sign === -1 ? box.min[axis] : box.max[axis];
      const next = [];
      let prev = poly.at(-1);
      for (const point of poly) {
        const a = sign * (prev[axis] - limit),
          b = sign * (point[axis] - limit);
        if (a > 0 !== b > 0) next.push(prev.clone().lerp(point, a / (a - b)));
        if (b <= 0) next.push(point);
        prev = point;
      }
      poly = next;
    }
  return new Box3().setFromPoints(poly);
}

function probe(node, geometry, chunk, index) {
  if (!node.bounds.intersectsBox(bounds)) return;
  if (node.left) {
    probe(node.left, geometry, chunk, index);
    probe(node.right, geometry, chunk, index);
    return;
  }
  localTri.copy(tri);
  localTri.a.applyMatrix4(node.local);
  localTri.b.applyMatrix4(node.local);
  localTri.c.applyMatrix4(node.local);
  if (!node.box.intersectsTriangle(localTri)) return;
  const contact = clippedBounds(localTri, node.box);
  if (contact.isEmpty()) return;
  const style = new Vector3().fromBufferAttribute(geometry.attributes.style, geometry.index.getX(index));
  const size = bounds.getSize(new Vector3()).length();
  const signs = Math.abs(contact.min.x) > 8 && contact.min.y > 1 && contact.max.y < 3 && size < 3;
  const source = signs
    ? 'curve marker'
    : size > 100
      ? 'large building or bridge'
      : size > 12
        ? 'structure'
        : 'trackside detail';
  const key = chunk + '/' + source;
  if (!intersections.has(key)) intersections.set(key, new Map());
  const rows = intersections.get(key);
  if (!rows.has(node.s))
    rows.set(node.s, {
      s: node.s,
      chunk,
      source,
      face: index / 3,
      style: style.toArray().map(n => +n.toFixed(2)),
      box: new Box3(),
    });
  rows.get(node.s).box.union(contact);
}

function scan(mesh, chunk) {
  const geo = mesh.geometry,
    attr = geo.attributes.position;
  const {index} = geo;
  for (let i = 0; i < index.count; i += 3) {
    tri.a.fromBufferAttribute(attr, index.getX(i));
    tri.b.fromBufferAttribute(attr, index.getX(i + 1));
    tri.c.fromBufferAttribute(attr, index.getX(i + 2));
    bounds.makeEmpty().expandByPoint(tri.a).expandByPoint(tri.b).expandByPoint(tri.c);
    probe(root, geo, chunk, i);
  }
  triangleCount += index.count / 3;
}

// Include scenery loaded just before the start and beyond the finish.
const seen = new Set();
for (let s = 0; s <= END; s += 240) {
  world.update(s);
  for (const [chunk, group] of world.groups)
    if (!seen.has(chunk)) {
      scan(group.children[0], chunk);
      seen.add(chunk);
    }
}
const ranges = [];
for (const rows of intersections.values()) {
  let prev;
  for (const hit of [...rows.values()].sort((a, b) => a.s - b.s)) {
    if (!prev || prev.end !== hit.s) {
      prev = {...hit, end: hit.s + 1};
      ranges.push(prev);
    } else {
      prev.box.union(hit.box);
      prev.end++;
    }
  }
}
const fmt = n => n.toFixed(2);
for (const {s, end, chunk, source, face, style, box} of ranges.sort((a, b) => a.s - b.s)) {
  console.error(
    `${s}–${end} m: ${source}, x ${fmt(box.min.x)}…${fmt(box.max.x)}, y ${fmt(box.min.y)}…${fmt(box.max.y)}, chunk ${chunk}, triangle ${face}, style [${style}]`,
  );
}
console.log(
  `${END} one-metre intervals, ${seen.size} batches, ${triangleCount} solid triangles, ${ranges.length} obstruction ranges`,
);
if (ranges.length) process.exitCode = 1;
