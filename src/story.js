// Coreografía del scroll: scroll suave, cargador, frasco 3D del primer acto, textos, imágenes y carruseles.
// El <head> marca <html> con .motion y .three (frasco animado) cuando no hay movimiento reducido.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollSmoother } from 'gsap/ScrollSmoother';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, ScrollSmoother, SplitText);
ScrollTrigger.config({ ignoreMobileResize: true });
// En celulares el scroll nativo + pins + barra de direcciones hacía saltar la página hacia arriba.
// normalizeScroll toma el arrastre táctil en el hilo principal y evita esos saltos.
if (ScrollTrigger.isTouch === 1) ScrollTrigger.normalizeScroll(true);

const root = document.documentElement;
const motion = root.classList.contains('motion');
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => gsap.utils.toArray(selector);
const TAU = Math.PI * 2;

// ScrollSmoother va antes que cualquier ScrollTrigger. data-speed en la campaña da el parallax.
// En pantallas táctiles queda el scroll nativo (smoothTouch por defecto).
const smoother = motion
  // speed 2/3: cada giro de rueda avanza un tercio menos, así toda la página dura un 50 % más de scroll.
  ? ScrollSmoother.create({ wrapper: '#smooth-wrapper', content: '#smooth-content', smooth: 1.6, speed: 2 / 3, effects: true })
  : null;
const goTo = (target, smooth = true) => (smoother ? smoother.scrollTo(target, smooth, 'top top') : target.scrollIntoView());

// Poses del frasco: x e y en fracciones de media pantalla, s = alto del frasco / alto de pantalla.
const POSES = {
  landscape: {
    hero: { x: 0, y: 0.14, s: 0.54, rx: 0, ry: 0, rz: 0, cap: 0 },
    manifesto: { x: 0.78, y: 0, s: 0.42, rx: 0.08, ry: -0.75, rz: -0.1, cap: 0 },
    salida: { x: 0.47, y: -0.03, s: 0.7, rx: 0, ry: TAU - 0.35, rz: 0.04, cap: 0 },
    corazon: { x: 0.47, y: -0.03, s: 0.7, rx: 0.1, ry: TAU + 1.3, rz: -0.06, cap: 0 },
    fondo: { x: 0.47, y: -0.08, s: 0.64, rx: -0.04, ry: 2 * TAU - 0.25, rz: 0.03, cap: 1 },
    salir: { x: 0.47, y: 1.5, s: 0.5, rx: -0.25, ry: 2 * TAU + 0.9, rz: 0.2, cap: 1.5 },
  },
  portrait: {
    hero: { x: 0, y: 0.02, s: 0.4, rx: 0, ry: 0, rz: 0, cap: 0 },
    manifesto: { x: 0.5, y: -0.66, s: 0.26, rx: 0.08, ry: -0.75, rz: -0.12, cap: 0 },
    salida: { x: 0.42, y: 0.36, s: 0.34, rx: 0, ry: TAU - 0.35, rz: 0.04, cap: 0 },
    corazon: { x: 0.42, y: 0.36, s: 0.34, rx: 0.1, ry: TAU + 1.3, rz: -0.06, cap: 0 },
    fondo: { x: 0.42, y: 0.32, s: 0.31, rx: -0.04, ry: 2 * TAU - 0.25, rz: 0.03, cap: 1 },
    salir: { x: 0.42, y: 1.5, s: 0.3, rx: -0.25, ry: 2 * TAU + 0.9, rz: 0.2, cap: 1.5 },
  },
};
// Luz de estudio detrás del frasco: cambios de tono sobrios entre notas.
const GLOW = { hero: '#17291f', manifesto: '#122119', salida: '#1d3320', corazon: '#251f27', fondo: '#2c2416', salir: '#2c2416' };
function themes(portrait) {
  const place = portrait
    ? { hero: [50, 56], manifesto: [76, 80], salida: [71, 32], corazon: [71, 32], fondo: [71, 32], salir: [71, 10] }
    : { hero: [50, 50], manifesto: [87, 52], salida: [73, 52], corazon: [73, 52], fondo: [73, 52], salir: [73, 20] };
  return Object.fromEntries(Object.entries(place).map(([name, [x, y]]) => [name, { '--glow': GLOW[name], '--gx': `${x}%`, '--gy': `${y}%` }]));
}

