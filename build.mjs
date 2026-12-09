// Copies the tested engine, story and motion code into the storybook page.
import { readFileSync, writeFileSync } from 'node:fs';

export const PARTS = [
  { marker: 'BOOK', file: 'src/book.js' },
  { marker: 'STORY', file: 'src/story.js' },
  { marker: 'SAND', file: 'src/sand.js' },
  { marker: 'TURN', file: 'src/turn.js' },
];

// Each file is wrapped, so the page sees only what the file exports.
export function inline(html, source, marker) {
  const start = `/* ${marker}:START */`;
  const end = `/* ${marker}:END */`;
  const from = html.indexOf(start);
  const to = html.indexOf(end);
  if (from < 0 || to < from) throw new Error(`${marker} markers not found in the page`);
  const names = [...source.matchAll(/^export (?:const|function) (\w+)/gm)].map((m) => m[1]).join(', ');
  const body = source.replace(/^export /gm, '');
  return `${html.slice(0, from + start.length)}\nconst { ${names} } = (() => {\n${body}return { ${names} };\n})();\n${html.slice(to)}`;
}

if (import.meta.main) {
  const root = (path) => new URL(path, import.meta.url);
  let html = readFileSync(root('bolt-storybook.html'), 'utf8');
  for (const { marker, file } of PARTS) html = inline(html, readFileSync(root(file), 'utf8'), marker);
  writeFileSync(root('bolt-storybook.html'), html);
  console.log('Engine, story and motion code copied into bolt-storybook.html');
}
