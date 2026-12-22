import { CELL, PX } from '../constants.js';

// 8x8 arcade-style font: two hex digits per row, most significant bit on the left
const GLYPHS = {
  0: '1c26636363321c00', 1: '0c1c0c0c0c0c3f00', 2: '3e63071e3c707f00', 3: '3f060c1e03633e00',
  4: '0e1e36667f060600', 5: '7e607e0303633e00', 6: '1e30607e63633e00', 7: '7f63060c18181800',
  8: '3c62723c4f433e00', 9: '3e63633f03063c00',
  A: '1c3663637f636300', B: '7e63637e63637e00', C: '1e33606060331e00', D: '7c66636363667c00',
  E: '3f30303e30303f00', F: '7f60607e60606000', G: '1f30606763331f00', H: '6363637f63636300',
  I: '3f0c0c0c0c0c3f00', J: '0303030303633e00', K: '63666c787c6e6700', L: '3030303030303f00',
  M: '63777f7f6b636300', N: '63737b7f6f676300', O: '3e63636363633e00', P: '7e6363637e606000',
  Q: '3e6363636f663d00', R: '7e6363677c6e6700', S: '3c66603e03633e00', T: '3f0c0c0c0c0c0c00',
  U: '6363636363633e00', V: '636363773e1c0800', W: '63636b7f7f776300', X: '63773e1c3e776300',
  Y: '3333331e0c0c0c00', Z: '7f070e1c38707f00', '!': '0707060c08001800',
};

/** Draw text on the 8x8 tile grid; (col, row) is the top-left tile of the canvas grid. */
export function drawText(ctx, text, col, row, color) {
  ctx.fillStyle = color;
  [...text].forEach((char, i) => {
    const glyph = GLYPHS[char];
    if (!glyph) return; // spaces
    for (let y = 0; y < 8; y++) {
      const bits = parseInt(glyph.slice(y * 2, y * 2 + 2), 16);
      for (let x = 0; x < 8; x++) {
        if (bits & (0x80 >> x)) {
          ctx.fillRect((col + i) * CELL + x * PX, row * CELL + y * PX, PX, PX);
        }
      }
    }
  });
}