const pose = { ...POSES.landscape.hero };
const backdrop = $('.backdrop');
let bottle = null;
let actActive = true;
const load = { real: root.classList.contains('three') ? 0 : 1, shown: 0 };

const syncBottle = () => bottle && (actActive ? bottle.start() : bottle.stop());
function dropThree(error) {
  if (error) console.warn('Frasco animado no disponible, se muestran fotografías.', error);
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
      syncBottle();
    })
    .catch(dropThree)
  : Promise.resolve();

// Segundo frasco ("Selvática de cerca"): mismos ángulos de Cycles, pose propia. Se crea después del primero
// (las imágenes ya están en caché) y el scroll lo trae, lo gira, le quita la tapa y lo hace rociar.
const sprayPose = { x: 0, y: -1.5, s: 0.6, rx: 0, ry: 0, rz: 0, cap: 0, spray: 0, dir: 1 };
let sprayBottle = null;
let sprayActive = false;
const syncSpray = () => sprayBottle && (sprayActive ? sprayBottle.start() : sprayBottle.stop());
bottleReady
  .then(() => root.classList.contains('three') && import('./bottle.js'))
  .then((module) => module && module.createBottle($('#bottle-spray'), { pose: sprayPose, entrance: false }))
  .then((created) => {
    sprayBottle = created || null;
    syncSpray();
  })
  .catch((error) => console.warn('Segundo frasco no disponible.', error));

// Los enlaces internos pasan por el smoother: el contenido está desplazado con transform.
document.addEventListener('click', (event) => {
  const link = event.target.closest('a[href^="#"]');
  const target = link && link.hash.length > 1 && document.querySelector(link.hash);
  if (!smoother || !target) return;
  event.preventDefault();
  goTo(target);
  history.replaceState(null, '', link.hash);
});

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
      const target = location.hash.length > 1 && document.querySelector(location.hash);
      if (target) goTo(target, false);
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

// ---------- Siempre: cabecera ----------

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
  gsap.fromTo(split.words, { opacity: 0.16 }, {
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
    gsap.from(element, { y: 36, autoAlpha: 0, duration: 1.3, ease: 'expo.out', scrollTrigger: { trigger: element, start: 'top 90%', once: true } });
  });
}

function hero(title) {
  gsap.timeline({ scrollTrigger: { trigger: '#origen', start: 'top top', end: 'bottom top', scrub: true, invalidateOnRefresh: true } })
    .to(title.chars, {
      x: (index, element, all) => (index - (all.length - 1) / 2) * innerWidth * 0.03,
      ease: 'power1.in',
    }, 0)
    .to('.hero__title', { yPercent: -18, autoAlpha: 0, ease: 'power1.in' }, 0)
    .to('.hero__bottom', { y: -70, autoAlpha: 0, ease: 'none' }, 0);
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
  // Atmósferas de la pirámide (en el fondo fijo, detrás del frasco): una por nota. Cada una nace del
  // frasco, crece y se funde; la anterior se expande y se apaga.
  const moods = $$('.mood');
  const NOTES = ['salida', 'corazon', 'fondo'];
  moods.forEach((mood, i) => gsap.set(mood, { autoAlpha: 0, scale: 0.3, transformOrigin: `${T[NOTES[i]]['--gx']} ${T[NOTES[i]]['--gy']}` }));
  between(gsap.timeline({ scrollTrigger: { trigger: '#fragancia', start: 'top bottom', end: 'top top', scrub: true } }), 'manifesto', 'salida')
    .fromTo(moods[0], { autoAlpha: 0, scale: 0.3 }, { autoAlpha: 1, scale: 1, duration: 1, ease: 'power2.out', immediateRender: false }, 0);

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
      .to(out.querySelector('.note__name span'), { yPercent: -115, filter: 'blur(10px)', duration: 0.5 }, at)
      .fromTo(moods[index + 1], { autoAlpha: 0, scale: 0.3 }, { autoAlpha: 1, scale: 1, duration: 1, ease: 'power2.out', immediateRender: false }, at)
      .to(moods[index], { autoAlpha: 0, scale: 1.35, duration: 0.8 }, at + 0.3)
      .to(parts(out), { autoAlpha: 0, y: -24, stagger: 0.05, duration: 0.4 }, at)
      .set(out, { autoAlpha: 0 }, at + 0.55)
      .set(next, { autoAlpha: 1 }, at + 0.45)
      .fromTo(next.querySelector('.note__name span'), { yPercent: 115, filter: 'blur(10px)' }, { yPercent: 0, filter: 'blur(0px)', duration: 0.6, immediateRender: false }, at + 0.45)
      .fromTo(parts(next), { autoAlpha: 0, y: 28 }, { autoAlpha: 1, y: 0, stagger: 0.06, duration: 0.45, immediateRender: false }, at + 0.55)
      .to(labels[index], { opacity: 0.72, duration: 0.3 }, at + 0.4)
      .to(labels[index + 1], { opacity: 1, duration: 0.3 }, at + 0.4);
    between(pyramid, from, to, at, 1);
  });
  gsap.from('.pyramid__steps, .pyramid__rail', { y: 50, autoAlpha: 0, duration: 1.4, ease: 'expo.out', stagger: 0.1, scrollTrigger: { trigger: '#fragancia', start: 'top 65%', once: true } });

  // Salida: el frasco sube y se pierde mientras la campaña lo tapa.
  between(gsap.timeline({ scrollTrigger: { trigger: '#campana', start: 'top bottom', end: 'top top', scrub: true } }), 'fondo', 'salir')
    .to(moods[2], { autoAlpha: 0, duration: 1, ease: 'none' }, 0);
}

