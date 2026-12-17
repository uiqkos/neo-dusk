import {Vector3, Vector4, Color, PointLight} from 'three';
import {smooth, mix} from '../core/math.js';

// Source colours here are display-referred. The post pass keeps the black
// floor and highlight shoulder in common, and crossfades locally around each
// cut. Hue separation preserves a red lamp even in the coldest shadows.
// Distance, exposure in stops, chroma, contrast, shadows, paper white, diffusion.
const looks = [
  [0, -0.17, 0.77, 1.12, 0x598697, 0xc3e6fb, 0.56], // silver moon
  [2820, -0.36, 0.66, 1.11, 0x416579, 0xe6e1d1, 0.41],
  [4390, -0.71, 0.73, 1.16, 0x245165, 0xaabfdc, 0.76],
  [5980, -0.5, 0.63, 1.11, 0x255c68, 0xddd4c2, 0.64],
  [7070, -0.49, 0.77, 1.09, 0x436669, 0xf6e8bf, 0.56], // the aqueduct
  [8570, -0.63, 0.66, 1.16, 0x265466, 0xcddfec, 0.68],
  [9670, -0.17, 0.66, 1.13, 0x335365, 0xcabda6, 0.59],
  [11800, -0.41, 0.63, 1.18, 0x2d4652, 0xffd695, 0.65],
  [14340, -0.68, 0.56, 1.14, 0x214d4b, 0xb7d2c4, 0.85], // rust and petrol
  [15450, -0.82, 0.74, 1.2, 0x244542, 0xffdfb1, 0.92],
  [16840, -0.53, 0.61, 1.15, 0x275356, 0x97cec4, 0.61],
  [18040, -0.61, 0.62, 1.18, 0x394851, 0xffcc9a, 0.77],
  [19250, -0.64, 0.52, 1.13, 0x374855, 0xe3c7b1, 0.68],
  [20950, -0.37, 0.68, 1.17, 0x385269, 0xc8dcec, 0.83],
  [22500, -0.72, 0.59, 1.15, 0x1e484d, 0xcbbbb0, 0.78],
  [23940, -0.46, 0.65, 1.1, 0x365966, 0xd7e3ed, 0.53],
  [25090, -0.88, 0.65, 1.19, 0x21433e, 0xffb875, 1.03], // smoky amber galleries
  [26430, -0.69, 0.55, 1.15, 0x264757, 0xbdcce4, 0.66],
  [27530, -0.77, 0.67, 1.2, 0x214356, 0xa7dad1, 0.85],
  [28830, -0.74, 0.61, 1.2, 0x432d32, 0xffb982, 0.81],
  [31640, -0.51, 0.59, 1.15, 0x352a31, 0xec985d, 0.98],
  [33630, -0.21, 0.64, 1.12, 0x48576a, 0xffdfb0, 0.6],
  [34430, -0.34, 0.71, 1.16, 0x40293c, 0xffc690, 0.77],
  [35440, -0.43, 0.61, 1.15, 0x313d4d, 0xe9ddd1, 0.7],
  [36570, -0.34, 0.53, 1.17, 0x344456, 0xe6c1a8, 0.79],
  [38010, -0.62, 0.65, 1.17, 0x344354, 0xe9b1ac, 0.75],
  [38530, -0.61, 0.74, 1.21, 0x243b59, 0xd4e1f9, 0.77], // blue glass
  [39350, -0.72, 0.68, 1.17, 0x2c363d, 0xffb970, 0.99],
  [40060, -0.51, 0.76, 1.13, 0x323460, 0xdedafa, 0.67],
  [41000, -0.53, 0.64, 1.16, 0x153753, 0x95dce5, 0.63],
  [41820, -0.61, 0.6, 1.14, 0x423049, 0xffcbb5, 0.89],
  [42630, -0.49, 0.74, 1.21, 0x26374a, 0xe9bec1, 0.82],
  [43300, -0.63, 0.59, 1.21, 0x163b48, 0x9fe0ee, 0.86],
  [44530, -0.62, 0.55, 1.12, 0x324d61, 0xafdae7, 0.91],
  [45650, -0.35, 0.55, 1.22, 0x253945, 0xa0e7e1, 0.74],
  [48010, -0.78, 0.57, 1.18, 0x304255, 0xc3cde3, 0.87],
  [50300, -0.5, 0.66, 1.16, 0x2c4965, 0xd4e5e9, 0.62],
  [52740, -0.47, 0.69, 1.13, 0x234658, 0x95e3e3, 0.63],
  [54940, -0.48, 0.67, 1.12, 0x273c62, 0xbbd8ed, 0.74],
  [57480, -0.5, 0.72, 1.13, 0x573f4b, 0xffddb4, 0.91],
  [60120, -0.24, 0.68, 1.19, 0x403446, 0xffaf7b, 0.91],
  [62100, -0.09, 0.71, 1.14, 0x2f3555, 0xbad6ff, 0.69],
  [64950, -0.03, 0.86, 1.11, 0x34304b, 0xe7d8f6, 0.74],
];
function vector(hex) {
  return new Vector3(hex >> 16, (hex >> 8) & 255, hex & 255).multiplyScalar(1 / 255);
}
for (const row of looks) {
  row[4] = vector(row[4]);
  row[5] = vector(row[5]);
}
export class Photography {
  constructor(scene) {
    this.grade = {value: new Vector4()};
    this.dark = {value: new Vector3()};
    this.paper = {value: new Vector3()};
    this.uniforms = {grade: this.grade, shadeTint: this.dark, paper: this.paper};
    this.port = new PointLight(0xff4116, 0, 13, 2);
    this.starboard = new PointLight(0x43c1d9, 0, 13, 2);
    scene.add(this.port, this.starboard);
    this.sky = new Color();
    this.road = new Color();
  }
  update(s, f, u, x, state, hemi) {
    let j = 0;
    while (j + 1 < looks.length && s > looks[j + 1][0] + 198) j++;
    const a = looks[j],
      b = looks[Math.min(j + 1, looks.length - 1)],
      t = smooth((s - b[0] + 198) / 396);
    this.grade.value.set(2 ** mix(a[1], b[1], t), mix(a[2], b[2], t), mix(a[3], b[3], t), mix(a[6], b[6], t));
    const shade = this.dark.value.lerpVectors(a[4], b[4], t),
      paper = this.paper.value.lerpVectors(a[5], b[5], t);
    const city = u.neon.value,
      night = u.lantern.value,
      market = u.market.value;
    const lit = Math.max(0.56, city * 0.94 + market * 0.21, night);
    const {port, starboard} = this;
    this.sky.setRGB(paper.x, paper.y, paper.z);
    this.road.setRGB(shade.x, shade.y, shade.z);
    hemi.color.copy(this.sky);
    hemi.groundColor.copy(this.road).multiplyScalar(0.67);
    // A pair of moving reflections anchored at successive shopfronts and
    // overhead fixtures. In an open landscape only a grazing rim remains.
    for (let sign of [-1, 1]) {
      const light = sign === 1 ? starboard : port;
      const travel = 40 * Math.sin(((s + sign * 11) * Math.PI) / 80);
      const fall = Math.exp(-travel * travel * 0.009);
      light.position.copy(f.at(x + sign * (3.26 + 1.41 * Math.sin(s * 0.023)), 2.68, -travel * 0.55));
      const tint = sign < 0 ? this.paper.value : shade;
      light.color.setRGB(tint.x, tint.y, tint.z);
      if (sign < 0) light.color.lerp(this.sky.setRGB(1, 0.026, 0.061), city * (0.88 - 0.43 * market));
      else light.color.lerp(this.sky.setRGB(0.037, 0.537, 1), city * (0.91 - 0.69 * market));
      if (night + market > 0)
        light.color.lerp(this.sky.setRGB(1, 0.304, 0.071), Math.max(night, market) * 0.92);
      const amount = 0.26 + lit + city * 0.97 + night * 0.61 + u.inside.value * 0.6;
      light.intensity = (1 - u.space.value * 0.82) * amount * (14 + 68 * fall) * (state.menu ? 1.18 : 1);
    }
  }
}
