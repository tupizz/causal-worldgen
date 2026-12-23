// The heart of the engine: numbers that depend only on the place, and layers worked out on demand. No Three.js here.
import { criarSorteio } from '../gerador/base.js'

// Same seed, channel and cell: same number, in any order, on any machine.
export const misturar = (semente, i, j = 0) => {
  let h = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul(semente | 0, 974634777)
  h = Math.imul(h ^ (h >>> 15), 2246822519)
  h = Math.imul(h ^ (h >>> 13), 3266489917)
  return (h ^ (h >>> 16)) >>> 0
}
export const sorteioEm = (semente, canal, i, j = 0) => criarSorteio(misturar(semente * 131 + canal, i, j))
export const limitar = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
export const degrau = (a, b, v) => { const t = limitar((v - a) / (b - a)); return t * t * (3 - 2 * t) }
export const mistura = (a, b, t) => a + (b - a) * t

const GX = Float64Array.from({ length: 256 }, (_, i) => Math.cos((i / 256) * Math.PI * 2)), GZ = Float64Array.from({ length: 256 }, (_, i) => Math.sin((i / 256) * Math.PI * 2))
// Smooth noise from about -1 to 1, one bump per unit.
export function criarRuido(semente) {
  const g = (i, j, x, z) => { const k = misturar(semente, i, j) & 255; return GX[k] * x + GZ[k] * z }
  return (x, z) => {
    const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * u * (u * (u * 6 - 15) + 10), b = v * v * v * (v * (v * 6 - 15) + 10)
    const p = g(i, j, u, v), q = g(i + 1, j, u - 1, v), r = g(i, j + 1, u, v - 1), t = g(i + 1, j + 1, u - 1, v - 1), c = p + (q - p) * a
    return (c + (r + (t - r) * a - c) * b) * 1.5
  }
}

// A layer cuts the endless world into square cells and works each one out the first time somebody asks.
// It may read other layers, never itself: a circle of questions stops with the names of who asked.
const FAZENDO = Symbol('fazendo')
export function criarCamadas({ guarda = 5000 } = {}) {
  const pilha = []
  return (nome, tamanho, fazer) => {
    const feitas = new Map()
    const em = (i, j) => {
      const k = i * 2097152 + j, v = feitas.get(k)
      if (v !== undefined && v !== FAZENDO) return v
      if (v === FAZENDO) throw new Error(`camada em círculo: ${[...pilha, nome].join(' > ')} (${i}, ${j})`)
      feitas.set(k, FAZENDO)
      pilha.push(nome)
      let r
      try { r = fazer(i, j) } catch (e) { feitas.delete(k); throw e } finally { pilha.pop() }
      feitas.set(k, r)
      // Forgetting is always safe: the same cell comes out the same again.
      if (feitas.size > guarda) { let n = feitas.size - guarda * 0.7; for (const [c, w] of feitas) { if (n-- <= 0) break; if (w !== FAZENDO) feitas.delete(c) } }
      return r
    }
    return { nome, tamanho, em, no: (x, z) => em(Math.floor(x / tamanho), Math.floor(z / tamanho)) }
  }
}

// How levelled things (rivers, roads, lots) share the ground where they overlap: whoever is nearest wins, without a step.
export const peso = (b) => (b * b) / (1.002 - b)