// Poses del segundo frasco por capítulo; dir = lado hacia donde sale el aerosol.
const SPRAY_POSES = {
  landscape: {
    enter: { x: -0.55, y: -1.5, s: 0.62, rx: 0, ry: -1.4, rz: 0.18, cap: 0, spray: 0, dir: 1 },
    cristal: { x: -0.5, y: 0, s: 0.68, rx: 0, ry: TAU, rz: 0, cap: 0, spray: 0, dir: 1 },
    apertura: { x: -0.45, y: -0.02, s: 0.72, rx: 0, ry: TAU + 0.45, rz: -0.06, cap: 2.2, spray: 0, dir: 1 },
    esencia: { x: -0.55, y: -0.05, s: 0.7, rx: 0, ry: TAU + 0.15, rz: 0.08, cap: 6, spray: 1, dir: 1 },
    salir: { x: -0.55, y: 1.6, s: 0.6, rx: 0, ry: TAU + 0.9, rz: 0.25, cap: 6, spray: 0, dir: 1 },
  },
  portrait: {
    enter: { x: 0, y: -1.5, s: 0.36, rx: 0, ry: -1.2, rz: 0.15, cap: 0, spray: 0, dir: 1 },
    cristal: { x: 0, y: 0.26, s: 0.36, rx: 0, ry: TAU, rz: 0, cap: 0, spray: 0, dir: 1 },
    apertura: { x: 0, y: 0.2, s: 0.36, rx: 0, ry: TAU + 0.4, rz: -0.05, cap: 2.2, spray: 0, dir: 1 },
    esencia: { x: -0.4, y: 0.24, s: 0.36, rx: 0, ry: TAU + 0.15, rz: 0.06, cap: 6, spray: 1, dir: 1 },
    salir: { x: -0.4, y: 1.6, s: 0.32, rx: 0, ry: TAU + 0.8, rz: 0.2, cap: 6, spray: 0, dir: 1 },
  },
};

