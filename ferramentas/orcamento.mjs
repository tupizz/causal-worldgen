// What each part of the world may cost, seen at 1440x900 (2x) on world 2. Triangles (thousands) and draw calls are the same on every
// machine; whoever needs more has to make room somewhere first, or raise the number here and say why.
export const ORCAMENTO = {
  vila: {
    terreno: [290, 10], agua: [32, 8], plantas: [42, 46], predios: [620, 46], pessoas: [60, 70], nuvens: [2, 4], sombras: [520, 125], total: [1550, 290],
  },
  longe: {
    terreno: [540, 20], agua: [28, 14], plantas: [40, 40], predios: [75, 20], pessoas: [3, 6], nuvens: [2, 4], sombras: [80, 40], total: [760, 125],
  },
}
// Time moves with whatever else the machine is doing, so it only catches the gross: milliseconds of graphics card for a whole frame,
// in the best tenth of the frames: a whole frame at 60 a second, on the machine the budgets were set on (M5 Max).
export const TETO_GPU = { vila: 16, longe: 14 }
// The builder's game on a phone, at the three moments of `medir-jogo.mjs`: draw calls and thousands of triangles of one whole frame,
// and its time for the processor slowed 4x, counted in pieces of fixed work timed in the same page. Calls are what that time
// is mostly made of: draw things together before raising them. Seen on an M5 Max: 336 calls, and 0.4 to 0.6 pieces at most.
export const ORCAMENTO_JOGO = {
  comeco: { chamadas: 370, tri: 6600, cargas: 0.8 },
  meio: { chamadas: 370, tri: 6900, cargas: 0.9 },
  pronta: { chamadas: 360, tri: 5700, cargas: 0.5 },
}
