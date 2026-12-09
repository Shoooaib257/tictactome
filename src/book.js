// The engine behind Bolt's book. No browser code here: tests import this file,
// and build.mjs copies it into the storybook page.
// A board is a 9-character string of 'X', 'O' and '.'. Reader is X, Bolt is O.

export const EMPTY_BOARD = '.........';

const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

// Tie-break between equally good moves: centre, then corners, then edges.
const PREFERENCE = [4, 0, 2, 6, 8, 1, 3, 5, 7];

export function winningLine(board) {
  return LINES.find(([a, b, c]) => board[a] !== '.' && board[a] === board[b] && board[b] === board[c]) ?? null;
}

export function winner(board) {
  const line = winningLine(board);
  if (line) return board[line[0]];
  return board.includes('.') ? null : 'draw';
}

export function place(board, cell, mark) {
  if (board[cell] !== '.') throw new Error(`square ${cell} is not empty in ${board}`);
  return board.slice(0, cell) + mark + board.slice(cell + 1);
}

const other = (mark) => (mark === 'X' ? 'O' : 'X');
const memo = new Map();

// Value of a position for the player about to move. A quicker win scores higher
// (more squares still empty), and a slower loss scores less badly.
function score(board, mark) {
  const key = board + mark;
  if (memo.has(key)) return memo.get(key);
  const result = winner(board);
  let value;
  if (result === 'draw') value = 0;
  else if (result) value = -(1 + [...board].filter((c) => c === '.').length);
  else value = Math.max(...PREFERENCE.filter((i) => board[i] === '.')
    .map((i) => -score(place(board, i, mark), other(mark))));
  memo.set(key, value);
  return value;
}

// Would the other player win by taking this square?
const blocks = (board, cell, mark) => winner(place(board, cell, other(mark))) === other(mark);

export function bestMove(board, mark) {
  let best = null;
  let bestValue = -Infinity;
  for (const cell of PREFERENCE) {
    if (board[cell] !== '.') continue;
    const value = -score(place(board, cell, mark), other(mark));
    // Between equally good moves, even losing ones, put up a fight.
    if (value > bestValue || (value === bestValue && blocks(board, cell, mark) && !blocks(board, best, mark))) {
      best = cell;
      bestValue = value;
    }
  }
  return best;
}

// Each edition of the book hides one deliberate mistake: on one board, Bolt
// plays `reply` instead of his best move. `line` is the reader's winning moves,
// and the mistake comes after the first `at` of them.
export const boltReply = (board, secret = null) => (
  secret && board === secret.board ? secret.reply : bestMove(board, 'O'));

const emptyCells = (board) => [...board].flatMap((c, i) => (c === '.' ? [i] : []));
const openingFor = (first) => (first === 'bolt' ? place(EMPTY_BOARD, bestMove(EMPTY_BOARD, 'O'), 'O') : EMPTY_BOARD);

// Every reader line that wins from here against Bolt's best play.
function winsFrom(board, moves = []) {
  return emptyCells(board).flatMap((cell) => {
    let next = place(board, cell, 'X');
    if (winner(next) === 'X') return [[...moves, cell]];
    if (winner(next)) return [];
    next = place(next, bestMove(next, 'O'), 'O');
    return winner(next) ? [] : winsFrom(next, [...moves, cell]);
  });
}

// Hard mistakes only: at least 2 reader moves before it, at least 2 after,
// and exactly one way to cash it in.
function findSecrets(first) {
  const found = [];
  const seen = new Set();
  const walk = (board, moves) => {
    for (const cell of emptyCells(board)) {
      const asked = place(board, cell, 'X');
      if (winner(asked)) continue;
      const path = [...moves, cell];
      const best = bestMove(asked, 'O');
      if (!seen.has(asked) && path.length >= 2) {
        seen.add(asked);
        for (const reply of emptyCells(asked)) {
          if (reply === best || winner(place(asked, reply, 'O'))) continue;
          const wins = winsFrom(place(asked, reply, 'O'));
          if (wins.length === 1 && wins[0].length >= 2) {
            found.push({ first, board: asked, reply, at: path.length, line: [...path, ...wins[0]] });
          }
        }
      }
      const answered = place(asked, best, 'O');
      if (!winner(answered)) walk(answered, path);
    }
  };
  walk(openingFor(first), []);
  return found;
}

export const SECRETS = [...findSecrets('reader'), ...findSecrets('bolt')];

export const pickSecret = (seed) => SECRETS[Math.abs(Math.trunc(seed)) % SECRETS.length];

// What just happened on a page, so the storybook never has to work out the rules.
function facts(board, boltMove, secret) {
  const count = (line, mark) => line.filter((i) => board[i] === mark).length;
  return {
    line: winningLine(board),
    blocked: LINES.some((line) => line.includes(boltMove) && count(line, 'X') === 2),
    threatens: LINES.some((line) => count(line, 'O') === 2 && count(line, '.') === 1),
    slip: Boolean(secret) && boltMove === secret.reply && place(secret.board, secret.reply, 'O') === board,
  };
}

// Small seeded random generator, so page numbers are the same on every visit.
function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Build one volume. `first` is 'reader' or 'bolt'; `secret` is the edition's mistake.
// A page is a board plus the square Bolt has just filled (null if none).
export function buildBook(first, secret = null) {
  const mistake = secret?.first === first ? secret : null;
  const found = new Map();

  const visit = (board, boltMove) => {
    const key = `${board}:${boltMove}`;
    if (found.has(key)) return key;
    const status = winner(board);
    const result = status === 'O' ? 'bolt' : status === 'X' ? 'you' : status;
    const page = { board, boltMove, result, next: {} };
    found.set(key, page);
    if (!result) {
      for (let cell = 0; cell < 9; cell++) {
        if (board[cell] !== '.') continue;
        let after = place(board, cell, 'X');
        let reply = null;
        if (!winner(after)) {
          reply = boltReply(after, mistake);
          after = place(after, reply, 'O');
        }
        page.next[cell] = visit(after, reply);
      }
    }
    return key;
  };

  const opening = first === 'bolt' ? bestMove(EMPTY_BOARD, 'O') : null;
  visit(opening === null ? EMPTY_BOARD : place(EMPTY_BOARD, opening, 'O'), opening);

  // Page 1 stays at the front; every other page is scattered through the book.
  const [start, ...rest] = found.keys();
  const random = seeded(first === 'bolt' ? 1977 : 2014);
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  const numberOf = new Map([start, ...rest].map((key, i) => [key, i + 1]));

  const pages = {};
  for (const [key, { board, boltMove, result, next }] of found) {
    const number = numberOf.get(key);
    const links = Object.fromEntries(Object.entries(next).map(([cell, k]) => [cell, numberOf.get(k)]));
    pages[number] = { number, board, boltMove, result, links, ...facts(board, boltMove, mistake) };
  }
  return { first, count: found.size, pages };
}