function sprayScenes(portrait) {
  const P = portrait ? SPRAY_POSES.portrait : SPRAY_POSES.landscape;
  const body = '#objeto .experience__body';
  Object.assign(sprayPose, P.enter);
  const move = (trigger, from, to, start, end) => gsap.fromTo(sprayPose, { ...P[from] }, {
    ...P[to], ease: 'power1.inOut', immediateRender: false,
    scrollTrigger: { trigger, start, end, scrub: true },
  });
  // El canvas se fija mientras pasan los capítulos; antes y después se desplaza con la página.
  ScrollTrigger.create({ trigger: body, start: 'top top', end: 'bottom bottom', pin: '#bottle-spray', pinSpacing: false });
  if (portrait) {
    // Celular: en vez del frasco de sprites, la secuencia vertical de Cycles. Se carga al acercarse a la sección.
    let sequence = null;
    let progress = 0;
    ScrollTrigger.create({
      trigger: body, start: 'top bottom+=150%', once: true,
      onEnter: () => import('./sequence.js').then(({ createSequence }) => {
        if (sequence !== null) return;
        sequence = createSequence($('#bottle-spray'));
        sequence.set(progress);
      }),
    });
    ScrollTrigger.create({ trigger: body, start: 'top top', end: 'bottom bottom', onUpdate(self) { progress = self.progress; sequence?.set(progress); } });
    return () => { sequence?.dispose(); sequence = false; };
  }
  ScrollTrigger.create({ trigger: body, start: 'top bottom', end: 'bottom top', onToggle(self) { sprayActive = self.isActive; syncSpray(); } });
  move('#anatomia', 'enter', 'cristal', 'top bottom', 'center center');
  move('#apertura', 'cristal', 'apertura', 'top bottom', 'center center');
  move('#esencia', 'apertura', 'esencia', 'top bottom', 'top top');
  move('#esencia', 'esencia', 'salir', 'bottom bottom', 'bottom top');
  return () => { sprayActive = false; syncSpray(); };
}

// Capítulos de "Selvática de cerca": el texto queda fijo junto al render (sticky en CSS). Entra por partes
// —número, línea dorada, título letra a letra, párrafo por líneas— y se desvanece al terminar el capítulo.
function chapters(portrait) {
  $$('#objeto .experience__step').forEach((step) => {
    const copy = step.querySelector('.chapter-copy');
    const title = copy.querySelector('h3');
    const text = copy.querySelector('p:last-child');
    const chars = SplitText.create(title, { type: 'chars' }).chars;
    const lines = SplitText.create(text, { type: 'lines', mask: 'lines' }).lines;
    gsap.timeline({ scrollTrigger: { trigger: copy, start: 'top 88%', toggleActions: 'play none none reverse' } })
      .from(copy.querySelector('.chapter-copy__num'), { autoAlpha: 0, y: 14, duration: 0.8, ease: 'expo.out' })
      .from(copy.querySelector('.chapter-copy__rule'), { scaleX: 0, duration: 1.3, ease: 'expo.inOut' }, 0.1)
      .from(chars, { autoAlpha: 0, yPercent: 70, rotateX: -70, duration: 1.1, stagger: 0.035, ease: 'expo.out' }, 0.25)
      .from(lines, { yPercent: 115, duration: 1.2, stagger: 0.09, ease: 'expo.out' }, 0.5);
    gsap.to(copy, {
      autoAlpha: 0, y: portrait ? -24 : -48, ease: 'none',
      scrollTrigger: { trigger: step, start: portrait ? 'bottom 97%' : 'bottom 82%', end: portrait ? 'bottom 78%' : 'bottom 58%', scrub: true },
    });
  });
}

function campaign() {
  $$('.shot').forEach((shot) => {
    gsap.timeline({ scrollTrigger: { trigger: shot, start: 'top 88%', once: true } })
      .from(shot, { clipPath: 'inset(100% 0% 0% 0%)', duration: 1.5, ease: 'expo.inOut' })
      .from(shot.querySelector('img'), { scale: 1.35, duration: 2, ease: 'expo.out' }, 0.25);
  });
}

