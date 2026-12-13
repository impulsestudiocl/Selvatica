import * as THREE from 'three';
import { createMotes } from './nature.js';
import { FRAMES, RENDER, frameState } from './choreo.js';

const FPS = 30;
const SRC = `${import.meta.env.BASE_URL}selvatica.mp4`;

function loadVideo(plate, url, signal) {
  const video = document.createElement('video');
  Object.assign(video, { muted: true, playsInline: true, preload: 'auto' });
  const track = { video, wanted: 0, current: -1 };

  const ready = new Promise((resolve, reject) => {
    video.addEventListener('loadeddata', resolve, { once: true, signal });
    video.addEventListener('error', () => reject(new Error('No se pudo reproducir el render.')), { once: true, signal });
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  });
  video.addEventListener('seeked', () => {
    track.current = Math.floor(video.currentTime * FPS);
    seek(track);
  }, { signal });
  signal.addEventListener('abort', () => {
    video.pause();
    video.removeAttribute('src');
    video.load();
  }, { once: true });

  video.src = url;
  plate.append(video);
  return { track, ready };
}

function seek(track) {
  if (track.video.seeking || track.current === track.wanted) return;
  track.video.currentTime = (track.wanted + 0.5) / FPS;
}

export async function createWorld(visual, body, runSignal, onContextLost) {
  const loading = new AbortController();
  const signal = AbortSignal.any([runSignal, loading.signal]);
  const timeout = setTimeout(() => loading.abort(new Error('El render tardó demasiado en cargar.')), 24000);
  const canvas = visual.querySelector('canvas');
  const stage = visual.querySelector('.stage');
  const plate = document.createElement('div');
  plate.className = 'plate';
  stage.append(plate);
  signal.addEventListener('abort', () => plate.remove(), { once: true });

  let tracks;
  try {
    const response = await fetch(SRC, { signal });
    if (!response.ok) throw new Error(`Respuesta ${response.status} al cargar el render.`);
    const videoBlob = await response.blob();
    signal.throwIfAborted();

    const url = URL.createObjectURL(videoBlob);
    signal.addEventListener('abort', () => URL.revokeObjectURL(url), { once: true });
    const loaded = [loadVideo(plate, url, signal), loadVideo(plate, url, signal)];
    await Promise.all(loaded.map(({ ready }) => ready));
    signal.throwIfAborted();

    tracks = loaded.map(({ track }) => track);
    tracks.forEach(seek);
  } finally {
    clearTimeout(timeout);
  }

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false });
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(pixelRatio);
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;
  canvas.addEventListener('webglcontextlost', onContextLost, { once: true, signal });

  const textures = tracks.map(({ video }) => {
    const texture = new THREE.VideoTexture(video);
    texture.colorSpace = THREE.NoColorSpace;
    return texture;
  });
  const uniforms = { low: { value: textures[0] }, high: { value: textures[1] }, blend: { value: 0 } };
  const foreground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform sampler2D low, high;
      uniform float blend;
      varying vec2 vUv;
      void main() {
        vec2 colorUV = vec2(vUv.x, 0.5 + 0.5 * vUv.y);
        vec2 maskUV = vec2(vUv.x, 0.5 * vUv.y);
        vec3 color = mix(texture2D(low, colorUV).rgb, texture2D(high, colorUV).rgb, blend);
        float mask = mix(texture2D(low, maskUV).r, texture2D(high, maskUV).r, blend);
        gl_FragColor = vec4(color, mask); // alfa real del render: el aerosol conserva sus bordes suaves
      }
    `,
  }));
  const cutout = new THREE.Scene().add(foreground);
  const ortho = new THREE.OrthographicCamera(0, 1, 0, 1, -1, 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(RENDER.fovY, RENDER.width / RENDER.height, 0.05, 120);
  const motes = createMotes({ count: 145, pixelRatio });
  scene.add(motes.points);
  const pose = frameState(0);

  let width = 1;
  let height = 1;
  let cover = { w: 1, h: 1 }; // render 16:9 escalado para cubrir la pantalla
  let frame = 0;
  let target = 0;
  let lastTime;

  function resize() {
    const box = stage.getBoundingClientRect();
    if (!box.width || !box.height) return;
    width = box.width;
    height = box.height;
    renderer.setSize(width, height, false);
    Object.assign(ortho, { right: width, bottom: height });
    ortho.updateProjectionMatrix();
    const scale = Math.max(width / RENDER.width, height / RENDER.height);
    cover = { w: RENDER.width * scale, h: RENDER.height * scale };
    foreground.position.set(width / 2, height / 2, 0);
    foreground.scale.set(cover.w, -cover.h, 1);
  }

  function render(time) {
    const elapsed = (time - (lastTime ?? time - 16)) / 1000;
    lastTime = time;
    frame = THREE.MathUtils.damp(frame, target, 16, Math.min(elapsed, 0.1));
    if (Math.abs(frame - target) < 0.035) frame = target;

    const index = Math.min(FRAMES - 2, Math.floor(frame));
    const low = tracks.find(({ wanted }) => wanted === index) ?? tracks[0];
    const high = tracks[1 - tracks.indexOf(low)];
    low.wanted = index;
    high.wanted = index + 1;
    seek(low);
    seek(high);

    const position = THREE.MathUtils.smoothstep(frame - index, 0.35, 0.65);
    const blend = high.current === high.wanted ? (low.current === low.wanted ? position : 1) : 0;
    low.video.style.zIndex = 0;
    low.video.style.opacity = 1;
    high.video.style.zIndex = 1;
    high.video.style.opacity = blend;
    uniforms.low.value = textures[tracks.indexOf(low)];
    uniforms.high.value = textures[tracks.indexOf(high)];
    uniforms.blend.value = blend;

    renderer.clear();
    renderer.render(cutout, ortho);
    frameState(frame, pose);
    camera.position.copy(pose.cam);
    camera.lookAt(pose.look);
    camera.setViewOffset(cover.w, cover.h, (cover.w - width) / 2 + pose.shift * cover.w, (cover.h - height) / 2, width, height);
    motes.uniforms.uTime.value = time / 1000;
    renderer.render(scene, camera);
  }

  const sizeObserver = new ResizeObserver(resize);
  sizeObserver.observe(stage);

  const visibility = new IntersectionObserver(([entry]) => {
    lastTime = undefined;
    renderer.setAnimationLoop(entry.isIntersecting ? render : null);
  });
  visibility.observe(body);

  signal.addEventListener('abort', () => {
    sizeObserver.disconnect();
    visibility.disconnect();
    renderer.setAnimationLoop(null);
    textures.forEach((texture) => texture.dispose());
    foreground.geometry.dispose();
    foreground.material.dispose();
    motes.points.geometry.dispose();
    motes.points.material.dispose();
    renderer.dispose();
  }, { once: true });

  renderer.setAnimationLoop(render);
  return {
    resize,
    setFrame(next) { target = THREE.MathUtils.clamp(next, 0, FRAMES - 1); },
  };
}
