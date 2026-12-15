// Celular: "Selvática de cerca" como secuencia vertical renderizada en Cycles (assets-src/selvatica_movil.blend,
// cámara MobileCam). 150 cuadros con alfa en public/frasco-movil/; el scroll elige el cuadro.
const COUNT = 150;

export function createSequence(canvas) {
  const ctx = canvas.getContext('2d');
  let current = 0;
  let queued = false;
  const frames = Array.from({ length: COUNT }, (_, i) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => { if (Math.abs(i - current) < 3) redraw(); };
    img.src = `${import.meta.env.BASE_URL}frasco-movil/m_${String(i * 2).padStart(4, '0')}.webp`;
    return img;
  });

  function draw() {
    queued = false;
    const ratio = Math.min(devicePixelRatio, 2);
    const w = Math.round(canvas.clientWidth * ratio);
    const h = Math.round(canvas.clientHeight * ratio);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    // Si el cuadro aún no llega, el más cercano ya cargado.
    let img = null;
    for (let d = 0; d < COUNT && !img; d++) {
      for (const i of [current - d, current + d]) if (frames[i]?.complete && frames[i].naturalWidth) { img = frames[i]; break; }
    }
    ctx.clearRect(0, 0, w, h);
    if (!img) return;
    // cover: el cuadro llena el alto; en pantallas más angostas que 9:16 se recortan los costados.
    const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
  }
  // Un rAF: el ResizeObserver del frasco de sprites también limpia este canvas al cambiar de tamaño.
  function redraw() {
    if (!queued) { queued = true; requestAnimationFrame(draw); }
  }
  const observer = new ResizeObserver(redraw);
  observer.observe(canvas);

  return {
    set(progress) {
      const i = Math.round(Math.min(Math.max(progress, 0), 1) * (COUNT - 1));
      if (i !== current) { current = i; redraw(); }
    },
    dispose() {
      observer.disconnect();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    },
  };
}