function sillage() {
  const counters = $$('[data-count]');
  counters.forEach((counter) => {
    const value = counter.closest('dd');
    if (!value.hasAttribute('aria-label')) value.setAttribute('aria-label', value.textContent.replace(/\s+/g, ' '));
  });
  // La foto nace de un punto en el centro y crece hasta llenar la pantalla; el tramo dura 3,2 pantallas de scroll.
  const timeline = gsap.timeline({ scrollTrigger: { trigger: '#estela', start: 'top top', end: '+=320%', pin: true, scrub: true, anticipatePin: 1 } })
    .fromTo('.sillage__media', { clipPath: 'inset(47% 48.5% 47% 48.5%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1, ease: 'power2.in' })
    .fromTo('.sillage__media img', { scale: 2.2 }, { scale: 1, duration: 1, ease: 'power2.inOut' }, 0)
    .from('.sillage h2, .sillage__inner > p, .stats > div', { autoAlpha: 0, y: 50, stagger: 0.08, duration: 0.5, ease: 'power3.out' }, 0.62);
  counters.forEach((counter) => {
    counter.dataset.count ||= counter.textContent;
    const end = Number(counter.dataset.count);
    const state = { value: 0 };
    counter.textContent = '0';
    timeline.to(state, { value: end, duration: 0.45, ease: 'power1.out', onUpdate: () => { counter.textContent = Math.round(state.value); } }, 0.75);
  });
}

function formats() {
  // Como en la referencia: la fila entra desde fuera por la derecha, cruza la pantalla y sale por la izquierda
  // mientras el fondo queda fijo. Cada tarjeta se aclara al pasar por el centro.
  const grid = $('.formats__grid');
  const cards = $$('.format');
  const width = () => grid.scrollWidth;
  const focus = () => cards.forEach((card) => {
    const box = card.getBoundingClientRect();
    const d = Math.min(1, Math.abs(box.left + box.width / 2 - innerWidth / 2) / (innerWidth / 2 + box.width / 2));
    // Oscurecer (no transparentar): así el fondo no se mezcla con la foto, sobre todo en celular
    card.style.filter = `brightness(${(1 - d * 0.55).toFixed(3)})`;
  });
  gsap.fromTo(grid, { x: () => innerWidth }, {
    x: () => -width(), ease: 'none', onUpdate: focus,
    scrollTrigger: { trigger: '#formatos', start: 'top top', end: () => `+=${(innerWidth + width()) * 1.6}`, pin: true, scrub: true, anticipatePin: 1, invalidateOnRefresh: true, onRefresh: focus },
  });
}

function purchase() {
  gsap.timeline({ scrollTrigger: { trigger: '#comprar', start: 'top 75%', once: true } })
    .from('.purchase__image', { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.5, ease: 'expo.inOut' })
    .from('#buy-image', { scale: 1.3, duration: 2, ease: 'expo.out' }, 0.2);
}

// Fuera de matchMedia: el ticker y las divisiones no deben duplicarse al cambiar de tamaño.
function footer() {
  const giant = SplitText.create('.foot__giant', { type: 'chars', tag: 'span' });
  gsap.from(giant.chars, { yPercent: 100, duration: 1.4, stagger: 0.05, ease: 'expo.out', scrollTrigger: { trigger: '.foot', start: 'top 75%', once: true, refreshPriority: -1 } });

  const marquee = gsap.to('.marquee__track', { xPercent: -50, duration: 55, ease: 'none', repeat: -1 });
  let boost = 0;
  let speed = 1;
  ScrollTrigger.create({ start: 0, end: 'max', refreshPriority: -1, onUpdate: (self) => { boost = Math.min(Math.abs(self.getVelocity()) / 300, 5); } });
  gsap.ticker.add(() => {
    speed += (1 + boost - speed) * 0.08;
    boost *= 0.92;
    marquee.timeScale(speed);
  });
}

function chrome() {
  gsap.to('.progress span', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: true, refreshPriority: -1 } });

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
  // El canvas vive dentro del contenido suavizado (para quedar entre el título y los textos) y se fija con un pin.
  ScrollTrigger.create({ trigger: '.act--bottle', start: 'top top', endTrigger: '#campana', end: 'top top', pin: '#bottle', pinSpacing: false, refreshPriority: -1 });
}

function intro(title) {
  const timeline = gsap.timeline({ defaults: { ease: 'expo.out' } })
    .from(title.chars, { autoAlpha: 0, yPercent: 40, filter: 'blur(16px)', duration: 2, stagger: { each: 0.07, from: 'center' } }, 0.25)
    .from('.hero__bottom > *', { y: 30, autoAlpha: 0, duration: 1.4, stagger: 0.09 }, 0.9)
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
    const disposeSpray = root.classList.contains('three') ? sprayScenes(conditions.portrait) : null;
    chapters(conditions.portrait);
    reveals($('#objeto'));
    reveals($('#giro'));
    formats();
    reveals($('#formatos'));
    purchase();
    reveals($('#comprar'));
    return () => disposeSpray?.();
  });
  footer();
  chrome();

  const shown = Promise.all([waitForLoader(), Promise.race([bottleReady, new Promise((resolve) => setTimeout(resolve, 9000))])]).then(() => {
    leaveLoader();
    gsap.delayedCall(0.6, () => opening.play());
  });
  Promise.all([shown, bottleReady]).then(() => gsap.delayedCall(0.35, introBottle));
});
