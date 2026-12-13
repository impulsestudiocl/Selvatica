const root = document.documentElement;
const immersive = root.classList.contains('is-immersive');

// Alternar versión estática / inmersiva (se recuerda entre visitas)
const toggle = document.getElementById('mode-toggle');
toggle.textContent = immersive ? 'Versión estática' : 'Versión inmersiva';
toggle.setAttribute('aria-pressed', String(!immersive));
toggle.addEventListener('click', () => {
  try { localStorage.setItem('selvatica-mode', immersive ? 'static' : 'immersive'); } catch {}
  location.reload();
});

// shortcut: compra simulada, conectar a la pasarela/carrito real (Shopify, Flow, Webpay) antes de publicar.
const form = document.getElementById('buy-form');
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const size = new FormData(form).get('size');
  document.getElementById('buy-status').textContent = `Selvática ${size} ml añadido a tu carrito.`;
});

// Three.js, GSAP y Lenis solo se descargan en modo inmersivo
if (immersive) {
  import('./immersive.js').then((m) => m.start()).catch((err) => {
    console.error(err);
    root.classList.replace('is-immersive', 'is-static');
  });
}
