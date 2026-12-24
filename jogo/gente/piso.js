// The height people walk on in the builder's village: the ground (or the bridge) and, where one has been laid, the paving stone on top of it.
import { limites } from '../../gerador/base.js'

export function criarPiso(vila, sim) {
  const casas = new Map(), chave = (i, j) => i * 4096 + j
  vila.pecas.forEach((p, i) => {
    if (p.tipo !== 'laje' || !p.solidos) return
    const l = limites(p.solidos[0]), x = (l.min[0] + l.max[0]) / 2, z = (l.min[2] + l.max[2]) / 2
    // Stones high above the ground belong to a roof or a wall, not to the way.
    if (l.max[1] - vila.relevo(x, z) > 0.25 && !(Math.abs(z - vila.ponte.z) < 1.3 && l.max[1] - vila.ponte.alto(x - vila.ponte.x) < 0.25)) return
    // A little wider than the stone, so feet do not drop into every joint.
    const c = { i, x0: l.min[0] - 0.1, x1: l.max[0] + 0.1, z0: l.min[2] - 0.1, z1: l.max[2] + 0.1, y: l.max[1] }
    for (let a = Math.floor(c.x0); a <= Math.floor(c.x1); a++) for (let b = Math.floor(c.z0); b <= Math.floor(c.z1); b++) (casas.get(chave(a, b)) ?? casas.set(chave(a, b), []).get(chave(a, b))).push(c)
  })
  return (x, z) => {
    const base = sim.mapa.altura(x, z)
    let y = base
    for (const c of casas.get(chave(Math.floor(x), Math.floor(z))) ?? []) if (sim.quando[c.i] >= 0 && x >= c.x0 && x <= c.x1 && z >= c.z0 && z <= c.z1 && c.y > y && c.y - base < 0.25) y = c.y
    return y
  }
}
