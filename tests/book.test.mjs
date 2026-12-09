import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  EMPTY_BOARD, SECRETS, winner, winningLine, bestMove, boltReply, pickSecret, place, buildBook,
} from '../src/book.js';

// Boards are 9-character strings, read left to right, top to bottom.
// The reader is always X, Bolt is always O.

const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];
const VOLUMES = ['reader', 'bolt'];
const emptyCells = (board) => [...board].flatMap((c, i) => (c === '.' ? [i] : []));
const opening = (first) => (first === 'bolt' ? place(EMPTY_BOARD, bestMove(EMPTY_BOARD, 'O'), 'O') : EMPTY_BOARD);

// Every line of reader moves that beats Bolt, given his one mistake (or none).
function winningGames(first, secret) {
  const wins = [];
  const play = (board, moves) => {
    for (const cell of emptyCells(board)) {
      let next = place(board, cell, 'X');
      if (winner(next) === 'X') { wins.push([...moves, cell]); continue; }
      if (!winner(next)) next = place(next, boltReply(next, secret), 'O');
      if (!winner(next)) play(next, [...moves, cell]);
    }
  };
  play(opening(first), []);
  return wins;
}

test('winner: finds all 8 lines for both marks', () => {
  for (const mark of ['X', 'O']) {
    for (const line of LINES) {
      const board = [...EMPTY_BOARD].map((c, i) => (line.includes(i) ? mark : c)).join('');
      assert.equal(winner(board), mark, `${mark} on ${line}`);
    }
  }
});

test('winner: unfinished board is null, full board without a line is a draw', () => {
  assert.equal(winner(EMPTY_BOARD), null);
  assert.equal(winner('XO.......'), null);
  assert.equal(winner('XOXXOOOXX'), 'draw');
});

test('place: puts a mark on an empty square and refuses a taken one', () => {
  assert.equal(place(EMPTY_BOARD, 4, 'X'), '....X....');
  assert.throws(() => place('....X....', 4, 'O'));
});

test('bestMove: takes an immediate win over blocking', () => {
  assert.equal(bestMove('OO.XX....', 'O'), 2);
});

test('bestMove: blocks an immediate threat', () => {
  assert.equal(bestMove('XX..O....', 'O'), 2);
});

test('bestMove: answers a corner opening with the centre', () => {
  for (const corner of [0, 2, 6, 8]) {
    assert.equal(bestMove(place(EMPTY_BOARD, corner, 'X'), 'O'), 4);
  }
});

test('bestMove: when every move loses, it still blocks', () => {
  assert.equal(bestMove('X.O.O.X.X', 'O'), 3);
});

for (const first of VOLUMES) {
  test(`with no secret, nobody beats Bolt (${first} goes first)`, () => {
    assert.deepEqual(winningGames(first, null), []);
  });
}

test('secrets: plenty of them, for both volumes', () => {
  assert.ok(SECRETS.length >= 30);
  assert.ok(SECRETS.some((s) => s.first === 'reader'));
  assert.ok(SECRETS.some((s) => s.first === 'bolt'));
});

test('secrets: each one is hard and is the only way to win', () => {
  for (const secret of SECRETS) {
    const label = JSON.stringify(secret);
    assert.ok(secret.at >= 2, `mistake too early: ${label}`);
    assert.ok(secret.line.length - secret.at >= 2, `win too quick: ${label}`);
    assert.notEqual(boltReply(secret.board, secret), bestMove(secret.board, 'O'));
    // Its own volume: the only wins are its line (or the same squares in another order).
    const wins = winningGames(secret.first, secret);
    assert.ok(wins.length > 0, label);
    for (const win of wins) {
      assert.deepEqual([...win].sort(), [...secret.line].sort(), label);
      assert.deepEqual(win.slice(secret.at), secret.line.slice(secret.at), label);
    }
    // The other volume stays unbeatable.
    assert.deepEqual(winningGames(secret.first === 'reader' ? 'bolt' : 'reader', secret), []);
  }
});

