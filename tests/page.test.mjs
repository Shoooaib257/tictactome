// Runs the page's own script against a tiny stand-in for the browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { buildBook, pickSecret } from '../src/book.js';
import { hint } from '../src/story.js';

const html = readFileSync(new URL('../bolt-storybook.html', import.meta.url), 'utf8');
const script = html.match(/<script>([\s\S]*)<\/script>/)[1];

// A drawing context that accepts any call and any property.
const anything = new Proxy(function nothing() {}, { get: () => anything, apply: () => anything });

function open({ saved, hot, stored = {} } = {}) {
  const timers = new Map();
  const leaves = [];
  let nextTimer = 1;
  let snapshot;
  const document = {};

  const element = (name) => {
    const listeners = {};
    const classes = new Set();
    const el = {
      name, hidden: false, disabled: false, value: '', textContent: '', innerHTML: '', className: '',
      isConnected: true, style: { setProperty() {} }, dataset: {}, width: 300, height: 200,
      offsetTop: 0, offsetLeft: 0, offsetWidth: 100, offsetHeight: 100,
      classList: {
        add: (...c) => c.forEach((x) => classes.add(x)),
        remove: (...c) => c.forEach((x) => classes.delete(x)),
        contains: (c) => classes.has(c),
        toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)),
      },
      addEventListener: (type, fn) => { listeners[type] = fn; },
      fire: (type, event = {}) => listeners[type]?.({ preventDefault() {}, target: el, ...event }),
      setAttribute() {}, removeAttribute() {},
      append() {}, prepend() {},
      remove: () => { const i = leaves.indexOf(el); if (i >= 0) leaves.splice(i, 1); },
      cloneNode: () => element('clone'),
      querySelectorAll: () => [],
      querySelector: () => null,
      getContext: () => anything,
      muted: true, playing: false,
      play: () => { el.playing = true; return Promise.resolve(); },
      pause: () => { el.playing = false; },
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 300, height: 200 }),
      focus: () => { document.activeElement = el; },
      closest: () => (el.hidden ? el : null),
    };
    return el;
  };

  const elements = {};
  const get = (id) => (elements[id] ??= element(id));
  for (const id of ['book', 'closed']) get(id).hidden = true;

  const right = get('right-page');
  const firstButton = element('first-button');
  right.querySelector = () => firstButton;
  get('spread').querySelectorAll = () => [...leaves];
  get('spread').append = (...nodes) => leaves.push(...nodes);

  const documentListeners = {};
  Object.assign(document, {
    addEventListener: (type, fn) => { documentListeners[type] = fn; },
    getElementById: get,
    querySelectorAll: () => [],
    createElement: () => element('new'),
    body: element('body'),
  });
  document.activeElement = document.body;

  const window = {
    matchMedia: () => ({ matches: false }),
    localStorage: {
      getItem: (key) => stored[key] ?? null,
      setItem: (key, value) => { stored[key] = String(value); },
    },
    claude: { hot: hot ?? { data: saved, snapshot: (fn) => { snapshot = fn; } } },
  };

  vm.runInNewContext(script, {
    document,
    window,
    performance: { now: () => 0 },
    requestAnimationFrame: () => 0,
    cancelAnimationFrame() {},
    setTimeout: (fn, ms = 0) => { timers.set(nextTimer, { fn, ms }); return nextTimer++; },
    clearTimeout: (id) => timers.delete(id),
  });

  const click = (id) => get(id).fire('click');
  const press = (dataset) => {
    const button = Object.assign(element('button'), { dataset });
    document.activeElement = button;
    button.isConnected = false; // the real button is gone once the page is redrawn
    right.fire('click', { target: { closest: () => button } });
  };
  // Runs the timers waiting now; timers they start wait for the next call.
  // Long waits (the idle timer) only run when asked for.
  const runTimers = ({ long = false } = {}) => {
    for (const [id, { fn, ms }] of [...timers]) {
      if (ms >= 30000 && !long) continue;
      timers.delete(id);
      fn();
    }
  };
  const key = (name = 'Enter') => documentListeners.keydown?.({ key: name, target: document.body, preventDefault() {} });
  // JSON round trip: arrays from the page's sandbox are not equal to ours otherwise.
  const state = () => JSON.parse(JSON.stringify(snapshot()));

  return { get, click, press, runTimers, key, state, leaves, document, firstButton, stored };
}

