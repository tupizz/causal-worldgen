// The villagers: shared parts on a small skeleton, one instance per wearer. Trade, age and sex decide build, clothes, hair and what is in the hands.
import * as THREE from 'three'
import { criarSorteio } from '../gerador/base.js'
import { acinzar } from '../cena/glsl.js'

const MAX = 48
const PELE = [0xf0cfae, 0xe3b48c, 0xc98f63, 0x9a6543, 0x74492f, 0xf5dcc4], CABELO = [0x3a2a1e, 0x6b4526, 0xa8743a, 0xd2a758, 0xb9b4ad, 0x1f1a18, 0x9c4a26]
const TUNICA = [0x9a5652, 0x5f7f9c, 0x6f8a5c, 0xc79a4d, 0x8a6f9a, 0xb7a68a, 0x4f7f7a, 0xb9744a], CALCA = [0x5b4a3b, 0x6a6457, 0x4a5058, 0x7a6248]
const FERRO = 0x5a6066, MADEIRA = 0x9a744c, COURO = 0x5d422c, PANO = 0xe9e0cb, PALHA = 0xd9b968, BARRO = 0x9c6a48
// What each trade puts on: apron, hat, tunic colour and extras.
const TRAJE = {
  padeiro: { avental: 0xf2ecdd, chapeu: 'touca', tunica: 0xd8c7a4, mangas: true }, ferreiro: { avental: 0x3d2c22, tunica: 0x55565c, mangas: true, barba: true, largo: 1.16, faixa: 0x9c3f34 },
  carpinteiro: { avental: 0x8a6038, chapeu: 'boina', tunica: 0x5d7690, mangas: true }, pescador: { chapeu: 'gorro', cor: 0x2f5573, tunica: 0x6f97a8, colete: 0x39516b, cano: true },
  taberneiro: { avental: 0x7c2f2b, tunica: 0xe4d6b8, colete: 0x5b3a2a, largo: 1.24, toalha: true, mangas: true }, oleiro: { avental: 0xb07a52, chapeu: 'faixa', cor: 0x6f8a5c, tunica: 0xa08a6c, mangas: true },
  tecela: { chapeu: 'lenco', cor: 0xb5443c, xale: 0x7d5b8c, tunica: 0x4f7f7a, avental: PANO }, lavrador: { chapeu: 'palha', tunica: 0x6f8a5c, colete: 0x8a7248, cano: true },
  apicultora: { chapeu: 'veu', tunica: 0xe6d9ae, avental: 0xd9a441, luva: 0xb98a3c }, pedreiro: { avental: 0xbdb3a0, chapeu: 'boina', cor: 0x8d8678, tunica: 0x9a7a5c, mangas: true },
  lenhador: { chapeu: 'gorro', cor: 0xa83c30, tunica: 0x93402f, colete: 0x3f4a39, barba: true, cano: true, largo: 1.1 },
}
// Where a load is held: in both arms, over the shoulder, or hanging from the hand.
const NOS_BRACOS = new Set(['pao', 'pedra', 'telhas', 'lenha', 'cesto', 'pote', 'barro', 'la', 'pano', 'peixe']), NO_OMBRO = new Set(['saco', 'tora', 'tabuas', 'vara', 'enxada', 'pa', 'machado', 'marreta'])

const torno = (perfil, n = 9, prega = 0) => {
  const g = new THREE.LatheGeometry(perfil.map(([r, y]) => new THREE.Vector2(r, y)), n)
  // Folds: every other rib of a skirt stands a little further out.
  if (prega) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + (Math.floor(i / perfil.length) % 2 ? prega : -prega); p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k) } g.computeVertexNormals() }
  return g
}
const caixa = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)
const bola = (r, x = 0, y = 0, z = 0, a = 9, b = 7, ...resto) => new THREE.SphereGeometry(r, a, b, ...resto).translate(x, y, z)
const rolo = (r, c, n = 7) => new THREE.CylinderGeometry(r, r, c, n)
const juntar = (...gs) => {
  const pos = [], nor = []
  for (const g of gs) { const q = g.index ? g.toNonIndexed() : g; pos.push(...q.attributes.position.array); nor.push(...q.attributes.normal.array) }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
}
const tubo = (r0, r1, c) => torno([[0, -c], [r1, -c], [r0, 0], [r0 * 0.7, 0.03], [0, 0.04]], 8)

