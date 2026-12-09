import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { inline, PARTS } from '../build.mjs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('the storybook page carries the tested engine, story and motion code, unchanged', () => {
  const html = read('bolt-storybook.html');
  assert.deepEqual(PARTS.map((p) => p.file), ['src/book.js', 'src/story.js', 'src/sand.js', 'src/turn.js']);
  for (const { marker, file } of PARTS) {
    assert.equal(inline(html, read(file), marker), html, 'run `npm run build`');
  }
});

test('only exported names reach the page', () => {
  const html = inline('/* X:START */\n/* X:END */', 'const hidden = 1;\nexport const shown = hidden;\n', 'X');
  assert.match(html, /const \{ shown \} = \(\(\) => \{/);
  assert.match(html, /return \{ shown \};/);
});

test('the page credits the book that inspired it', () => {
  const html = read('bolt-storybook.html');
  assert.match(html, /Tic Tac Tome/);
  assert.match(html, /href="https:\/\/blackwells\.co\.uk\/[^"]+"/);
});

test('the beach photo and the film come with the page', () => {
  const html = read('bolt-storybook.html');
  for (const file of ['assets/beach.webp', 'assets/intro.mp4']) {
    assert.ok(html.includes(file), `${file} is not used`);
    assert.ok(existsSync(new URL(`../${file}`, import.meta.url)), `${file} is missing`);
  }
  const video = html.match(/<video[^>]*>/)[0];
  for (const attribute of ['muted', 'playsinline', 'loop']) assert.match(video, new RegExp(`\\b${attribute}\\b`));
});

test('the old drawn shells and twigs are gone', () => {
  assert.doesNotMatch(read('bolt-storybook.html'), /class="beach"/);
});
