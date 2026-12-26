// One person as one mesh: body, clothes, head, what they hold and what they work on. No Three.js here.
import { criarForma, PELE } from './forma.js'
import { medidas } from './corpo.js'
import { corpo } from './roupa.js'
import { cabeca } from './cabeca.js'
import { ferramenta, carga, bancada } from './objetos.js'

export function malhaDe(quem, nivel, { obj = null, leva = null, banca = null } = {}, base = null) {
  if (base && !obj && !leva && !banca) return base
  const r = { ...quem, pele: quem.pele | PELE }, F = criarForma(), m = medidas(r)
  if (!base) { corpo(F, r, m, nivel); cabeca(F, r, m, nivel) }
  if (obj) ferramenta(F, obj, nivel, m.P[11 * 3 + 1] - 0.04)
  if (leva) F.parte('carga', () => carga(F, leva, m, nivel))
  if (banca) bancada(F, banca, nivel)
  const extra = F.fechar()
  if (!base) return extra
  // Tools have their own vertices and normals. Only their indices move when added to an existing body.
  const juntar = (a, b) => { const v = new a.constructor(a.length + b.length); v.set(a); v.set(b, a.length); return v }
  const pronta = { n: base.n + extra.n, partes: { ...base.partes } }
  for (const [nome, pontos] of Object.entries(extra.partes)) pronta.partes[nome] = [...(base.partes[nome] ?? []), ...pontos.map((i) => i + base.n)]
  for (const k of ['pos', 'nor', 'cor', 'carne', 'osso', 'peso']) pronta[k] = juntar(base[k], extra[k])
  pronta.idx = juntar(base.idx, extra.idx.map((i) => i + base.n))
  return pronta
}