test('secrets: following the line reaches the one page where you win', () => {
  for (const secret of SECRETS) {
    const { pages } = buildBook(secret.first, secret);
    const end = secret.line.reduce((page, cell) => pages[page.links[cell]], pages[1]);
    assert.equal(end.result, 'you');
    assert.equal(Object.values(pages).filter((p) => p.result === 'you').length, 1);
    const slips = Object.values(pages).filter((p) => p.slip);
    assert.ok(slips.length > 0 && slips.every((p) => p.boltMove === secret.reply));
  }
});

test('pickSecret: the same seed gives the same secret, and seeds spread out', () => {
  assert.equal(pickSecret(12345), pickSecret(12345));
  assert.ok(SECRETS.includes(pickSecret(0)));
  assert.equal(new Set(Array.from({ length: 200 }, (_, i) => pickSecret(i * 7919))).size > 20, true);
});

const SECRET = SECRETS.find((s) => s.first === 'reader');

for (const first of VOLUMES) {
  test(`buildBook (${first}): page numbers run 1..N with no gaps`, () => {
    const { pages, count } = buildBook(first, SECRET);
    assert.equal(Object.keys(pages).length, count);
    for (let n = 1; n <= count; n++) assert.equal(pages[n]?.number, n);
  });

  test(`buildBook (${first}): every link lands on the move plus Bolt's reply`, () => {
    const { pages } = buildBook(first, SECRET);
    for (const page of Object.values(pages)) {
      if (page.result) {
        assert.deepEqual(page.links, {}, `ending page ${page.number} has links`);
        continue;
      }
      assert.deepEqual(Object.keys(page.links).map(Number), emptyCells(page.board));
      for (const cell of emptyCells(page.board)) {
        const target = pages[page.links[cell]];
        assert.ok(target, `page ${page.number} cell ${cell} points nowhere`);
        let expected = place(page.board, cell, 'X');
        if (target.boltMove !== null) {
          assert.equal(target.boltMove, boltReply(expected, first === SECRET.first ? SECRET : null));
          expected = place(expected, target.boltMove, 'O');
        }
        assert.equal(target.board, expected);
        assert.equal(target.result !== null, winner(target.board) !== null);
        assert.deepEqual(target.line, winningLine(target.board));
      }
    }
  });

  test(`buildBook (${first}): identical every time it is built`, () => {
    assert.deepEqual(buildBook(first, SECRET), buildBook(first, SECRET));
  });
}

test('buildBook: page 1 is the opening position', () => {
  const mine = buildBook('reader').pages[1];
  assert.equal(mine.board, EMPTY_BOARD);
  assert.equal(mine.boltMove, null);

  const bolts = buildBook('bolt').pages[1];
  assert.equal(bolts.boltMove, bestMove(EMPTY_BOARD, 'O'));
  assert.equal(bolts.board, place(EMPTY_BOARD, bolts.boltMove, 'O'));
});

test('buildBook: pages are shuffled, not in reading order', () => {
  const { pages } = buildBook('reader');
  assert.notDeepEqual(Object.values(pages[1].links), [2, 3, 4, 5, 6, 7, 8, 9, 10]);
});

test('pages record what happened', () => {
  const { pages } = buildBook('reader');
  const follow = (cells) => cells.reduce((page, cell) => pages[page.links[cell]], pages[1]);
  const quiet = follow([0]);
  assert.deepEqual([quiet.blocked, quiet.threatens, quiet.slip, quiet.line], [false, false, false, null]);
  const block = follow([0, 1]);
  assert.equal(block.blocked, true);
  assert.equal(block.threatens, true);
  const lost = follow([0, 1, 3]);
  assert.equal(lost.result, 'bolt');
  assert.deepEqual(lost.line, winningLine(lost.board));
});
