import * as THREE from 'three';


// ---------- Partículas en GPU ----------

const pointFrag = `
  varying float vAlpha; varying vec3 vColor;
  void main(){
    float d = length(gl_PointCoord - .5);
    float a = smoothstep(.5, 0., d);
    gl_FragColor = vec4(vColor, a * a * vAlpha);
  }`;

function seeds(count) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  const s = new Float32Array(count * 4);
  for (let i = 0; i < s.length; i++) s[i] = Math.random();
  g.setAttribute('aSeed', new THREE.BufferAttribute(s, 4));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); // posiciones calculadas en el shader
  return g;
}

// Polvo y luciérnagas flotando en el aire de la selva
export function createMotes({ count, pixelRatio }) {
  const uniforms = { uTime: { value: 0 }, uPR: { value: pixelRatio } };
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      uniform float uTime, uPR; attribute vec4 aSeed; varying float vAlpha; varying vec3 vColor;
      void main(){
        vec3 p = vec3((aSeed.x - .5) * 22., aSeed.y * 7. - .3, (aSeed.z - .5) * 22.);
        p += vec3(sin(uTime * .2 + aSeed.w * 30.), sin(uTime * .3 + aSeed.x * 20.) * .6, cos(uTime * .25 + aSeed.y * 25.)) * .6;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        bool fly = aSeed.w > .93;
        gl_PointSize = (fly ? 70. : 22.) * (.4 + aSeed.y) * uPR / -mv.z;
        vAlpha = fly ? (.5 + .5 * sin(uTime * 2. + aSeed.x * 40.)) * .9 : .22;
        vColor = fly ? vec3(.95, 1., .55) : vec3(.8, .9, .75);
      }`,
    fragmentShader: pointFrag,
  });
  const points = new THREE.Points(seeds(count), mat);
  points.frustumCulled = false;
  return { points, uniforms };
}