const begin = (page) => {
  if (page.state().view === 'film') page.click('film');
  page.runTimers();
};

const dig = (page) => {
  begin(page);
  for (let i = 0; i < 40 && page.state().view === 'buried'; i++) {
    page.click('dig');
    page.runTimers();
  }
};

const toTitle = (options) => {
  const page = open(options);
  dig(page);
  page.click('open-book');
  page.runTimers();
  page.press({ intro: 'skip' });
  return page;
};

const playing = (cells = [], { first = 'reader', ...options } = {}) => {
  const page = toTitle(options);
  page.press({ first });
  for (const cell of cells) page.press({ cell: String(cell) });
  return page;
};

const bookFor = (page) => buildBook(page.state().first, pickSecret(page.state().seed));

test('the page opens on the film, playing', () => {
  const page = open();
  assert.equal(page.state().view, 'film');
  assert.ok(page.get('film-video').playing);
});

test('a tap on the film goes to the beach and stops the film', () => {
  const page = open();
  page.click('film');
  page.runTimers();
  assert.equal(page.state().view, 'buried');
  assert.equal(page.get('film-video').playing, false);
});

test('a key press also leaves the film', () => {
  const page = open();
  page.key();
  page.runTimers();
  assert.equal(page.state().view, 'buried');
});

test('the sound button unmutes the film without leaving it', () => {
  const page = open();
  page.click('film-sound');
  assert.equal(page.get('film-video').muted, false);
  assert.equal(page.state().view, 'film');
});

test('left alone on the beach or the closed book, the film comes back', () => {
  const page = open();
  begin(page);
  page.runTimers({ long: true });
  assert.equal(page.state().view, 'film');
  assert.ok(page.get('film-video').playing);
  dig(page);
  assert.equal(page.state().view, 'cover');
  page.runTimers({ long: true });
  assert.equal(page.state().view, 'film');
});

test('the film never interrupts the open book', () => {
  const page = playing([0]);
  page.runTimers({ long: true });
  assert.equal(page.state().view, 'play');
});

test('opening glides: the cover swings, then the spread arrives and settles', () => {
  const page = open();
  dig(page);
  page.click('open-book');
  assert.ok(page.get('closed').classList.contains('opening'));
  page.runTimers();
  assert.equal(page.state().view, 'intro');
  assert.ok(page.get('open3d').classList.contains('arriving'));
  page.runTimers();
  assert.equal(page.get('open3d').classList.contains('arriving'), false);
});

test('the book starts buried, and digging uncovers it', () => {
  const page = open();
  begin(page);
  assert.equal(page.state().view, 'buried');
  page.click('open-book');
  assert.equal(page.state().view, 'buried', 'cannot open a book under the sand');
  dig(page);
  assert.equal(page.state().view, 'cover');
});

test('opening the book starts the four-page story, once', () => {
  const page = open();
  dig(page);
  page.click('open-book');
  page.runTimers();
  assert.equal(page.state().view, 'intro');
  for (let i = 0; i < 4; i++) page.press({ intro: 'next' });
  assert.equal(page.state().view, 'title');
  page.click('close');
  page.runTimers(); page.runTimers(); page.runTimers();
  page.click('open-book');
  page.runTimers();
  assert.equal(page.state().view, 'title', 'the story is not told twice');
});

test('tapping a square turns straight to its page', () => {
  const page = playing();
  const book = bookFor(page);
  page.press({ cell: '0' });
  assert.deepEqual(page.state().history, [1, book.pages[1].links[0]]);
  assert.equal(page.document.activeElement, page.firstButton);
  assert.ok(page.leaves.length > 0, 'the page is turning');
});

