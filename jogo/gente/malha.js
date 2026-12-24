// One person as one mesh: body, clothes, head, what they hold and what they work on. No Three.js here.
import { criarForma, PELE } from './forma.js'
import { medidas } from './corpo.js'
import { corpo } from './roupa.js'
import { cabeca } from './cabeca.js'
import { ferramenta, carga, bancada } from './objetos.js'

export function malhaDe(quem, nivel, { obj = null, leva = null, banca = null } = {}) {
  const r = { ...quem, pele: quem.pele | PELE }, F = criarForma(), m = medidas(r)
  corpo(F, r, m, nivel); cabeca(F, r, m, nivel)
  if (obj) ferramenta(F, obj, nivel, m.P[11 * 3 + 1] - 0.04)
  if (leva) F.parte('carga', () => carga(F, leva, m, nivel))
  if (banca) bancada(F, banca, nivel)
  return F.fechar()
}
