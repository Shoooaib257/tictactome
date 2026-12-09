// Everything Bolt says. Pure text and choices: tests import this file,
// and build.mjs copies it into the storybook page.

export const INTRO = [
  {
    title: 'Once upon a Tuesday',
    words: 'There lived a man called Bartholomew Bolt, the finest noughts-and-crosses player in the world. He told everyone so. Daily.',
  },
  {
    title: 'The boast',
    words: '“Nobody will ever beat me!” he bellowed at a quiet old bookbinder, who had only asked him to move his elbow off the glue.',
  },
  {
    title: 'The curse',
    words: '“Then stay until somebody does,” said the bookbinder. She stitched him into this book as a tin robot, locked in a castle of paper stone, and threw it into the sea. It washed up here, and the sand swallowed it.',
  },
  {
    title: 'Enter: you',
    words: 'You dug it up. Beat Bolt and Bartholomew goes free. He says it cannot be done, and nearly every page agrees. But every copy hides one page where he slips. Tap a square to turn to its page.',
  },
];

export const SQUARES = [
  'top left corner', 'top edge', 'top right corner',
  'left edge', 'centre', 'right edge',
  'bottom left corner', 'bottom edge', 'bottom right corner',
];

export const FACTS = [
  'There are 255,168 different games of noughts and crosses. I have won the good ones.',
  'Of all possible games, the first player wins 131,184, the second 77,904, and 46,080 are draws.',
  'If neither player slips, every game is a draw. I never slip. Obviously.',
  'Ignore mirror images and turns, and there are only 765 different positions. I am handsome in all of them.',
  'There are exactly 8 ways to make three in a row. I admire each one personally.',
  'There are only 3 really different opening moves: corner, edge, centre.',
  'OXO, made in 1952 on the EDSAC computer, was one of the very first video games.',
  'In 1950 a giant machine called Bertie the Brain played this game in Toronto. A distant, duller relative.',
  'In 1961 Donald Michie taught 304 matchboxes to play. They learned. Will you?',
  'Students once built a noughts-and-crosses computer out of Tinkertoys. I am made of finer stuff.',
  'Romans played a cousin of this game, terni lapilli, with just three pieces each.',
  'Here it is noughts and crosses. Across the ocean they say tic-tac-toe. I am superb in both.',
  'Mathematicians call this the 3,3,3-game: a 3 by 3 board, 3 in a row to win.',
  'Answer a corner opening with anything but the centre and you can be forced to lose.',
  'There are 362,880 orders in which to fill nine squares. Many games stop early, when I win.',
];

// Bolt cannot keep a secret. Each finished game, one more step of this
// edition's winning line slips out.
export function hints(secret) {
  const name = (cell) => `the ${SQUARES[cell]}`;
  const { first, line, at, reply } = secret;
  return [
    first === 'reader'
      ? 'If you go first you will still lose. Probably. Almost certainly. Forget I said “probably”.'
      : 'If you let me go first I will still win. Probably. Forget I said “probably”.',
    `Everyone who comes close starts with ${name(line[0])}. Close is not winning, of course.`,
    `And next, ${name(line[1])}. …Why do I know this? Forget it.`,
    `There is ONE page where I simply cannot resist ${name(reply)}. It is a beautiful square. Stop smiling.`,
    `After I take it, the clever ones go for ${name(line[at])}. Not you, obviously.`,
    `Faint pencil in the margin: “It’s me, Bartholomew. ${first === 'reader' ? 'Go first' : 'Let him go first'}. Then: ${line.map(name).join(', then ')}. Please hurry.”`,
  ];
}

export const hint = (secret, level) => (level > 0 ? hints(secret)[Math.min(level, 6) - 1] : '');

export const LINES_OF = {
  intro: [
    'Psst. This story is about me. Pay attention.',
    'And I was RIGHT, you know.',
    'It was one tiny smear of glue.',
    'Beat me? Ha. HA. Turn the page and try.',
  ],
  hello: ['I am BOLT. You are X. Pick a square, if you can find one, and the book turns to its page.'],
  helloBolt: ['I go first, so you may as well go home. My O is in the centre. You are X.'],
  title: ['Who goes first? You? How brave. How doomed.'],
  plain: ['Adorable.', 'Is that your best?', 'I have seen better moves from a teapot.', 'Yawn.'],
  corner: ['A corner. Who taught you that? Rude.', 'Ooh, a corner. Somebody read a pamphlet.', 'Corners. How very pointy of you.'],
  edge: ['An edge? AN EDGE? Delicious.', 'The edge. Where good games go to die.', 'You chose the side. How shy.'],
  centre: ['The centre. How original. Nobody has EVER done that.', 'Middle child energy.', 'The centre was my favourite. Was.'],
  blocked: ['Denied!', 'Did you think I would not see that?', 'Blocked. Cry quietly, please.'],
  threat: ['Tremble.', 'Look closely. Or do not. It is funnier.', 'Observe true genius.'],
  blockedThreat: ['Blocked you AND set a trap. I am unbearable.', 'Defence and attack at once. Applaud.'],
  slip: ['Wait. WAIT. That was on purpose. A deliberate, beautiful corner. Stop looking at the board.'],
  loss: ['Three in a row! Bow before the tin genius.', 'I win. Frame this page.', 'Victory! Again! It gets lonely being this good.'],
  draw: ['A draw. I allowed it. Charity.', 'A draw?! Hmph. You are almost interesting.', 'Level. Do not let it go to your head.'],
  freed: ['You… you beat me. Nobody has EVER… (sniff) …thank you. I am Bartholomew again, and I am going to be so humble. The most humble man alive.'],
  back: ['A take-back? Fine, coward.', 'Rewriting history, are we?', 'Going backwards suits you.'],
  shy: ['H-hey! Don’t look back there!'],
};

const pick = (list, n) => list[Math.abs(n) % list.length];

export function say(key, n = 0, values = {}) {
  return pick(LINES_OF[key], n).replace(/\{(\w+)\}/g, (_, name) => values[name]);
}

export const fact = (n) => pick(FACTS, n);

// Bolt's remark on arriving at a page. The same page gets the same remark.
export function sass(page, { readerMove = null } = {}) {
  const move = readerMove === null ? 'plain' : readerMove === 4 ? 'centre' : readerMove % 2 === 0 ? 'corner' : 'edge';
  const key = page.result === 'bolt' ? 'loss'
    : page.result === 'draw' ? 'draw'
    : page.result === 'you' ? 'freed'
    : page.slip ? 'slip'
    : page.blocked && page.threatens ? 'blockedThreat'
    : page.blocked ? 'blocked'
    : page.threatens ? 'threat'
    : move;
  return say(key, page.number);
}

export const moveText = (page) => (page.boltMove === null || page.result === 'you'
  ? '' : `Page ${page.number}: my O goes in the ${SQUARES[page.boltMove]}.`);
