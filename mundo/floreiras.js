// The flowers of every building in sight in one draw. Each building used to bring its own, and to the processor a draw of three flowers costs
// as much as one of a whole wood. A building keeps a mesh of its flowers only for its portrait, on a layer the camera of the world does not see.
import { soltar } from './soltar.js'

export const DO_RETRATO = 1
export function criarFloreiras(figuras, cena) {
  let malha = null, cabem = 0, donos = []
  return {
    // A mesh for the portrait of a building: `dados` are its flowers around it, turned the way the world is.
    guardar(dados, giro) {
      const m = figuras.malha(dados, { comSombra: false })
      m.rotation.y = -giro; m.layers.set(DO_RETRATO); m.userData.dados = dados
      return m
    },
    // `obras`: everything that is built. Does nothing while the same buildings show their flowers.
    juntar(obras) {
      let n = 0, outros = false, total = 0
      for (const o of obras) if (o.flores && o.flora.visible && o.malha.grupo.visible) { if (donos[n] !== o) { outros = true; donos[n] = o } n++; total += o.flores.userData.dados.length }
      if (!outros && n === donos.length) return
      donos.length = n
      if (!n) { if (malha) malha.visible = false; return }
      if (total > cabem) {
        if (malha) { cena.remove(malha); soltar(malha.geometry) }
        cabem = Math.ceil(total / 8 / 64 + 1) * 64 * 8
        malha = figuras.malha(new Float32Array(cabem), { comSombra: false }); cena.add(malha)
      }
      // Counted from the first of them, so places far from the middle of the world lose nothing.
      const b = malha.geometry.attributes.onde.data, { x, y, z } = donos[0]
      let q = 0
      for (const o of donos) { const d = o.flores.userData.dados; b.array.set(d, q); for (let i = q; i < q + d.length; i += 8) { b.array[i] += o.x - x; b.array[i + 1] += o.y - y; b.array[i + 2] += o.z - z } q += d.length }
      b.clearUpdateRanges(); b.addUpdateRange(0, total); b.needsUpdate = true
      malha.geometry.instanceCount = total / 8; malha.position.set(x, y, z); malha.visible = true
    },
  }
}
