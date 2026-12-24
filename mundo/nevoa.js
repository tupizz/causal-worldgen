// The mist of a square of land, for the page: how high its top lies and how thick it gets, at a point every eight metres. No Three.js.
export const CELA = 8
// Two numbers for each point, the rim included, so that two squares agree on the line between them.
export function nevoaDoPedaco(m, x0, z0, lado) {
  const n = lado / CELA + 1, r = new Float32Array(n * n * 2), W = n + 6, altos = new Float32Array(W * W).fill(NaN)
  // Each point asks about the land around it, so the same heights come up nine times over.
  const macro = (x, z) => { const o = (x - x0) / CELA + 3 + ((z - z0) / CELA + 3) * W, h = altos[o]; return h === h ? h : (altos[o] = m.terra.macro(x, z)) }
  for (let b = 0, o = 0; b < n; b++) for (let a = 0; a < n; a++, o += 2) { const q = m.neblina.em(x0 + a * CELA, z0 + b * CELA, macro); r[o] = q.topo; r[o + 1] = q.forca }
  return r
}
