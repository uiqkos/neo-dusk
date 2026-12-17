import {TextureLoader, LinearFilter, LinearMipmapLinearFilter} from 'three';
import moonURL from '../../assets/moon.webp';
export function moonTexture(manager) {
  const tex = new TextureLoader(manager).load(moonURL);
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearMipmapLinearFilter;
  return tex;
}
