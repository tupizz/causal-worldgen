// What makes each person who they are: body, face, hair, clothes and ways of moving, all from a seed. No Three.js here.
import { criarSorteio } from '../../gerador/base.js'

const PELE = [0xf6dac0, 0xf0cfae, 0xe3b48c, 0xd3a078, 0xc98f63, 0xac764e, 0x9a6543, 0x845436, 0x6b422b, 0x573522]
const CABELO = [0x1f1a18, 0x3a2a1e, 0x4f3220, 0x6b4526, 0x8a552c, 0xa8743a, 0xd2a758, 0xe6c98a, 0x9c4a26, 0xb8582c], GRISALHO = [0xb9b4ad, 0xd8d4cc, 0x8f8b86, 0xeeeae2]
const TINTAS = [0x9a5652, 0xa83c30, 0xb9744a, 0xc79a4d, 0x8d8a45, 0x6f8a5c, 0x4f7f7a, 0x5f7f9c, 0x3f5f8a, 0x8a6f9a, 0x7a4a68, 0xb7a68a, 0xd8c7a4, 0x7d6a55, 0x9aa7a0, 0xc08a86]
const ESCUROS = [0x5b4a3b, 0x6a6457, 0x4a5058, 0x7a6248, 0x3f4a39, 0x54383a, 0x3b4256], OLHOS = [0x2a1c14, 0x3d2616, 0x5a3b1c, 0x3b5a78, 0x4d6b48, 0x6a737c]

// The mark of each trade: what is always there, in one of a few cuts, and the colours it may take.
const OFICIO = {
  padeiro: { avental: [0xf4efe2, 0xe9e1cd], peito: true, chapeu: ['touca', 'touca', 'lencoBranco'], tinta: [0xd8c7a4, 0xe6d9bf, 0xc9a98a, 0xb7a68a], mangas: true, marca: 'farinha' },
  ferreiro: { avental: [0x3d2c22, 0x4a3324, 0x2f2420], peito: true, couro: true, chapeu: [null, 'faixa', 'boina'], tinta: [0x55565c, 0x45474f, 0x6a4a42, 0x4b5563], mangas: true, forte: 1.14, barbudo: 0.85 },
  carpinteiro: { avental: [0x8a6038, 0x9a6e42], peito: true, couro: true, chapeu: ['boina', 'boina', 'faixa'], tinta: [0x5d7690, 0x6b8399, 0x7d8f6a], mangas: true, ferramentas: true },
  pescador: { chapeu: ['gorro', 'gorro', 'impermeavel'], corChapeu: [0x2f5573, 0x26405e, 0x3a6e78], tinta: [0x6f97a8, 0x5a7d99, 0x8aa6a8], colete: [0x39516b, 0x2f4256], botas: 'altas', rede: true },
  taberneiro: { avental: [0x7c2f2b, 0x6b2a3a, 0x8a3a2a], chapeu: [null, null, 'boina', 'lenco'], tinta: [0xe4d6b8, 0xd9c3a0, 0xc9b08a], colete: [0x5b3a2a, 0x4a3b52], gordo: 1.25, toalha: true, mangas: true },
  oleiro: { avental: [0xb07a52, 0xa06a45], peito: true, chapeu: ['faixa', 'faixa', 'lenco'], corChapeu: [0x6f8a5c, 0x9c5a3c, 0x4f7f7a], tinta: [0xa08a6c, 0x8d7a62, 0xb59a7a], mangas: true, marca: 'barro' },
  tecela: { avental: [0xe9e0cb, 0xd9cdb4], chapeu: ['lenco', 'lenco', null], corChapeu: [0xb5443c, 0x7d5b8c, 0xc7843a], tinta: [0x4f7f7a, 0x7a4a68, 0x5f7f9c], xale: [0x7d5b8c, 0xb5443c, 0xc79a4d], fuso: true },
  lavrador: { chapeu: ['palha'], tinta: [0x6f8a5c, 0x8d8a45, 0x9a7a4c, 0x7d8a6a], colete: [0x8a7248, null], botas: 'altas' },
  apicultora: { avental: [0xd9a441, 0xe0b450], chapeu: ['veu'], tinta: [0xe6d9ae, 0xf0e6c8, 0xd9d2b0], luvas: 0xb98a3c },
  pedreiro: { avental: [0xbdb3a0, 0xa8a090], chapeu: ['boina', 'boina', 'faixa', 'lenco'], corChapeu: [0x8d8678, 0x77746c, 0x9a7a5c], tinta: [0x9a7a5c, 0x8a7a68, 0xa68a66], mangas: true, forte: 1.08, marca: 'cal', cintoFerramenta: true },
  lenhador: { chapeu: ['gorro', 'gorro', 'capuz'], corChapeu: [0xa83c30, 0x8f3328, 0xb5582f], tinta: [0x93402f, 0x7f362c, 0xa85038], colete: [0x3f4a39, 0x4a3b2a], botas: 'altas', forte: 1.1, barbudo: 0.8 },
}

