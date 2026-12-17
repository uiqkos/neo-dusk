import {Vector3} from 'three';
import {smooth, mix, clamp} from './math.js';

// Each cue follows the road, so taking the bend faster changes the length
// of the shot, never the point where a landmark enters the frame.
// [begin, fully out, begin return, end, radius, orbit degrees, elevation,
//  horizontal and vertical reframing in half-frames, vertical lens angle].
export const cues = [
  [85, 408, 560, 916, 51, 19, 10, -0.16, 0.27, 53], // moonlit viaduct
  [1040, 1510, 1660, 2100, 93, -53, 18, 0.21, 0.21, 47], // the cliff and the sea
  [2620, 2930, 3130, 3560, 29, 21, 24, -0.14, 0.11, 54],
  [3970, 4290, 4410, 4760, 37, -12, 8, 0.12, 0.31, 62],
  [4850, 5240, 5340, 5720, 24, 16, 14, -0.12, 0.28, 60],
  [5970, 6320, 6430, 6820, 26, -18, 8, 0.16, 0.34, 58],
  [6860, 7150, 7190, 7440, 20, 7, 9, -0.08, 0.38, 67],
  [7480, 7800, 7970, 8370, 44, -14, 19, 0.11, 0.21, 57], // exposed valley
  [8740, 9140, 9210, 9590, 39, 19, 16, -0.18, 0.26, 58],
  [9660, 10060, 10330, 10800, 58, 27, 15, -0.17, 0.23, 52],
  [10940, 11360, 11530, 12010, 87, -28, 20, 0.13, 0.29, 59],
  [12300, 12700, 12900, 13340, 48, -18, 8, 0.17, 0.23, 55],
  [13500, 13850, 14050, 14400, 32, 14, 9, -0.15, 0.28, 58],
  [14510, 14900, 15150, 15560, 28, 12, 16, -0.11, 0.26, 60],
  [16240, 16590, 16690, 17040, 19, -7, 11, 0.06, 0.33, 59],
  [17330, 17710, 17930, 18310, 28, 9, 13, -0.09, 0.29, 63],
  [19180, 19550, 19740, 20180, 30, 7, 12, -0.1, 0.19, 57],
  [20210, 20680, 21110, 21520, 41, 2, 13, -0.014, 0.18, 54],
  [22500, 22860, 23030, 23400, 23, -14, 20, 0.14, 0.12, 52],
  [23860, 24220, 24440, 24880, 31, 9, 12, -0.09, 0.28, 60],
  [25060, 25400, 25630, 25960, 20, -7, 9, 0.04, 0.39, 65], // concentric lights
  [26400, 26830, 27170, 27560, 46, -12, 12, 0.14, 0.29, 56],
  [27900, 28250, 28430, 28760, 24, 16, 8, -0.13, 0.34, 61],
  [29840, 30170, 30400, 30750, 17, -9, 10, 0.08, 0.19, 59],
  [31900, 32210, 32300, 32610, 21, 9, 14, -0.04, 0.28, 57],
  [33570, 33920, 34110, 34470, 51, 10, 7, -0.09, 0.25, 58], // solar lens
  [34490, 34860, 34970, 35300, 48, -20, 13, 0.13, 0.31, 55],
  [35320, 35550, 35680, 35980, 42, 4, 10, -0.044, 0.18, 61],
  [36040, 36310, 36410, 36710, 24, 8, 15, -0.08, 0.19, 56],
  [36720, 37130, 37330, 37720, 58, -16, 11, 0.13, 0.34, 60],
  [37970, 38320, 38570, 38960, 21, 1, 16, -0.04, 0.31, 65],
  [39750, 40180, 40360, 40750, 36, -23, 10, 0.12, 0.22, 62], // the wheel to the right
  [41040, 41340, 41450, 41730, 17, 9, 12, -0.08, 0.18, 57],
  [41830, 42160, 42310, 42640, 18, -8, 13, 0.07, 0.29, 63],
  [43020, 43400, 43610, 43980, 25, 11, 12, -0.09, 0.27, 58],
  [44460, 44860, 45050, 45450, 32, -16, 12, 0.14, 0.27, 54],
  [46320, 46650, 46760, 47140, 23, 11, 16, -0.13, 0.24, 53],
  [48170, 48530, 48800, 49280, 40, 15, 12, -0.11, 0.23, 60],
  [49880, 50250, 50410, 50790, 25, -14, 11, 0.12, 0.26, 58],
  [50900, 51380, 51610, 52090, 58, 21, 20, -0.16, 0.16, 51],
  [52810, 53210, 53400, 53860, 39, -17, 12, 0.17, 0.28, 56],
  [54050, 54490, 54670, 55100, 50, 10, 16, -0.12, 0.23, 58],
  [55760, 56260, 56530, 57010, 43, -9, 16, 0.06, 0.24, 51],
  [57640, 58100, 58250, 58660, 39, 5, 15, -0.06, 0.25, 61],
  [58900, 59460, 59790, 60380, 79, -34, 19, 0.25, 0.21, 51],
  [60770, 61100, 61280, 61650, 28, 11, 12, -0.11, 0.29, 59],
  [62130, 62680, 63010, 63590, 88, 34, 13, -0.19, 0.32, 54],
  [64080, 64550, 64910, 65440, 34, -12, 12, 0.13, 0.25, 55],
  [65770, 66270, 66580, 67030, 53, 13, 12, -0.14, 0.22, 53],
];
const worldUp = new Vector3(0, 1, 0),
  deg = Math.PI / 180;
