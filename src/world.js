import * as THREE from 'three';
import { createMotes } from './nature.js';
import { FRAMES, RENDER, frameState } from './choreo.js';

// Versión inmersiva = render de Cycles en selvatica.mp4 (30 fps, 1 cuadro por frame de Blender).
// El video trae dos mitades: arriba el color, abajo la máscara del frasco (render EEVEE de la escena "Mask").
// - Fondo: dos <video> en el DOM con fundido entre el frame n y n+1, para que el scroll se vea continuo.
// - Frente (#world, encima del texto): el frasco recortado con su máscara + polvo flotante. Así el frasco
//   pasa por delante de los titulares.
const FPS = 30;
const SRC = `${import.meta.env.BASE_URL}selvatica.mp4`; // funciona también bajo /Selvatica/ (GitHub Pages)

function makeVideo(src) {
  const v = document.createElement('video');
  Object.assign(v, { muted: true, playsInline: true, preload: 'auto', src });
  v.setAttribute('aria-hidden', 'true');
  v.want = 0; v.has = -1;
  v.addEventListener('seeked', () => { v.has = Math.floor(v.currentTime * FPS); seek(v); });
  return v;
}
function seek(v) {
  if (v.seeking || v.has === v.want) return;
  v.currentTime = (v.want + 0.5) / FPS; // centro del cuadro: evita caer en el anterior por redondeo
}
const loaded = (v) => new Promise((res, rej) => {
  if (v.readyState >= 2) return res();
  v.addEventListener('loadeddata', res, { once: true });
  v.addEventListener('error', () => rej(new Error('video')), { once: true });
});

