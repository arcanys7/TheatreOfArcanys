// SEAT DESIGN: edit this file to change chair colours.
// row: 0 (front, A) to 11 (back, L). n: 0 (left) to 27 (right). Return a hex colour, or null to keep the model's red.
const FONT = ['010101111101101', '110101110101101', '011100100100011', '010101111101101', '110101101101101', '101101010010010', '011100010001110']; // A R C A N Y S
export function seatColor(row: number, n: number): number | null {
  const t = 8 - row, c = 26 - n;
  if (t >= 0 && t < 5 && c >= 0 && c % 4 < 3 && FONT[c / 4 | 0][t * 3 + (c % 4)] === '1') return 0xf1dcae;
  return null;
  // Other ideas (replace the lines above):
  // return (row + n) % 2 ? 0x1f6f8b : null;          // checkerboard
  // return n >= 7 && n <= 20 ? 0x3b2a6b : null;      // purple centre block
}
export const GLOW = { section: 0xff8a60, mine: 0xffd66b, friend: 0x55b8ff };
