// The order a house really goes up in, worked out from the very pieces of the finished house. No Three.js here.
// The plan is a list of acts: put one piece, or take one away. Pieces live in layers, each shown as a window over its own numbering:
//   fica      the house itself, never taken away
//   cru       bare plaster filling and unpainted wood, taken away when the finished one goes in
//   andaime   scaffold, taken down from the top
//   marca     stakes and cord          vala   trench and earth          mato   what grew on the lot
import { criarSorteio, bloco, pedra, mover, viga, tora, placa, limites } from '../gerador/base.js'
import { tingir } from '../gerador/materiais.js'

export const ETAPAS = [
  ['marcar', 'Marcar o lote com estacas e corda', 'Mark out the plot with stakes and cord'], ['cavar', 'Limpar o terreno e cavar', 'Clear the ground and dig'], ['fundacao', 'Fundação de pedra', 'Stone foundation'], ['paredes', 'Paredes, fiada a fiada', 'Walls, course by course'], ['vigas', 'Vigas do piso de cima', 'Upper floor joists'],
  ['esqueleto', 'Esqueleto de madeira', 'Timber frame'], ['enchimento', 'Enchimento do esqueleto', 'Infill the frame'], ['caibros', 'Estrutura do telhado', 'Roof structure'], ['ripas', 'Ripas', 'Battens'], ['cobertura', 'Cobertura', 'Roof covering'], ['esquadrias', 'Portas e janelas', 'Doors and windows'],
  ['reboco', 'Reboco e pintura', 'Plaster and paint'], ['desmontar', 'Desmontar o andaime', 'Take down the scaffold'], ['acabamento', 'Oficina e acabamentos', 'Finishing and workshop'], ['limpar', 'Limpar o canteiro', 'Clear the site'],
]
const DA_PARTE = { fundacao: 'fundacao', piso: 'fundacao', parede: 'paredes', chamine: 'paredes', frechal: 'paredes', vigamento: 'vigas', esqueleto: 'esqueleto', enchimento: 'enchimento', caibro: 'caibros', ripa: 'ripas', telha: 'cobertura', esquadria: 'esquadrias' }
export const CAMADAS = ['fica', 'cru', 'andaime', 'marca', 'vala', 'mato']
export const ANDAR = 1.45 // height between two decks of the scaffold
const unir = (solidos) => limites(solidos.flat())
const encosta = (a, b, f = 0.07) => [0, 1, 2].every((k) => a.min[k] <= b.max[k] + f && a.max[k] >= b.min[k] - f)

// What a piece is taken from, at the building site. Ready-made things come from home in the hands.
const materialDe = (p, telhado) => (p.tipo === 'bloco' || p.tipo === 'talhada' ? 'pedra' : p.tipo === 'telha' ? 'cobertura' : p.tipo === 'painel' ? 'barro' : p.tipo === 'viga' || p.tipo === 'andaime' ? 'madeira' : null)

// Which pieces touch something that already stands. A coarse grid of boxes keeps the search short.
function apoios() {
  const celulas = new Map(), chaves = (b, f) => { const l = []; for (let i = Math.floor((b.min[0] - f) / 0.8); i <= Math.floor((b.max[0] + f) / 0.8); i++) for (let j = Math.floor((b.min[2] - f) / 0.8); j <= Math.floor((b.max[2] + f) / 0.8); j++) l.push(i * 4096 + j); return l }
  return {
    por(caixas) { for (const b of caixas) for (const k of chaves(b, 0)) (celulas.get(k) ?? celulas.set(k, []).get(k)).push(b) },
    tem: (caixas) => caixas.some((b) => b.min[1] <= 0.22 || chaves(b, 0.07).some((k) => celulas.get(k)?.some((o) => encosta(b, o)))),
  }
}

