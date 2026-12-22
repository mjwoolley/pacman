// 16x16 pixel-art sprites, drawn at arcade resolution (one character = one arcade pixel).
import { COLORS, PX } from './constants.js';

const PALETTE = {
  r: '#FF0000', w: '#DEDEFF', y: '#FFFF00', g: '#00FF00', b: '#2121FF',
  o: '#FFB847', n: '#DE9751', c: '#00FFFF', t: '#47B8AE',
};

const canvasCache = new Map();

/** Draw a sprite centred on (x, y). `key` identifies the art for caching. */
function drawPixels(ctx, key, getRows, x, y, palette = PALETTE) {
  let canvas = canvasCache.get(key);
  if (!canvas) {
    const rows = getRows();
    canvas = document.createElement('canvas');
    canvas.width = rows[0].length;
    canvas.height = rows.length;
    const c = canvas.getContext('2d');
    rows.forEach((row, py) => {
      for (let px = 0; px < row.length; px++) {
        if (row[px] === '.') continue;
        c.fillStyle = palette[row[px]];
        c.fillRect(px, py, 1, 1);
      }
    });
    canvasCache.set(key, canvas);
  }
  const w = canvas.width * PX;
  const h = canvas.height * PX;
  ctx.drawImage(canvas, x - w / 2, y - h / 2, w, h);
}

// ---------------------------------------------------------------- Pac-Man

// 13x13, facing right
const PAC_CLOSED = [
  '....yyyyy....', '..yyyyyyyyy..', '.yyyyyyyyyyy.', '.yyyyyyyyyyy.',
  'yyyyyyyyyyyyy', 'yyyyyyyyyyyyy', 'yyyyyyyyyyyyy', 'yyyyyyyyyyyyy', 'yyyyyyyyyyyyy',
  '.yyyyyyyyyyy.', '.yyyyyyyyyyy.', '..yyyyyyyyy..', '....yyyyy....',
];
const PAC_HALF = [
  '....yyyyy....', '..yyyyyyyyy..', '.yyyyyyyyyyy.', '.yyyyyyyyyyy.',
  'yyyyyyyyyyyy.', 'yyyyyyyyy....', 'yyyyyy.......', 'yyyyyyyyy....', 'yyyyyyyyyyyy.',
  '.yyyyyyyyyyy.', '.yyyyyyyyyyy.', '..yyyyyyyyy..', '....yyyyy....',
];
const PAC_OPEN = [
  '....yyyyy....', '..yyyyyyyy...', '.yyyyyyyyy...', '.yyyyyyyy....',
  'yyyyyyyy.....', 'yyyyyyy......', 'yyyyyy.......', 'yyyyyyy......', 'yyyyyyyy.....',
  '.yyyyyyyy....', '.yyyyyyyyy...', '..yyyyyyyy...', '....yyyyy....',
];
const PAC_FRAMES = [PAC_CLOSED, PAC_HALF, PAC_OPEN];

const mirror = (rows) => rows.map((r) => [...r].reverse().join(''));
const transpose = (rows) => rows.map((_, i) => rows.map((r) => r[i]).join(''));

function orient(rows, dir) {
  if (dir.x < 0) return mirror(rows);
  if (dir.y > 0) return transpose(rows);
  if (dir.y < 0) return transpose(rows).reverse();
  return rows;
}

/** frame: 0 = closed, 1 = half open, 2 = wide open */
export function drawPacman(ctx, x, y, dir, frame) {
  drawPixels(ctx, `pac${frame}${dir.x},${dir.y}`, () => orient(PAC_FRAMES[frame], dir), x, y);
}

const BURST = [
  '......y......', '.y....y....y.', '..y...y...y..', '...y.....y...',
  '.............', '.............', 'yyy.......yyy', '.............',
  '.............', '...y.....y...', '..y...y...y..', '.y....y....y.', '......y......',
];
export const DEATH_FRAMES = 11;

// The mouth opens from the top and folds down both sides until nothing is left
function deathRows(frame) {
  if (frame === DEATH_FRAMES - 1) return BURST;
  const gap = ((frame + 1) / DEATH_FRAMES) * Math.PI;
  const pivotY = 6 + frame * 0.15;
  return PAC_CLOSED.map((row, y) => [...row].map((c, x) => {
    const angleFromUp = Math.abs(Math.atan2(x - 6, pivotY - y));
    return c === 'y' && angleFromUp >= gap ? 'y' : '.';
  }).join(''));
}

export function drawPacmanDeath(ctx, x, y, frame) {
  drawPixels(ctx, `death${frame}`, () => deathRows(frame), x, y);
}

