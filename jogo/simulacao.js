// The rules of the game, without drawing: people, building sites, coins. No Three.js and no real clock here.
import { criarSorteio } from '../gerador/base.js'
import { criarMapa } from './mapa.js'

export const REGRAS = {
  voce: { vel: 4.4, ritmo: 24 }, contratado: { vel: 3.4, ritmo: 9 }, vizinho: { vel: 3.9, ritmo: 9 },
  alcance: 1.9, maximo: 12, ajudaDura: 20, ajudaEspera: 35,
  custo: (n) => 25 + 15 * n, premio: (pecas) => Math.max(5, Math.round(pecas / 7)),
}
export const NOMES = { 'casa alta': 'Sobrado', 'casa media': 'Casa', 'casa baixa': 'Casa', horta: 'Horta', igreja: 'Igreja', ponte: 'Ponte', poço: 'Poço', barraca: 'Barraca', barco: 'Barco', carroça: 'Carroça', feno: 'Feno', 'moinho d’água': 'Moinho d’água', 'moinho de vento': 'Moinho de vento', 'torre de vigia': 'Torre de vigia' }

// `salvo` is what `guardar` returned for the same village: the game goes on from there.
export function criarSimulacao(vila, { equipe = 0, moedas = 0, salvo = null } = {}) {
  const s = criarSorteio(vila.receita.semente * 7 + 3), mapa = criarMapa(vila)
  const quando = new Float64Array(vila.pecas.length).fill(-1)
  const eventos = []
  const obras = new Map(mapa.lotes.map((lote) => [lote.id, { id: lote.id, tipo: lote.tipo, nome: lote.nome ?? NOMES[lote.tipo], lote, fila: [], feito: 0, pronta: false }]))
  // Paving, river stones and trees belong to no site: they come up wherever somebody walks by.
  const soltas = []
  vila.pecas.forEach((p, i) => {
    if (p.obra) return obras.get(p.obra).fila.push(i)
    const q = p.flora ? [p.flora.x, 0, p.flora.z] : p.solidos[0][0][0]
    soltas.push({ i, x: q[0], z: q[2], planta: !!p.flora, laje: p.tipo === 'laje' })
  })
  for (const [id, o] of obras) if (!o.fila.length) obras.delete(id)
  let esperando = soltas

  const jogo = { mapa, obras, quando, eventos, tempo: 0, moedas, ganhas: 0, gastas: 0, colocadas: 0, total: vila.pecas.length, bonecos: [], ajudaEm: 0, ajudaAte: 0, pronta: false, duracao: 0 }
  if (salvo) {
    // Placed pieces count as laid long ago. The clock starts past zero because `quando` below zero means missing.
    jogo.tempo = Math.max(60, salvo.tempo)
    const antiga = jogo.tempo - 60, por = (i) => { quando[i] = antiga; jogo.colocadas++ }, feitas = new Set(salvo.soltas)
    for (const o of obras.values()) {
      o.feito = Math.min(o.fila.length, salvo.feito[o.id] ?? 0)
      o.fila.slice(0, o.feito).forEach(por)
      if (o.feito < o.fila.length) continue
      o.pronta = true
      o.fim = antiga
      if (o.id === vila.ponte.id) mapa.abrirPonte()
    }
    esperando = esperando.filter((q) => !feitas.has(q.i) || (por(q.i), false))
    Object.assign(jogo, { moedas: salvo.moedas, ganhas: salvo.ganhas, gastas: salvo.gastas, ajudaEm: salvo.ajudaEm })
    equipe = salvo.equipe
  }
  const partida = mapa.perto(vila.praca.x + 1.2, vila.praca.z + 3)
  let proximoId = 0
  const criar = (tipo, [x, z]) => { const b = { id: proximoId++, tipo, x, z, ang: Math.PI / 4, caminho: [], obra: null, andou: 0, andando: false, trabalhando: false, saldo: 0, casa: [x, z], nasceu: jogo.tempo, some: null, pausa: 0 }; jogo.bonecos.push(b); return b }
  const voce = criar('voce', salvo ? mapa.perto(...salvo.voce) : partida)
  jogo.voce = voce
  const contratados = () => jogo.bonecos.filter((b) => b.tipo === 'contratado').length
  for (let i = 0; i < equipe; i++) criar('contratado', mapa.perto(voce.x - 1.4 + (i % 4) * 0.9, voce.z + 1.1 + Math.floor(i / 4) * 0.9, mapa.areaDe(voce.x, voce.z)))

  const colocar = (i, de, atraso = 0) => {
    if (quando[i] >= 0) throw new Error(`peça ${i} colocada duas vezes`)
    quando[i] = jogo.tempo + atraso
    jogo.colocadas++
    eventos.push({ tipo: 'peca', i, de, quando: quando[i] })
  }

  function terminar(o) {
    o.pronta = true
    const premio = REGRAS.premio(o.fila.length)
    jogo.moedas += premio
    jogo.ganhas += premio
    if (o.id === vila.ponte.id) mapa.abrirPonte()
    eventos.push({ tipo: 'obra', obra: o, premio })
    if ([...obras.values()].every((q) => q.pronta)) {
      // Whatever nobody walked past comes up in one wave from the square.
      for (const q of esperando) colocar(q.i, null, 0.4 + Math.hypot(q.x - vila.praca.x, q.z - vila.praca.z) * 0.12)
      esperando = []
      jogo.pronta = true
      jogo.duracao = jogo.tempo
      eventos.push({ tipo: 'vila' })
    }
  }

  function construir(b, o, dt) {
    b.saldo += REGRAS[b.tipo].ritmo * dt
    const y = mapa.altura(b.x, b.z) + 1
    while (b.saldo >= 1 && !o.pronta) {
      b.saldo--
      colocar(o.fila[o.feito++], [b.x, y, b.z])
      if (o.feito === o.fila.length) terminar(o)
    }
  }

  function virar(b, dx, dz, dt) {
    const alvo = Math.atan2(dx, dz), d = Math.atan2(Math.sin(alvo - b.ang), Math.cos(alvo - b.ang))
    b.ang += d * Math.min(1, dt * 12)
  }
  function seguir(b, dt) {
    let falta = REGRAS[b.tipo].vel * dt
    while (falta > 0 && b.caminho.length) {
      const [x, z] = b.caminho[0], d = Math.hypot(x - b.x, z - b.z)
      if (d > 1e-4) virar(b, x - b.x, z - b.z, dt)
      if (d <= falta) { b.x = x; b.z = z; b.caminho.shift(); falta -= d; b.andou += d } else { b.x += ((x - b.x) / d) * falta; b.z += ((z - b.z) / d) * falta; b.andou += falta; falta = 0 }
      b.andando = true
    }
  }
  const abertas = () => [...obras.values()].filter((o) => !o.pronta)
  const maisPerto = (x, z, casa) => {
    let melhor = null, d = Infinity
    for (const o of abertas()) { const e = mapa.distancia(o.lote, x, z); if (e < d && mapa.postos(o.lote, casa).length) { d = e; melhor = o } }
    return melhor
  }

  function mandar(b, o) {
    b.obra = o?.id ?? null
    if (!o) return
    const livres = mapa.postos(o.lote, mapa.areaDe(b.x, b.z)).filter(([x, z]) => !jogo.bonecos.some((c) => c !== b && c.obra === o.id && Math.hypot((c.vaga?.[0] ?? c.x) - x, (c.vaga?.[1] ?? c.z) - z) < 0.6))
    const todas = livres.length ? livres : mapa.postos(o.lote, mapa.areaDe(b.x, b.z))
    if (!todas.length) return (b.obra = null)
    // Among a few random spots take the nearest, so people spread around the site.
    b.vaga = Array.from({ length: 3 }, () => s.um(todas)).sort((p, q) => Math.hypot(p[0] - b.x, p[1] - b.z) - Math.hypot(q[0] - b.x, q[1] - b.z))[0]
    b.caminho = mapa.caminho([b.x, b.z], b.vaga)
    b.pausa = jogo.tempo + s.entre(4, 8)
  }

  function escolher(b) {
    const casa = mapa.areaDe(b.x, b.z), foco = b.tipo === 'vizinho' ? voce : b
    let melhor = null, nota = Infinity
    for (const o of abertas()) {
      const gente = jogo.bonecos.filter((c) => c !== b && c.obra === o.id).length
      const n = mapa.distancia(o.lote, foco.x, foco.z) + (b.tipo === 'vizinho' ? 0 : gente * 5)
      if (n < nota && mapa.postos(o.lote, casa).length) { nota = n; melhor = o }
    }
    return melhor
  }

  function trabalhador(b, dt) {
    if (b.tipo === 'vizinho' && !b.indo && (jogo.tempo > jogo.ajudaAte || jogo.pronta)) {
      b.indo = true
      b.obra = null
      b.caminho = mapa.caminho([b.x, b.z], b.casa)
    }
    seguir(b, dt)
    if (b.andando) return
    if (b.indo) { b.some ??= jogo.tempo; return }
    const o = b.obra && obras.get(b.obra)
    if (!o || o.pronta) return jogo.pronta ? undefined : mandar(b, escolher(b))
    b.trabalhando = true
    virar(b, o.lote.x - b.x, o.lote.z - b.z, dt)
    construir(b, o, dt)
    if (jogo.tempo > b.pausa && !o.pronta) mandar(b, o)
  }

  jogo.irPara = (x, z) => { voce.caminho = mapa.caminho([voce.x, voce.z], [x, z]) }
  jogo.contratar = () => {
    const n = contratados(), custo = REGRAS.custo(n)
    if (jogo.moedas < custo || n >= REGRAS.maximo) return null
    jogo.moedas -= custo
    jogo.gastas += custo
    // Whoever was just hired shows up beside you, where the person paying can see them.
    const b = criar('contratado', mapa.perto(voce.x + 0.9, voce.z + 0.9, mapa.areaDe(voce.x, voce.z)))
    eventos.push({ tipo: 'contratou', boneco: b })
    return b
  }
  jogo.custo = () => (contratados() >= REGRAS.maximo ? null : REGRAS.custo(contratados()))
  jogo.contratados = contratados
  jogo.obraPerto = null
  jogo.pedirAjuda = () => {
    if (jogo.tempo < jogo.ajudaEm || jogo.pronta) return 0
    const o = jogo.obraPerto ?? maisPerto(voce.x, voce.z, mapa.areaDe(voce.x, voce.z))
    if (!o) return 0
    jogo.ajudaEm = jogo.tempo + REGRAS.ajudaEspera
    jogo.ajudaAte = jogo.tempo + REGRAS.ajudaDura
    for (const b of jogo.bonecos) if (b.tipo === 'contratado') mandar(b, o)
    // Neighbours come out of the closest finished houses; before the first one, from a few steps away. Help lasts too little for a long walk.
    const casa = mapa.areaDe(voce.x, voce.z), longe = (q) => Math.hypot(q.lote.x - o.lote.x, q.lote.z - o.lote.z)
    const portas = [...obras.values()].filter((q) => q.pronta && q.tipo.startsWith('casa')).sort((a, b) => longe(a) - longe(b)).flatMap((q) => mapa.postos(q.lote, casa).slice(0, 1))
    const quantos = Math.min(8, 3 + portas.length)
    for (let i = 0; i < quantos; i++) {
      const [x, z] = portas.length ? portas[i % portas.length] : [o.lote.x - 6, o.lote.z + 5]
      const b = criar('vizinho', mapa.perto(x + s.mais(0.6), z + s.mais(0.6), casa))
      mandar(b, o)
    }
    eventos.push({ tipo: 'ajuda', quantos, obra: o })
    return quantos
  }

  // Everything needed to rebuild this game on the same village.
  jogo.guardar = () => {
    const feito = {}, soltasPostas = soltas.filter((q) => quando[q.i] >= 0).map((q) => q.i)
    for (const o of obras.values()) if (o.feito) feito[o.id] = o.feito
    const { tempo, moedas, ganhas, gastas, ajudaEm } = jogo
    return { v: 1, semente: vila.receita.semente, tempo, moedas, ganhas, gastas, ajudaEm, equipe: contratados(), voce: [voce.x, voce.z], feito, soltas: soltasPostas }
  }
  // How many neighbours would answer right now.
  jogo.vizinhosPerto = () => Math.min(8, 3 + [...obras.values()].filter((q) => q.pronta && q.tipo.startsWith('casa')).length)

  // `direcao` is where the keys or the stick point, in world axes; empty when the player is following a click.
  jogo.avancar = (dt, direcao = null) => {
    jogo.tempo += dt
    for (const b of jogo.bonecos) b.andando = b.trabalhando = false
    if (direcao && Math.hypot(...direcao) > 0.01) {
      voce.caminho = []
      const k = (REGRAS.voce.vel * dt) / Math.max(1, Math.hypot(...direcao)), dx = direcao[0] * k, dz = direcao[1] * k
      const preso = !mapa.livre(voce.x, voce.z), pode = (x, z) => preso || mapa.livre(x, z)
      const x = voce.x, z = voce.z
      if (pode(x + dx, z + dz)) { voce.x += dx; voce.z += dz }
      else {
        // Slide along whatever is in the way, at any angle.
        for (const g of [0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.45, -1.45]) {
          const c = Math.cos(g), q = Math.sin(g), f = Math.cos(g), a = (dx * c - dz * q) * f, e = (dx * q + dz * c) * f
          if (pode(x + a, z + e)) { voce.x += a; voce.z += e; break }
        }
      }
      virar(voce, dx, dz, dt)
      voce.andou += Math.hypot(voce.x - x, voce.z - z)
      voce.andando = true
    } else seguir(voce, dt)

    // Your site is the one at hand; you keep building while you walk around it.
    let perto = null, d = REGRAS.alcance
    for (const o of obras.values()) if (!o.pronta) {
      const e = mapa.distancia(o.lote, voce.x, voce.z) - (o === jogo.obraPerto ? 0.3 : 0)
      if (e < d) { d = e; perto = o }
    }
    if (!perto && !voce.andando) perto = abertas().find((o) => mapa.distancia(o.lote, voce.x, voce.z) < 5 && mapa.postos(o.lote, mapa.areaDe(voce.x, voce.z)).some(([x, z]) => Math.hypot(x - voce.x, z - voce.z) < 0.5)) ?? null
    jogo.obraPerto = perto
    voce.obra = perto?.id ?? null
    if (perto) {
      voce.trabalhando = true
      if (!voce.andando) virar(voce, perto.lote.x - voce.x, perto.lote.z - voce.z, dt)
      construir(voce, perto, dt)
    }
    for (const b of jogo.bonecos) if (b !== voce) trabalhador(b, dt)
    if (jogo.bonecos.some((b) => b.some !== null && jogo.tempo - b.some > 0.4)) jogo.bonecos = jogo.bonecos.filter((b) => b.some === null || jogo.tempo - b.some <= 0.4)

    const resta = []
    for (const q of esperando) {
      let nasce = -1
      for (const b of jogo.bonecos) {
        const e = Math.hypot(q.x - b.x, q.z - b.z), r = b === voce ? (q.planta ? 3.6 : 2.6) : q.laje ? 1.1 : 1.5
        if (e < r) { nasce = e; break }
      }
      if (nasce < 0) resta.push(q)
      else colocar(q.i, null, nasce * 0.06)
    }
    esperando = resta
  }
  return jogo
}