// Each part: geometry, bone it hangs from, colour (number or field of the outfit) and who wears it.
function pecas() {
  const l = [], p = (nome, geo, osso, cor, usa) => l.push({ nome, geo, osso, cor, usa })
  const se = (k, v) => (r) => (v === undefined ? !!r[k] : r[k] === v)
  for (const [s, d] of [['E', -1], ['D', 1]]) {
    p('coxa' + s, tubo(0.082, 0.062, 0.21), 'coxa' + s, 'calca')
    p('canela' + s, tubo(0.064, 0.047, 0.19), 'canela' + s, 'calca')
    p('bota' + s, juntar(torno([[0, -0.22], [0.062, -0.22], [0.06, -0.16], [0.054, -0.11], [0, -0.1]], 8), caixa(0.105, 0.06, 0.15, 0, -0.19, 0.035)), 'canela' + s, 0x43342a)
    p('cano' + s, torno([[0.066, -0.15], [0.07, -0.06], [0.08, -0.05]], 8), 'canela' + s, COURO, se('cano'))
    p('braco' + s, tubo(0.062, 0.047, 0.17), 'braco' + s, 'tunica')
    p('punho' + s, tubo(0.05, 0.037, 0.16), 'ante' + s, 'tunica', (r) => !r.mangas)
    p('antebraco' + s, tubo(0.043, 0.032, 0.16), 'ante' + s, 'pele', se('mangas'))
    p('dobra' + s, torno([[0.052, -0.035], [0.062, -0.01], [0.05, 0.015]], 8), 'ante' + s, 'tunica', se('mangas'))
    p('mao' + s, juntar(bola(0.04, 0, -0.19, 0.005, 7, 5), bola(0.018, -d * 0.03, -0.18, 0.025, 5, 4)), 'ante' + s, 'luva')
  }
  p('tronco', torno([[0, -0.02], [0.125, -0.02], [0.14, 0.06], [0.128, 0.15], [0.15, 0.29], [0.165, 0.38], [0.125, 0.45], [0.05, 0.485], [0, 0.49]], 12).scale(1.12, 1, 0.82), 'tronco', 'tunica')
  p('barriga', bola(0.135, 0, 0.14, 0.04), 'tronco', 'tunica', (r) => r.largo > 1.2)
  p('saiote', torno([[0.205, -0.15], [0.19, -0.13], [0.15, -0.02], [0.134, 0.09]], 18, 0.06).scale(1.04, 1, 0.86), 'quadril', 'tunica', se('saia', false))
  p('saia', torno([[0.27, -0.37], [0.255, -0.34], [0.2, -0.17], [0.15, 0], [0.13, 0.09]], 20, 0.07).scale(1.03, 1, 0.9), 'quadril', 'tunica', se('saia', true))
  p('barra', torno([[0.29, -0.37], [0.282, -0.33]], 20, 0.07).scale(1.03, 1, 0.9), 'quadril', 'calca', se('saia', true))
  p('cinto', juntar(torno([[0.14, 0.07], [0.152, 0.08], [0.152, 0.11], [0.14, 0.12]], 12).scale(1.12, 1, 0.86), caixa(0.045, 0.045, 0.02, 0, 0.095, 0.134)), 'tronco', 'faixa')
  p('gola', juntar(torno([[0.052, 0.49], [0.092, 0.47], [0.1, 0.445]], 10), caixa(0.012, 0.11, 0.012, 0, 0.37, 0.133)), 'tronco', PANO)
  p('colete', torno([[0.15, 0.13], [0.147, 0.17], [0.164, 0.29], [0.178, 0.38], [0.135, 0.455], [0.08, 0.475]], 12).scale(1.12, 1, 0.85).translate(0, 0, -0.006), 'tronco', 'colete', se('colete'))
  p('avental', juntar(caixa(0.19, 0.22, 0.015, 0, 0.21, 0.137), caixa(0.015, 0.17, 0.012, -0.07, 0.39, 0.138), caixa(0.015, 0.17, 0.012, 0.07, 0.39, 0.138), caixa(0.09, 0.055, 0.022, 0.03, 0.17, 0.142)), 'tronco', 'avental', se('avental'))
  p('fralda', new THREE.CylinderGeometry(0.15, 0.22, 0.27, 7, 1, true, -0.75, 1.5).translate(0, -0.04, 0.004), 'quadril', 'avental', se('avental'))
  p('xale', torno([[0.215, 0.26], [0.19, 0.38], [0.14, 0.47], [0.07, 0.5]], 10).scale(1.1, 1, 0.82), 'tronco', 'xale', se('xale'))
  p('toalha', juntar(caixa(0.075, 0.012, 0.21, -0.14, 0.466, 0), caixa(0.075, 0.2, 0.012, -0.14, 0.37, 0.14), caixa(0.075, 0.15, 0.012, -0.14, 0.39, -0.135)), 'tronco', PANO, se('toalha'))
  // Head: face, hair and hats hang from the neck.
  p('cabeca', juntar(bola(0.122, 0, 0.135, 0, 14, 11).scale(0.95, 1.05, 0.98), bola(0.024, 0, 0.125, 0.122, 7, 6), bola(0.028, -0.116, 0.135, 0), bola(0.028, 0.116, 0.135, 0), rolo(0.047, 0.08).translate(0, 0.01, 0)), 'cabeca', 'pele')
  p('olhos', juntar(bola(0.0155, -0.045, 0.158, 0.11, 6, 5), bola(0.0155, 0.045, 0.158, 0.11, 6, 5)), 'cabeca', 0x2a221d)
  p('boca', caixa(0.042, 0.01, 0.012, 0, 0.083, 0.11), 'cabeca', 0x8a453c)
  p('sobrancelhas', juntar(caixa(0.04, 0.011, 0.014, -0.046, 0.188, 0.112), caixa(0.04, 0.011, 0.014, 0.046, 0.188, 0.112)), 'cabeca', 'cabelo')
  p('cabelo', bola(0.133, 0, 0, 0, 13, 8, 0, Math.PI * 2, 0, 1.75).rotateX(-0.45).translate(0, 0.146, -0.01), 'cabeca', 'cabelo', (r) => r.penteado !== 'calvo')
  p('lados', new THREE.CylinderGeometry(0.123, 0.11, 0.08, 14, 1, true, 1.2, 3.9).translate(0, 0.13, -0.004), 'cabeca', 'cabelo', se('penteado', 'calvo'))
  p('longo', torno([[0.09, -0.05], [0.14, 0.02], [0.133, 0.14]], 12).scale(1, 1, 0.55).translate(0, 0, -0.07), 'cabeca', 'cabelo', se('penteado', 'longo'))
  p('coque', bola(0.065, 0, 0.19, -0.135), 'cabeca', 'cabelo', se('penteado', 'coque'))
  p('tranca', juntar(bola(0.04, 0, 0.09, -0.13), bola(0.035, 0, 0.03, -0.145), bola(0.03, 0, -0.025, -0.15), bola(0.022, 0, -0.07, -0.15)), 'cabeca', 'cabelo', se('penteado', 'tranca'))
  p('barba', juntar(bola(0.09, 0, 0.05, 0.05).scale(1, 0.95, 0.8).translate(0, 0.002, 0.01), caixa(0.085, 0.022, 0.03, 0, 0.103, 0.11)), 'cabeca', 'cabelo', se('barba'))
  const aba = (r, y, r2, alto) => torno([[r, y - 0.015], [r - 0.012, y + 0.004], [r2, y + 0.03], [r2 * 0.9, y + alto], [r2 * 0.4, y + alto + 0.025], [0, y + alto + 0.027]], 15)
  p('capacete', juntar(bola(0.152, 0, 0.17, 0, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), rolo(0.18, 0.022, 16).translate(0, 0.172, 0.025), caixa(0.03, 0.025, 0.3, 0, 0.315, 0)), 'cabeca', 0xf2a81d, se('chapeu', 'capacete'))
  p('palha', aba(0.232, 0.205, 0.128, 0.095), 'cabeca', PALHA, se('chapeu', 'palha'))
  p('fita', torno([[0.132, 0.236], [0.128, 0.262]], 15), 'cabeca', 'faixa', se('chapeu', 'palha'))
  p('veu', new THREE.CylinderGeometry(0.16, 0.2, 0.2, 14, 1, true, 1.05, 4.2).translate(0, 0.115, 0), 'cabeca', 0xf4efdd, se('chapeu', 'veu'))
  p('abaveu', aba(0.215, 0.215, 0.125, 0.07), 'cabeca', PALHA, se('chapeu', 'veu'))
  p('boina', bola(0.152, 0, 0, 0, 12, 7, 0, Math.PI * 2, 0, 1.75).scale(1.05, 0.5, 1.1).rotateX(-0.14).translate(0, 0.215, 0.004), 'cabeca', 'chapeucor', se('chapeu', 'boina'))
  p('gorro', juntar(torno([[0.14, 0.175], [0.137, 0.25], [0.1, 0.31], [0.03, 0.335], [0, 0.34]], 12), torno([[0.146, 0.17], [0.148, 0.205], [0.138, 0.212]], 12), bola(0.03, 0, 0.345, 0)), 'cabeca', 'chapeucor', se('chapeu', 'gorro'))
  p('touca', juntar(torno([[0.108, 0.215], [0.11, 0.27], [0.155, 0.31], [0.13, 0.355], [0, 0.372]], 13)), 'cabeca', 0xfbf8f0, se('chapeu', 'touca'))
  p('lenco', juntar(bola(0.14, 0, 0, 0, 12, 7, 0, Math.PI * 2, 0, 1.6).rotateX(-0.55).translate(0, 0.15, -0.008), new THREE.ConeGeometry(0.065, 0.13, 4).rotateX(-2.6).translate(0, 0.08, -0.15)), 'cabeca', 'chapeucor', se('chapeu', 'lenco'))
  p('testeira', torno([[0.126, 0.183], [0.128, 0.215]], 15), 'cabeca', 'chapeucor', se('chapeu', 'faixa'))
  // What the hands hold, drawn around the right hand (tools) or the middle of the chest (loads).
  const cabo = (c, r = 0.016) => rolo(r, c, 6).rotateX(Math.PI / 2).translate(0, -0.19, c / 2 - 0.08)
  const mao = (nome, geo, cor, quem = [nome]) => p(nome, geo, 'anteD', cor, (r) => quem.includes(r.leva))
  mao('cabo', cabo(0.4), MADEIRA, ['martelo', 'machado', 'marreta', 'ferramenta'])
  mao('martelo', caixa(0.05, 0.13, 0.055, 0, -0.19, 0.31), FERRO)
  mao('marreta', caixa(0.09, 0.19, 0.09, 0, -0.19, 0.31), FERRO)
  mao('machado', juntar(caixa(0.022, 0.13, 0.085, 0, -0.25, 0.29), caixa(0.045, 0.055, 0.055, 0, -0.18, 0.29)), FERRO)
  mao('colher', juntar(new THREE.ConeGeometry(0.065, 0.17, 3).scale(1, 1, 0.16).rotateX(Math.PI / 2).translate(0, -0.2, 0.15), cabo(0.16)), 0xa8b0b4)
  mao('haste', cabo(0.74), MADEIRA, ['enxada', 'pa', 'vassoura'])
  mao('enxada', juntar(caixa(0.12, 0.022, 0.05, 0, -0.2, 0.64), caixa(0.12, 0.09, 0.016, 0, -0.245, 0.665)), FERRO)
  mao('pa', caixa(0.13, 0.018, 0.17, 0, -0.19, 0.72), FERRO)
  mao('vassoura', torno([[0.012, 0], [0.085, 0.17], [0, 0.17]], 8).rotateX(Math.PI / 2).translate(0, -0.19, 0.6), PALHA)
  mao('vara', juntar(rolo(0.009, 1.5, 5).rotateX(1.15).translate(0, 0.1, 0.6), rolo(0.0025, 0.75, 3).translate(0, 0.03, 1.28)), MADEIRA)
  mao('balde', juntar(torno([[0, -0.37], [0.068, -0.37], [0.085, -0.22], [0.075, -0.23], [0, -0.26]], 10), new THREE.TorusGeometry(0.078, 0.006, 4, 9, Math.PI).translate(0, -0.22, 0)), 0x8d6b4a)
  const peito = (nome, geo, cor) => p(nome, geo, 'peito', cor, (r) => r.leva === nome)
  peito('pao', juntar(...[-0.09, 0, 0.09].map((x) => bola(0.055, x, 0.045, 0).scale(1, 0.8, 1.35))), 0xd29a52)
  peito('cesto', torno([[0, -0.06], [0.11, -0.05], [0.14, 0.05], [0.125, 0.05], [0, 0]], 11), 0xb48a4e)
  p('cesto2', torno([[0, -0.06], [0.11, -0.05], [0.14, 0.04], [0, 0.02]], 11), 'peito', 0xb48a4e, (r) => r.leva === 'pao')
  peito('pedra', new THREE.DodecahedronGeometry(0.13).scale(1.2, 0.85, 1), 0x9b968b)
  peito('telhas', juntar(...[0, 1, 2].map((i) => caixa(0.24, 0.035, 0.17, i * 0.008, i * 0.045 - 0.03, 0))), 0xb5603f)
  peito('lenha', juntar(...[[0, 0], [-0.09, -0.02], [0.02, 0.07], [0.08, -0.01]].map(([x, y]) => rolo(0.038, 0.34).rotateZ(1.57).translate(0, y, x))), 0x8a6440)
  peito('pote', torno([[0, -0.11], [0.07, -0.1], [0.11, -0.01], [0.055, 0.08], [0.07, 0.11], [0, 0.11]], 11), BARRO)
  peito('barro', new THREE.IcosahedronGeometry(0.12).scale(1.2, 0.8, 1), 0x8a6a4a)
  peito('la', juntar(bola(0.09, -0.06), bola(0.085, 0.07, 0.01), bola(0.075, 0, 0.08)), 0xf0ead8)
  peito('pano', juntar(caixa(0.26, 0.05, 0.17), caixa(0.24, 0.045, 0.16, 0, 0.05, 0)), 0x6b8fb3)
  peito('peixe', juntar(...[-0.05, 0.05].map((x) => bola(0.045, x, 0, 0).scale(1, 0.7, 2.4))), 0x9fb4bd)
  const ombro = (nome, geo, cor) => p(nome, geo, 'ombro', cor, (r) => r.leva === nome)
  ombro('saco', bola(0.14, 0, 0.09, -0.03).scale(1, 0.85, 1.25), 0xcdb98e)
  ombro('tora', rolo(0.075, 0.9, 9).rotateX(Math.PI / 2).translate(0, 0.075, 0), 0x7a5636)
  ombro('tabuas', juntar(...[0, 1, 2].map((i) => caixa(0.15, 0.025, 1.05, 0, 0.02 + i * 0.035, i * 0.03))), 0xb8905e)
  p('bengala', rolo(0.014, 0.52, 6).translate(0, -0.4, 0.03), 'anteD', MADEIRA, se('bengala'))
  p('mochila', juntar(caixa(0.2, 0.21, 0.1, 0, 0.27, -0.17), rolo(0.045, 0.3).rotateZ(1.57).translate(0, 0.41, -0.17)), 'tronco', 0x7d6043, se('mochila'))
  return l
}

