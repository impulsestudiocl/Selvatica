// Frasco 3D del primer acto. El modelo sale directo de assets-src/selvatica.blend (BottleRig, fotograma 0)
// y los reflejos del mismo HDR de estudio que usó el render de Blender, reducido a 1024 × 512.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { createMotes } from './nature.js';

const BASE = import.meta.env.BASE_URL;
// Tamaños aproximados para la barra de carga cuando el servidor no envía Content-Length (gzip)
const FILES = [[`${BASE}models/frasco.glb`, 484000], [`${BASE}env/estudio-selva.hdr`, 1750000]];
const KEYS = ['x', 'y', 's', 'rx', 'ry', 'rz', 'cap'];
const FOV = 30;
const DISTANCE = 10;

function materials() {
  const gold = new THREE.MeshPhysicalMaterial({ color: '#e3bd72', metalness: 1, roughness: 0.17, clearcoat: 0.5, clearcoatRoughness: 0.08 });
  const brushed = new THREE.MeshPhysicalMaterial({ color: '#c9a35e', metalness: 1, roughness: 0.36 });
  const glass = new THREE.MeshPhysicalMaterial({
    color: '#f2fbef', metalness: 0, roughness: 0.02, transmission: 1, thickness: 0.6, ior: 1.5,
    attenuationColor: new THREE.Color('#8fbf7a'), attenuationDistance: 1.1, specularIntensity: 0.65, envMapIntensity: 1.1,
  });
  const liquid = new THREE.MeshPhysicalMaterial({
    color: '#1f3607', roughness: 0.25, metalness: 0, emissive: '#5b7d12', emissiveIntensity: 0.72,
    clearcoat: 1, clearcoatRoughness: 0.1,
  });
  // El líquido es opaco para que el vidrio lo refracte; este brillo imita la luz que lo atraviesa:
  // claro donde se mira de frente y más oscuro hacia los bordes.
  liquid.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance *= .04 + 1.3 * pow(abs(dot(normal, normalize(vViewPosition))), 3.5);`);
  };
  // La etiqueta va en el pase transparente: así el vidrio no la refracta y no aparece duplicada.
  const label = gold.clone();
  label.transparent = true;
  return { cap: gold, nozzle: gold, label, collar: brushed, glass, liquid };
}

export async function createBottle(canvas, { pose, onProgress = () => {} }) {
  const coarse = matchMedia('(pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.5 : 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const loaded = [0, 0];
  const expected = FILES.map(([, size]) => size);
  const progress = (index) => (event) => {
    loaded[index] = event.loaded;
    if (event.total) expected[index] = event.total;
    onProgress(Math.min(1, (loaded[0] + loaded[1]) / (expected[0] + expected[1])));
  };
  const [gltf, hdr] = await Promise.all([
    new GLTFLoader().loadAsync(FILES[0][0], progress(0)),
    new HDRLoader().loadAsync(FILES[1][0], progress(1)),
  ]);
  onProgress(1);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = pmrem.fromEquirectangular(hdr).texture;
  scene.environmentRotation.y = -0.6;
  hdr.dispose();
  pmrem.dispose();

  const model = gltf.scene;
  const mats = materials();
  model.traverse((node) => { if (node.isMesh) node.material = mats[node.name] ?? mats.glass; });
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  model.position.sub(box.getCenter(new THREE.Vector3()));
  model.getObjectByName('label').position.z += 0.012; // sobre la cara del vidrio, no dentro
  const cap = model.getObjectByName('cap');
  const capY = cap.position.y;

  const pivot = new THREE.Group();
  pivot.add(model);
  scene.add(pivot);

  const motes = createMotes({ count: coarse ? 140 : 300, pixelRatio: renderer.getPixelRatio() });
  motes.points.position.set(0, -3.4, -3);
  motes.points.scale.set(1, 1, 0.42);
  scene.add(motes.points);

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
  camera.position.set(0, 0, DISTANCE);
  const halfH = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * DISTANCE;
  let halfW = halfH;

  // pose: lo que pide el scroll · current: lo que se dibuja, amortiguado · intro: desplazamiento de entrada
  const target = pose;
  const current = { ...pose };
  const intro = { y: -1.3, ry: -2.4, s: -0.12, light: 0 };
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    halfW = halfH * camera.aspect;
  }
  const sizeObserver = new ResizeObserver(resize);
  sizeObserver.observe(canvas);
  resize();

  const onPointer = (event) => {
    pointer.tx = event.clientX / innerWidth * 2 - 1;
    pointer.ty = event.clientY / innerHeight * 2 - 1;
  };
  if (!coarse) addEventListener('pointermove', onPointer, { passive: true });

  const clock = new THREE.Timer();
  function render(time) {
    clock.update(time);
    const dt = Math.min(clock.getDelta(), 0.1);
    const t = time / 1000;
    for (const key of KEYS) current[key] = THREE.MathUtils.damp(current[key], target[key], 4.5, dt);
    pointer.x = THREE.MathUtils.damp(pointer.x, pointer.tx, 3, dt);
    pointer.y = THREE.MathUtils.damp(pointer.y, pointer.ty, 3, dt);

    const height = (current.s + intro.s) * 2 * halfH;
    pivot.scale.setScalar(height / size.y);
    pivot.position.set(current.x * halfW, (current.y + intro.y) * halfH + Math.sin(t * 0.9) * 0.035 * height, 0);
    pivot.rotation.set(
      current.rx + pointer.y * 0.12 + Math.sin(t * 0.6) * 0.02,
      current.ry + intro.ry + pointer.x * 0.28 + Math.sin(t * 0.35) * 0.1,
      current.rz + Math.sin(t * 0.5) * 0.015,
    );
    cap.position.y = capY + current.cap * size.y * 0.14;
    cap.rotation.y = current.cap * 0.9;
    scene.environmentIntensity = intro.light;
    scene.environmentRotation.y = -0.6 + current.ry * 0.12;
    motes.uniforms.uTime.value = t;
    renderer.render(scene, camera);
  }

  return {
    intro,
    start() { renderer.setAnimationLoop(render); },
    stop() { renderer.setAnimationLoop(null); },
    dispose() {
      renderer.setAnimationLoop(null);
      sizeObserver.disconnect();
      removeEventListener('pointermove', onPointer);
      renderer.dispose();
    },
  };
}