const PENTEADOS_F = ['coque', 'longo', 'tranca', 'duasTrancas', 'rabo', 'medio', 'crespo'], PENTEADOS_M = ['curto', 'curto', 'raspado', 'medio', 'crespo', 'topete', 'rabo']

export function vestir(b, sal = 0) {
  if (b.tipo === 'voce') return { ...vestir({ id: 1, tipo: 'vizinho', fem: false, idade: 'adulto' }), alto: 1.05, gordo: 1, ombro: 1.05, pele: PELE[2], cabelo: CABELO[3], tunica: 0x3f6f96, tunica2: 0x34597a, calca: 0x5b4a3b, faixa: 0x5d422c, saia: false, barba: false, barbaTipo: null, chapeu: 'capacete', chapeucor: 0xf2a81d, penteado: 'curto', colete: null, xale: null, manto: null, avental: null, mochila: true, bengala: false, leva: 'martelo', idade: 'adulto', roupaTopo: 'tunica' }
  const s = criarSorteio((b.id * 7919 + (b.tipo === 'vizinho' ? 5 : 11) + sal * 104729) >>> 0)
  const idade = b.idade ?? 'adulto', t = OFICIO[b.oficio] ?? {}, velho = idade === 'idoso', crianca = idade === 'crianca'
  const fem = b.fem ?? s.chance(0.45)
  const pele = s.um(PELE), cabelo = velho ? s.um(GRISALHO) : s.um(CABELO), claro = (l) => (l?.length ? s.um(l) : null)
  const tunica = s.um(t.tinta ?? TINTAS), comSaia = fem ? (crianca ? s.chance(0.8) : true) : false
  const r = {
    idade, fem, saia: comSaia,
    // Body
    alto: crianca ? s.entre(0.6, 0.76) : s.entre(0.9, 1.09) * (velho ? 0.94 : fem ? 0.96 : 1),
    gordo: Math.max(0.82, s.entre(0.86, 1.22) * (t.gordo ?? 1) * (s.chance(0.15) ? 1.18 : 1) * (crianca ? 0.95 : 1)),
    ombro: s.entre(0.9, 1.12) * (fem ? 0.9 : 1) * (t.forte ?? 1) * (crianca ? 0.85 : 1),
    quadril: s.entre(0.92, 1.1) * (fem ? 1.08 : 1), pernas: s.entre(0.93, 1.08) * (crianca ? 0.86 : 1), cabecaT: s.entre(0.94, 1.06) * (crianca ? 1.3 : 1),
    curva: velho ? s.entre(0.2, 0.36) : s.entre(-0.03, 0.1),
    // Face
    pele, rosto: { largo: s.entre(0.88, 1.12), alto: s.entre(0.92, 1.1), queixo: s.entre(0.72, 1.12), bochecha: s.entre(0.92, 1.14) },
    olho: { cor: s.um(OLHOS), sep: s.entre(0.86, 1.16), tam: s.entre(0.85, 1.2) * (crianca ? 1.15 : 1), alto: s.mais(0.008) },
    nariz: { tipo: s.um(['bola', 'reto', 'arrebitado', 'grande', 'largo']), tam: s.entre(0.85, 1.2) * (crianca ? 0.75 : 1) },
    boca: { larga: s.entre(0.8, 1.25), sorriso: s.entre(-0.35, 1), cheia: s.entre(0.8, 1.3) },
    sobrancelha: { grossa: s.entre(0.7, 1.3), queda: s.entre(0.02, 0.26), alta: s.entre(0.001, 0.008) },
    orelha: s.entre(0.85, 1.25), sardas: s.chance(crianca ? 0.3 : 0.12), rugas: velho,
    // Hair
    cabelo, penteado: fem ? (velho ? s.um(['coque', 'coque', 'medio', 'tranca']) : s.um(PENTEADOS_F)) : velho && s.chance(0.6) ? 'calvo' : !crianca && s.chance(0.08) ? 'calvo' : s.um(PENTEADOS_M),
    // Clothes
    tunica, tunica2: s.um(TINTAS), calca: s.um(ESCUROS), faixa: s.um([0x5d422c, 0x3b2c22, 0x8a5a32, 0x9c3f34, 0xc79a4d, 0x4f6a7a]),
    roupaTopo: comSaia ? s.um(['vestido', 'vestido', 'blusa', 'corpete']) : s.um(['tunica', 'tunica', 'camisa', 'gibao']),
    comprimento: s.entre(0, 1), rodado: s.entre(0, 1), gola: s.um(['redonda', 'v', 'laco', 'nenhuma']),
    avental: t.avental ? s.um(t.avental) : b.oficio === 'morador' && s.chance(0.35) ? 0xe9e0cb : null, aventalPeito: !!t.peito && s.chance(0.85), couro: !!t.couro,
    colete: claro(t.colete) ?? (!t.colete && !fem && s.chance(0.25) ? s.um(ESCUROS) : null),
    xale: claro(t.xale) ?? (fem && !crianca && s.chance(velho ? 0.7 : 0.14) ? s.um(TINTAS) : null),
    manto: velho && s.chance(0.35) || (!t.tinta && !crianca && s.chance(0.1)) ? s.um(TINTAS.concat(ESCUROS)) : null,
    lencoPescoco: s.chance(0.2) ? s.um(TINTAS) : null,
    bolsa: !crianca && s.chance(0.18) ? s.um([0x7d6043, 0x5d422c, 0x8a7248]) : null,
    cesto: !crianca && (b.oficio === 'tecela' || b.oficio === 'morador') && s.chance(0.2),
    mangas: t.mangas ? s.chance(0.85) : s.chance(0.18), luvas: t.luvas ?? null, toalha: !!t.toalha, ferramentas: !!t.ferramentas || !!t.cintoFerramenta, rede: !!t.rede, fuso: !!t.fuso, marca: t.marca ?? null,
    botas: t.botas ?? s.um(['baixas', 'baixas', 'sapato', 'altas']), couroBota: s.um([0x43342a, 0x5d422c, 0x2f2620, 0x6b4a30]),
    bengala: velho && s.chance(0.75),
    mochila: b.tipo === 'contratado' && s.chance(0.4),
    leva: b.tipo === 'contratado' ? s.um(['martelo', 'machado', 'colher', 'balde']) : null,
  }
  const chapeus = t.chapeu ?? (crianca ? [null, null, null, 'gorro', 'palha', fem ? 'lenco' : 'boina'] : fem ? [null, null, null, 'lenco', 'palha', 'capuz'] : [null, null, null, 'boina', 'palha', 'gorro', 'capuz', 'faixa'])
  r.chapeu = s.um(chapeus); r.chapeucor = s.um(t.corChapeu ?? ESCUROS.concat(TINTAS))
  if (r.chapeu === 'lencoBranco') { r.chapeu = 'lenco'; r.chapeucor = 0xf6f2e6 }
  r.barbaTipo = !fem && !crianca && s.chance(t.barbudo ?? (velho ? 0.75 : 0.45)) ? s.um(['cheia', 'curta', 'cavanhaque', 'bigode', velho ? 'longa' : 'porFazer']) : null
  r.barba = !!r.barbaTipo
  if (!fem && !velho && !crianca && !r.barba && s.chance(0.3)) r.barbaTipo = 'porFazer', r.barba = true
  // Ways of moving
  r.jeito = {
    passada: s.entre(0.9, 1.12) * (velho ? 0.72 : crianca ? 0.9 : 1), bracos: s.entre(0.6, 1.3) * (velho ? 0.5 : crianca ? 1.35 : 1),
    gingado: s.entre(0.5, 1.4) * Math.max(1, r.gordo * 1.2 - 0.2), salto: s.entre(0.7, 1.3) * (crianca ? 1.8 : velho ? 0.5 : 1),
    abertura: s.entre(0.8, 1.2) * Math.max(1, r.gordo * 0.95), pe: s.entre(0.02, 0.22) * (r.gordo > 1.2 ? 1.6 : 1), erguer: s.entre(0.8, 1.2) * (velho ? 0.6 : crianca ? 1.3 : 1),
    cabeca: s.mais(0.06), ritmo: s.entre(0.86, 1.16), fase: s.entre(0, 100), canhoto: false,
  }
  return r
}

