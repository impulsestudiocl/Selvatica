// Celular: "Selvática de cerca" como secuencia vertical renderizada en Cycles (assets-src/selvatica_movil.blend,
// cámara MobileCam). 150 cuadros en public/frasco-movil/; el scroll fija un objetivo y la cabeza lectora lo
// alcanza suavemente, fundiendo el cuadro actual con el siguiente para que no se vea a saltos.
const COUNT = 150;
const EASE = 7; // por segundo: cuánto tarda la cabeza en alcanzar al scroll

export function createSequence(canvas) {
  const ctx = canvas.getContext('2d');
  let target = 0;
  let head = 0;
  let drawn = -1;
  let raf = 0;
  let last = 0;
  const frames = Array.from({ length: COUNT }, (_, i) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      img.decode?.().catch(() => {});
      if (Math.abs(i - head) < 3) { drawn = -1; wake(); }
    };
    img.src = `${import.meta.env.BASE_URL}frasco-movil/m_${String(i * 2).padStart(4, '0')}.webp`;
    return img;
  });
  const ready = (i) => frames[i]?.complete && frames[i].naturalWidth > 0;
  // Si el cuadro aún no llega, el más cercano ya cargado.
  function nearest(i) {
    for (let d = 0; d < COUNT; d++) {
      if (ready(i - d)) return frames[i - d];
      if (ready(i + d)) return frames[i + d];
    }
    return null;
  }

  function paint(img, alpha, w, h) {
    // cover: el cuadro llena el alto; en pantallas más angostas que 9:16 se recortan los costados.
    const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
  }

  function draw() {
    const ratio = Math.min(devicePixelRatio, 2);
    const w = Math.round(canvas.clientWidth * ratio);
    const h = Math.round(canvas.clientHeight * ratio);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; drawn = -1; }
    const base = Math.floor(head);
    const mix = head - base;
    const key = Math.round(head * 24); // 24 pasos de fundido por cuadro bastan
    if (key === drawn) return;
    drawn = key;
    const a = nearest(base);
    if (!a) { ctx.clearRect(0, 0, w, h); return; }
    paint(a, 1, w, h);
    const b = mix > 0.02 && ready(base + 1) ? frames[base + 1] : null;
    if (b) paint(b, mix, w, h);
    ctx.globalAlpha = 1;
  }

  function tick(now) {
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    head += (target - head) * (1 - Math.exp(-EASE * dt));
    if (Math.abs(target - head) < 0.01) head = target;
    draw();
    raf = head === target ? 0 : requestAnimationFrame(tick);
  }
  function wake() {
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
  }
  // El ResizeObserver del frasco de sprites también limpia este canvas al cambiar de tamaño.
  const observer = new ResizeObserver(() => { drawn = -1; wake(); });
  observer.observe(canvas);

  return {
    set(progress) {
      target = Math.min(Math.max(progress, 0), 1) * (COUNT - 1);
      wake();
    },
    dispose() {
      cancelAnimationFrame(raf);
      observer.disconnect();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    },
  };
}
