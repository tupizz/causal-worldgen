// The mist of a square of land, for the page: how high its top lies and how thick it gets, at a point every eight metres. No Three.js.
import { degrau } from '../engine/nucleo.js'

export const CELA = 8, FINO = 4 // what the page draws has a point every four, or a stream would slip between two of them
// Two numbers for each point, the rim included, so that two squares agree on the line between them.
export function nevoaDoPedaco(m, x0, z0, lado) {
  const n = lado / CELA + 1, r = new Float32Array(n * n * 2), W = n + 6, altos = new Float32Array(W * W).fill(NaN)
  // Each point asks about the land around it, so the same heights come up nine times over.
  const macro = (x, z) => { const o = (x - x0) / CELA + 3 + ((z - z0) / CELA + 3) * W, h = altos[o]; return h === h ? h : (altos[o] = m.terra.macro(x, z)) }
  for (let b = 0, o = 0; b < n; b++) for (let a = 0; a < n; a++, o += 2) { const q = m.neblina.em(x0 + a * CELA, z0 + b * CELA, macro); r[o] = q.topo; r[o + 1] = q.forca }
  return r
}

// Moving water stirs the air: over it the mist is thin and takes the light blue of the water, and it thickens and whitens across the
// banks. It is settled here, in the map, so that the bed, the water, a wheel, a bridge and the reeds of one place all stand in the same mist.
const FINA = 0.3, CHEIA = 5 // what is left over water, and how far from it the mist is whole again
const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer)
// A number in the sixteen bits the graphics card reads. Below a thousandth it is nothing.
const meia = (v) => { f32[0] = v; const b = u32[0], e = ((b >>> 23) & 255) - 112; return e <= 0 ? 0 : ((b >>> 16) & 0x8000) | (e << 10) | ((b >>> 13) & 1023) }
// The same two numbers ready for the card, given how far each point is from water, and how much of the blue the mist has there.
export function nevoaFina(nevoa, agua, lado) {
  const n = lado / FINO + 1, m = lado / CELA + 1, k = CELA / FINO, r = new Uint16Array(n * n * 4)
  for (let b = 0, o = 0; b < n; b++) for (let a = 0; a < n; a++, o += 4) {
    const i = Math.min(m - 2, Math.floor(a / k)), j = Math.min(m - 2, Math.floor(b / k)), u = a / k - i, v = b / k - j, q = (i + j * m) * 2, w = q + m * 2
    const ler = (c) => (nevoa[q + c] * (1 - u) + nevoa[q + 2 + c] * u) * (1 - v) + (nevoa[w + c] * (1 - u) + nevoa[w + 2 + c] * u) * v
    const seco = degrau(-0.5, CHEIA, agua[a + b * n])
    r[o] = meia(ler(0)); r[o + 1] = meia(ler(1) * (FINA + (1 - FINA) * seco)); r[o + 2] = meia(1 - seco)
  }
  return r
}