export function planoDeObra(t, pecas) {
  const s = criarSorteio((t.semente ^ 0x5eed) >>> 0), camadas = Object.fromEntries(CAMADAS.map((c) => [c, []])), atos = [], chao = apoios()
  const casa = pecas.filter((p) => !p.flora).map((p) => ({ p, etapa: DA_PARTE[p.parte] ?? 'acabamento', caixas: p.solidos.map((f) => limites(f)), caixa: unir(p.solidos) }))
  // The walls say where the house stands; the scaffold goes around them.
  const paredes = casa.filter((q) => q.p.parte === 'parede'), m = unir(paredes.flatMap((q) => q.p.solidos)), muro = [m.min[0], m.max[0], m.min[2], m.max[2]]
  const caibros = casa.filter((q) => q.etapa === 'caibros'), beiral = caibros.length ? Math.min(...caibros.map((q) => q.caixa.min[1])) + 0.1 : m.max[1]
  const meio = [(muro[0] + muro[1]) / 2, (muro[2] + muro[3]) / 2]
  // Walls go up course by course, walking around; everything else in the order the mason of the generator counted.
  const centro = (q, k) => (q.caixa.min[k] + q.caixa.max[k]) / 2, volta = (q) => Math.atan2(centro(q, 2) - meio[1], centro(q, 0) - meio[0])
  // One slope of the roof at a time.
  const chave = (q) => (q.etapa === 'paredes' ? Math.floor((q.caixa.min[1] + 0.05) / 0.3) * 100 + volta(q) : q.etapa === 'cobertura' || q.etapa === 'ripas' || q.etapa === 'caibros' ? (centro(q, 2) > meio[1] + 0.05 ? 0 : 1000) + q.p.ordem : q.p.ordem)
  const nova = (camada, p, etapa, extra = {}) => { const q = { camada, i: camadas[camada].length, etapa, caixa: unir(p.solidos), caixas: p.solidos.map((f) => limites(f)), unidades: p.solidos.length, ...extra }; camadas[camada].push({ ...p, ordem: q.i + 1 }); return q }
  const por = (camada, p, etapa, extra) => { const q = nova(camada, p, etapa, extra); chao.por(q.caixas); atos.push({ ...q, modo: 'poe' }); return q }
  const tirar = (q, etapa) => atos.push({ ...q, etapa, modo: 'tira', unidades: 0, material: null })
  const peca = (tipo, solidos, tom, extra = {}) => ({ tipo, solidos, tom, musgo: 0.15, ...extra })

  // --- stakes and cord around the lot ---
  const u0 = muro[0] - 0.25, u1 = muro[1] + 0.25, v0 = muro[2] - 0.25, v1 = muro[3] + 0.25, cantos = [[u0, v1], [u1, v1], [u1, v0], [u0, v0]], marcas = []
  for (const [x, z] of cantos) marcas.push(por('marca', peca('viga', [tora(s, [x, -0.1, z], [x, 0.55, z], 0.08)], 0.5), 'marcar'))
  cantos.forEach(([x, z], k) => { const [a, b] = cantos[(k + 1) % 4]; marcas.push(por('marca', peca('painel', [tora(s, [x, 0.42, z], [a, 0.42, b], 0.05)], 1.1, { mat: 'tecido', cor: 0xb5443c }), 'marcar')) })

  // --- what grew there goes, then a trench is dug along the walls ---
  const mato = []
  for (let k = 0; k < 14; k++) {
    const x = s.entre(u0 + 0.3, u1 - 0.3), z = s.entre(v0 + 0.3, v1 - 0.3), toco = k % 5 === 0
    mato.push(nova('mato', toco ? peca('viga', [tora(s, [x, -0.05, z], [x, 0.24, z], 0.22)], 0.4) : peca('planta', Array.from({ length: 4 }, () => mover(pedra(s, 0.07, s.entre(0.2, 0.42), 0.07, { gasto: 0.4, lascas: 0 }), [x + s.mais(0.16), 0.11, z + s.mais(0.16)], [s.mais(0.4), 0, s.mais(0.4)])), 0.8, { cor: 0x7a8f45 }), 'cavar'))
  }
  mato.forEach((q) => tirar(q, 'cavar'))
  const vala = []
  cantos.forEach(([x, z], k) => {
    const [a, b] = cantos[(k + 1) % 4], n = Math.max(2, Math.round(Math.hypot(a - x, b - z) / 1.1))
    for (let i = 0; i < n; i++) {
      const cx = x + ((a - x) * (i + 0.5)) / n, cz = z + ((b - z) * (i + 0.5)) / n, w = Math.hypot(a - x, b - z) / n
      vala.push(por('vala', peca('bloco', [mover(bloco(w, 0.04, 0.42), [cx, 0.02, cz], [0, Math.atan2(-(b - z), a - x), 0])], 0.6, { mat: 'barro', cor: 0x5a4332 }), 'cavar'))
      // The earth dug out is thrown just outside, where whoever dug it stands.
      if (i % 2 === 0) { const l = Math.hypot(cx - meio[0], cz - meio[1]) || 1, ox = cx + ((cx - meio[0]) / l) * 0.5, oz = cz + ((cz - meio[1]) / l) * 0.5; vala.push(por('vala', peca('bloco', [mover(pedra(s, 0.55, 0.26, 0.42, { gasto: 0.5, lascas: 0 }), [ox + s.mais(0.1), 0.08, oz + s.mais(0.1)], [0, s.entre(0, 3), 0])], 0.75, { mat: 'barro', cor: 0x7d5f44 }), 'cavar')) }
    }
  })

  // --- the house, stage by stage, never a piece with nothing under or beside it ---
  const andaime = [], decks = []
  const subirAndaime = (ate) => {
    while (decks.length < Math.floor((beiral + 0.2) / ANDAR) && ate > ANDAR * (decks.length + 1) + 0.55) {
      const k = decks.length + 1, y = ANDAR * k, f = 0.66, xs = [muro[0] - f, muro[1] + f], zs = [muro[2] - f, muro[3] + f], postes = [...xs.flatMap((x) => zs.map((z) => [x, z])), ...xs.map((x) => [x, meio[1]]), ...zs.map((z) => [meio[0], z])]
      const etapa = atos.at(-1)?.etapa ?? 'paredes'
      for (const [x, z] of postes) andaime.push(por('andaime', peca('andaime', [tora(s, [x, k === 1 ? 0 : y - ANDAR, z], [x, y + 0.12, z], 0.09)], 0.42), etapa, { material: 'madeira', unidades: 1 }))
      for (const [a, b] of [[[xs[0], zs[1]], [xs[1], zs[1]]], [[xs[1], zs[1]], [xs[1], zs[0]]], [[xs[1], zs[0]], [xs[0], zs[0]]], [[xs[0], zs[0]], [xs[0], zs[1]]]]) andaime.push(por('andaime', peca('andaime', [-0.11, 0.11].map((d) => { const n = a[0] === b[0]; return viga(s, [a[0] + (n ? d : 0), y, a[1] + (n ? 0 : d)], [b[0] + (n ? d : 0), y, b[1] + (n ? 0 : d)], 0.05, 0.2) }), 0.5), etapa, { material: 'madeira', unidades: 2, deck: k }))
      // A ladder to the new deck.
      const x = muro[0] + 0.5 + (k % 2) * 0.7, z = zs[1] + 0.34
      andaime.push(por('andaime', peca('andaime', [...[-0.17, 0.17].map((d) => viga(s, [x + d, 0, z + 0.25], [x + d, y + 0.35, z - 0.2], 0.05)), ...Array.from({ length: Math.round(y / 0.3) }, (_, i) => viga(s, [x - 0.17, 0.25 + i * 0.3, z + 0.25 - ((0.25 + i * 0.3) / (y + 0.35)) * 0.45], [x + 0.17, 0.25 + i * 0.3, z + 0.25 - ((0.25 + i * 0.3) / (y + 0.35)) * 0.45], 0.035))], 0.46), etapa, { material: 'madeira', unidades: 3 }))
      decks.push(y)
    }
  }
  const PINTA = { enchimento: (p) => ({ ...p, mat: 'barro', cor: 0x9c7350, tom: 0.34 }), esquadrias: (p) => ({ ...p, cor: undefined }) }
  const crus = [], finais = []
  let resto = []
  for (const [etapa] of ETAPAS) {
    if (etapa === 'fundacao') { marcas.forEach((q) => tirar(q, etapa)) }
    // Plaster and paint go over what was left bare, in the same order.
    if (etapa === 'reboco') { for (const { cru, p } of finais) { tirar(cru, etapa); por('fica', p, etapa, { material: p.tipo === 'painel' ? 'barro' : null, unidades: p.solidos.length }) } continue }
    if (etapa === 'desmontar') { for (const q of [...andaime].reverse()) tirar(q, etapa); continue }
    if (etapa === 'limpar') { for (const q of [...vala].reverse()) tirar(q, etapa); continue }
    const fila = [...resto, ...casa.filter((q) => q.etapa === etapa).sort((a, b) => chave(a) - chave(b))]
    resto = []
    // Whoever has nothing to rest on waits for a neighbour.
    let andou = true
    while (fila.length && andou) {
      andou = false
      for (let i = 0; i < fila.length; i++) {
        const q = fila[i]
        if (!chao.tem(q.caixas)) continue
        fila.splice(i--, 1); andou = true
        const e = DA_PARTE[q.p.parte] ?? 'acabamento', onde = ETAPAS.findIndex((x) => x[0] === e) < ETAPAS.findIndex((x) => x[0] === etapa) ? etapa : e
        if (onde !== 'acabamento') subirAndaime(q.caixa.min[1])
        const cru = PINTA[onde] && (q.p.tipo === 'painel' || (q.p.parte === 'esquadria' && q.p.cor !== undefined && !q.p.mat))
        if (cru) { const c = por('cru', PINTA[q.p.tipo === 'painel' ? 'enchimento' : 'esquadrias'](q.p), onde, { material: materialDe(q.p), unidades: q.p.solidos.length }); crus.push(c); finais.push({ cru: c, p: q.p }) }
        else por('fica', q.p, onde, { material: onde === 'acabamento' || (onde === 'esquadrias') ? null : materialDe(q.p), unidades: q.p.solidos.length })
      }
    }
    resto = fila
  }
  // Nothing left over in any house tried; if something is, it still has to stand in the finished house.
  for (const q of resto) por('fica', q.p, 'acabamento', { material: null })
  atos.sort((a, b) => ordemDe(a.etapa) - ordemDe(b.etapa))
  return { atos, camadas, muro, beiral, decks, soltas: resto.length, flora: pecas.filter((p) => p.flora) }
}
const ordemDe = (e) => ETAPAS.findIndex((x) => x[0] === e)
