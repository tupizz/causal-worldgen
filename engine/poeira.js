// Dust: what raises it, how much and of what. No drawing in here.
// Feet raise it only from bare, dry earth; tools raise it from whatever they work on. No cart moves in this world, so none does here.
import { degrau, limitar } from './nucleo.js'

export const DE = { terra: 0, madeira: 1, pedra: 2 } // earth, wood, stone
// How dry and bare the ground is, from 0 (grass, paving, mud) to 1. In metres: `via` to the edge of a road, `lote` to that of a house,
// `acesso` to that of a trodden path, all below zero inside; `agua` to the nearest shore. `calcado`, `umido` and `orvalho` go from 0 to 1.
export function terraSeca({ via = 9, lote = 9, acesso = 9, agua = 9, calcado = 0, umido = 0, orvalho = 0 }) {
  const nua = Math.max(1 - degrau(-0.35, 0.25, via), (1 - degrau(-0.1, 0.5, lote)) * 0.8, (1 - degrau(-0.3, 0.1, acesso)) * 0.8)
  return limitar(nua * (1 - degrau(0.2, 0.6, calcado)) * (1 - degrau(0.55, 0.85, umido)) * degrau(0.4, 1.6, agua) * (1 - orvalho))
}
// Strokes that raise dust: at which part of the stroke, of what, and how much. `chao`: only as far as the ground there is dry.
export const GOLPES = {
  serrar: { u: 0.5, de: DE.madeira, forca: 0.55 },
  rachar: { u: 0.74, de: DE.madeira, forca: 0.4 },
  quebrar: { u: 0.74, de: DE.pedra, forca: 1 },
  cavar: { u: 0.72, de: DE.terra, forca: 0.9, chao: true },
  capinar: { u: 0.74, de: DE.terra, forca: 0.45, chao: true },
  varrer: { u: 0.1, de: DE.terra, forca: 0.6 },
}
// Whether the stroke went past the moment `quando` between two frames, for parts of a cycle that starts over at 1.
export const passouPor = (antes, agora, quando) => (agora >= antes ? antes < quando && agora >= quando : agora + 1 - antes < 0.5 && (antes < quando || agora >= quando))
