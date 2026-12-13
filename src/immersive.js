import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createWorld } from './world.js';

gsap.registerPlugin(ScrollTrigger);

export async function start() {
  // El usuario pudo elegir modo inmersivo teniendo reduced-motion: sin suavizado ni parallax.
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const lenis = new Lenis({ lerp: reduce ? 1 : 0.085, smoothWheel: !reduce });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);

  // Anclas: Lenis desplaza y el foco pasa a la sección (teclado y lectores de pantalla)
  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const el = document.querySelector(a.getAttribute('href'));
      if (!el) return;
      e.preventDefault();
      lenis.scrollTo(el, { immediate: reduce, duration: 1.6 });
      el.setAttribute('tabindex', '-1');
      el.focus({ preventScroll: true });
      history.replaceState(null, '', a.getAttribute('href'));
    });
  });

  const world = await createWorld(document.getElementById('world'), { reduce });
  const s = world.state;

  // Posición en el timeline (0..1) cuando el punto f de una sección cruza el centro de la pantalla
  const max = () => document.documentElement.scrollHeight - innerHeight;
  const at = (id, f = 0) => {
    const el = document.getElementById(id);
    return gsap.utils.clamp(0, 1, (el.offsetTop + el.offsetHeight * f - innerHeight / 2) / max());
  };

  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: document.body, start: 'top top', end: 'bottom bottom', scrub: reduce ? true : 1.4 },
  });
  tl.set({}, {}, 1); // fija la duración total a 1

  // Tramos del render (frames de Blender, ver choreo.js) anclados a cada sección del texto
  const keys = [
    [0, at('objeto', 0.3)], [20, at('anatomia', 0.02)], [110, at('anatomia', 0.9)], // portada -> órbita 360°
    [150, at('apertura', 0.35)], [185, at('apertura', 0.75)], // elevación y acercamiento -> destape
    [205, at('esencia', 0.05)], [290, at('esencia', 0.95)], // perfil -> atomizador -> la nube llena la pantalla
    [299, 1], // retroceso para la compra
  ];
  for (let i = 1; i < keys.length; i++) {
    const [f0, p0] = keys[i - 1], [f1, p1] = keys[i];
    tl.fromTo(s, { frame: f0 }, { frame: f1, duration: Math.max(0.001, p1 - p0), immediateRender: false }, p0);
  }
  // Primero la campaña (fotos); el frasco 3D emerge de la oscuridad recién en "El frasco"
  s.reveal = 0;
  tl.fromTo(s, { reveal: 0 }, { reveal: 1, duration: at('anatomia', 0) - at('objeto', 0.3), ease: 'power1.inOut', immediateRender: false }, at('objeto', 0.3));
  tl.to(s, { veil: 0.55, duration: 1 - at('comprar', 0) }, at('comprar', 0));
  // En la compra el frasco vuelve al fondo: la capa delantera no debe tapar el formulario
  tl.fromTo(s, { front: 1 }, { front: 0, duration: Math.max(0.001, at('comprar', 0) - at('esencia', 0.97)), immediateRender: false }, at('esencia', 0.97));

  // Titulares gigantes: letra por letra, a la deriva mientras dura la sección; el frasco les pasa por delante.
  // El texto original queda para lectores de pantalla en .sr; las letras animadas van aria-hidden.
  document.querySelectorAll('.big').forEach((el) => {
    const text = el.textContent;
    el.innerHTML = `<span class="sr">${text}</span><span aria-hidden="true">${[...text].map((c) => `<span class="ch">${c === ' ' ? '&nbsp;' : c}</span>`).join('')}</span>`;
  });
  if (!reduce) {
    const hero = document.querySelector('.step--hero');
    gsap.from(hero.querySelectorAll('.ch'), { opacity: 0, yPercent: 50, duration: 1.6, ease: 'power3.out', stagger: 0.06, delay: 0.2 });
    const heroFrame = hero.querySelector('.hero-frame');
    gsap.from(heroFrame, { clipPath: 'inset(14% 18% 14% 18%)', duration: 2.2, ease: 'power3.inOut' });
    gsap.from(heroFrame.querySelector('img'), { scale: 1.25, duration: 2.6, ease: 'power3.out' });
    gsap.from(hero.querySelectorAll('.kick, .hint'), { opacity: 0, y: 20, duration: 1.2, delay: 1.2, stagger: 0.15 });
    gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } })
      .to(heroFrame, { yPercent: 12, opacity: 0.35 }, 0)
      .to(hero.querySelector('.big'), { letterSpacing: '.4em', opacity: 0 }, 0)
      .to(hero.querySelectorAll('.kick, .hint'), { opacity: 0, y: -30 }, 0);

    // Textos editoriales: el tracking se cierra mientras entran
    gsap.utils.toArray('.ed-title').forEach((el) => {
      gsap.fromTo(el, { opacity: 0, y: 30, letterSpacing: '.7em' },
        { opacity: 1, y: 0, letterSpacing: getComputedStyle(el).letterSpacing, ease: 'none',
          scrollTrigger: { trigger: el, start: 'top 92%', end: 'top 55%', scrub: 1 } });
    });
    // Párrafos: palabra por palabra al ritmo del scroll (el texto sigue completo para lectores de pantalla)
    gsap.utils.toArray('.ed-text, .step--buy .small, .foot p').forEach((el) => {
      const words = el.textContent.trim().split(/\s+/);
      if (!el.querySelector('a')) {
        el.innerHTML = `<span class="sr">${el.textContent}</span><span aria-hidden="true">${words.map((w) => `<span class="wd">${w}</span>`).join(' ')}</span>`;
      }
      const targets = el.querySelectorAll('.wd');
      gsap.fromTo(targets.length ? targets : el, { opacity: 0.08, y: 8 }, { opacity: 1, y: 0, ease: 'none', stagger: 0.05,
        scrollTrigger: { trigger: el, start: 'top 90%', end: 'bottom 55%', scrub: 1 } });
    });
    // Retrato: la ventana se abre con el scroll y aparece la fórmula
    const fr = document.querySelector('.ed--frame');
    gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: fr, start: 'top top', end: 'bottom bottom', scrub: 1 } })
      .fromTo(fr.querySelector('.reveal-frame'), { clipPath: 'inset(24% 36% 24% 36%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.6 }, 0)
      .fromTo(fr.querySelector('img'), { scale: 1.35 }, { scale: 1.02, duration: 0.8 }, 0)
      .from(fr.querySelectorAll('.ed-label, .notes > div'), { opacity: 0, y: 30, duration: 0.12, stagger: 0.08 }, 0.5);
    // Formatos: la fila avanza con el scroll; la tarjeta centrada crece y se aclara, las demás quedan atrás
    const sizes = document.querySelector('.ed--sizes');
    const track = sizes.querySelector('.size-track'), cards = [...track.children];
    const centerX = (el) => el.offsetLeft + el.offsetWidth / 2;
    const focus = () => cards.forEach((c) => {
      const r = c.getBoundingClientRect();
      const d = Math.min(1, Math.abs(r.left + r.width / 2 - innerWidth / 2) / (innerWidth * 0.45));
      gsap.set(c, { scale: 1 - d * 0.14, opacity: 1 - d * 0.6 });
      gsap.set(c.querySelector('.size-card__txt'), { opacity: 1 - Math.min(1, d * 1.6), y: d * 20 }); // el texto solo en la tarjeta centrada
    });
    // Entrada: el rótulo y la fila suben antes de que la sección se fije
    gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: sizes, start: 'top 85%', end: 'top top', scrub: 1 } })
      .from(sizes.querySelector('.ed-label'), { opacity: 0, letterSpacing: '.9em' }, 0)
      .from(track, { opacity: 0, yPercent: 18 }, 0);
    gsap.fromTo(track, { x: () => innerWidth / 2 - centerX(cards[0]) }, {
      x: () => innerWidth / 2 - centerX(cards[cards.length - 1]), ease: 'none', onUpdate: focus,
      scrollTrigger: { trigger: sizes, start: 'top top', end: 'bottom bottom', scrub: 1, invalidateOnRefresh: true, onRefresh: focus },
    });

    // Estela: la imagen sube desde abajo
    gsap.utils.toArray('.ed--split .reveal-frame').forEach((f) => {
      gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: f, start: 'top 95%', end: 'center 50%', scrub: 1 } })
        .fromTo(f, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)' }, 0)
        .fromTo(f.querySelector('img'), { scale: 1.3 }, { scale: 1 }, 0);
    });

    gsap.utils.toArray('.step:not(.step--hero):not(.step--buy)').forEach((sec, i) => {
      const big = sec.querySelector('.big'), chars = big.querySelectorAll('.ch');
      const rest = sec.querySelectorAll('.sub, .aside');
      const dir = i % 2 ? -1 : 1;
      gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: sec, start: 'top bottom', end: 'bottom top', scrub: 1 } })
        .fromTo(big, { xPercent: 4 * dir }, { xPercent: -4 * dir, duration: 1 }, 0)
        // El tracking respira con el scroll: entra abierto, se cierra al leerse, se abre al salir
        .fromTo(big, { letterSpacing: '.45em' }, { letterSpacing: '.12em', duration: 0.12, ease: 'power2.out' }, 0)
        .to(big, { letterSpacing: '.35em', duration: 0.1, ease: 'power2.in' }, 0.9)
        .from(chars, { opacity: 0, yPercent: 70, ease: 'power2.out', duration: 0.04, stagger: 0.006 }, 0.01)
        .from(rest, { opacity: 0, y: 40, duration: 0.03, stagger: 0.01 }, 0.06)
        .to(rest, { opacity: 0, y: -30, duration: 0.03 }, 0.9)
        .to(chars, { opacity: 0, yPercent: -50, duration: 0.04, stagger: 0.004 }, 0.93);
    });
    // Compra: cada pieza entra al ritmo del scroll (título, tamaños uno a uno, botón)
    gsap.utils.toArray('#t-comprar, .buy legend, .buy .size, .buy .cta').forEach((el) => {
      gsap.fromTo(el, { opacity: 0, y: 40 }, { opacity: 1, y: 0, ease: 'none',
        scrollTrigger: { trigger: el, start: 'top 95%', end: 'top 65%', scrub: 1 } });
    });
  }

  // Si el GPU pierde el contexto, caer a la versión estática
  document.getElementById('world').addEventListener('webglcontextlost', () => {
    document.documentElement.classList.replace('is-immersive', 'is-static');
    lenis.destroy();
    ScrollTrigger.getAll().forEach((t) => t.kill());
  });

  ScrollTrigger.refresh();
}
