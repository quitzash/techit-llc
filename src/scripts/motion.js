import { ribbonFaces } from '../lib/sculpture.mjs';
import { sectionProgress } from '../lib/motion-state.mjs';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
const pinViewport = window.matchMedia('(min-width: 1001px) and (min-height: 781px)');
const sections = [...document.querySelectorAll('[data-motion-section]')];
const chapterLinks = [...document.querySelectorAll('[data-chapter-link]')];
const visible = new Set();
const objects = new Map();
let frame = 0;

for (const section of sections) {
  const sculptures = [...section.querySelectorAll('[data-sculpture]')].map(element => {
    const canvas = element.querySelector('canvas');
    return { element, canvas, context: canvas?.getContext('2d', { alpha: true }), width: 0, progress: -1, x: 0, y: 0 };
  });
  objects.set(section, { sculptures, x: 0, y: 0, progress: 0 });
  section.querySelectorAll('[data-lighting]').forEach(surface => {
    surface.addEventListener('pointermove', event => {
      if (reducedMotion.matches || !finePointer.matches || event.pointerType === 'touch') return;
      const rect = surface.getBoundingClientRect();
      const state = objects.get(section);
      state.x = Math.max(-1, Math.min(1, (event.clientX - rect.left) / rect.width * 2 - 1));
      state.y = Math.max(-1, Math.min(1, (event.clientY - rect.top) / rect.height * 2 - 1));
      surface.style.setProperty('--pointer-x', state.x.toFixed(3));
      surface.style.setProperty('--pointer-y', state.y.toFixed(3));
      schedule();
    }, { passive: true });
    surface.addEventListener('pointerleave', () => {
      const state = objects.get(section);
      state.x = 0;
      state.y = 0;
      surface.style.setProperty('--pointer-x', '0');
      surface.style.setProperty('--pointer-y', '0');
      schedule();
    });
  });
}

function draw(sculpture, progress, x, y) {
  if (!sculpture.context) return;
  const width = Math.min(1100, Math.round(sculpture.element.clientWidth * Math.min(window.devicePixelRatio || 1, 1.5)));
  if (!width) return;
  if (width === sculpture.width && Math.abs(progress - sculpture.progress) < .001 && x === sculpture.x && y === sculpture.y) return;
  if (width !== sculpture.width) {
    sculpture.canvas.width = width;
    sculpture.canvas.height = Math.round(width * 700 / 720);
    sculpture.width = width;
  }
  const context = sculpture.context;
  context.setTransform(width / 720, 0, 0, width / 720, 0, 0);
  context.clearRect(0, 0, 720, 700);
  for (const face of ribbonFaces(progress, x, y, sculpture.element.dataset.sculpture)) {
    context.beginPath();
    face.points.forEach((point, index) => index ? context.lineTo(point[0], point[1]) : context.moveTo(point[0], point[1]));
    context.closePath();
    context.fillStyle = face.fill;
    context.strokeStyle = face.fill;
    context.lineWidth = .6;
    context.fill();
    context.stroke();
  }
  sculpture.element.classList.add('is-rendered');
  Object.assign(sculpture, { progress, x, y });
}

function render() {
  frame = 0;
  if (document.hidden) return;
  const viewport = window.innerHeight;
  let activeChapter = null;
  let activeDistance = Infinity;
  for (const section of visible) {
    const rect = section.getBoundingClientRect();
    const state = objects.get(section);
    const isChapter = Boolean(section.dataset.chapter);
    if (isChapter && Math.abs(rect.top) < activeDistance) {
      activeDistance = Math.abs(rect.top);
      activeChapter = section.dataset.chapter;
    }
    if (reducedMotion.matches) continue;
    state.progress = sectionProgress(rect.top, rect.height, viewport, 80, isChapter && pinViewport.matches);
    section.style.setProperty('--progress', state.progress.toFixed(4));
    if (finePointer.matches && window.innerWidth > 760) {
      state.sculptures.forEach(sculpture => draw(sculpture, state.progress, state.x, state.y));
    }
  }
  chapterLinks.forEach(link => {
    if (link.dataset.chapterLink === activeChapter) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}

function schedule() {
  if (!frame && !document.hidden) frame = requestAnimationFrame(render);
}

function resetMotion() {
  for (const section of sections) {
    section.style.setProperty('--progress', '0');
    const state = objects.get(section);
    state.x = state.y = 0;
    section.querySelectorAll('[data-lighting]').forEach(surface => {
      surface.style.setProperty('--pointer-x', '0');
      surface.style.setProperty('--pointer-y', '0');
    });
    state.sculptures.forEach(sculpture => {
      sculpture.element.classList.remove('is-rendered');
      sculpture.progress = -1;
    });
  }
  schedule();
}

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target);
      else visible.delete(entry.target);
    }
    schedule();
  }, { rootMargin: '60px 0px', threshold: 0 });
  sections.forEach(section => observer.observe(section));
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', resetMotion, { passive: true });
  document.addEventListener('visibilitychange', schedule);
  reducedMotion.addEventListener('change', resetMotion);
  finePointer.addEventListener('change', resetMotion);
  schedule();
}
