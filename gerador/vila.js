// The village plan: river, roads and square first, then one building per lot, then whatever still fits.
import { criarSorteio, pedra, placa, torneado, mover, pousar, limites } from './base.js'
import { gerarTorre, VASO, TOM } from './torre.js'
import * as obras from './obras.js'
import { OFICIOS } from './oficios.js'
import { ESPECIES } from './flora.js'
import { PEDRAS, REBOCOS, MADEIRAS } from './materiais.js'

export const TIPOS_VILA = ['planta', 'vaso', 'telha', 'painel', 'viga', 'talhada', 'bloco', 'laje']

const NOMES = [['Vale', 'Ribeira', 'Ponte', 'Monte', 'Fonte', 'Porto', 'Aldeia'], ['do Moinho', 'dos Frades', 'do Sino', 'da Cruz', 'do Lobo', 'da Pedra', 'das Hortas', 'do Ferreiro']]
export const VILAS = [{ semente: 4 }, { semente: 19 }, { semente: 58 }].map(completar)
export const vilaAleatoria = (semente) => completar({ semente })

function completar({ semente }) {
  const s = criarSorteio(semente * 104729 + 7)
  return { semente, nome: `${s.um(NOMES[0])} ${s.um(NOMES[1])}` }
}

// `nova` builds a sound watchtower where the old village keeps a ruin.
export function gerarVila(receita, { nova = false } = {}) {
  const s = criarSorteio(receita.semente * 31 + 1)
  const pecas = [], terrenos = [], avulsas = [], ocupado = []

  // --- river, running from the back right to the front left of the view ---
  const fase = s.entre(0, 6.28), onda = s.entre(0.5, 0.95), FIM = 19
  const rio = (z) => 7.2 + Math.sin(z * 0.17 + fase) * onda - Math.sin(fase) * onda
  const meiaAgua = (z) => 2.25 + Math.sin(z * 0.41 + fase * 2) * 0.22
  const naAgua = (x, z, folga = 0) => Math.abs(x - rio(z)) < meiaAgua(z) + folga && Math.abs(z) < FIM + 1

  // --- roads as polylines, square as a disc ---
  const praca = { x: -4 + s.mais(0.5), z: s.mais(0.4), r: 3.5 }
  const estradaZ = (x) => (1 - Math.cos((x - 7.2) * 0.17)) * s0
  const s0 = s.entre(-0.5, 0.5)
  const IGREJA = { x: -2.7 + s.mais(0.3), z: -15.4 + s.mais(0.2), L: 11.6, D: 5.4, giro: s.mais(0.03) }, PORTA = [IGREJA.x + 4.1, IGREJA.z + 3.3]
  const linha = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n))
  const estradas = [
    { larg: 2.1, pontos: linha(60, (t) => { const x = -18 + t * 36; return [x, estradaZ(x)] }) },
    // Up to the church door, and down along the river without stepping into it.
    { larg: 1.7, pontos: linha(24, (t) => [praca.x + (PORTA[0] - praca.x) * t ** 1.8, praca.z - 2.5 + (PORTA[1] - praca.z + 2.5) * t]) },
    { larg: 1.7, pontos: linha(30, (t) => { const z = praca.z + 2.4 + t * 13.5; return [Math.min(praca.x + 1.5 + t * 4 + Math.sin(t * 3) * 0.6, rio(z) - meiaAgua(z) - 1.9), z] }) },
  ]
  const naEstrada = (x, z, folga = 0) => Math.hypot(x - praca.x, z - praca.z) < praca.r + folga || estradas.some((e) => e.pontos.some(([a, b]) => Math.hypot(x - a, z - b) < e.larg / 2 + folga))

  const cantosDe = ({ x, z, L, D, giro }, folga = 0) => [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => {
    const u = a * (L / 2 + folga), v = b * (D / 2 + folga)
    return [x + u * Math.cos(giro) + v * Math.sin(giro), z - u * Math.sin(giro) + v * Math.cos(giro)]
  })
  const dentro = (t, x, z, folga = 0) => {
    const dx = x - t.x, dz = z - t.z, c = Math.cos(t.giro), k = Math.sin(t.giro)
    return Math.abs(dx * c - dz * k) < t.L / 2 + folga && Math.abs(dx * k + dz * c) < t.D / 2 + folga
  }
  const encostam = (a, b, folga) => {
    const A = cantosDe(a, folga), B = cantosDe(b)
    for (const [p, q] of [[A[0], A[1]], [A[1], A[2]], [B[0], B[1]], [B[1], B[2]]]) {
      const n = [q[1] - p[1], p[0] - q[0]], ver = (C) => C.map((c) => c[0] * n[0] + c[1] * n[1])
      const x = ver(A), y = ver(B)
      if (Math.max(...x) < Math.min(...y) || Math.max(...y) < Math.min(...x)) return false
    }
    return true
  }
  const beira = (t) => { const c = cantosDe(t, 0.15), p = [...c]; c.forEach((a, i) => { const b = c[(i + 1) % 4]; for (let k = 1; k < 6; k++) p.push([a[0] + ((b[0] - a[0]) * k) / 6, a[1] + ((b[1] - a[1]) * k) / 6]) }); return p }
  const cabe = (t, { rioOk = false, folga = 0.95, rua = 0.42 } = {}) => !terrenos.some((o) => encostam(t, o, folga)) && beira(t).every(([x, z]) => (rioOk || !naAgua(x, z, 0.5)) && !naEstrada(x, z, rua))
  const livre = (x, z, folga) => !naAgua(x, z, folga) && !naEstrada(x, z, folga) && !terrenos.some((t) => dentro(t, x, z, folga)) && !ocupado.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + folga)
  const atrasoDe = (x, z) => 2.6 + Math.hypot(x - praca.x, z - praca.z) * 0.3

  // --- relief: level where people build and walk, gentle swells elsewhere, and a bed for the river ---
  const ondas = Array.from({ length: 7 }, (_, i) => { const a = s.entre(0, 6.28), f = 0.34 + i * 0.17; return [Math.cos(a) * f, Math.sin(a) * f, s.entre(0, 6.28), 1 / (1 + i * 0.55)] })
  const degrau = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
  const doLote = (t, x, z) => { const dx = x - t.x, dz = z - t.z, c = Math.cos(t.giro), k = Math.sin(t.giro); return Math.hypot(Math.max(0, Math.abs(dx * c - dz * k) - t.L / 2), Math.max(0, Math.abs(dx * k + dz * c) - t.D / 2)) }
  let malhaDeRelevo = null
  const PASSO = 0.5, MEIO = 24, NR = (MEIO * 2) / PASSO + 1
  // Called once every lot is taken: swells rise only away from buildings, roads and the square.
  const moldarRelevo = () => {
    const secos = terrenos.filter((t) => t.tipo !== 'ponte'), pts = estradas.flatMap((e) => e.pontos.filter((_, i) => i % 2 === 0).map(([a, b]) => [a, b, e.larg / 2 + 0.35]))
    malhaDeRelevo = { morro: new Float32Array(NR * NR), seco: new Float32Array(NR * NR) }
    for (let j = 0; j < NR; j++) for (let i = 0; i < NR; i++) {
      const x = i * PASSO - MEIO, z = j * PASSO - MEIO
      let d = Math.hypot(x - praca.x, z - praca.z) - praca.r - 0.2, l = 9
      for (const [a, b, r] of pts) { const e = Math.hypot(x - a, z - b) - r; if (e < d) d = e }
      for (const t of secos) l = Math.min(l, doLote(t, x, z))
      for (const [a, b, r] of ocupado) d = Math.min(d, Math.hypot(x - a, z - b) - r)
      for (const a of avulsas) if (a.tipo !== 'barco') d = Math.min(d, Math.hypot(x - a.x, z - a.z) - 1.6)
      const soma = ondas.reduce((m, [a, b, f, p]) => m + Math.sin(x * a + z * b + f) * p, 0) / 2.4
      const perto = Math.min(d, l), agua = Math.abs(x - rio(z)) - meiaAgua(z)
      malhaDeRelevo.morro[i + j * NR] = (0.1 + 0.36 * soma) * degrau(0.3, 2.6, perto) * degrau(0.2, 2, agua) * (1 - degrau(18.5, 22.5, Math.hypot(x, z * 1.05)))
      malhaDeRelevo.seco[i + j * NR] = l
    }
  }
  const NIVEL = -0.22, LEITO = 0.78
  const relevo = (x, z) => {
    if (!malhaDeRelevo) return 0
    const u = Math.min(NR - 1.001, Math.max(0, (x + MEIO) / PASSO)), v = Math.min(NR - 1.001, Math.max(0, (z + MEIO) / PASSO)), i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, o = i + j * NR
    const ler = (g) => (g[o] * (1 - fu) + g[o + 1] * fu) * (1 - fv) + (g[o + NR] * (1 - fu) + g[o + NR + 1] * fu) * fv
    const d = Math.abs(x - rio(z)) - meiaAgua(z) + 0.09 * Math.sin(z * 2.3 + fase) + 0.05 * Math.sin(z * 5.1 - fase * 3)
    // The bank drops steeply at first, then the bed flattens out.
    const cava = d > 0.32 ? 0 : (1 - (1 - Math.min(1, (0.32 - d) / 1.7)) ** 3) * degrau(0, 0.22, ler(malhaDeRelevo.seco)) * (1 - degrau(19, 21, Math.abs(z)))
    return ler(malhaDeRelevo.morro) - cava * LEITO
  }

  let id = 0
  const abrir = (tipo, t, { nome, ...extra } = {}) => {
    terrenos.push({ ...t, tipo, nome, id: ++id })
    return obras.abrirObra(s, pecas, { x: t.x, z: t.z, giro: t.giro, atraso: atrasoDe(t.x, t.z), id, ...extra })
  }
  // The same colour, a shade lighter, darker, warmer or colder.
  const variar = (hex, k = 0.05) => { const l = 1 + s.mais(k), q = s.mais(k * 0.5); return [16, 8, 0].reduce((v, d, i) => v | (Math.min(255, Math.round(((hex >> d) & 255) * (l + (i ? -q : q)))) << d), 0) }
  // Try the ideal spot, then slide around it until the lot is clear of water, roads and neighbours.
  const encaixar = (t, opcoes) => {
    for (let i = 0; i < 60; i++) {
      const r = i * 0.06, a = i * 2.4
      const novo = { ...t, x: t.x + Math.cos(a) * r, z: t.z + Math.sin(a) * r }
      if (cabe(novo, opcoes)) return novo
    }
    return null
  }

  // --- landmarks ---
  const zPonte = estradaZ(7.2)
  const travessia = obras.ponte(obras.abrirObra(s, pecas, { x: rio(zPonte), z: zPonte, atraso: 2.5, id: ++id, paleta: { pedra: PEDRAS.calcario, musgo: 0.75, argamassa: 0xbfb49c } }), { vao: meiaAgua(zPonte) * 2 })
  terrenos.push({ x: rio(zPonte), z: zPonte, L: travessia.meia * 2, D: 3, giro: 0, tipo: 'ponte', id })
  const naPonte = (x, z, folga = 0) => Math.abs(x - rio(zPonte)) < travessia.meia + folga && Math.abs(z - zPonte) < 1.5 + folga

  const sitio = (tipo, ideal, opcoes, extra) => { const t = encaixar(ideal, opcoes); return t && { t, o: abrir(tipo, t, extra) } }
  obras.igreja(abrir('igreja', IGREJA, { paleta: { pedra: PEDRAS.calcario, telhado: 'ardosia', madeira: MADEIRAS.escuro, tinta: 0x7b3f38, musgo: 0.35 } }))

  // The wheel must reach the water, so this lot only slides along the bank.
  const desvios = Array.from({ length: 30 }, (_, i) => -5.6 + (i % 2 ? 1 : -1) * i * 0.1)
  const moinho = desvios.map((z) => ({ x: rio(z) - meiaAgua(z) - 2.35, z, L: 4.7, D: 4.5, giro: 0 })).find((t) => cabe(t, { rioOk: true, folga: 0.3, rua: 0.2 }))
  if (moinho) {
    obras.moinhoDagua(abrir('moinho d’água', moinho, { paleta: { pedra: PEDRAS.arenito, telhado: 'telha', madeira: MADEIRAS.castanho, tinta: 0x6c8f72, musgo: 0.8, muro: { gasto: 0.15, fiada: [0.22, 0.36] } } }))
    ocupado.push([moinho.x + moinho.L / 2 + 0.7, moinho.z, 2])
  }

  const vento = sitio('moinho de vento', { x: -16.6 + s.mais(0.4), z: -10.6 + s.mais(0.4), L: 4.8, D: 4.8, giro: Math.PI / 4 + s.mais(0.12) }, {}, { paleta: { pedra: 0xe9e4d8, telhado: 'madeira', madeira: MADEIRAS.cinza, corTelhado: 0x8c8274, reboco: 0xf3ecdc, tinta: 0x5f87a8, musgo: 0.2, argamassa: 0xe2dccf } })
  if (vento) {
    obras.moinhoDeVento(vento.o)
    // Nothing tall may grow in front of the sails.
    const { x, z, giro } = vento.t
    for (let u = -4.4; u <= 4.4; u += 0.8) ocupado.push([x + Math.sin(giro) * 2.4 + Math.cos(giro) * u, z + Math.cos(giro) * 2.4 - Math.sin(giro) * u, 1.2])
  }

  // --- houses: tall ones behind, low ones where the camera looks over them; each belongs to somebody ---
  const lotes = [
    [-10.6, -4.2, 0, 'alta'], [-17, -4.1, 0, 'media'], [-8.2, -9.8, Math.PI / 2, 'media'], [14.8, -4.4, 0, 'alta'],
    [-10.8, 4.1, Math.PI, 'media'], [-16.6, 4.2, Math.PI, 'baixa'], [-6.3, 9.5, Math.PI / 2, 'baixa'], [-12.6, 9.9, 0.25, 'baixa'], [17.3, 4.3, Math.PI, 'baixa'],
  ]
  const embaralhar = (l) => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const k = s.inteiro(0, i); [l[i], l[k]] = [l[k], l[i]] } return l }
  // Thatch goes to the low houses and the fisher gets the one by the river.
  const deTelha = embaralhar(['padeiro', 'ferreiro', 'carpinteiro', 'oleiro', 'tecela', 'taberneiro']), dePalha = embaralhar(['apicultora', 'lavrador'])
  const donos = lotes.map(([x, , , porte]) => (x > 17 ? 'pescador' : porte === 'baixa' && dePalha.length ? dePalha.pop() : deTelha.pop()))
  for (const [n, [x, z, giro, porte]] of lotes.entries()) {
    const oficio = OFICIOS[donos[n]], c = Math.cos(giro), q = Math.sin(giro)
    const alta = porte === 'alta', baixa = porte === 'baixa', palha = oficio.telhado === 'palha'
    const D = alta ? s.entre(3.6, 4.1) : s.entre(3.3, 3.9), andar = alta ? s.entre(1.8, 2.1) : porte === 'media' && s.chance(0.5) ? 1.7 : 0, beiral = andar ? 1.15 : 0.78, ideal = { x: x + s.mais(0.4), z: z + s.mais(0.3), D: D + beiral, giro: giro + s.mais(0.07) }
    const paleta = { ...oficio.paleta, telhado: oficio.telhado, musgo: s.entre(0.25, 0.7), muro: { gasto: s.entre(0.08, 0.17), fiada: s.um([[0.27, 0.38], [0.2, 0.32], [0.3, 0.42]]), pedras: s.um([[0.55, 1.15], [0.4, 0.8]]) } }
    paleta.pedra = variar(paleta.pedra ?? s.um(Object.values(PEDRAS)))
    paleta.reboco = variar(paleta.reboco ?? s.um(Object.values(REBOCOS)), 0.03)
    paleta.corTelhado = variar({ palha: 0xcfae6c, telha: 0xc07a55, ardosia: 0x77838d }[oficio.telhado], 0.07)
    let L = alta ? s.entre(5.4, 6) : baixa ? s.entre(4.9, 5.6) : s.entre(5.2, 6), lugar = null
    // A house that does not fit is built shorter before the lot is given up.
    for (; !lugar && L > 3.5; L -= 0.35) lugar = sitio(`casa ${porte}`, { ...ideal, L: L + beiral }, {}, { nome: oficio.nome, paleta })
    if (!lugar) continue
    L = lugar.t.L - beiral
    // The workshop takes one side of the lot, usually the one the camera sees; a short house keeps its trade indoors.
    const W = 1.5, anexoEm = L > 4.45 ? (s.chance(0.78) ? 1 : -1) * (c - q >= -0.01 ? 1 : -1) : 0, corpo = L - (anexoEm ? W : 0), casa = obras.abrirDentro(lugar.o, (-anexoEm * W) / 2, 0)
    obras.casa(casa, { L: corpo, D, terreo: baixa ? 1.95 : 2.15, andar, inclina: palha ? 1.2 : s.entre(0.95, 1.2), empenaPedra: s.chance(0.5), chamineEm: anexoEm ? -anexoEm : s.um([-1, 1]), portaEm: s.entre(0.2, 0.8), oficio, anexoEm, sacada: alta })
    // Ivy climbs from a back corner of some walls.
    if (s.chance(0.45)) casa.plantar(16, { sp: 'hera', v: s.inteiro(0, 3), x: anexoEm ? 0.3 : corpo / 2 - 0.6, y: 0, z: -D / 2 - 0.03, giro: Math.PI, k: 0.85 })
    // Things people leave by the door.
    const { t } = lugar, ponto = (u, v) => [t.x + u * Math.cos(t.giro) + v * Math.sin(t.giro), t.z - u * Math.sin(t.giro) + v * Math.cos(t.giro)]
    const vago = (u, v, r) => { const [a, b] = ponto(u, v); const ok = !naAgua(a, b, r) && !naEstrada(a, b, r + 0.15) && !terrenos.some((o) => o.id !== id && dentro(o, a, b, r + 0.1)); if (ok) ocupado.push([a, b, r]); return ok }
    for (const k of [-1, 1]) if (s.chance(0.7) && vago(k * (L / 2 - 0.35), D / 2 + 0.5, 0.38)) obras.pote(lugar.o, k * (L / 2 - 0.35), D / 2 + 0.5, 15 + s.r() * 3, s.entre(0.8, 1.05))
    if (s.chance(0.5) && [-1, -0.4, 0.2].every((v) => vago(-(anexoEm || -1) * (L / 2 + 0.75), v, 0.86))) obras.lenha({ ...lugar.o, por: (t, ordem, f, ...r) => lugar.o.por(t, ordem, f.map((g) => mover(g, [-(anexoEm || -1) * (L / 2 + 0.75), 0, -0.4], [0, Math.PI / 2, 0])), ...r) })
  }

  // --- the old ruined tower across the river ---
  const altura = s.entre(6, 7.4)
  const torre = gerarTorre({ semente: receita.semente + 500, L: 3.6, D: 3.6, base: 0.8, alta: altura, baixa: nova ? altura - 0.25 : s.entre(1.6, 2.8), andares: 2, anexo: false, andaime: false, lago: false, semPlantas: true })
  const daTorre = torre.pecas.filter((p) => !p.planta && !['andaime', 'vaso', 'entulho'].includes(p.tipo)).map((p) => ({ p, b: limites(p.solidos.flat()) }))
  const caido = ({ p, b }) => p.tipo === 'bloco' && b.min[1] < -0.02 && Math.max(Math.abs(b.min[0] + b.max[0]), Math.abs(b.min[2] + b.max[2])) / 2 > 2.2
  const lados = daTorre.filter((q) => !caido(q)).reduce((m, { b }) => [Math.min(m[0], b.min[0]), Math.max(m[1], b.max[0]), Math.min(m[2], b.min[2]), Math.max(m[3], b.max[2])], [9, -9, 9, -9])
  const centroDela = [(lados[0] + lados[1]) / 2, (lados[2] + lados[3]) / 2]
  const heras = []
  const velha = encaixar({ x: 15.4, z: -12, L: lados[1] - lados[0] + 0.3, D: lados[3] - lados[2] + 0.3, giro: 0 })
  if (velha) {
    terrenos.push({ ...velha, tipo: nova ? 'torre de vigia' : 'torre em ruínas', id: ++id })
    const [dx, dz] = [velha.x - centroDela[0], velha.z - centroDela[1]]
    for (const q of daTorre) {
      const { p, b } = q, x = (b.min[0] + b.max[0]) / 2 + dx, z = (b.min[2] + b.max[2]) / 2 + dz
      if (caido(q)) {
        if (nova || naAgua(x, z, 0.6) || naEstrada(x, z, 0.6) || terrenos.some((t) => t.id !== id && dentro(t, x, z, 0.75))) continue
        ocupado.push([x, z, 0.5])
      }
      pecas.push({ ...p, apoio: undefined, solidos: p.solidos.map((f) => mover(f, [dx, 0, dz])), ordem: p.ordem + 3, obra: id, musgo: nova ? 0.5 : 1, cor: ['bloco', 'talhada'].includes(p.tipo) ? PEDRAS.granito : undefined })
    }
    // Ivy on two of its walls.
    // `face` is where the wall really is at that spot, measured on the stones themselves.
    const face = (e, u) => daTorre.reduce((m, q) => (!caido(q) && q.b.min[1] < 1.1 && q.b.max[1] > 0.7 && q.b.min[2 - e] < u && q.b.max[2 - e] > u ? Math.max(m, q.b.max[e]) : m), -9)
    for (const [e, u] of [[2, 0.9], [2, -1.1], [0, 0.7], [0, -0.9]]) { const f = face(e, u); if (f > 0 && s.chance(0.8)) heras.push({ sp: 'hera', v: s.inteiro(0, 3), x: dx + (e ? u : f), z: dz + (e ? f : u), giro: e ? 0 : Math.PI / 2, k: s.entre(1, 1.35), obra: id }) }
  }

  // --- square ---
  // Standing on the square or floating on the river, so these take no lot of their own.
  const avulsa = (tipo, x, z, giro) => { avulsas.push({ tipo, x, z, giro, id: ++id }); return obras.abrirObra(s, pecas, { x, z, giro, atraso: 3, id, paleta: { madeira: s.um(Object.values(MADEIRAS)), pedra: PEDRAS.calcario, telhado: tipo === 'poço' ? 'telha' : undefined, musgo: 0.7 } }) }
  obras.poco(avulsa('poço', praca.x, praca.z, 0.5))
  // One stall per side of the square, sliding along the edge until it clears houses and roads.
  const feira = [], passagem = (t) => beira(t).every(([x, z]) => !estradas.some((e) => e.pontos.some(([a, b]) => Math.hypot(x - a, z - b) < 0.65)))
  for (const [a, giro] of [[2.45, 0.6], [3.9, 1.9], [-0.75, -0.5]]) for (let i = 0; i < 24; i++) {
    const A = a + (i % 2 ? 1 : -1) * Math.floor(i / 3) * 0.07, R = 3.4 - (i % 3) * 0.2
    const t = { x: praca.x + Math.cos(A) * R, z: praca.z + Math.sin(A) * R, L: 3, D: 2.2, giro: giro + s.mais(0.15) }
    if ([...terrenos, ...feira].some((o) => encostam(t, o, 0.32)) || !passagem(t)) continue
    feira.push(t)
    ocupado.push([t.x, t.z, 1.7])
    obras.barraca(avulsa('barraca', t.x, t.z, t.giro))
    break
  }

  // --- gardens, hay, cart, boat: only where the ground is still free ---
  for (const [x, z, L, D, giro] of [[2.2, 7.4, 3, 4.4, 0.04], [13.2, 9.4, 5, 4, -0.08], [-17.8, 9.4, 3, 3.6, 0], [6.4, -16.4, 3, 2.6, 0.05]]) {
    const t = encaixar({ x, z, L: L + 0.4, D: D + 0.4, giro }, { folga: 0.9 })
    if (!t) continue
    const o = abrir('horta', t)
    obras.cerca(o, [[-L / 2, D / 2], [L / 2, D / 2], [L / 2, -D / 2], [-L / 2, -D / 2]], 6)
    const c = Math.cos(giro), k = Math.sin(giro), feno = s.chance(0.3)
    if (feno) { obras.feno({ ...o, por: (tp, ordem, f, ...r) => o.por(tp, ordem, f.map((g) => mover(g, [-L / 4, 0, 0])), ...r) }, 0.85); obras.feno({ ...o, por: (tp, ordem, f, ...r) => o.por(tp, ordem, f.map((g) => mover(g, [L / 4, 0, -0.3])), ...r) }, 0.7); continue }
    const culturas = embaralhar(['repolho', 'tomateiro', 'trigo', 'girassol', 'lavanda'])
    let fila = 0
    for (let v = -D / 2 + 0.5; v < D / 2 - 0.3; v += 0.52) {
      const sp = culturas[Math.floor(fila++ / 2) % 5], passo = sp === 'repolho' ? 0.4 : 0.36
      o.por('laje', 7, [mover(pedra(s, L - 0.7, 0.1, 0.3, { gasto: 0.4, lascas: 0, torto: 0.01 }), [0, 0.04, v])], 1, { mat: 'liso', cor: variar(0x84684f, 0.08) })
      for (let u = -L / 2 + 0.55; u < L / 2 - 0.35; u += passo) o.plantar(8 + s.r() * 5, { sp, v: s.inteiro(0, 2), x: u + s.mais(0.03), y: 0.07, z: v + s.mais(0.03), giro: s.entre(0, 6), k: s.entre(0.8, 1.05) * (sp === 'repolho' ? 1 : 0.85) })
    }
  }
  const solta = (tipo, x, z, L, D, giro, fazer) => { const t = encaixar({ x, z, L, D, giro }, { folga: 0.9 }); if (t) fazer(abrir(tipo, t)) }
  solta('carroça', -1.2, 3.4, 3.4, 1.6, 0.7, obras.carroca)
  solta('carroça', 11.6, 2.9, 3.4, 1.6, 2.6, obras.carroca)
  solta('feno', -12.4, -12.6, 2, 2, 0, (o) => obras.feno(o))
  solta('feno', -14.6, -14.2, 1.8, 1.8, 0, (o) => obras.feno(o, 0.75))
  const barcos = [[5.6, -1], [-12, 1]].map(([z, lado]) => ({ x: rio(z) + lado * (meiaAgua(z) - 0.95), z, L: 3, D: 1.1, giro: Math.PI / 2 + s.mais(0.2) }))
  for (const { x, z, giro } of barcos) obras.barco(obras.abrirDentro(avulsa('barco', x, z, giro), 0, 0, NIVEL))
  moldarRelevo()

  // --- paving ---
  for (const [n, e] of estradas.entries()) {
    let falta = 0
    for (let i = 0; i < e.pontos.length - 1; i++) {
      const [a, b] = [e.pontos[i], e.pontos[i + 1]], comp = Math.hypot(b[0] - a[0], b[1] - a[1]), dir = [(b[0] - a[0]) / comp, (b[1] - a[1]) / comp], giro = Math.atan2(-dir[1], dir[0])
      for (; falta < comp; falta += 0.52) {
        const px = a[0] + dir[0] * falta, pz = a[1] + dir[1] * falta
        let v = -e.larg / 2 + s.mais(0.18)
        while (v < e.larg / 2 - 0.1) {
          const w = s.entre(0.42, 0.78), m = v + w / 2, x = px - dir[1] * m, z = pz + dir[0] * m
          v += w
          if (Math.hypot(x - praca.x, z - praca.z) < praca.r || naPonte(x, z, 0.1) || naAgua(x, z, 0.3)) continue
          if (Math.abs(m) > e.larg / 2 - 0.35 && s.chance(0.3)) continue
          pecas.push({ tipo: 'laje', ordem: 0.5 + n * 0.8 + Math.hypot(x - praca.x, z - praca.z) * 0.16, tom: s.entre(0.86, 1.06), musgo: 0.3, solidos: [mover(pedra(s, 0.5, 0.09, w - 0.03, { gasto: 0.35, lascas: 1, tamanhoLasca: 0.5, torto: 0.02 }), [x, 0.03, z], [0, giro + s.mais(0.06), 0])] })
        }
      }
      falta -= comp
    }
  }
  for (let r = 0.3; r < praca.r; r += 0.52) {
    const n = Math.max(3, Math.round((Math.PI * 2 * (r + 0.26)) / 0.66)), g = s.entre(0, 6)
    for (let k = 0; k < n; k++) {
      const A = g + (k / n) * Math.PI * 2, R = r + 0.26
      if (R > praca.r - 0.4 && s.chance(0.15)) continue
      pecas.push({ tipo: 'laje', ordem: 0.2 + r * 0.3 + k / n * 0.2, tom: s.entre(0.88, 1.06), solidos: [mover(pedra(s, (Math.PI * 2 * R) / n - 0.03, 0.1, 0.5, { gasto: 0.35, lascas: 1, tamanhoLasca: 0.5, torto: 0.02 }), [praca.x + Math.cos(A) * R, 0.035, praca.z + Math.sin(A) * R], [0, Math.PI / 2 - A, 0])] })
    }
  }

  // --- plants ---
  const plantar = (ordem, p) => pecas.push({ tipo: 'planta', ordem, obra: p.obra, flora: { v: s.inteiro(0, 3), giro: s.entre(0, 6.28), k: 1, tom: s.mais(1), brilho: s.entre(0.9, 1.08), ...p, y: p.y ?? (p.obra ? 0 : relevo(p.x, p.z) - 0.01), obra: undefined } })
  for (const h of heras) plantar(15 + s.r() * 2, h)

  // River banks: boulders, reeds with their feet in the water, water lilies in the still edges.
  const roda = moinho && { ...moinho, x: moinho.x + 0.8, L: 6.3 }, foraDoRio = (x, z, folga) => naPonte(x, z, 0.2 + folga) || barcos.some((b) => dentro(b, x, z, 0.3 + folga)) || (roda && dentro(roda, x, z, 0.35 + folga))
  for (const lado of [-1, 1]) for (let z = -FIM; z < FIM; z += s.entre(0.42, 0.85)) {
    const borda = rio(z) + lado * meiaAgua(z), x = borda + lado * s.entre(-0.12, 0.2)
    if (foraDoRio(x, z, 0)) continue
    if (s.chance(0.72)) pecas.push({ tipo: 'talhada', ordem: s.entre(0, 1.5) + Math.abs(z) * 0.05, tom: s.entre(0.86, 1.06), cor: variar(s.um([PEDRAS.granito, PEDRAS.xisto, PEDRAS.calcario]), 0.06), musgo: 0.9, solidos: [pousar(mover(pedra(s, s.entre(0.4, 1.05), s.entre(0.2, 0.5), s.entre(0.35, 0.8), { gasto: 0.16, lascas: 4, tamanhoLasca: 0.5, torto: 0.15 }), [x, 0, z], [s.mais(0.12), s.entre(0, 6.28), s.mais(0.12)]), relevo(x, z) - 0.1)] })
    if (s.chance(0.42) && !foraDoRio(x, z, 0.35)) plantar(s.entre(1, 4), { sp: 'junco', x: borda - lado * s.entre(-0.05, 0.25), z: z + s.mais(0.2), k: s.entre(0.7, 1.05) })
    if (s.chance(0.75)) plantar(s.entre(1, 4), { sp: s.chance(0.6) ? 'capimAlto' : 'capim', x: borda + lado * s.entre(0.3, 0.7), z: z + s.mais(0.3), k: s.entre(0.8, 1.15) })
    if (s.chance(0.2) && !foraDoRio(borda - lado * 0.6, z, 0.5)) plantar(s.entre(3, 6), { sp: 'ninfeia', x: borda - lado * s.entre(0.5, 0.85), z, k: s.entre(0.7, 1), y: NIVEL + 0.012 })
  }

  // Trees: each species where it belongs. `perto` is how close the trunk may come to walls, `raio` how much room the crown takes.
  const troncos = []
  const cabeArvore = (x, z, raio, perto = raio * 0.8, agua = 0.45) => !naAgua(x, z, agua) && !naEstrada(x, z, Math.min(0.55, perto)) && !terrenos.some((t) => dentro(t, x, z, perto)) && !avulsas.some((a) => Math.hypot(a.x - x, a.z - z) < perto + 1) && !ocupado.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + perto * 0.8) && !troncos.some(([a, b, r]) => Math.hypot(a - x, b - z) < (r + raio) * 0.86)
  const arvore = (sp, x, z, k, opcoes = {}) => {
    const raio = { bordo: 1.55, carvalho: 1.75, macieira: 0.95, betula: 1, salgueiro: 1.5, pinheiro: 1.15, cipreste: 0.6 }[sp] * k
    if (Math.hypot(x / 20.6, z / 19) > 1 || !cabeArvore(x, z, raio, opcoes.perto ?? raio * 0.8, opcoes.agua)) return false
    troncos.push([x, z, raio, sp])
    plantar(s.entre(1, 12), { sp, x, z, k })
    return true
  }
  // Willows lean over the river, cypresses stand by the church, one big oak shades the square.
  for (let i = 0, n = 0; i < 90 && n < 4; i++) { const z = s.entre(-16, 16), lado = s.um([-1, 1]), x = rio(z) + lado * (meiaAgua(z) + s.entre(0.75, 1.2)); if (z + x < 17 && arvore('salgueiro', x, z, s.entre(0.75, 1), { perto: 1.35, agua: 0.55 })) n++ }
  for (const [u, v] of [[-6.6, 0.8], [-6.6, -1.6], [6.6, -1.5], [6.7, 0.6], [-4.4, 3.5], [-1.6, 3.6], [1.2, 3.6]]) if (s.chance(0.8)) arvore('cipreste', IGREJA.x + u, IGREJA.z + v, s.entre(0.75, 1.05), { perto: 0.42 })
  for (let i = 0, n = 0; i < 60 && n < 1; i++) { const a = s.entre(0, 6.28), d = praca.r + s.entre(0.7, 1.8); if (arvore('carvalho', praca.x + Math.cos(a) * d, praca.z + Math.sin(a) * d, s.entre(0.82, 0.95), { perto: 1.15 })) n++ }
  // Two maples already in autumn colours.
  for (const [x0, z0] of [[-7, -13], [10.5, 8]]) for (let i = 0; i < 60; i++) if (arvore('bordo', x0 + s.mais(4), z0 + s.mais(4), s.entre(0.75, 0.95), { perto: 1.2 })) break
  // Orchard in straight rows, wherever the front of the village still has room for one.
  let pomar = 0
  for (const [x0, z0] of embaralhar([[-15.5, 13.2], [-1.5, 13], [13, 13], [1.5, 13.5], [-9, 14]])) {
    if (pomar > 5) break
    for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) if (arvore('macieira', x0 + i * 2.05 - 3 + s.mais(0.1), z0 + k * 2.05 - 1 + s.mais(0.1), s.entre(0.85, 1.05), { perto: 0.75 })) pomar++
  }
  // Groves: pines far behind, oaks and birches nearer, only small trees in front of the houses.
  for (let i = 0; i < 1100 && troncos.length < 46; i++) {
    const x = s.entre(-20.5, 20.5), z = s.entre(-19, 18), frente = x + z, longe = Math.hypot(x / 21, z / 19.5)
    if (s.r() > 0.12 + longe * 0.75 + (frente < -14 ? 0.3 : 0)) continue
    const sp = frente > 7 ? 'macieira' : frente > -3 ? s.um(['betula', 'macieira', 'betula']) : s.um(frente < -13 ? ['pinheiro', 'pinheiro', 'carvalho', 'betula'] : ['carvalho', 'betula', 'betula', 'pinheiro'])
    arvore(sp, x, z, frente > -3 ? s.entre(0.62, 0.95) : s.entre(0.78, 1.12))
  }
  // Undergrowth: ferns in the shade of trees, shrubs and flowers near houses, grass thinning out towards the edge.
  const vazio = (x, z, folga) => Math.hypot(x / 20.8, z / 19.2) < 1 && livre(x, z, folga)
  for (const [x, z, r, sp] of troncos) for (let i = 0; i < (sp === 'cipreste' ? 1 : 3); i++) { const a = s.entre(0, 6.28), d = r * s.entre(0.35, 1.05), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (vazio(px, pz, 0.25)) plantar(s.entre(3, 13), { sp: sp === 'macieira' ? s.um(['margarida', 'capim', 'capim']) : s.um(['samambaia', 'samambaia', 'moita', 'capim']), x: px, z: pz, k: s.entre(0.7, 1.1) }) }
  for (const t of terrenos) if (t.tipo.startsWith('casa') || t.tipo === 'igreja' || t.tipo.startsWith('moinho')) for (let i = 0; i < 9; i++) {
    const [a, b] = s.um(beira({ ...t, L: t.L + 0.35, D: t.D + 0.35 })), sp = s.um(['moita', 'roseira', 'margarida', 'papoula', 'lavanda', 'centaurea', 'girassol', 'seixos'])
    if (vazio(a, b, sp === 'moita' || sp === 'roseira' ? 0.3 : 0.12)) { plantar(s.entre(6, 15), { sp, x: a, z: b, k: s.entre(0.65, 0.95) }); if (sp === 'moita' || sp === 'roseira') ocupado.push([a, b, 0.4]) }
  }
  for (let i = 0, n = 0; i < 2600 && n < 250; i++) {
    const x = s.entre(-20, 20), z = s.entre(-18.5, 18.5), mancha = Math.sin(x * 0.55 + fase) * Math.sin(z * 0.6 - fase * 2) + 0.35 * Math.sin(x * 1.7 + z * 1.3)
    if (s.r() > 0.42 + mancha * 0.55 - Math.max(0, Math.hypot(x / 21, z / 19.4) - 0.82) * 2.4 || !vazio(x, z, 0.12)) continue
    plantar(s.entre(2, 14), { sp: s.chance(0.8) ? 'capim' : s.um(['capimAlto', 'margarida', 'papoula', 'dente', 'centaurea', 'dente']), x, z, k: s.entre(0.7, 1.2) })
    n++
  }

  // Small life: stumps and fallen branches in the groves, mushrooms at the foot of trees, clover in the open, pebbles by water and roads.
  const espalhar = (sp, n, tentativas, onde, folga = 0.15) => { for (let i = 0, k = 0; i < tentativas && k < n; i++) { const p = onde(); if (p && vazio(p[0], p[1], folga)) { plantar(s.entre(3, 13), { sp, x: p[0], z: p[1], k: s.entre(0.75, 1.2) }); if (sp === 'toco') { ocupado.push([p[0], p[1], 0.3]); troncos.push([p[0], p[1], 0.4, sp]) } k++ } } }
  const junto = (tipos, d0, d1) => () => { const l = troncos.filter((t) => tipos.includes(t[3])); if (!l.length) return null; const [x, z] = s.um(l), a = s.entre(0, 6.28), d = s.entre(d0, d1); return [x + Math.cos(a) * d, z + Math.sin(a) * d] }
  espalhar('toco', 5, 90, junto(['carvalho', 'pinheiro', 'betula'], 1.2, 2.4), 0.3)
  espalhar('galho', 11, 80, junto(['carvalho', 'betula', 'bordo', 'pinheiro'], 0.6, 1.7), 0.35)
  espalhar('cogumelo', 16, 120, junto(['carvalho', 'pinheiro', 'toco', 'bordo'], 0.28, 0.75), 0.05)
  espalhar('trevo', 44, 260, () => [s.entre(-19, 19), s.entre(-17.5, 17.5)])
  espalhar('seixos', 46, 260, () => { if (s.chance(0.5)) { const z = s.entre(-17, 17), l = s.um([-1, 1]); return [rio(z) + l * (meiaAgua(z) + s.entre(0.25, 0.7)), z] } const e = s.um(estradas), p = s.um(e.pontos), a = s.entre(0, 6.28); return [p[0] + Math.cos(a) * (e.larg / 2 + 0.45), p[1] + Math.sin(a) * (e.larg / 2 + 0.45)] }, 0.08)
  // Rocks that break the surface of the river.
  const rochas = []
  for (let i = 0; i < 60 && rochas.length < 6; i++) {
    const z = s.entre(-16, 15), x = rio(z) + s.mais(1.3), r = s.entre(0.28, 0.5)
    if (foraDoRio(x, z, 0.7) || rochas.some((q) => Math.hypot(q.x - x, q.z - z) < 2.2)) continue
    rochas.push({ x, z, r, i: pecas.length })
    pecas.push({ tipo: 'talhada', ordem: s.entre(1, 3), tom: s.entre(0.8, 1), cor: variar(s.um([PEDRAS.granito, PEDRAS.xisto]), 0.06), musgo: 0.8, solidos: [pousar(mover(pedra(s, r * 2, s.entre(0.75, 0.95), r * 1.7, { gasto: 0.22, lascas: 5, tamanhoLasca: 0.6, torto: 0.2 }), [x, 0, z], [s.mais(0.2), s.entre(0, 6.28), s.mais(0.2)]), relevo(x, z) - 0.12)] })
  }

  for (const q of rochas) q.peca = pecas[q.i]
  pecas.sort((a, b) => a.ordem - b.ordem)
  for (const q of rochas) { q.i = pecas.indexOf(q.peca); delete q.peca }
  const total = Object.fromEntries(TIPOS_VILA.map((t) => [t, pecas.filter((p) => p.tipo === t).length]))
  const margem = linha(80, (t) => { const z = -FIM + t * FIM * 2; return [rio(z), z, meiaAgua(z)] })
  return { receita, pecas, total, terrenos, avulsas, agua: { margem, nivel: NIVEL, rochas }, relevo, praca, estradas, ponte: { x: rio(zPonte), z: zPonte, meia: travessia.meia, alto: travessia.alto, id: terrenos[0].id } }
}

