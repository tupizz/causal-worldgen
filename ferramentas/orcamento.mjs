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
// Time moves with whatever else the machine is doing, so it is never compared in milliseconds: each frame is counted against a
// fixed piece of work measured in the same page, over several short rounds.
// Graphics card: a whole frame, waited for, in pieces of the fixed load of `medidor.mjs` (`emCargas`). Seen on an M5 Max with
// the machine busy: 6.2 to 7.2 by the village and 5.8 to 6.4 from far.
export const TETO_GPU = { vila: 8.5, longe: 8 }
// The builder's game on a phone, at the three moments of `medir-jogo.mjs`: draw calls and thousands of triangles of one whole frame,
// and the processor time of its main thread, slowed 4x, in pieces of the fixed work of that file. Calls are what that time is
// mostly made of: draw things together before raising them. Triangles are what the graphics card of a phone feels: each pass gets
// only what it can see (`cena/recorte.js`). The halfway moment can end up finished while it is measured, so it shares that ceiling.
// Seen on an M5 Max: 99, 241 and 270 calls; 319, 1370 and 1806 thousand triangles; 0.19, 0.24 and 0.18 pieces at most.
export const ORCAMENTO_JOGO = {
  comeco: { chamadas: 130, tri: 600, cargas: 0.21 },
  meio: { chamadas: 300, tri: 2000, cargas: 0.29 },
  pronta: { chamadas: 300, tri: 2000, cargas: 0.22 },
}
