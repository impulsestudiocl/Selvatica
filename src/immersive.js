import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createWorld } from './world.js';

gsap.registerPlugin(ScrollTrigger);

const chapterEnds = [116, 205, 299];

export async function start(experience, signal, onContextLost) {
  signal.throwIfAborted();
  const visual = experience.querySelector('#frasco-film');
  const body = experience.querySelector('.experience__body');
  const steps = [...body.querySelectorAll('.experience__step')];
  const world = await createWorld(visual, body, signal, onContextLost);
  signal.throwIfAborted();

  experience.classList.add('is-immersive');
  world.resize();

  function update(trigger) {
    const distance = trigger.progress * body.offsetHeight;
    let startFrame = 0;
    for (const [index, step] of steps.entries()) {
      const endFrame = chapterEnds[index];
      const position = (distance - step.offsetTop) / Math.max(1, step.offsetHeight);
      if (position <= 1 || index === steps.length - 1) {
        world.setFrame(gsap.utils.interpolate(startFrame, endFrame, gsap.utils.clamp(0, 1, position)));
        return;
      }
      startFrame = endFrame;
    }
  }

  const trigger = ScrollTrigger.create({
    trigger: body,
    start: 'top 69%',
    end: 'bottom 69%',
    onUpdate: update,
    onRefresh: update,
  });

  signal.addEventListener('abort', () => trigger.kill(), { once: true });
  update(trigger);
}