// ---------------------------------------------------------------- Ghosts

const GHOST_BODY = [
  '................',
  '......BBBB......',
  '....BBBBBBBB....',
  '...BBBBBBBBBB...',
  '..BBBBBBBBBBBB..',
  '..BBBBBBBBBBBB..',
  '..BBBBBBBBBBBB..',
  '.BBBBBBBBBBBBBB.',
  '.BBBBBBBBBBBBBB.',
  '.BBBBBBBBBBBBBB.',
  '.BBBBBBBBBBBBBB.',
  '.BBBBBBBBBBBBBB.',
  '.BBBBBBBBBBBBBB.',
];
const GHOST_FEET = [
  ['.BB.BBB..BBB.BB.', '.B...BB..BB...B.', '................'],
  ['.BBBB.BBBB.BBBB.', '..BB...BB...BB..', '................'],
];

const EYE_SIDE = ['.ww.', 'wwww', 'wwbb', 'wwbb', '.ww.']; // looking right
const EYE_UP = ['.bb.', 'wbbw', 'wwww', 'wwww', '.ww.'];

function stamp(rows, art, x, y) {
  const out = rows.map((r) => [...r]);
  art.forEach((line, dy) => [...line].forEach((c, dx) => {
    if (c !== '.') out[y + dy][x + dx] = c;
  }));
  return out.map((r) => r.join(''));
}

function addEyes(rows, dir) {
  let eye = EYE_SIDE;
  let x = 4;
  let y = 4;
  if (dir.x < 0) { eye = mirror(EYE_SIDE); x = 2; }
  if (dir.y < 0) { eye = EYE_UP; x = 3; y = 2; }
  if (dir.y > 0) { eye = [...EYE_UP].reverse(); x = 3; y = 5; }
  return stamp(stamp(rows, eye, x, y), eye, x + 6, y);
}

const FRIGHT_EYES = ['FF..FF', 'FF..FF'];
const FRIGHT_MOUTH = ['.FF..FF..FF.', 'F..FF..FF..F'];

const EMPTY = Array(16).fill('.'.repeat(16));

export function drawGhost(ctx, x, y, color, dir, feet) {
  drawPixels(ctx, `ghost${color}${feet}${dir.x},${dir.y}`,
    () => addEyes([...GHOST_BODY, ...GHOST_FEET[feet]], dir), x, y, { ...PALETTE, B: color });
}

export function drawGhostEyes(ctx, x, y, dir) {
  drawPixels(ctx, `eyes${dir.x},${dir.y}`, () => addEyes(EMPTY, dir), x, y);
}

export function drawFrightenedGhost(ctx, x, y, white, feet) {
  drawPixels(ctx, `fright${white}${feet}`, () => {
    const body = [...GHOST_BODY, ...GHOST_FEET[feet]];
    return stamp(stamp(body, FRIGHT_EYES, 5, 5), FRIGHT_MOUTH, 2, 9);
  }, x, y, white ? { B: '#DEDEFF', F: '#FF0000' } : { B: '#2121FF', F: '#FFB897' });
}

// ---------------------------------------------------------------- Bonus fruit