export function vestir(b) {
  if (b.tipo === 'voce') return { alto: 1.06, largo: 1.04, pele: PELE[1], cabelo: CABELO[1], tunica: 0x3f6f96, calca: 0x5b4a3b, luva: PELE[1], faixa: COURO, saia: false, barba: false, chapeu: 'capacete', penteado: 'curto', mochila: true, leva: 'martelo', idade: 'adulto' }
  const s = criarSorteio(b.id * 7919 + (b.tipo === 'vizinho' ? 5 : 11)), idade = b.idade ?? 'adulto', t = TRAJE[b.oficio] ?? {}
  const fem = b.fem ?? (b.oficio === 'tecela' || b.oficio === 'apicultora' || s.chance(0.4)), velho = idade === 'idoso', crianca = idade === 'crianca', pele = s.um(PELE)
  return {
    idade, saia: fem, alto: s.entre(0.95, 1.07) * (crianca ? 0.68 : velho ? 0.93 : 1), largo: (t.largo ?? s.entre(0.94, 1.1)) * (crianca ? 0.7 : fem ? 0.93 : 1), pele, luva: t.luva ?? pele,
    cabelo: velho ? CABELO[4] : s.um([0, 1, 2, 3, 5, 6].map((i) => CABELO[i])), penteado: fem ? (velho ? 'coque' : s.um(['coque', 'longo', 'tranca'])) : velho && s.chance(0.6) ? 'calvo' : 'curto',
    tunica: t.tunica ?? s.um(TUNICA), calca: s.um(CALCA), faixa: t.faixa ?? COURO, avental: t.avental ?? (b.oficio === 'morador' && s.chance(0.3) ? PANO : null), colete: t.colete ?? (!fem && !crianca && s.chance(0.3) ? s.um(CALCA) : null), xale: t.xale ?? (velho && fem ? s.um(TUNICA) : null),
    barba: !fem && !crianca && (t.barba || s.chance(velho ? 0.7 : 0.25)), mangas: t.mangas, cano: t.cano, toalha: t.toalha, bengala: velho,
    chapeu: t.chapeu ?? (crianca ? s.um([null, null, 'gorro']) : s.um([null, null, 'boina', 'palha', fem ? 'lenco' : null])), chapeucor: t.cor ?? s.um(CALCA.concat(TUNICA)),
    mochila: b.tipo === 'contratado' && s.chance(0.4), leva: b.tipo === 'contratado' ? s.um(['martelo', 'machado', 'colher', 'balde']) : null,
  }
}

