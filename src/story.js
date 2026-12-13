// Coreografía del scroll: cargador, frasco 3D del primer acto, textos, imágenes y carruseles.
// El <head> marca <html> con .motion (sin movimiento reducido) y .three (hay WebGL2).
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);
ScrollTrigger.config({ ignoreMobileResize: true });

const root = document.documentElement;
const motion = root.classList.contains('motion');
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => gsap.utils.toArray(selector);
const TAU = Math.PI * 2;

// Poses del frasco: x e y en fracciones de media pantalla, s = alto del frasco / alto de pantalla.
const POSES = {
  landscape: {
    hero: { x: 0, y: -0.05, s: 0.64, rx: 0, ry: 0, rz: 0, cap: 0 },
    manifesto: { x: 0.5, y: 0, s: 0.6, rx: 0.08, ry: -0.75, rz: -0.1, cap: 0 },
    salida: { x: 0.47, y: -0.03, s: 0.7, rx: 0, ry: TAU - 0.35, rz: 0.04, cap: 0 },
    corazon: { x: 0.47, y: -0.03, s: 0.7, rx: 0.1, ry: TAU + 1.3, rz: -0.06, cap: 0 },
    fondo: { x: 0.47, y: -0.08, s: 0.64, rx: -0.04, ry: 2 * TAU - 0.25, rz: 0.03, cap: 1 },
    salir: { x: 0.47, y: 1.5, s: 0.5, rx: -0.25, ry: 2 * TAU + 0.9, rz: 0.2, cap: 1.5 },
  },
  portrait: {
    hero: { x: 0, y: -0.17, s: 0.44, rx: 0, ry: 0, rz: 0, cap: 0 },
    manifesto: { x: 0.52, y: -0.6, s: 0.3, rx: 0.08, ry: -0.75, rz: -0.12, cap: 0 },
    salida: { x: 0.42, y: 0.36, s: 0.34, rx: 0, ry: TAU - 0.35, rz: 0.04, cap: 0 },
    corazon: { x: 0.42, y: 0.36, s: 0.34, rx: 0.1, ry: TAU + 1.3, rz: -0.06, cap: 0 },
    fondo: { x: 0.42, y: 0.32, s: 0.31, rx: -0.04, ry: 2 * TAU - 0.25, rz: 0.03, cap: 1 },
    salir: { x: 0.42, y: 1.5, s: 0.3, rx: -0.25, ry: 2 * TAU + 0.9, rz: 0.2, cap: 1.5 },
  },
};
const GLOW = { hero: '#1b3424', manifesto: '#172a1f', salida: '#34541d', corazon: '#3b2139', fondo: '#4b3414', salir: '#4b3414' };
function themes(portrait) {
  const place = portrait
    ? { hero: [50, 62], manifesto: [76, 80], salida: [71, 32], corazon: [71, 32], fondo: [71, 32], salir: [71, 10] }
    : { hero: [50, 54], manifesto: [74, 52], salida: [73, 52], corazon: [73, 52], fondo: [73, 52], salir: [73, 20] };
  return Object.fromEntries(Object.entries(place).map(([name, [x, y]]) => [name, { '--glow': GLOW[name], '--gx': `${x}%`, '--gy': `${y}%` }]));
}

const pose = { ...POSES.landscape.hero };
const backdrop = $('.backdrop');
let bottle = null;
let actActive = true;
const load = { real: root.classList.contains('three') ? 0 : 1, shown: 0 };

const syncBottle = () => bottle && (actActive ? bottle.start() : bottle.stop());
function dropThree(error) {
  if (error) console.warn('Frasco 3D no disponible, se muestran fotografías.', error);
  root.classList.remove('three');
  bottle?.dispose();
  bottle = null;
  load.real = 1;
}

const bottleReady = root.classList.contains('three')
  ? import('./bottle.js')
    .then(({ createBottle }) => createBottle($('#bottle'), { pose, onProgress: (value) => { load.real = value; } }))
    .then((created) => {
      bottle = created;
      $('#bottle').addEventListener('webglcontextlost', () => dropThree(), { once: true });
      syncBottle();
    })
    .catch(dropThree)
  : Promise.resolve();