const FRUIT = {
  CHERRY: [
    '................',
    '............nn..',
    '..........nnnn..',
    '........nn.n....',
    '.......n..n.....',
    '...rr.n...n.....',
    '..rrrnr..n......',
    '.rrrrrrr.n......',
    '.rrrrrr.rnrr....',
    '.rwrrrrrrnrrr...',
    '.rrwrrrrrrrrr...',
    '..rrrr.rwrrrr...',
    '.......rrwrrr...',
    '........rrrr....',
    '................',
    '................',
  ],
  STRAWBERRY: [
    '................',
    '.......w........',
    '....gggwggg.....',
    '...rgggggggr....',
    '..rrrrgggrrrr...',
    '..rwrrrgrrwrr...',
    '..rrrwrrrrrrr...',
    '..rrrrrrwrrwr...',
    '..rrwrrrrrrrr...',
    '...rrrrwrrwr....',
    '...rwrrrrrrr....',
    '....rrrwrrr.....',
    '.....rrrrr......',
    '......rrr.......',
    '................',
    '................',
  ],
  ORANGE: [
    '................',
    '........ggg.....',
    '.......ngggg....',
    '.......n.gg.....',
    '....oooonooo....',
    '...ooooonoooo...',
    '..oooooooooooo..',
    '..oooooooooooo..',
    '..oooooooooooo..',
    '..oooooooooooo..',
    '..oooooooooooo..',
    '...oooooooooo...',
    '...oooooooooo...',
    '.....ooooooo....',
    '................',
    '................',
  ],
  APPLE: [
    '................',
    '........nn......',
    '.......nn.......',
    '...rrr.n.rrr....',
    '..rrrrrnrrrrr...',
    '.rrrrrrrrrrrrr..',
    '.rrrrrrrrrrrrr..',
    '.rrrrrrrrrrrrr..',
    '.rrrrrrrrrrwrr..',
    '.rrrrrrrrrrwrr..',
    '..rrrrrrrrwrr...',
    '..rrrrrrrwrrr...',
    '...rrrrrrrrr....',
    '....rrr.rrr.....',
    '................',
    '................',
  ],
  MELON: [
    '......nnnn......',
    '........n.......',
    '........n.......',
    '.....tggggt.....',
    '....ggtggtgg....',
    '...gtggggggtg...',
    '..gggggtgggggg..',
    '..gtggggggtggg..',
    '..ggggtggggggt..',
    '..gggggggtgggg..',
    '..gtggtggggtgg..',
    '...ggggggtggg...',
    '....gtggggtg....',
    '.....ggtggg.....',
    '................',
    '................',
  ],
  GALAXIAN: [
    '................',
    '.......r........',
    '......rrr.......',
    '.b...rrrrr...b..',
    '.b..rryryrr..b..',
    '.b.rryyryyrr.b..',
    '.bbyyyyryyyybb..',
    '.bbbyyyryyybbb..',
    '..bbb.yry.bbb...',
    '...bb.yyy.bb....',
    '....b..y..b.....',
    '.......y........',
    '.......y........',
    '.......y........',
    '................',
    '................',
  ],
  BELL: [
    '................',
    '.......yy.......',
    '.....yyyyyy.....',
    '....yywyyyyy....',
    '...yywyyyyyyy...',
    '...yywyyyyyyy...',
    '...ywyyyyyyyy...',
    '..yywyyyyyyyyy..',
    '..yywyyyyyyyyy..',
    '..yywyyyyyyyyy..',
    '..yyyyyyyyyyyy..',
    '..yyyyyyyyyyyy..',
    '..cccccccwwccc..',
    '........ww......',
    '................',
    '................',
  ],
  KEY: [
    '................',
    '.....cccccc.....',
    '....cccccccc....',
    '....cc....cc....',
    '....cccccccc....',
    '.....cccccc.....',
    '.......ww.......',
    '.......w.w......',
    '.......w.ww.....',
    '.......w.w......',
    '.......w.ww.....',
    '.......w.w......',
    '.......www......',
    '........w.......',
    '................',
    '................',
  ],
};

export function drawFruit(ctx, x, y, name) {
  drawPixels(ctx, name, () => FRUIT[name], x, y);
}

// ---------------------------------------------------------------- Score popups

const MINI_DIGITS = {
  0: ['xxx', 'x.x', 'x.x', 'x.x', 'x.x', 'x.x', 'xxx'],
  1: ['.x.', 'xx.', '.x.', '.x.', '.x.', '.x.', 'xxx'],
  2: ['xxx', '..x', '..x', 'xxx', 'x..', 'x..', 'xxx'],
  3: ['xxx', '..x', '..x', '.xx', '..x', '..x', 'xxx'],
  4: ['x.x', 'x.x', 'x.x', 'xxx', '..x', '..x', '..x'],
  5: ['xxx', 'x..', 'x..', 'xxx', '..x', '..x', 'xxx'],
  6: ['xxx', 'x..', 'x..', 'xxx', 'x.x', 'x.x', 'xxx'],
  7: ['xxx', '..x', '..x', '.x.', '.x.', '.x.', '.x.'],
  8: ['xxx', 'x.x', 'x.x', 'xxx', 'x.x', 'x.x', 'xxx'],
};

/** Small points value left behind by an eaten ghost or fruit */
export function drawPoints(ctx, x, y, points, color) {
  drawPixels(ctx, `points${points}${color}`,
    () => MINI_DIGITS[0].map((_, row) => [...String(points)].map((d) => MINI_DIGITS[d][row]).join('.')),
    x, y, { x: color });
}

export function drawPellet(ctx, x, y) {
  drawPixels(ctx, 'pellet', () => [
    '..pppp..', '.pppppp.', 'pppppppp', 'pppppppp', 'pppppppp', 'pppppppp', '.pppppp.', '..pppp..',
  ], x, y, { p: COLORS.POWER_PELLET });
}
