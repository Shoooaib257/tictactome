import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDig, digSpot, DIG_THRESHOLD, mountSand } from '../src/sand.js';
import { curlAngles } from '../src/turn.js';

test('digging: nothing cleared at first, more with every scoop', () => {
  const dig = createDig();
  assert.equal(dig.cleared(), 0);
  assert.equal(dig.done(), false);
  const before = dig.cleared();
  dig.scoop(0.5, 0.5);
  assert.ok(dig.cleared() > before);
  const once = dig.cleared();
  dig.scoop(0.5, 0.5);
  assert.equal(dig.cleared(), once, 'the same hole twice clears nothing new');
});

test('digging: done once enough sand is gone', () => {
  const dig = createDig();
  let scoops = 0;
  while (!dig.done() && scoops < 100) dig.scoop(...digSpot(scoops++));
  assert.ok(dig.done());
  assert.ok(dig.cleared() >= DIG_THRESHOLD);
  assert.ok(scoops >= 6 && scoops <= 30, `took ${scoops} scoops`);
});

test('digging: keyboard spots stay inside the book', () => {
  for (let i = 0; i < 50; i++) {
    for (const v of digSpot(i)) assert.ok(v >= 0 && v <= 1);
  }
});

const total = (angles) => angles.reduce((a, b) => a + b, 0);

test('page curl: flat at the start and flat at the end', () => {
  assert.deepEqual(curlAngles(0, 10), Array(10).fill(0));
  const end = curlAngles(1, 10);
  assert.equal(end[0], 180);
  assert.deepEqual(end.slice(1), Array(9).fill(0));
});

test('page curl: halfway, the page bends', () => {
  const mid = curlAngles(0.5, 10);
  assert.equal(mid.length, 10);
  assert.ok(mid.slice(1).some((a) => a > 1), 'outer strips should bend further');
  assert.ok(total(mid) <= 180);
  assert.ok(mid[0] > 30 && mid[0] < 150);
});

test('page curl: the outer edge never passes flat', () => {
  for (let p = 0; p <= 1; p += 0.05) assert.ok(total(curlAngles(p, 12)) <= 180.0001);
});

// A canvas that writes down every drawing call.
function recordingCanvas() {
  const calls = [];
  const ctx = new Proxy({}, {
    get: (target, name) => (name in target ? target[name] : (...args) => { calls.push([name, ...args]); return ctx; }),
    set: (target, name, value) => { target[name] = value; return true; },
  });
  return { calls, canvas: { width: 200, height: 100, getContext: () => ctx, parentElement: null } };
}

test('the sand over the book is painted from the beach photo', () => {
  const { calls, canvas } = recordingCanvas();
  const image = { naturalWidth: 1376, naturalHeight: 768 };
  mountSand(canvas, { image, place: { x: -40, y: -20, width: 600, height: 335 } });
  const drawn = calls.find(([name]) => name === 'drawImage');
  assert.deepEqual(drawn, ['drawImage', image, -40, -20, 600, 335]);
});

test('without the photo, the sand is still painted', () => {
  const { calls, canvas } = recordingCanvas();
  mountSand(canvas);
  assert.ok(calls.some(([name]) => name === 'fillRect'));
  assert.ok(!calls.some(([name]) => name === 'drawImage'));
});