export function amostrasVila(comuns) {
  const s = criarSorteio(9)
  const telhas = []
  for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) telhas.push(mover(placa(s, 0.42, 0.06, 0.5), [(k - 1) * 0.43 + (i % 2) * 0.1, 0.12 + i * 0.2, 0.35 - i * 0.32], [0.5, 0, 0]))
  const painel = [placa(s, 0.9, 0.9, 0.1), ...[-1, 1].map((k) => mover(placa(s, 0.12, 1.1, 0.16), [k * 0.5, 0, 0]))].map((f) => mover(f, [0, 0.55, 0]))
  return {
    ...Object.fromEntries(Object.entries(comuns).map(([tipo, p]) => [tipo, { tipo, ...p }])),
    planta: { tipo: 'planta', flora: { sp: 'macieira', v: 0, x: 0, y: 0, z: 0, giro: 0.6, k: 1 } },
    vaso: { tipo: 'vaso', solidos: [torneado(VASO(s), 24)], tom: TOM.barro * 1.4, liso: true },
    telha: { tipo: 'telha', solidos: telhas, tom: 0.52, mat: 'telha' },
    painel: { tipo: 'painel', solidos: painel, tom: 1.1 },
    laje: { tipo: 'laje', solidos: [[-0.45, 0.2], [0.2, 0.35], [0, -0.35]].map(([x, z]) => pousar(mover(pedra(s, 0.6, 0.12, 0.5, { gasto: 0.35, lascas: 1, tamanhoLasca: 0.5 }), [x, 0, z], [0, x, 0]))), tom: 1 },
  }
}