test('no highlight sits behind any square', () => {
  const page = playing([0]);
  assert.doesNotMatch(page.get('right-page').innerHTML, /fresh/);
  assert.doesNotMatch(html, /\.cell\.fresh\s*\{/);
  assert.doesNotMatch(html, /button\.cell:hover[^{]*\{[^}]*background/);
});

test('there is no page-number box to type into', () => {
  assert.doesNotMatch(html, /id="jump/);
});

test('finishing a game earns the next hint, and it is remembered', () => {
  const page = playing([0, 1, 3]);
  assert.equal(bookFor(page).pages[page.state().history.at(-1)].result, 'bolt');
  assert.equal(page.state().games, 1);
  const secret = pickSecret(page.state().seed);
  assert.ok(page.get('aside').textContent.includes(hint(secret, 1)));
  const again = open({ stored: page.stored });
  assert.equal(again.state().games, 1);
  assert.equal(again.state().seed, page.state().seed);
});

test("the edition's secret line frees Bartholomew, and a new edition begins", () => {
  const start = open();
  const secret = pickSecret(start.state().seed);
  const page = playing(secret.line, { first: secret.first, stored: start.stored });
  assert.equal(page.state().seed, start.state().seed);
  assert.match(page.get('right-page').innerHTML, /free/i);
  assert.match(page.get('page-bolt').innerHTML, /class="man freed"/);
  const { seed } = page.state();
  page.press({ again: '' });
  assert.notEqual(page.state().seed, seed);
  assert.equal(page.state().games, 0);
});

test('closing: the back cover comes up first, then a hop, then the front', () => {
  const page = playing([0]);
  const closed = page.get('closed').classList;
  page.click('close');
  assert.equal(page.state().view, 'play', 'the pages fold shut first');
  page.runTimers();
  assert.equal(page.state().view, 'cover');
  assert.ok(closed.contains('back'), 'back cover up the moment the book shows closed');
  page.runTimers();
  assert.ok(closed.contains('back') && closed.contains('hop'));
  page.runTimers();
  assert.ok(!closed.contains('back') && !closed.contains('hop'));
});

test('opening during the closing show cancels it', () => {
  const page = playing([0]);
  page.click('close');
  page.runTimers();
  page.click('back-cover');
  page.runTimers();
  assert.equal(page.state().view, 'title');
  assert.ok(!page.get('closed').classList.contains('back'));
});

test('closing the book mid-turn leaves no old page behind', () => {
  const page = playing([0]);
  assert.ok(page.leaves.length > 0);
  page.click('close');
  page.runTimers();
  assert.equal(page.leaves.length, 0);
});

const GOOD = { view: 'play', first: 'bolt', history: [1], told: true, games: 2, seed: 7 };

test('good saved state is restored', () => {
  assert.deepEqual(open({ saved: GOOD }).state(), GOOD);
});

test('bad saved state falls back to the film', () => {
  const bad = [
    { view: 'play' },
    { ...GOOD, history: [] },
    { ...GOOD, history: [999] },
    { ...GOOD, first: 'nobody' },
    { ...GOOD, view: 'elsewhere' },
    { ...GOOD, games: -1 },
    { ...GOOD, seed: -3 },
    { ...GOOD, seed: 1.5 },
  ];
  for (const saved of bad) {
    assert.equal(open({ saved }).state().view, 'film', JSON.stringify(saved));
  }
  assert.equal(open({ saved: { ...GOOD, view: 'film' } }).state().view, 'film');
});

test('a host without snapshot still shows the book', () => {
  const page = open({ hot: {} });
  assert.match(page.get('cover-bolt').innerHTML, /<svg/);
});

test('the pages ignore taps while one is turning', () => {
  assert.match(html, /\.spread:has\(\.leaf\) > \.page\s*\{\s*pointer-events:\s*none/);
});
