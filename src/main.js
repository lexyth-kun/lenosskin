import '@fontsource-variable/cormorant-garamond/wght.css';
import '@fontsource-variable/cormorant-garamond/wght-italic.css';
import '@fontsource-variable/plus-jakarta-sans/wght.css';
import './style.css';

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { initUI } from './ui.js';
import { initGallery } from './gallery.js';
import { S, ACT_STOPS, actFromProgress, buildStory } from './story.js';

gsap.registerPlugin(ScrollTrigger);

const root = document.documentElement;
root.classList.add('js');
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
const isTouch = !finePointer;

const ctrl = {
  paused: reduced,
  parallax: { x: 0, y: 0 },
  target: { x: 0, y: 0 },
  manual: null,
  manualBase: 0,
};

initUI();

// ---------- smooth scroll ----------
let lenis = null;
if (!reduced) {
  lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 0.9, touchMultiplier: 1.1 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}

initGallery(lenis);

// ---------- story ----------
const story = $('[data-story]');
const actButtons = $$('[data-act-jump]');
const navLinks = $$('.nav__links a');
let currentAct = -1;
function setAct(p) {
  const a = actFromProgress(p);
  if (a === currentAct) return;
  currentAct = a;
  actButtons.forEach((b, i) => (i === a ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')));
}
const { st } = buildStory({ reduced, onUpdate: setAct });
setAct(0);

function storyRange() {
  const top = story.offsetTop;
  return { top, len: story.offsetHeight - window.innerHeight };
}
function placeMarks() {
  const { len } = storyRange();
  $$('[data-mark]', story).forEach((m) => (m.style.top = `${Number(m.dataset.mark) * len}px`));
}
placeMarks();
ScrollTrigger.addEventListener('refreshInit', placeMarks);

function scrollToY(y) {
  if (lenis) lenis.scrollTo(y, { duration: 1.6 });
  else window.scrollTo({ top: y, behavior: 'auto' });
}
actButtons.forEach((b) =>
  b.addEventListener('click', () => {
    const { top, len } = storyRange();
    scrollToY(top + ACT_STOPS[Number(b.dataset.actJump)] * len + 2);
  }),
);

// in-page anchors go through Lenis so the pinned story keeps its timing
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const id = a.getAttribute('href').slice(1);
  const target = id ? document.getElementById(id) : null;
  if (!target && id !== 'top') return;
  e.preventDefault();
  if (id === 'top') scrollToY(0);
  else {
    const y = target.classList.contains('story__mark')
      ? story.offsetTop + target.offsetTop + 2
      : target.getBoundingClientRect().top + window.scrollY;
    scrollToY(y);
    if (!target.classList.contains('story__mark')) {
      target.setAttribute('tabindex', '-1');
      setTimeout(() => target.focus({ preventScroll: true }), lenis ? 900 : 0);
    }
  }
  history.replaceState(null, '', id === 'top' ? location.pathname : `#${id}`);
});