// Counts the differences the eye would catch between two people: used to keep a village free of twins.
export function diferencas(a, b) {
  const cor = (p, q) => { if ((p == null) !== (q == null)) return true; if (p == null) return false; return Math.abs((p >> 16) - (q >> 16)) * 0.9 + Math.abs(((p >> 8) & 255) - ((q >> 8) & 255)) * 1.2 + Math.abs((p & 255) - (q & 255)) * 0.6 > 75 }
  return [
    Math.abs(a.alto - b.alto) > 0.07, Math.abs(a.gordo - b.gordo) > 0.16, a.saia !== b.saia || a.roupaTopo !== b.roupaTopo, cor(a.tunica, b.tunica), cor(a.pele, b.pele), a.chapeu !== b.chapeu || (!!a.chapeu && cor(a.chapeucor, b.chapeucor)),
    a.penteado !== b.penteado, cor(a.cabelo, b.cabelo), a.barbaTipo !== b.barbaTipo, cor(a.avental, b.avental), cor(a.colete, b.colete), cor(a.xale ?? a.manto, b.xale ?? b.manto),
  ].filter(Boolean).length
}
// Dresses a whole group, trying again for whoever would come out too much like somebody already there.
export function vestirGrupo(lista) {
  const prontos = []
  for (const b of lista) {
    let melhor = null, nota = -1
    for (let sal = 0; sal < 12 && nota < 4; sal++) {
      const r = vestir(b, sal), n = prontos.reduce((m, o) => Math.min(m, diferencas(r, o)), 99)
      if (n > nota) { nota = n; melhor = r }
    }
    b.roupa = melhor; prontos.push(melhor)
  }
}
