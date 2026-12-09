import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SECRETS, buildBook } from '../src/book.js';
import { INTRO, FACTS, SQUARES, LINES_OF, fact, hints, hint, sass, moveText } from '../src/story.js';

const text = (value) => typeof value === 'string' && value.trim().length > 0;

test('the intro is four pages, and mentions the beach', () => {
  assert.equal(INTRO.length, 4);
  for (const { title, words } of INTRO) assert.ok(text(title) && text(words));
  assert.match(INTRO.map((p) => p.words).join(' '), /sand/);
});

test('facts: plenty, none empty, same number gives the same fact', () => {
  assert.ok(FACTS.length >= 12);
  assert.ok(FACTS.every(text));
  assert.equal(fact(7), fact(7));
  assert.equal(fact(FACTS.length), FACTS[0]);
});

test('hints are built from the secret, one more step each time', () => {
  for (const secret of SECRETS) {
    const list = hints(secret);
    assert.equal(list.length, 6);
    assert.ok(list.every(text));
    assert.match(list[0], secret.first === 'reader' ? /you go first|go first yourself/i : /I go first|let me go first/i);
    assert.ok(list[1].includes(SQUARES[secret.line[0]]));
    assert.ok(list[2].includes(SQUARES[secret.line[1]]));
    assert.ok(list[3].includes(SQUARES[secret.reply]));
    assert.ok(list[4].includes(SQUARES[secret.line[secret.at]]));
    for (const cell of secret.line) assert.ok(list[5].includes(SQUARES[cell]), `${cell} missing`);
    assert.deepEqual(hints(secret), list);
  }
});

test('hint(secret, level): nothing at first, then each hint, then stays on the last', () => {
  const secret = SECRETS[0];
  const list = hints(secret);
  assert.equal(hint(secret, 0), '');
  list.forEach((value, i) => assert.equal(hint(secret, i + 1), value));
  assert.equal(hint(secret, 99), list[5]);
});

test('every page gets a line from Bolt, the same one each visit', () => {
  for (const first of ['reader', 'bolt']) {
    for (const page of Object.values(buildBook(first, SECRETS[0]).pages)) {
      assert.ok(text(sass(page, { readerMove: 0 })));
      assert.equal(sass(page, { readerMove: 0 }), sass(page, { readerMove: 0 }));
      assert.equal(typeof moveText(page), 'string');
    }
  }
});

test('Bolt panics on his mistake', () => {
  const page = { number: 3, result: null, slip: true, boltMove: 2, blocked: false, threatens: true };
  assert.ok(LINES_OF.slip.includes(sass(page, { readerMove: 8 })));
});

test('Bolt names the page you are on', () => {
  assert.match(moveText({ number: 42, boltMove: 4, result: null }), /centre.*42|42.*centre/);
});