// How arms, back and legs move for each thing a person does. `f` runs with time.
// [right shoulder, right elbow, left shoulder, left elbow, back, head, crouch]; negative shoulder and elbow swing forward.
const s1 = Math.sin, bate = (f) => Math.pow(Math.max(0, s1(f)), 0.35)
const GESTO = {
  martelar: (f) => [-0.5 - bate(f * 7) * 0.9, -1.4 + bate(f * 7) * 0.9, -0.7, -0.8, 0.22, 0.12, 0],
  assentar: (f) => [-0.9 + s1(f * 3) * 0.3, -0.5 - s1(f * 6) * 0.25, -0.8 - s1(f * 3) * 0.3, -0.6, 0.34, 0.2, 0.3],
  amassar: (f) => [-0.75 + s1(f * 5) * 0.25, -0.7 - s1(f * 5) * 0.3, -0.75 - s1(f * 5) * 0.25, -0.7 + s1(f * 5) * 0.3, 0.36 + s1(f * 10) * 0.04, 0.2, 0],
  cavar: (f) => [-0.55 - s1(f * 3.4) * 0.55, -0.6, -0.9 - s1(f * 3.4) * 0.5, -0.5, 0.55 + s1(f * 3.4) * 0.22, 0, 0.25],
  capinar: (f) => [-0.9 - s1(f * 4) * 0.55, -0.35, -0.8 - s1(f * 4) * 0.45, -0.7, 0.42 + s1(f * 4) * 0.12, 0.1, 0.15],
  rachar: (f) => { const q = bate(f * 3.2); return [-2.7 + q * 2, -0.5, -2.7 + q * 2, -0.5, -0.05 + q * 0.5, q * 0.2, q * 0.2] },
  quebrar: (f) => GESTO.rachar(f * 1.25),
  serrar: (f) => [-0.8 + s1(f * 6) * 0.45, -0.9 - s1(f * 6) * 0.5, -0.9, -0.4, 0.38, 0.2, 0.15],
  tirar: (f) => [-1.4 + s1(f * 3) * 0.6, -0.9 - s1(f * 3) * 0.7, -1.4 - s1(f * 3) * 0.6, -0.9 + s1(f * 3) * 0.7, 0.2, 0.15, 0],
  pescar: (f) => [-0.75 + s1(f * 0.8) * 0.06, -0.7, -0.6, -1, 0.06, s1(f * 0.5) * 0.1, 0],
  fiar: (f) => [-0.8 + s1(f * 4) * 0.2, -1.2 + Math.cos(f * 4) * 0.25, -1, -1.1, 0.12, 0.28, 0.9],
  moldar: (f) => [-0.85 + s1(f * 2.5) * 0.12, -0.8, -0.85 - s1(f * 2.5) * 0.12, -0.8, 0.34, 0.3, 0.9],
  colher: (f) => [-0.7 - bate(f * 2.2) * 0.6, -0.4, -0.4, -1.2, 0.85 - bate(f * 2.2) * 0.3, -0.1, 0.55],
  abaixar: () => [-0.9, -0.2, -0.9, -0.2, 0.95, -0.2, 0.6],
  servir: (f) => [-1 + s1(f * 1.7) * 0.25, -0.9, -0.3, -1.3, 0.1, 0, 0],
  varrer: (f) => [-0.55 - s1(f * 3.5) * 0.35, -0.55, -0.85 - s1(f * 3.5) * 0.25, -0.6, 0.3, 0.15, 0],
  medir: (f) => [-1.1, -0.3 + s1(f * 2) * 0.2, -1.1, -0.3 - s1(f * 2) * 0.2, 0.3, 0.2, 0.2],
  pintar: (f) => [-1.6 + s1(f * 2.8) * 0.6, -0.6, -0.3, -0.9, 0.08, -0.1, 0],
  conversar: (f) => [-0.35 - Math.max(0, s1(f * 1.9)) * 0.7, -0.6 - s1(f * 3.1) * 0.4, -0.1 - Math.max(0, s1(f * 1.3 + 2)) * 0.45, -0.4, 0.03, s1(f * 2.3) * 0.12, 0],
  olhar: (f) => [-0.1, -1.5, 0.05, -0.2, -0.02, s1(f * 0.7) * 0.12, 0],
  sentar: (f) => [-0.55, -0.75 + s1(f * 0.9) * 0.05, -0.55, -0.75, 0.08, s1(f * 0.6) * 0.1, 1],
  brincar: (f) => [-1.3 + s1(f * 7) * 1.4, -0.6, -1.3 - s1(f * 7) * 1.4, -0.6, 0.12, -0.15, 0],
}