// ---------- Cargador ----------

function waitForLoader() {
  if (!motion) return Promise.resolve();
  if (!location.hash) {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    scrollTo(0, 0);
  }
  root.style.overflow = 'hidden';
  const count = $('#loader-count');
  const line = $('.loader__line span');
  let fonts = false;
  document.fonts.ready.then(() => { fonts = true; });
  const started = performance.now();
  let last = started;
  return new Promise((resolve) => {
    const tick = () => {
      const now = performance.now();
      const elapsed = (now - started) / 1000;
      const goal = Math.min(load.real, elapsed / 1.5);
      load.shown += (goal - load.shown) * (1 - Math.exp(-(now - last) / 1000 * 7));
      last = now;
      if (goal === 1 && load.shown > 0.997) load.shown = 1;
      count.textContent = Math.round(load.shown * 100);
      line.style.transform = `scaleX(${load.shown})`;
      if ((load.shown === 1 && fonts) || elapsed > 9) {
        gsap.ticker.remove(tick);
        resolve();
      }
    };
    gsap.ticker.add(tick);
  });
}

function leaveLoader() {
  return gsap.timeline({
    onComplete() {
      root.classList.remove('is-loading');
      root.style.overflow = '';
      ScrollTrigger.refresh();
      if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
    },
  })
    .to('.loader__mark span', { yPercent: -110, duration: 0.8, ease: 'power3.in' })
    .to('.loader__count, .loader__line', { autoAlpha: 0, duration: 0.4 }, 0)
    .fromTo('.loader', { clipPath: 'inset(0% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.1, ease: 'expo.inOut' }, 0.45);
}

function introBottle() {
  if (!bottle) return;
  gsap.to(bottle.intro, { y: 0, ry: 0, s: 0, duration: 2.8, ease: 'expo.out' });
  gsap.to(bottle.intro, { light: 1, duration: 2.4, ease: 'power2.inOut' });
}

// ---------- Siempre: cabecera y navegación ----------

const header = $('.top');
const menu = $('#site-menu');
// Los disparadores globales se recalculan después de los pins (refreshPriority -1).
ScrollTrigger.create({
  start: 0,
  end: 'max',
  refreshPriority: -1,
  onUpdate(self) {
    const y = self.scroll();
    header.classList.toggle('is-scrolled', y > 40);
    header.classList.toggle('is-hidden', motion && self.direction === 1 && y > innerHeight * 0.6 && !menu.classList.contains('is-open'));
  },
});

// ---------- Escenas ----------

function words(selector) {
  const split = SplitText.create(selector, { type: 'words' });
  gsap.fromTo(split.words, { opacity: 0.13 }, {
    opacity: 1, stagger: 0.1, ease: 'none',
    scrollTrigger: { trigger: selector, start: 'top 78%', end: 'bottom 48%', scrub: true },
  });
}

function reveals(scope) {
  scope.querySelectorAll('[data-split]').forEach((element) => {
    SplitText.create(element, {
      type: 'lines', mask: 'lines', autoSplit: true,
      onSplit: (self) => gsap.from(self.lines, {
        yPercent: 115, duration: 1.4, stagger: 0.09, ease: 'expo.out',
        scrollTrigger: { trigger: element, start: 'top 86%', once: true },
      }),
    });
  });
  scope.querySelectorAll('[data-reveal]').forEach((element) => {
    gsap.from(element, { y: 44, autoAlpha: 0, duration: 1.3, ease: 'expo.out', scrollTrigger: { trigger: element, start: 'top 90%', once: true } });
  });
}

function hero(title) {
  gsap.timeline({ scrollTrigger: { trigger: '#origen', start: 'top top', end: 'bottom top', scrub: 0.5, invalidateOnRefresh: true } })
    .to(title.chars, {
      x: (index, element, all) => (index - (all.length - 1) / 2) * innerWidth * 0.045,
      ease: 'power1.in',
    }, 0)
    .to('.hero__title', { yPercent: -14, autoAlpha: 0, ease: 'power1.in' }, 0)
    .to('.hero__top, .hero__bottom', { y: -90, autoAlpha: 0, ease: 'none' }, 0);
}

// Frasco y fondo: cada tramo del scroll interpola entre dos poses.
function bottleScenes(portrait) {
  const P = portrait ? POSES.portrait : POSES.landscape;
  const T = themes(portrait);
  Object.assign(pose, P.hero);
  gsap.set(backdrop, T.hero);
  const between = (timeline, from, to, at = 0, duration = 1) => timeline
    .fromTo(pose, { ...P[from] }, { ...P[to], duration, ease: 'power1.inOut', immediateRender: false }, at)
    .fromTo(backdrop, { ...T[from] }, { ...T[to], duration, ease: 'none', immediateRender: false }, at);

  between(gsap.timeline({ scrollTrigger: { trigger: '#origen', start: 'top top', endTrigger: '#manifiesto', end: 'center center', scrub: true } }), 'hero', 'manifesto');
  between(gsap.timeline({ scrollTrigger: { trigger: '#fragancia', start: 'top bottom', end: 'top top', scrub: true } }), 'manifesto', 'salida');

  // Pirámide olfativa fijada: tres notas, el frasco gira y la tapa se eleva en el fondo.
  const steps = $$('.note');
  const labels = $$('.pyramid__label');
  const parts = (step) => step.querySelectorAll('.note__index, .note__list, .note__text');
  gsap.set(steps.slice(1), { autoAlpha: 0 });
  const pyramid = gsap.timeline({
    defaults: { ease: 'power2.inOut' },
    scrollTrigger: { trigger: '#fragancia', start: 'top top', end: () => `+=${innerHeight * 2.6}`, pin: true, scrub: true, anticipatePin: 1, invalidateOnRefresh: true },
  });
  pyramid.to('.pyramid__fill', { scaleX: 1, ease: 'none', duration: 3 }, 0);
  [['salida', 'corazon'], ['corazon', 'fondo']].forEach(([from, to], index) => {
    const at = 0.45 + index * 1.25;
    const [out, next] = [steps[index], steps[index + 1]];
    pyramid
      .to(out.querySelector('.note__name span'), { yPercent: -115, duration: 0.5 }, at)
      .to(parts(out), { autoAlpha: 0, y: -24, stagger: 0.05, duration: 0.4 }, at)
      .set(out, { autoAlpha: 0 }, at + 0.55)
      .set(next, { autoAlpha: 1 }, at + 0.45)
      .fromTo(next.querySelector('.note__name span'), { yPercent: 115 }, { yPercent: 0, duration: 0.6, immediateRender: false }, at + 0.45)
      .fromTo(parts(next), { autoAlpha: 0, y: 28 }, { autoAlpha: 1, y: 0, stagger: 0.06, duration: 0.45, immediateRender: false }, at + 0.55)
      .to(labels[index], { opacity: 0.62, duration: 0.3 }, at + 0.4)
      .to(labels[index + 1], { opacity: 1, duration: 0.3 }, at + 0.4);
    between(pyramid, from, to, at, 1);
  });
  gsap.from('.pyramid__steps, .pyramid__rail', { y: 50, autoAlpha: 0, duration: 1.4, ease: 'expo.out', stagger: 0.1, scrollTrigger: { trigger: '#fragancia', start: 'top 65%', once: true } });

  // Salida: el frasco sube y se pierde mientras la campaña lo tapa.
  between(gsap.timeline({ scrollTrigger: { trigger: '#campana', start: 'top bottom', end: 'top top', scrub: true } }), 'fondo', 'salir');
}

function campaign() {
  gsap.fromTo('.campaign__ticker', { xPercent: 0 }, { xPercent: -35, ease: 'none', scrollTrigger: { trigger: '#campana', start: 'top bottom', end: 'bottom top', scrub: true } });
  $$('.shot').forEach((shot) => {
    gsap.timeline({ scrollTrigger: { trigger: shot, start: 'top 88%', once: true } })
      .from(shot, { clipPath: 'inset(100% 0% 0% 0%)', duration: 1.5, ease: 'expo.inOut' })
      .from(shot.querySelector('img'), { scale: 1.4, duration: 2, ease: 'expo.out' }, 0.25);
    gsap.to(shot, { yPercent: Number(shot.dataset.speed), ease: 'none', scrollTrigger: { trigger: shot, start: 'top bottom', end: 'bottom top', scrub: true } });
  });
}

function sillage() {
  const counters = $$('[data-count]');
  counters.forEach((counter) => {
    const value = counter.closest('dd');
    if (!value.hasAttribute('aria-label')) value.setAttribute('aria-label', value.textContent.replace(/\s+/g, ' '));
  });
  const timeline = gsap.timeline({ scrollTrigger: { trigger: '#estela', start: 'top top', end: '+=130%', pin: true, scrub: true, anticipatePin: 1 } })
    .fromTo('.sillage__media', { clipPath: 'inset(17% 26% 17% 26%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1, ease: 'power2.inOut' })
    .fromTo('.sillage__media img', { scale: 1.4 }, { scale: 1, duration: 1, ease: 'power2.inOut' }, 0)
    .from('.sillage h2, .sillage__copy p, .stats > div', { autoAlpha: 0, y: 60, stagger: 0.08, duration: 0.5, ease: 'power3.out' }, 0.62);
  counters.forEach((counter) => {
    counter.dataset.count ||= counter.textContent;
    const end = Number(counter.dataset.count);
    const state = { value: 0 };
    counter.textContent = '0';
    timeline.to(state, { value: end, duration: 0.45, ease: 'power1.out', onUpdate: () => { counter.textContent = Math.round(state.value); } }, 0.75);
  });
}

function formats() {
  const track = $('.formats__track');
  const distance = () => track.scrollWidth - innerWidth;
  const slide = gsap.to(track, {
    x: () => -distance(), ease: 'none',
    scrollTrigger: { trigger: '#formatos', start: 'top top', end: () => `+=${distance() + innerHeight * 0.6}`, pin: true, scrub: 0.8, anticipatePin: 1, invalidateOnRefresh: true },
  });
  $$('.format').forEach((card) => {
    gsap.fromTo(card.querySelector('img'), { xPercent: -7 }, {
      xPercent: 7, ease: 'none',
      scrollTrigger: { trigger: card, containerAnimation: slide, start: 'left right', end: 'right left', scrub: true },
    });
    gsap.from(card.querySelector('.format__size'), {
      yPercent: 30, autoAlpha: 0, duration: 1.2, ease: 'expo.out',
      scrollTrigger: { trigger: card, containerAnimation: slide, start: 'left 80%', once: true },
    });
  });
}

function purchase() {
  gsap.timeline({ scrollTrigger: { trigger: '#comprar', start: 'top 75%', once: true } })
    .from('.purchase__image', { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.5, ease: 'expo.inOut' })
    .from('#buy-image', { scale: 1.3, duration: 2, ease: 'expo.out' }, 0.2);
}

function footer() {
  // Fuera de matchMedia: el ticker y la división no deben duplicarse al cambiar de tamaño.
  const giant = SplitText.create('.foot__giant', { type: 'chars', tag: 'span' });
  gsap.from(giant.chars, { yPercent: 100, duration: 1.4, stagger: 0.05, ease: 'expo.out', scrollTrigger: { trigger: '.foot', start: 'top 75%', once: true, refreshPriority: -1 } });

  const marquee = gsap.to('.marquee__track', { xPercent: -50, duration: 45, ease: 'none', repeat: -1 });
  let boost = 0;
  let speed = 1;
  ScrollTrigger.create({ start: 0, end: 'max', refreshPriority: -1, onUpdate: (self) => { boost = Math.min(Math.abs(self.getVelocity()) / 250, 6); } });
  gsap.ticker.add(() => {
    speed += (1 + boost - speed) * 0.08;
    boost *= 0.92;
    marquee.timeScale(speed);
  });
}

function chrome() {
  gsap.to('.progress span', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3, refreshPriority: -1 } });

  const number = $('.chapter__num');
  const label = $('.chapter__label');
  $$('[data-chapter]').forEach((section, index) => {
    ScrollTrigger.create({
      trigger: section, start: 'top 50%', end: 'bottom 50%', refreshPriority: -1,
      onToggle(self) {
        if (!self.isActive) return;
        number.textContent = String(index + 1).padStart(2, '0');
        label.textContent = section.dataset.chapter;
        gsap.fromTo([number, label], { yPercent: 70, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.7, stagger: 0.05, ease: 'expo.out', overwrite: true });
      },
    });
  });

  $$('#site-menu a').forEach((link) => {
    ScrollTrigger.create({
      trigger: link.hash, start: 'top 50%', end: 'bottom 50%', refreshPriority: -1,
      onToggle: (self) => link.classList.toggle('is-current', self.isActive),
    });
  });

  ScrollTrigger.create({
    trigger: '.act--bottle', start: 'top bottom', endTrigger: '#campana', end: 'top top', refreshPriority: -1,
    onToggle(self) { actActive = self.isActive; syncBottle(); },
  });

  if (matchMedia('(pointer: fine)').matches) {
    $$('.magnetic').forEach((element) => {
      const x = gsap.quickTo(element, 'x', { duration: 0.6, ease: 'power3.out' });
      const y = gsap.quickTo(element, 'y', { duration: 0.6, ease: 'power3.out' });
      element.addEventListener('pointermove', (event) => {
        const box = element.getBoundingClientRect();
        x((event.clientX - box.left - box.width / 2) * 0.3);
        y((event.clientY - box.top - box.height / 2) * 0.4);
      });
      element.addEventListener('pointerleave', () => { x(0); y(0); });
    });
    addEventListener('pointermove', (event) => {
      gsap.to(backdrop, { '--mx': `${event.clientX / innerWidth * 100}%`, '--my': `${event.clientY / innerHeight * 100}%`, duration: 1.4, overwrite: 'auto' });
    }, { passive: true });
  }
}

function intro(title) {
  const timeline = gsap.timeline({ defaults: { ease: 'expo.out' } })
    .from(title.chars, { autoAlpha: 0, yPercent: 35, filter: 'blur(18px)', duration: 2, stagger: { each: 0.07, from: 'center' } }, 0.25)
    .from('.hero__top > *, .hero__bottom > *', { y: 34, autoAlpha: 0, duration: 1.4, stagger: 0.08 }, 0.9)
    .from(header, { yPercent: -100, duration: 1.4, clearProps: 'transform' }, 1);
  timeline.pause();
  return timeline;
}

// Los cortes de línea dependen de las fuentes: todo se arma cuando ya cargaron.
document.fonts.ready.then(() => {
  if (!motion) return;
  const title = SplitText.create('.hero__word', { type: 'chars', tag: 'span' });
  const opening = intro(title);

  gsap.matchMedia().add({ portrait: '(max-aspect-ratio: 1/1)', wide: '(min-width: 761px)' }, ({ conditions }) => {
    // Orden de la página: los pins deben crearse antes que los disparadores que quedan debajo.
    hero(title);
    words('[data-words]');
    reveals($('.act--bottle'));
    bottleScenes(conditions.portrait);
    campaign();
    reveals($('#campana'));
    sillage();
    reveals($('#objeto'));
    if (conditions.wide) formats();
    reveals($('#formatos'));
    purchase();
    reveals($('#comprar'));
  });
  footer();
  chrome();

  const shown = Promise.all([waitForLoader(), Promise.race([bottleReady, new Promise((resolve) => setTimeout(resolve, 9000))])]).then(() => {
    leaveLoader();
    gsap.delayedCall(0.6, () => opening.play());
  });
  Promise.all([shown, bottleReady]).then(() => gsap.delayedCall(0.35, introBottle));
});