export async function createWorld(canvas, { reduce }) {
  const stage = document.querySelector('.stage');
  const plate = document.createElement('div');
  plate.className = 'plate';
  stage.prepend(plate);

  // Primero se baja el archivo entero: los seeks quedan en memoria y no esperan a la red.
  let url = SRC;
  try { url = URL.createObjectURL(await (await fetch(SRC)).blob()); } catch { /* sigue con la URL directa */ }
  const vids = [makeVideo(url), makeVideo(url)];
  vids.forEach((v) => plate.append(v));
  await Promise.all(vids.map(loaded));
  vids.forEach((v) => { v.has = -1; seek(v); });

  const small = Math.min(innerWidth, innerHeight) < 700;
  const pixelRatio = Math.min(devicePixelRatio, 2);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false });
  renderer.setPixelRatio(pixelRatio);
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;

  // Frasco recortado (pantalla en píxeles CSS, y hacia abajo)
  const texs = vids.map((v) => {
    const t = new THREE.VideoTexture(v);
    t.colorSpace = THREE.NoColorSpace; // píxeles tal cual: deben calzar con el <video> de fondo
    t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false;
    return t;
  });
  const fgMat = new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { tLo: { value: texs[0] }, tHi: { value: texs[1] }, mixHi: { value: 0 }, gain: { value: 1 }, amount: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform sampler2D tLo, tHi; uniform float mixHi, gain, amount; varying vec2 vUv;
      void main(){
        vec2 cu = vec2(vUv.x, 0.5 + 0.5 * vUv.y), mu = vec2(vUv.x, 0.5 * vUv.y);
        vec3 c = mix(texture2D(tLo, cu).rgb, texture2D(tHi, cu).rgb, mixHi);
        float a = mix(texture2D(tLo, mu).r, texture2D(tHi, mu).r, mixHi);
        a = smoothstep(0.08, 0.92, a) * amount;
        gl_FragColor = vec4(c * gain, a);
      }`,
  });
  const fg = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), fgMat);
  const fgScene = new THREE.Scene().add(fg);
  const ortho = new THREE.OrthographicCamera(0, 1, 0, 1, -1, 1);

  // Polvo flotante con la misma cámara que Blender
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(RENDER.fovY, RENDER.width / RENDER.height, 0.05, 120);
  const motes = createMotes({ count: small ? 400 : 900, pixelRatio });
  scene.add(motes.points);

  const state = { frame: 0, veil: 0, front: 1, reveal: 1 }; // reveal: el 3D aparece al empezar a bajar
  const fs = frameState(0);
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  if (!reduce) addEventListener('pointermove', (e) => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1; }, { passive: true });

  // Rectángulo "cover" del render en pantalla (misma proporción que la cámara de Blender)
  let rect = { x: 0, y: 0, w: 1, h: 1 };
  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    Object.assign(ortho, { right: w, bottom: h }); ortho.updateProjectionMatrix();
    const s = Math.max(w / RENDER.width, h / RENDER.height) * 1.04; // 4% extra: margen para el parallax
    rect = { w: RENDER.width * s, h: RENDER.height * s };
    rect.x = (w - rect.w) / 2; rect.y = (h - rect.h) / 2;
    Object.assign(plate.style, { width: rect.w + 'px', height: rect.h + 'px' });
    vids.forEach((v) => Object.assign(v.style, { width: rect.w + 'px', height: rect.h * 2 + 'px' }));
  }
  addEventListener('resize', resize);
  resize();

  const timer = new THREE.Timer();
  renderer.setAnimationLoop(() => {
    timer.update();
    const time = reduce ? 0 : timer.getElapsed();
    mouse.sx += (mouse.x - mouse.sx) * 0.05;
    mouse.sy += (mouse.y - mouse.sy) * 0.05;
    const px = -mouse.sx * rect.w * 0.012, py = -mouse.sy * rect.h * 0.012; // parallax leve, igual en todas las capas

    const f = Math.min(FRAMES - 1, Math.max(0, state.frame));
    const n = Math.min(FRAMES - 2, Math.floor(f));
    // Fundido corto a mitad de camino: un fundido largo deja el frasco doble cuando la cámara se mueve
    const t = Math.min(1, Math.max(0, (f - n - 0.35) / 0.3)), fr = t * t * (3 - 2 * t);
    // Un video queda en n y el otro en n+1; al cruzar de cuadro solo se busca el que falta
    let lo = vids.find((v) => v.want === n) || vids[0];
    let hi = lo === vids[0] ? vids[1] : vids[0];
    lo.want = n; hi.want = n + 1;
    seek(lo); seek(hi);
    const mixHi = hi.has === n + 1 && lo.has === n ? fr : (hi.has === n + 1 ? 1 : 0);
    lo.style.zIndex = 0; lo.style.opacity = 1;
    hi.style.zIndex = 1; hi.style.opacity = mixHi;

    plate.style.transform = `translate3d(${rect.x + px}px, ${rect.y + py}px, 0)`;
    const gain = 1 - state.veil * 0.45;
    plate.style.filter = state.veil ? `brightness(${gain.toFixed(3)})` : '';
    plate.style.opacity = state.reveal;

    renderer.clear();
    if (state.front * state.reveal > 0.001) {
      fgMat.uniforms.tLo.value = texs[vids.indexOf(lo)];
      fgMat.uniforms.tHi.value = texs[vids.indexOf(hi)];
      fgMat.uniforms.mixHi.value = mixHi;
      fgMat.uniforms.gain.value = gain;
      fgMat.uniforms.amount.value = state.front * state.reveal;
      fg.position.set(rect.x + px + rect.w / 2, rect.y + py + rect.h / 2, 0);
      fg.scale.set(rect.w, -rect.h, 1); // y de pantalla hacia abajo: la imagen se voltea
      renderer.render(fgScene, ortho);
    }

    frameState(f, fs);
    camera.position.copy(fs.cam);
    camera.lookAt(fs.look);
    // Mismo encuadre que el render: shift de Blender + recorte cover + parallax
    camera.setViewOffset(rect.w, rect.h, -rect.x - px + fs.shift * rect.w, -rect.y - py, innerWidth, innerHeight);
    motes.uniforms.uTime.value = time;
    motes.points.visible = state.reveal > 0.01;
    renderer.render(scene, camera);
  });

  return { state };
}
