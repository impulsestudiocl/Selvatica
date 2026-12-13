// Frasco del primer acto: 48 ángulos renderizados en Cycles desde assets-src/selvatica.blend
// (script en assets-src/render/turn.py). El cuerpo y la tapa son capas separadas para poder
// levantar la tapa. El scroll da la pose; este módulo elige fotograma y lo dibuja en un canvas 2D.
const BASE = import.meta.env.BASE_URL;
const FRAMES = 48;
const KEYS = ['x', 'y', 's', 'rx', 'ry', 'rz', 'cap'];
const TAU = Math.PI * 2;
// Geometría del render (unidades de Blender): la cámara ve 3,388 de alto centrada en z = 1,5;
// el frasco cerrado mide 2,69 (z de 0 a 2,69).
const VIEW_H = 3.388;
const VIEW_CENTER = 1.5;
const BOTTLE_H = 2.69;
const CAP_LIFT = 0.14 * BOTTLE_H;

function load(url) {
  const image = new Image();
  image.decoding = 'async';
  image.src = url;
  return image.decode().then(() => image);
}

export async function createBottle(canvas, { pose, onProgress = () => {} }) {
  const ctx = canvas.getContext('2d');
  const coarse = matchMedia('(pointer: coarse)').matches;
  let done = 0;
  const all = (layer) => Promise.all(Array.from({ length: FRAMES }, (_, i) =>
    load(`${BASE}frasco/${layer}_${String(i).padStart(2, '0')}.webp`).then((image) => {
      onProgress(++done / (FRAMES * 2));
      return image;
    })));
  const [body, cap] = await Promise.all([all('body'), all('cap')]);

  // pose: lo que pide el scroll · current: lo que se dibuja, amortiguado · intro: desplazamiento de entrada
  const current = { ...pose };
  const intro = { y: -1.3, ry: -2.4, s: -0.12, light: 0 };
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  let width = 0;
  let height = 0;
  let ratio = 1;

  function resize() {
    ratio = Math.min(devicePixelRatio, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  const sizeObserver = new ResizeObserver(resize);
  sizeObserver.observe(canvas);
  resize();

  const onPointer = (event) => {
    pointer.tx = event.clientX / innerWidth * 2 - 1;
    pointer.ty = event.clientY / innerHeight * 2 - 1;
  };
  if (!coarse) addEventListener('pointermove', onPointer, { passive: true });

  // Mezcla los dos ángulos más cercanos para que el giro no salte de 7,5° en 7,5°.
  function drawTurn(frames, angle, x, y, w, h) {
    const f = ((angle / TAU) * FRAMES % FRAMES + FRAMES) % FRAMES;
    const i = Math.floor(f);
    const t = f - i;
    const alpha = ctx.globalAlpha;
    ctx.drawImage(frames[i], x, y, w, h);
    ctx.globalAlpha = alpha * t;
    ctx.drawImage(frames[(i + 1) % FRAMES], x, y, w, h);
    ctx.globalAlpha = alpha;
  }

  let last;
  let frame = 0;
  function render(time) {
    const dt = Math.min((time - (last ?? time)) / 1000, 0.1);
    last = time;
    const damp = 1 - Math.exp(-4.5 * dt);
    for (const key of KEYS) current[key] += (pose[key] - current[key]) * damp;
    pointer.x += (pointer.tx - pointer.x) * (1 - Math.exp(-3 * dt));
    pointer.y += (pointer.ty - pointer.y) * (1 - Math.exp(-3 * dt));
    const t = time / 1000;

    const bottlePx = (current.s + intro.s) * height;
    const unit = bottlePx / BOTTLE_H;
    const imageH = VIEW_H * unit;
    const imageW = imageH * 0.8;
    const cx = width / 2 + current.x * width / 2;
    const cy = height / 2 - (current.y + intro.y) * height / 2 + Math.sin(t * 0.9) * 0.035 * bottlePx;
    const angle = current.ry + intro.ry + pointer.x * 0.28 + Math.sin(t * 0.35) * 0.1;

    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.globalAlpha = Math.min(1, Math.max(0, intro.light));
    ctx.translate(cx, cy);
    ctx.rotate(-(current.rz + Math.sin(t * 0.5) * 0.015 + pointer.x * 0.02));
    // El centro del frasco (z = 1,345) queda en el pivote; la imagen está centrada en z = 1,5.
    const top = -imageH / 2 - (VIEW_CENTER - BOTTLE_H / 2) * unit;
    drawTurn(body, angle, -imageW / 2, top, imageW, imageH);
    drawTurn(cap, angle + current.cap * 0.9, -imageW / 2, top - current.cap * CAP_LIFT * unit, imageW, imageH);
    frame = requestAnimationFrame(render);
  }

  return {
    intro,
    start() { if (!frame) frame = requestAnimationFrame(render); },
    stop() { cancelAnimationFrame(frame); frame = 0; last = undefined; },
    dispose() {
      cancelAnimationFrame(frame);
      sizeObserver.disconnect();
      removeEventListener('pointermove', onPointer);
    },
  };
}