const offset = new Vector3(),
  right = new Vector3(),
  up = new Vector3(),
  eye = new Vector3(),
  arm = new Vector3(),
  focus = new Vector3();

// Blend in angular space. A linear interpolation in world coordinates
// makes the car shrink almost instantly at the start of a long crane move.
export function direct(state, c, f, aim, anchorX = state.x) {
  const {s, speed, cam, cruise, hit} = state;
  let cue;
  for (const row of cues) {
    if (row[0] > s) break;
    if (s < row[3]) {
      cue = row;
      break;
    }
  }
  if (!cue || speed < 8) return 0;
  const [start, inPoint, outPoint, end, radius, orbit, alt, dx, dy, fov] = cue;
  const a =
    smooth((s - start) / (inPoint - start)) * smooth((end - s) / (end - outPoint)) * smooth((speed - 8) / 55);
  const cinema = cam === 3,
    show = cinema && cruise,
    overview = cam === 1;
  // Manual driving gets only a modest boom extension. Keep the driver's
  // horizon and line through the apex stable under steering or impact.
  const k = show ? a : a * (cinema ? 0.81 : overview ? 0.4 : 0.205) * (1 - 0.24 * hit);
  const drift = (s - start) / (end - start) - 0.5;
  const az = deg * (show ? orbit + drift * clamp(orbit * 0.74, -17, 17) : clamp(orbit, -6, 6));
  const el = deg * (show ? alt + drift * 3 : clamp(alt, 9, 14));
  const anchor = f.at(anchorX, state.bike ? 0.87 : 0.72);
  right.crossVectors(f.f, worldUp).normalize();
  up.crossVectors(right, f.f);
  arm
    .copy(f.f)
    .multiplyScalar(-Math.cos(az) * Math.cos(el))
    .addScaledVector(right, Math.sin(az) * Math.cos(el))
    .addScaledVector(up, Math.sin(el));
  eye.copy(c.position).sub(anchor);
  const r = eye.length();
  const dist = Math.exp(mix(Math.log(r), Math.log(show ? radius : Math.min(radius, cinema ? 29 : 16)), k));
  offset.copy(eye).normalize().lerp(arm, k).normalize().multiplyScalar(dist);
  if (show) {
    // Let the horizon settle out of the banking as the camera rises.
    c.up.lerp(worldUp, k * 0.95).normalize();
    const original = eye.normalize().negate();
    aim
      .sub(c.position)
      .normalize()
      .sub(original)
      .multiplyScalar(1 - k);
    c.position.copy(anchor).add(offset);
    focus.copy(offset).normalize().negate();
    right.crossVectors(focus, c.up).normalize();
    up.crossVectors(right, focus);
    c.fov = mix(c.fov, fov, k);
    const lens = Math.tan(c.fov * 0.5 * deg);
    aim
      .add(focus)
      .addScaledVector(right, dx * k * lens * Math.min(c.aspect, 1.58))
      .addScaledVector(up, dy * k * lens);
    aim.normalize().multiplyScalar(40).add(c.position);
  } else {
    c.position.copy(anchor).add(offset);
    // On the outside lane keep a long manual boom inside the clear opening.
    if (cinema) {
      const dx = offset.dot(f.x) + anchorX,
        dy = offset.dot(f.y);
      c.position.addScaledVector(f.x, clamp(dx, -8.46, 8.46) - dx);
      c.position.addScaledVector(f.y, clamp(dy, 0.8, 4.52) - dy);
    }
    aim.addScaledVector(f.y, dy * k * (cinema ? 8 : 6)).addScaledVector(f.x, dx * k * 3);
    c.fov += k * (3 + dy * 5);
  }
  return show ? k : 0;
}
