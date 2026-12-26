// The engine: one seed and four dials in, an endless world out. It has no drawing in it and no borders.
//   const mundo = criarEngine({ semente: 7, ajustes: { agua: 0.5, serra: 0.5, mata: 0.5, gente: 0.5 } })
//   mundo.solo(x, z)       height of the ground, in metres
//   mundo.ler(x, z)        everything known about that point: water, road, lot, climate
//   mundo.porque(x, z, hora)     what is there and why; with an hour, also the mist lying there at that hour
//   mundo.vilas(x, z, r)   villages around a point; mundo.planta(vila) gives its lots
//   mundo.mato.arvores(x, z, lado)   trees of a square of land
//   mundo.gente(vila)      who walks where in that village, and what for
// `lingua` is 'pt' (the default) or 'en' and changes only the words.
import { criarCamadas } from './nucleo.js'
import { criarTerra } from './terra.js'
import { criarPovo } from './povo.js'
import { REGRAS } from './regras.js'
import { criarMato } from './mato.js'
import { criarPorque } from './porque.js'
import { criarNeblina } from './neblina.js'
import { criarGente } from './gente.js'
import { falar } from './lingua.js'

export const AJUSTES = { agua: 0.5, serra: 0.5, mata: 0.5, gente: 0.5 }
export function criarEngine({ semente = 1, ajustes = {}, regras = REGRAS, lingua = 'pt', partida } = {}) {
  const a = { ...AJUSTES, ...ajustes }, diz = falar(lingua), camada = criarCamadas(), terra = criarTerra({ semente, ajustes: a, camada }), povo = criarPovo({ semente, ajustes: a, camada, terra, regras, diz, partida })
  const { solo, V, T } = povo, { P } = terra, porque = criarPorque({ terra, povo, diz }), mato = criarMato({ semente, ajustes: a, terra, povo }), neblina = criarNeblina({ terra, povo, diz })
  return {
    semente, ajustes: a, lingua, diz, camada, terra, povo, solo, P, V, T, mato, neblina, gente: criarGente({ semente, terra, povo, mato, diz }),
    porque(x, z, hora) { const r = porque(x, z), n = hora === undefined ? null : neblina.porque(x, z, hora); return n ? { ...r, razoes: [...r.razoes, n] } : r },
    ler(x, z) { const altura = solo(x, z); return { altura, agua: { ...P }, via: { ...V }, lote: { ...T }, clima: { ...terra.clima(x, z) }, rocha: terra.rocha(x, z) } },
    vilas: (x, z, raio = 250) => povo.vilasPerto(Math.floor(x / 230), Math.floor(z / 230), Math.ceil(raio / 230)).filter((v) => Math.hypot(v.x - x, v.z - z) < raio),
    planta: (v) => povo.planta.em(v.i, v.j),
  }
}
