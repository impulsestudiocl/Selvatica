// Visor 360°: el mismo frasco de Cycles (48 ángulos de public/frasco/) girado a mano.
// Arrastre con inercia, flechas del teclado (role="slider") y un botón para quitar la tapa.
const TAU = Math.PI * 2;

export function initViewer() {
  const stage = document.querySelector('.viewer__stage');
  if (!stage) return;
  const canvas = stage.querySelector('canvas');
  const capButton = document.querySelector('.viewer__cap');
  const pose = { x: 0, y: 0, s: 0.78, rx: 0, ry: 0, rz: 0, cap: 0, spray: 0, dir: 1 };
  let bottle = null;
  let visible = false;
  let dragging = false;
  let lastX = 0;
  let velocity = 0;
  let raf = 0;

  const announce = () => {
    const deg = Math.round((((pose.ry % TAU) + TAU) % TAU) / TAU * 360) % 360;
    stage.setAttribute('aria-valuenow', String(deg));
    stage.setAttribute('aria-valuetext', `${deg} grados`);
  };
  // Al soltar, el frasco sigue girando y frena solo.
  const coast = () => {
    if (dragging || Math.abs(velocity) < 0.0005) { raf = 0; announce(); return; }
    pose.ry += velocity;
    velocity *= 0.94;
    raf = requestAnimationFrame(coast);
  };

  stage.addEventListener('pointerdown', (event) => {
    dragging = true;
    lastX = event.clientX;
    velocity = 0;
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    const delta = (event.clientX - lastX) / stage.clientWidth * TAU;
    lastX = event.clientX;
    pose.ry += delta;
    velocity = delta;
  });
  const release = () => {
    if (!dragging) return;
    dragging = false;
    if (!raf) raf = requestAnimationFrame(coast);
  };
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);
  stage.addEventListener('keydown', (event) => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    pose.ry += step * TAU / 24; // 15° por tecla
    announce();
  });
  capButton?.addEventListener('click', () => {
    const open = capButton.getAttribute('aria-pressed') !== 'true';
    capButton.setAttribute('aria-pressed', String(open));
    capButton.textContent = open ? 'Poner la tapa' : 'Quitar la tapa';
    pose.cap = open ? 1.1 : 0;
  });

  // Carga los ángulos y anima solo cuando el visor está cerca de la pantalla.
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !bottle) {
      bottle = 'loading';
      import('./bottle.js')
        .then(({ createBottle }) => createBottle(canvas, { pose, entrance: false }))
        .then((created) => { bottle = created; if (visible) created.start(); })
        .catch(() => { stage.closest('.viewer').hidden = true; });
      return;
    }
    if (bottle?.start) (visible ? bottle.start() : bottle.stop());
  }, { rootMargin: '200px' }).observe(stage);
}