// nav highlight for page sections
['treatment', 'dokter', 'galeri', 'lokasi'].forEach((id) => {
  const el = document.getElementById(id);
  ScrollTrigger.create({
    trigger: el,
    start: 'top 50%',
    end: 'bottom 50%',
    onToggle: (self) => {
      navLinks.forEach((l) => l.getAttribute('href') === `#${id}` && (self.isActive ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current')));
    },
  });
});

// Keep the floating link clear of the gallery controls and reservation form.
const waFloat = $('[data-wa-float]');
let pastStory = false;
let formVisible = false;
let galleryVisible = false;
const syncFloat = () => waFloat.classList.toggle('is-shown', pastStory && !formVisible && !galleryVisible);
// active from the end of the story to the end of the page (the default end would switch it off one screen later)
ScrollTrigger.create({ trigger: story, start: 'bottom 85%', end: 'max', onToggle: (s) => { pastStory = s.isActive; syncFloat(); } });
ScrollTrigger.create({ trigger: '#reservasi', start: 'top 85%', end: 'bottom top', onToggle: (s) => { formVisible = s.isActive; syncFloat(); } });
ScrollTrigger.create({ trigger: '#galeri', start: 'top bottom', end: 'bottom top', onToggle: (s) => { galleryVisible = s.isActive; syncFloat(); } });

// ---------- motion pause ----------
const motionButtons = $$('[data-motion-toggle]');
function applyMotion() {
  root.classList.toggle('motion-paused', ctrl.paused);
  motionButtons.forEach((b) => {
    b.setAttribute('aria-pressed', String(ctrl.paused));
    $('.motion-label', b).textContent = ctrl.paused ? 'Lanjutkan gerak' : 'Jeda gerak';
  });
}
motionButtons.forEach((b) => b.addEventListener('click', () => { ctrl.paused = !ctrl.paused; applyMotion(); }));
applyMotion();

// ---------- clarity scrubber (scroll-linked, draggable) ----------
const clarity = $('[data-clarity]');
const clarityOut = $('[data-clarity-out]');
let dragging = false;
clarity.addEventListener('input', () => {
  ctrl.manual = Number(clarity.value) / 100;
  ctrl.manualBase = S.clarity;
});
clarity.addEventListener('pointerdown', () => (dragging = true));
window.addEventListener('pointerup', () => (dragging = false));

const pin = $('.story__pin');
let drag = null;
pin.addEventListener('pointerdown', (e) => {
  if (currentAct !== 2 || e.target.closest('a, button, input, label')) return;
  drag = { x: e.clientX, v: ctrl.manual ?? S.clarity };
});
pin.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const v = Math.min(1, Math.max(0, drag.v + (e.clientX - drag.x) / (window.innerWidth * 0.55)));
  ctrl.manual = v;
  ctrl.manualBase = S.clarity;
});
['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => pin.addEventListener(t, () => (drag = null)));
pin.style.touchAction = 'pan-y';

// ---------- cursor parallax ----------
if (finePointer) {
  window.addEventListener('pointermove', (e) => {
    ctrl.target.x = (e.clientX / window.innerWidth) * 2 - 1;
    ctrl.target.y = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });
}

// ---------- 3D stage ----------
const canvas = $('[data-stage]');
const status = $('[data-stage-status]');
const statusText = $('[data-stage-text]');
const statusBar = $('[data-stage-bar]');
const tagEl = $('[data-tag]');
const calloutEls = $$('[data-callout]');
const svg = $('[data-callout-svg]');
const setBar = (v) => (statusBar.style.width = `${v}%`);

function fallback(message) {
  root.classList.add('no-webgl');
  root.classList.remove('is-3d');
  status.classList.add('is-error');
  statusText.textContent = message;
  setBar(100);
  setTimeout(() => status.classList.add('is-done'), 4200);
  ScrollTrigger.refresh();
}

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

// Ring callouts: each label hangs off the ripple in a screen direction; its anchor is the ring point
// that faces that direction, recomputed per frame so it follows the camera swoop.
const CALLOUTS = [
  { dx: -0.72, dy: -0.7, dist: 100 },
  { dx: -0.96, dy: 0.28, dist: 96 },
  { dx: -0.35, dy: 0.94, dist: 70 },
  { dx: 0.5, dy: 0.87, dist: 70 },
]

async function startStage() {
  if (!hasWebGL()) { fallback('Panggung 3D tidak didukung perangkat ini. Semua konten tetap bisa dibaca.'); return; }
  setBar(25);
  let stage;
  try {
    const mod = await import('./stage/stage.js');
    setBar(55);
    stage = await mod.createStage({
      canvas,
      heroSrc: '/assets/products/lenos-05-radiance-glow-serum-hero.webp',
      isTouch,
    });
  } catch (err) {
    console.warn(err);
    fallback('Panggung 3D gagal dimuat. Semua konten tetap bisa dibaca.');
    return;
  }
  setBar(90);

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    active = false;
    fallback('Panggung 3D berhenti karena memori grafis penuh. Muat ulang halaman untuk mencobanya lagi.');
  });

  // svg leader lines
  const NS = 'http://www.w3.org/2000/svg';
  const lines = CALLOUTS.map(() => {
    const g = document.createElementNS(NS, 'g');
    const l = document.createElementNS(NS, 'line');
    const c = document.createElementNS(NS, 'circle');
    c.setAttribute('r', '3.5');
    g.append(l, c);
    svg.append(g);
    return { g, l, c };
  });

  const view = { ...S };
  const formulaCap = document.querySelector('[data-cap="formula"]');
  let active = true;
  let last = performance.now();
  let first = true;
  const sizes = calloutEls.map((el) => ({ w: el.offsetWidth, h: el.offsetHeight }));
  const tagSize = { w: tagEl.offsetWidth, h: tagEl.offsetHeight };

  ScrollTrigger.create({
    trigger: story,
    start: 'top bottom',
    end: 'bottom top',
    onToggle: (s) => (active = s.isActive),
  });

  const frame = () => {
    const now = performance.now();
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!active || document.hidden) return;

    // parallax easing
    const tx = ctrl.paused ? 0 : ctrl.target.x;
    const ty = ctrl.paused ? 0 : ctrl.target.y;
    const k = 1 - Math.pow(0.001, dt);
    ctrl.parallax.x += (tx - ctrl.parallax.x) * k * 0.9;
    ctrl.parallax.y += (ty - ctrl.parallax.y) * k * 0.9;

    // manual scrub wins until the visitor scrolls again
    if (ctrl.manual !== null && Math.abs(S.clarity - ctrl.manualBase) > 0.015) ctrl.manual = null;
    Object.assign(view, S);
    view.clarity = ctrl.manual ?? S.clarity;
    if (reduced) view.cam = Math.round(S.cam); // cut between camera beats instead of flying

    if (!dragging) clarity.value = String(Math.round(view.clarity * 100));
    clarityOut.textContent = `${Math.round(view.clarity * 100)}%`;
    clarity.style.setProperty('--fill', `${view.clarity * 100}%`);

    stage.update(view, dt, ctrl);

    // DOM anchored to 3D points
    const { portrait } = stage.size;
    if (!portrait) {
      if (view.tag > 0.01) {
        const p = stage.project(stage.anchors.tag);
        tagEl.style.transform = `translate3d(${p.x}px, ${p.y - tagSize.h / 2}px, 0)`;
      }
      tagEl.style.opacity = String(view.tag);
      formulaCap?.style.setProperty('--formula-hide', view.formulaHide.toFixed(3));
      const show = view.callouts;
      lines.forEach((ln, i) => {
        const o = Math.min(1, Math.max(0, (show - i * 0.12) / 0.4));
        const el = calloutEls[i];
        if (o <= 0.001) { el.style.opacity = '0'; ln.g.style.opacity = '0'; return; }
        const cfg = CALLOUTS[i];
        const c0 = stage.project(stage.anchors.ring(0, 0));
        let best = null;
        let bestDot = -Infinity;
        for (let k = 0; k < 24; k++) {
          const q = stage.project(stage.anchors.ring((k / 24) * Math.PI * 2, 0.5));
          const dot = (q.x - c0.x) * cfg.dx + (q.y - c0.y) * cfg.dy;
          if (dot > bestDot) { bestDot = dot; best = q; }
        }
        const p = best;
        const lx = p.x + cfg.dx * cfg.dist;
        const ly = p.y + cfg.dy * cfg.dist;
        const { w, h } = sizes[i];
        const x = cfg.dx < 0 ? lx - w : lx;
        const y = ly - h / 2;
        el.style.transform = `translate3d(${x}px, ${y + (1 - o) * 10}px, 0)`;
        el.style.opacity = String(o);
        ln.l.setAttribute('x1', p.x); ln.l.setAttribute('y1', p.y);
        ln.l.setAttribute('x2', lx); ln.l.setAttribute('y2', ly);
        ln.c.setAttribute('cx', p.x); ln.c.setAttribute('cy', p.y);
        ln.g.style.opacity = String(o);
      });
    }

    if (first) {
      first = false;
      setBar(100);
      statusText.textContent = 'Panggung 3D siap';
      root.classList.add('is-3d');
    }
  };
  gsap.ticker.add(frame);

  let rt;
  window.addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      stage.resize();
      calloutEls.forEach((el, i) => (sizes[i] = { w: el.offsetWidth, h: el.offsetHeight }));
      tagSize.w = tagEl.offsetWidth;
      tagSize.h = tagEl.offsetHeight;
    }, 120);
  });
}

startStage();

// honour a hash on first load (e.g. shared link to #treatment)
window.addEventListener('load', () => {
  ScrollTrigger.refresh();
  if (location.hash.length > 1) {
    const t = document.getElementById(location.hash.slice(1));
    if (t) {
      const y = t.classList.contains('story__mark') ? story.offsetTop + t.offsetTop + 2 : t.getBoundingClientRect().top + window.scrollY;
      if (lenis) lenis.scrollTo(y, { immediate: true });
      else window.scrollTo(0, y);
    }
  }
});

export { st };