export function criarBonecos(uni) {
  const grupo = new THREE.Group(), silhueta = new THREE.Group()
  // A fine screen of dots instead of flat paint, so the wall still reads behind it.
  const vulto = new THREE.MeshBasicMaterial({ color: 0xf6c25c, depthFunc: THREE.GreaterDepth, depthWrite: false })
  vulto.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'if (fract((floor(gl_FragCoord.x) + floor(gl_FragCoord.y)) * 0.5) < 0.25) discard;') }
  const pintado = acinzar(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), uni), vivo = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })
  const lista = pecas().map((q) => {
    const m = new THREE.InstancedMesh(q.geo, q.nome === 'capacete' ? vivo : pintado, MAX)
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.renderOrder = 3; m.setColorAt(0, new THREE.Color()); m.count = 0
    grupo.add(m)
    // Seen through walls: the player only. Drawn after the walls and before the plants, so leaves simply cover it.
    const v = new THREE.InstancedMesh(q.geo, vulto, 1)
    v.instanceMatrix = m.instanceMatrix; v.frustumCulled = false; v.renderOrder = 1; v.count = 0
    silhueta.add(v)
    return { ...q, m, v }
  })
  const ossos = {}, novo = () => new THREE.Matrix4(), M = novo(), qu = new THREE.Quaternion(), eu = new THREE.Euler(), p = new THREE.Vector3(), t = new THREE.Vector3(), um = new THREE.Vector3(1, 1, 1), cor = new THREE.Color(), Y = new THREE.Vector3(0, 1, 0)
  // Bone = parent, then a joint at (x, y, z) turned by (rx, ry, rz) and scaled.
  const osso = (nome, pai, x, y, z, rx = 0, ry = 0, rz = 0, k = 1) => (ossos[nome] ??= novo()).multiplyMatrices(pai, M.compose(p.set(x, y, z), qu.setFromEuler(eu.set(rx, ry, rz)), t.copy(um).multiplyScalar(k)))

  function posar(gente, tempo, altura, festa) {
    // The player is always instance 0.
    const ordem = [...gente].sort((a, b) => (b.tipo === 'voce') - (a.tipo === 'voce')).slice(0, MAX)
    for (const q of lista) q.m.count = q.v.count = 0
    for (const b of ordem) {
      const r = (b.roupa ??= vestir(b)), crianca = r.idade === 'crianca', velho = r.idade === 'idoso', f = tempo + b.id * 1.7
      if (b.carga !== undefined) r.leva = b.gesto === 'varrer' ? 'vassoura' : b.carga === 'ferramenta' ? 'martelo' : b.carga
      const anda = (b.suave = (b.suave ?? 0) + ((b.andando ? 1 : 0) - (b.suave ?? 0)) * 0.25), passo = b.andou * (crianca ? 6.4 : velho ? 5.4 : 4.4), sw = s1(passo)
      const gesto = b.andando ? null : b.gesto ?? (b.trabalhando ? 'martelar' : null)
      let [bd, cd, be, ce, costas, cab, agacha] = (GESTO[gesto] ?? (() => [s1(f * 1.3) * 0.04, -0.15, -s1(f * 1.3) * 0.04, -0.15, 0, s1(f * 0.45) * 0.1, 0]))(f)
      if (anda > 0.02) { bd += sw * 0.55 * anda; be -= sw * 0.55 * anda; cd -= anda * 0.35; ce -= anda * 0.35; costas += 0.07 * anda }
      if (NOS_BRACOS.has(r.leva) && !gesto) { bd = be = -0.45; cd = ce = -1.25; costas -= 0.05 }
      else if (NO_OMBRO.has(r.leva) && !gesto) { bd = -1.15; cd = -1.75; costas += 0.08 }
      else if (r.leva === 'balde' && !gesto) { bd *= 0.25; cd = -0.05 }
      if (r.bengala && !gesto && !r.leva) { bd = -0.35 + sw * 0.2 * anda; cd = -0.3 }
      if (velho) costas += 0.2
      if (festa) { bd = be = -2.7 + s1(f * 9) * 0.25; cd = ce = -0.3 }
      const senta = gesto === 'sentar' || agacha >= 0.9, pernaD = senta ? -1.5 : -sw * 0.62 * anda - agacha * 0.9, pernaE = senta ? -1.5 : sw * 0.62 * anda - agacha * 0.9
      const joelhoD = senta ? 1.5 : agacha * 1.7 + Math.max(0, Math.cos(passo)) * 0.95 * anda, joelhoE = senta ? 1.5 : agacha * 1.7 + Math.max(0, -Math.cos(passo)) * 0.95 * anda
      const cresce = Math.min(1, (tempo - b.nasceu) / 0.3 + 0.01), some = b.some === null ? 1 : Math.max(0.01, 1 - (tempo - b.some) / 0.35), k = 1.36 * cresce * some
      const chao = b.y ?? altura(b.x, b.z), quadril = 0.44 - (senta ? 0.2 : agacha * 0.14) + Math.abs(Math.cos(passo)) * 0.025 * anda, respira = s1(f * 2.1) * 0.012
      const raiz = (ossos.raiz ??= novo()).compose(p.set(b.x, chao + (festa ? Math.abs(s1(f * 5)) * 0.45 : 0), b.z), qu.setFromAxisAngle(Y, b.ang), t.set(k * r.largo * (crianca ? 1.06 : 1), k * r.alto, k * r.largo * (crianca ? 1.06 : 1)))
      const q = osso('quadril', raiz, 0, quadril, 0, 0, sw * 0.08 * anda), tr = osso('tronco', q, 0, 0, 0, costas + respira, -sw * 0.14 * anda)
      osso('cabeca', tr, 0, 0.485, velho ? 0.02 : 0, cab - costas * 0.65, 0, 0, crianca ? 1.3 : 1)
      for (const [lado, d, braco, cotovelo, perna, joelho] of [['E', -1, be, ce, pernaE, joelhoE], ['D', 1, bd, cd, pernaD, joelhoD]]) {
        osso('ante' + lado, osso('braco' + lado, tr, d * 0.195, 0.405, 0, braco, 0, d * 0.13), 0, -0.17, 0, cotovelo, 0, -d * 0.08)
        osso('canela' + lado, osso('coxa' + lado, q, d * 0.078, 0, 0, perna), 0, -0.21, 0, joelho)
      }
      osso('peito', tr, 0, 0.22, 0.24); osso('ombro', tr, 0.19, 0.46, -0.02, -costas - 0.05)
      for (const { m, v, osso: o, cor: c, usa } of lista) {
        if (usa && !usa(r)) continue
        m.setMatrixAt(m.count, ossos[o])
        m.setColorAt(m.count, cor.setHex(typeof c === 'string' ? r[c] : c))
        if (b.tipo === 'voce') v.count = 1
        m.count++
      }
    }
    for (const { m } of lista) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true }
  }
  return { grupo, silhueta, posar }
}
