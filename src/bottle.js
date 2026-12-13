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
  const gold = new THREE.MeshPhysicalMaterial({ color: '#e6c07a', metalness: 1, roughness: 0.2, clearcoat: 0.4, clearcoatRoughness: 0.1 });
  const brushed = new THREE.MeshPhysicalMaterial({ color: '#c9a35e', metalness: 1, roughness: 0.38 });
  // Vidrio casi incoloro: refracta el líquido y el tubo, con algo de dispersión en los cantos.
  const glass = new THREE.MeshPhysicalMaterial({
    color: '#ffffff', metalness: 0, roughness: 0, transmission: 1, thickness: 0.35, ior: 1.52, dispersion: 0.3,
    attenuationColor: new THREE.Color('#dcebd3'), attenuationDistance: 3, specularIntensity: 1,
  });
  // Líquido: opaco para que el vidrio lo refracte, pero su color sale del entorno visto *a través* de él
  // (refracción n = 1,33) con absorción de Beer-Lambert: oliva claro de frente, verde profundo en los bordes.
  const liquid = new THREE.MeshPhysicalMaterial({ color: '#020402', roughness: 0.05, metalness: 0, ior: 1.33, specularIntensity: 0.7, depthWrite: false });
  liquid.onBeforeCompile = (shader) => {
    shader.uniforms.uAbsorb = { value: new THREE.Vector3(4.4, 1.7, 6) };
    shader.uniforms.uScatter = { value: new THREE.Color('#3a5a0c') };
    shader.uniforms.uGain = { value: 0.45 };
    shader.fragmentShader = 'uniform vec3 uAbsorb;\nuniform vec3 uScatter;\nuniform float uGain;\n' + shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      #ifdef ENVMAP_TYPE_PMREM
        vec3 eye = normalize( vViewPosition );
        float facing = clamp( dot( normal, eye ), 0.0, 1.0 );
        vec3 through = transformDirectionByInverseViewMatrix( refract( - eye, normal, 1.0 / 1.33 ), viewMatrix );
        vec3 behind = textureLod( envMap, envMapRotation * through, roughnessToMip( 0.16 ) ).rgb;
        behind = behind / ( 1.0 + behind ) * envMapIntensity; // los softboxes del HDR no queman el color
        float path = mix( 1.5, 0.5, facing );
        totalEmissiveRadiance += behind * exp( - uAbsorb * path ) * uGain + uScatter * envMapIntensity * facing * facing * 0.12;
      #endif`);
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
  hdr.dispose();
  pmrem.dispose();

  const model = gltf.scene;
  const mats = materials();
  model.traverse((node) => { if (node.isMesh) node.material = mats[node.name] ?? mats.glass; });
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  model.position.sub(box.getCenter(new THREE.Vector3()));
  model.getObjectByName('label').position.z += 0.012; // sobre la cara del vidrio, no dentro
  // Tubo del atomizador: del atomizador al fondo. Se dibuja después del líquido (que no escribe profundidad)
  // para verse a través de él, y antes del vidrio, que lo refracta.
  const tube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.016, 1.88, 12, 1, true),
    new THREE.MeshPhysicalMaterial({ color: '#8fa585', roughness: 0.5, metalness: 0, side: THREE.DoubleSide }),
  );
  tube.position.set(0, 1.06, 0); // coordenadas del BottleRig: vidrio de 0 a 1,74, atomizador en 2,03
  tube.renderOrder = 1;
  model.add(tube);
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
    scene.environmentRotation.y = 0.15 + current.ry * 0.12; // softboxes en los cantos, no en la cara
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
