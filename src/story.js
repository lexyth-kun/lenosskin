import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

// Scroll-driven state the WebGL stage reads every frame. The timeline is 100 units long;
// units map 1:1 to percent of the pinned story section.
export const S = {
  cam: 0,
  rotY: 0,
  tag: 1,
  capLift: 0,
  pipMove: 0,
  pipOut: 0,
  drop: 0,
  ripple: 0,
  callouts: 0,
  formulaHide: 0,
  particles: 1,
  pool: 0,
  clarity: 0,
  white: 0,
  progress: 0,
};

// progress values the act buttons jump to (also used for aria-current)
export const ACT_STOPS = [0, 0.2, 0.76, 0.965];

export function actFromProgress(p) {
  if (p < 0.11) return 0;
  if (p < 0.58) return 1;
  if (p < 0.9) return 2;
  return 3;
}

export function buildStory({ reduced, onUpdate }) {
  const caps = {
    hero: document.querySelector('[data-cap="hero"]'),
    formula: document.querySelector('[data-cap="formula"]'),
    skin: document.querySelector('[data-cap="skin"]'),
    consult: document.querySelector('[data-cap="consult"]'),
  };
  const cue = document.querySelector('[data-scroll-cue]');

  const tl = gsap.timeline({ defaults: { ease: 'none' } });
  const inOut = 'power2.inOut';

  // 0-14 hero: bottle turns, then camera re-frames for the lift
  tl.to(S, { rotY: 0.5, duration: 14, ease: 'sine.inOut' }, 0)
    .to(S, { tag: 0, duration: 4 }, 5)
    .to(cue, { autoAlpha: 0, duration: 3 }, 2)
    .to(caps.hero, { autoAlpha: 0, y: -36, duration: 4, ease: 'power1.in' }, 7)
    .to(S, { cam: 1, duration: 11, ease: inOut }, 9)
    .fromTo(caps.formula, { autoAlpha: 0, y: 36 }, { autoAlpha: 1, y: 0, duration: 4, ease: 'power2.out' }, 13)
    // 16-33 lift the dropper out of the real bottle and carry it over the pool
    .to(S, { rotY: 0.12, duration: 10, ease: 'sine.inOut' }, 15)
    .to(S, { capLift: 1, duration: 9, ease: 'none' }, 16)
    .to(S, { pipMove: 1, duration: 8, ease: 'none' }, 25)
    .to(S, { cam: 2, duration: 17, ease: inOut }, 27)
    // 33-39 one drop forms and falls; 39-56 concentric ripple
    .to(S, { drop: 1, duration: 6 }, 33)
    .to(S, { ripple: 1, duration: 17 }, 39)
    // desktop: the caption steps aside so the 3D callouts own the frame (mobile keeps its inline list)
    .to(S, { formulaHide: 1, duration: 3 }, 38.5)
    .to(S, { callouts: 1, duration: 5 }, 42)
    .to(S, { pipOut: 1, duration: 8, ease: 'power1.in' }, 44)
    .to(S, { callouts: 0, duration: 4 }, 52)
    .to(caps.formula, { autoAlpha: 0, y: -30, duration: 4, ease: 'power1.in' }, 51)
    // 50-62 dive top-down; 62-70 the pool recedes into one bead on skin
    .to(S, { cam: 3, duration: 12, ease: inOut }, 50)
    .to(S, { particles: 0, duration: 6 }, 58)
    .to(S, { pool: 1, duration: 9, ease: 'power1.inOut' }, 57.5)
    .fromTo(caps.skin, { autoAlpha: 0, y: 36 }, { autoAlpha: 1, y: 0, duration: 4, ease: 'power2.out' }, 63)
    // 70-86 serum spreads, spots fade
    .to(S, { clarity: 1, duration: 16, ease: 'sine.inOut' }, 70)
    .to(caps.skin, { autoAlpha: 0, y: -30, duration: 4, ease: 'power1.in' }, 87)
    // 88-100 rise and hand over to the page
    .to(S, { cam: 4, duration: 9, ease: inOut }, 88)
    .fromTo(caps.consult, { autoAlpha: 0, y: 36 }, { autoAlpha: 1, y: 0, duration: 4, ease: 'power2.out' }, 90)
    .to(S, { white: 1, duration: 5, ease: 'power1.in' }, 95)
    .set({}, {}, 100);

  const st = ScrollTrigger.create({
    trigger: '[data-story]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reduced ? true : 0.9,
    animation: tl,
    onUpdate(self) {
      S.progress = self.progress;
      onUpdate?.(self.progress);
    },
  });

  return { tl, st };
}
