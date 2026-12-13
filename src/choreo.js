// Coreografía compartida con Blender: estas tablas y fórmulas son las mismas que generaron los
// keyframes del render (assets-src/selvatica.blend). Coordenadas three: y arriba, z hacia la cámara.
// Si cambias algo aquí, vuelve a animar y renderizar en Blender o el polvo flotante no calzará con los frames.
import * as THREE from 'three';

export const FRAMES = 300;
export const RENDER = { width: 1600, height: 900, fovY: 36 };

const CAM = [[0, [0, 1.4, 7]], [20, [0, 1.6, 7]], [60, [0, 2.1, 6.8]], [110, [0, 1.6, 7]], [150, [1.3, 3.3, 3.8]], [185, [-0.9, 4.0, 2.9]],
  [205, [3.4, 3.65, 2.2]], [235, [3.4, 3.65, 2.2]], [260, [0.3, 3.55, 4.2]], [275, [0.3, 3.55, 4.2]], [299, [0, 2.75, 7.5]]];
const LOOK = [[0, [0, 1.2, 0]], [110, [0, 1.15, 0]], [150, [0, 2.45, 0]], [185, [0, 3.25, 0]], [205, [0, 3.25, 1.0]], [235, [0, 3.25, 1.0]],
  [260, [0, 3.25, 0]], [275, [0, 3.25, 0]], [299, [0, 2.15, 0]]];
const ORBIT = [[0, 0], [20, 0], [110, Math.PI * 2]];
const SHIFT = [[0, -0.9], [20, 1], [110, 1], [125, -0.8], [190, -0.8], [205, 0.15], [275, 0.15], [299, 0]];

const ss = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
function chan(keys, f) {
  if (f <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [f0, v0] = keys[i - 1], [f1, v1] = keys[i];
    if (f <= f1) {
      const t = ss((f - f0) / (f1 - f0));
      return Array.isArray(v0) ? v0.map((a, j) => a + (v1[j] - a) * t) : v0 + (v1 - v0) * t;
    }
  }
  return keys[keys.length - 1][1];
}

// Estado de un frame (admite fracciones para interpolar entre renders)
export function frameState(f, out = { cam: new THREE.Vector3(), look: new THREE.Vector3() }) {
  const look = chan(LOOK, f), c = chan(CAM, f), th = chan(ORBIT, f);
  const dx = c[0] - look[0], dz = c[2] - look[2];
  out.cam.set(look[0] + dx * Math.cos(th) + dz * Math.sin(th), c[1], look[2] - dx * Math.sin(th) + dz * Math.cos(th));
  out.look.set(...look);
  out.shift = chan(SHIFT, f);
  return out;
}
