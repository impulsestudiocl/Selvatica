import './story.js';
import { initAmbience } from './ambience.js';
import { initViewer } from './viewer.js';

initAmbience(document.querySelector('.top__sound'));
initViewer();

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
