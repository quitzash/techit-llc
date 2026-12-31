const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
function element(dataset = {}) {
  const attrs = {};
  const classes = new Set();
  return {
    dataset, attrs, events: {}, hidden: false,
    classList: { add(name) { classes.add(name); }, toggle(name, on) { on ? classes.add(name) : classes.delete(name); }, remove(name) { classes.delete(name); }, contains(name) { return classes.has(name); } },
    setAttribute(k, v) { attrs[k] = v; }, getAttribute(k) { return attrs[k]; },
    addEventListener(name, callback) { this.events[name] = callback; },
    focus() { this.focused = true; },
  };
}
function boot(hash = '') {
  const menu = element();
  const links = element();
  const docEvents = {};
  const winEvents = {};
  const location = { hash };
  const document = {
    querySelector: s => ({ '.menu-toggle': menu, '.nav-links': links }[s] || null),
    addEventListener: (name, callback) => { docEvents[name] = callback; },
  };
  const window = { matchMedia: () => ({ matches: true }), addEventListener: (name, callback) => { winEvents[name] = callback; } };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'src/scripts/site.js'), 'utf8'), { document, window, location });
  return { menu, links, docEvents, winEvents, location };
}
test('scroll progress is bounded across pinned and normal document flow', async () => {
  const { sectionProgress } = await import('../src/lib/motion-state.mjs');
  assert.equal(sectionProgress(900, 1500, 1000), 0);
  assert.equal(sectionProgress(80, 1500, 1000), 0);
  assert.equal(sectionProgress(-210, 1500, 1000), .5);
  assert.equal(sectionProgress(-900, 1500, 1000), 1);
  assert.equal(sectionProgress(1000, 700, 1000, 80, false), 0);
  assert.equal(sectionProgress(-500, 700, 1000, 80, false), 1);
  assert.ok(Number.isFinite(sectionProgress(0, 0, 0)));
});
test('ribbon geometry stays finite and depth sorted while its silhouette changes', async () => {
  const { ribbonFaces } = await import('../src/lib/sculpture.mjs');
  const start = ribbonFaces(0);
  const end = ribbonFaces(1, 1, -1);
  assert.notEqual(start[0].path, end[0].path);
  for (const faces of [start, end, ribbonFaces(.5, -1, 1, 'coffee')]) {
    assert.equal(faces.length, 160);
    faces.forEach((face, i) => {
      assert.ok(face.points.flat().every(Number.isFinite));
      assert.equal(face.points.length, 4);
      if (i) assert.ok(faces[i - 1].depth >= face.depth);
    });
  }
});
test('mobile menu opens, closes with Escape, and restores focus', () => {
  const ui = boot();
  ui.menu.events.click();
  assert.equal(ui.menu.attrs['aria-expanded'], 'true');
  assert.equal(ui.links.classList.contains('is-open'), true);
  ui.docEvents.keydown({ key: 'Escape' });
  assert.equal(ui.menu.attrs['aria-expanded'], 'false');
  assert.equal(ui.links.classList.contains('is-open'), false);
  assert.equal(ui.menu.focused, true);
});
test('contact endpoint rejects invalid data and never claims unconfigured delivery', async () => {
  const source = fs.readFileSync(path.join(root, 'src/pages/api/contact.js'), 'utf8').replace("import site from '../../site.js';", "const site = { email: 'info@techit-llc.com' };");
  const endpoint = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
  const envKeys = ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS'];
  const old = envKeys.map(key => process.env[key]);
  envKeys.forEach(key => delete process.env[key]);
  try {
    const post = data => endpoint.POST({ request: new Request('https://techit-llc.com/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }) });
    assert.equal((await post({ name: 'Test', email: 'invalid', message: 'Hello' })).status, 400);
    const response = await post({ name: 'Test', email: 'test@example.com', message: 'Hello' });
    assert.equal(response.status, 503);
    assert.equal((await response.json()).ok, false);
    const fallback = await endpoint.POST({ request: new Request('https://techit-llc.com/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'name=Test&email=test%40example.com&message=Hello' }) });
    assert.equal(fallback.status, 303);
    assert.equal(fallback.headers.get('Location'), '/?sent=error#contact');
  } finally {
    envKeys.forEach((key, i) => old[i] === undefined ? delete process.env[key] : process.env[key] = old[i]);
  }
});
test('motion coalesces events, stops drawing offscreen, and respects live reduced-motion changes', async () => {
  const { sectionProgress } = await import('../src/lib/motion-state.mjs');
  let draws = 0;
  let geometryCalls = 0;
  const context = { setTransform() {}, clearRect() { draws++; }, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, fill() {}, stroke() {} };
  const canvas = { getContext: () => context };
  const sculpture = { ...element({ sculpture: 'copper' }), clientWidth: 600, querySelector: () => canvas };
  const section = { ...element({ chapter: 'wfrlee' }), style: { setProperty() {} }, getBoundingClientRect: () => ({ top: 100, height: 1500 }), querySelectorAll: s => s === '[data-sculpture]' ? [sculpture] : [] };
  const motion = { matches: true, addEventListener: (_, fn) => { motion.change = fn; } };
  const fine = { matches: true, addEventListener() {} };
  const pin = { matches: true };
  const events = {};
  let observe;
  const queue = [];
  const document = { hidden: false, querySelectorAll: s => s === '[data-motion-section]' ? [section] : [], addEventListener() {} };
  const window = { innerWidth: 1440, innerHeight: 1000, devicePixelRatio: 2, matchMedia: s => s.includes('reduced') ? motion : s.includes('hover') ? fine : pin, addEventListener: (event, fn) => { events[event] = fn; }, IntersectionObserver: true };
  const source = fs.readFileSync(path.join(root, 'src/scripts/motion.js'), 'utf8').replace(/^import.*;$/gm, '');
  vm.runInNewContext(source, { document, window, sectionProgress, ribbonFaces: () => { geometryCalls++; return []; }, requestAnimationFrame: fn => { queue.push(fn); return queue.length; }, IntersectionObserver: class { constructor(fn) { observe = fn; } observe() {} } });
  observe([{ target: section, isIntersecting: true }]);
  events.scroll(); events.scroll();
  assert.equal(queue.length, 1);
  queue.shift()();
  assert.equal(draws, 0, 'reduced motion uses static SVG');
  motion.matches = false;
  motion.change();
  queue.shift()();
  assert.equal(draws, 1);
  assert.ok(canvas.width <= 1100, 'canvas pixel budget is capped');
  events.scroll(); events.scroll();
  assert.equal(queue.length, 1);
  queue.shift()();
  assert.equal(draws, 1, 'unchanged geometry does not render twice');
  observe([{ target: section, isIntersecting: false }]);
  queue.shift()();
  events.scroll(); queue.shift()();
  assert.equal(geometryCalls, 1, 'offscreen sculptures do not render');
  motion.matches = true;
  motion.change(); queue.shift()();
  assert.equal(sculpture.classList.contains('is-rendered'), false);
});
