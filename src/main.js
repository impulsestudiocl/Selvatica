import './story.js';

const menu = document.getElementById('site-menu');
const menuToggle = document.getElementById('menu-toggle');
const mobile = matchMedia('(max-width: 760px)');

function setMenu(open) {
  menu.classList.toggle('is-open', open);
  menuToggle.setAttribute('aria-expanded', String(open));
}

function updateMenu() {
  menuToggle.hidden = !mobile.matches;
  setMenu(false);
}

document.documentElement.classList.add('has-menu');
menuToggle.addEventListener('click', () => setMenu(menuToggle.getAttribute('aria-expanded') === 'false'));
menu.addEventListener('click', (event) => {
  const link = event.target.closest('a');
  if (!link || !mobile.matches) return;

  setMenu(false);
  const section = document.querySelector(link.hash);
  section.setAttribute('tabindex', '-1');
  section.focus({ preventScroll: true });
});
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || menuToggle.getAttribute('aria-expanded') !== 'true') return;
  setMenu(false);
  menuToggle.focus();
});
mobile.addEventListener('change', updateMenu);
updateMenu();

const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const form = document.getElementById('buy-form');
const buyImage = document.getElementById('buy-image');
const buyStatus = document.getElementById('buy-status');

function updateFormat() {
  const size = form.elements.size.value;
  const image = document.querySelector(`[data-format-image="${size}"]`);
  const changed = buyImage.src !== image.src;
  buyImage.src = image.src;
  buyImage.alt = image.alt;
  if (changed && !motionPreference.matches) {
    buyImage.animate([{ opacity: 0, transform: 'scale(1.06)' }, { opacity: 1, transform: 'none' }], { duration: 700, easing: 'cubic-bezier(.2, .7, .1, 1)' });
  }
  buyStatus.textContent = 'Carrito de demostración';
}

form.addEventListener('change', updateFormat);
document.querySelectorAll('[data-select-size]').forEach((link) => {
  link.addEventListener('click', () => {
    form.elements.size.value = link.dataset.selectSize;
    updateFormat();
  });
});
form.addEventListener('submit', (event) => {
  event.preventDefault();
  buyStatus.textContent = `Selvática ${form.elements.size.value} ml añadido al carrito de demostración.`;
});
updateFormat();

const toggle = document.getElementById('mode-toggle');
const motionStatus = document.getElementById('motion-status');
const experience = document.getElementById('objeto');
const modeKey = 'selvatica-mode';
let enabled = true;
let nearExperience = false;
let supported = Boolean(window.WebGL2RenderingContext);
let run;

try { enabled = localStorage.getItem(modeKey) !== 'static'; } catch {}

function stopMotion() {
  run?.abort();
  run = null;
  experience.classList.remove('is-immersive');
}

function fallback(controller, error) {
  if (controller.signal.aborted) return;
  stopMotion();
  supported = false;
  toggle.hidden = true;
  toggle.setAttribute('aria-pressed', 'false');
  motionStatus.textContent = 'El recorrido se muestra en imágenes.';
  if (error) console.warn('Recorrido de Selvática en imágenes.', error);
}

function updateMotion() {
  const active = supported && enabled && !motionPreference.matches;
  toggle.hidden = !supported || motionPreference.matches;
  toggle.setAttribute('aria-pressed', String(active));
  if (!active) {
    stopMotion();
    return;
  }
  if (!nearExperience || run) return;

  const controller = new AbortController();
  run = controller;
  import('./immersive.js')
    .then(({ start }) => start(experience, controller.signal, () => fallback(controller)))
    .catch((error) => fallback(controller, error));
}

toggle.addEventListener('click', () => {
  enabled = !enabled;
  try { localStorage.setItem(modeKey, enabled ? 'immersive' : 'static'); } catch {}
  updateMotion();
});
motionPreference.addEventListener('change', updateMotion);

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    nearExperience = true;
    observer.disconnect();
    updateMotion();
  }, { rootMargin: '440px' });
  observer.observe(experience);
  // Precarga apenas termina la página: el frasco ya está listo cuando el usuario baja
  addEventListener('load', () => { nearExperience = true; observer.disconnect(); updateMotion(); }, { once: true });
} else {
  nearExperience = true;
}
updateMotion();
