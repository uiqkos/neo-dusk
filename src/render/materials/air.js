export const air = {u: null};
export function immerse(shader) {
  const u = air.u;
  if (!u) return;
  Object.assign(shader.uniforms, {haze: u.haze, range: u.range, space: u.space, inside: u.inside});
  shader.fragmentShader =
    'uniform vec3 haze;uniform float range,space,inside;\n' +
    shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `
  float airPath=length(vViewPosition)*range;
  float airDeep=1.-exp2(-airPath*(.48+airPath*.52));
  float airVeil=min(.97,.84+range*40.)*(1.-exp2(-airPath*2.58));
  gl_FragColor.rgb=mix(gl_FragColor.rgb,haze*haze,clamp(mix(airVeil,airDeep,max(space,inside)),0.,1.)*.86);
  #include <dithering_fragment>`,
    );
}
