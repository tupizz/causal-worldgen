// Plays whole games without a screen, the way a person would, and checks the rules at every step.
//   node ferramentas/conferir-jogo.mjs [how many villages]   (split across worker threads)
//
// What could break, listed before the scenarios were written:
//   a site nobody can reach; a village that never ends; somebody inside a wall or in the river, or crossing before the bridge;
//   a piece laid twice, out of order or before its support; coins below zero or that do not add up; help that never leaves;
//   hiring that does not speed the work up; clicks on roofs or water leaving the player stuck;
//   a stick pushed into a wall, fence or river leaving him there; a saved game coming back different or impossible to finish.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { availableParallelism } from 'node:os'
import { gerarVila, vilaAleatoria } from '../gerador/vila.js'
import { criarSimulacao, REGRAS } from '../jogo/simulacao.js'

const DT = 1 / 30
function jogar(vila, modo) {
  const j = criarSimulacao(vila), falhas = [], anotar = (t, d = '') => falhas.push([t, `semente ${vila.receita.semente} (${modo}): ${d}`])
  let eventos = 0, ajudas = 0, maxVizinhos = 0, parado = 0, antes = 0, travado = 0, onde = [0, 0], pontePronta = false
  const primeira = {}
  for (let q = 0; !j.pronta && q < 30 * 60 * 25; q++) {
    // The robot heads for the closest open site it can reach, hires when it can and asks for help when it may.
    if (!j.obraPerto && !j.voce.caminho.length) {
      const casa = j.mapa.areaDe(j.voce.x, j.voce.z)
      const o = [...j.obras.values()].filter((o) => !o.pronta && j.mapa.postos(o.lote, casa).length).sort((a, b) => j.mapa.distancia(a.lote, j.voce.x, j.voce.z) - j.mapa.distancia(b.lote, j.voce.x, j.voce.z))[0]
      if (!o) { anotar('nenhuma obra alcançável', [...j.obras.values()].filter((o) => !o.pronta).map((o) => o.tipo).join()); break }
      j.irPara(o.lote.x, o.lote.z) // a click right on the site, not beside it
    }
    if (modo !== 'sozinho') { if (j.contratar()) primeira.contratou ??= j.tempo; if (j.pedirAjuda()) ajudas++ }
    j.avancar(DT)
    if (j.moedas < 0 || j.moedas !== j.ganhas - j.gastas) anotar('moedas não fecham', `${j.moedas} != ${j.ganhas} - ${j.gastas}`)
    pontePronta ||= j.obras.get(vila.ponte.id).pronta
    for (const b of j.bonecos) {
      if (!j.mapa.livre(b.x, b.z)) { const l = j.mapa.lotes.find((l) => j.mapa.distancia(l, b.x, b.z) < 0.15); if (l || j.mapa.naAgua(b.x, b.z)) anotar('boneco dentro de obra ou do rio', `${b.tipo} ${l?.tipo ?? 'rio'} ${b.x.toFixed(2)},${b.z.toFixed(2)}`) }
      if (!pontePronta && b.x > vila.ponte.x + 1) anotar('atravessou antes da ponte', b.tipo)
      if (!Number.isFinite(b.x + b.z + b.ang)) anotar('posição inválida', b.tipo)
    }
    maxVizinhos = Math.max(maxVizinhos, j.bonecos.filter((b) => b.tipo === 'vizinho').length)
    if (Math.hypot(j.voce.x - onde[0], j.voce.z - onde[1]) > 0.05 || j.colocadas > antes) { travado = 0; onde = [j.voce.x, j.voce.z]; antes = j.colocadas } else if ((travado += DT) > 6) { anotar('jogador travado', `${j.voce.x.toFixed(1)},${j.voce.z.toFixed(1)}`); break }
    if (falhas.length > 20) break
  }
  if (!j.pronta) anotar('vila não termina', `${j.colocadas}/${j.total}`)
  else {
    for (let q = 0; q < 30 * 30; q++) j.avancar(DT)
    if (j.bonecos.some((b) => b.tipo === 'vizinho')) anotar('vizinho não foi embora')
    if (j.quando.some((t) => t < 0)) anotar('peça esquecida', j.quando.filter((t) => t < 0).length)
    for (const o of j.obras.values()) for (let k = 1; k < o.fila.length; k++) if (j.quando[o.fila[k]] < j.quando[o.fila[k - 1]] || vila.pecas[o.fila[k]].ordem < vila.pecas[o.fila[k - 1]].ordem) { anotar('peça fora de ordem', o.tipo); break }
    if (j.eventos.filter((e) => e.tipo === 'peca').length !== j.total) anotar('eventos de peça', j.eventos.length)
    if (modo === 'equipe' && (!maxVizinhos || maxVizinhos > 16 || !ajudas)) anotar('ajuda não veio', maxVizinhos)
  }
  return { falhas, seg: j.duracao, contratados: j.contratados(), sobra: j.moedas, primeira: primeira.contratou ?? 0, parado, eventos }
}

// Pushes a stick around at random, into walls, fences and the river. Wherever he ends up, turning back must get him away.
function aEsmo(vila) {
  const j = criarSimulacao(vila), falhas = [], anotar = (t, d) => falhas.push([t, `semente ${vila.receita.semente}: ${d}`])
  let k = vila.receita.semente
  const sorte = () => (k = (k * 16807) % 2147483647) / 2147483647
  for (let q = 0; q < 400 && !falhas.length; q++) {
    const a = sorte() * Math.PI * 2, direcao = [Math.cos(a), Math.sin(a)]
    for (let i = 0; i < 40; i++) {
      j.avancar(DT, direcao)
      if (!j.mapa.livre(j.voce.x, j.voce.z)) { anotar('empurrado para dentro de obra ou rio', `${j.voce.x.toFixed(2)},${j.voce.z.toFixed(2)}`); break }
    }
    const x = j.voce.x, z = j.voce.z
    let saiu = false
    // Some way out among eight directions, a second each, from the very same spot.
    for (let d = 0; d < 8 && !saiu; d++) {
      const b = a + Math.PI + (d * Math.PI) / 4
      for (let i = 0; i < 30; i++) j.avancar(DT, [Math.cos(b), Math.sin(b)])
      saiu = Math.hypot(j.voce.x - x, j.voce.z - z) > 1
    }
    if (!saiu) anotar('preso', `${x.toFixed(2)},${z.toFixed(2)}`)
  }
  return falhas
}

// A game saved halfway and brought back is the same game, and can be finished.
function guardado(vila) {
  const a = criarSimulacao(vila), falhas = [], anotar = (t, d) => falhas.push([t, `semente ${vila.receita.semente}: ${d}`])
  const passo = (j) => {
    if (!j.obraPerto && !j.voce.caminho.length) { const casa = j.mapa.areaDe(j.voce.x, j.voce.z), o = [...j.obras.values()].find((o) => !o.pronta && j.mapa.postos(o.lote, casa).length); if (o) j.irPara(o.lote.x, o.lote.z) }
    j.contratar()
    j.avancar(DT)
  }
  for (let q = 0; q < 30 * 60; q++) passo(a)
  const b = criarSimulacao(vila, { salvo: JSON.parse(JSON.stringify(a.guardar())) })
  const retrato = (j) => JSON.stringify([j.colocadas, j.moedas, j.contratados(), [...j.obras.values()].map((o) => [o.feito, o.pronta]), j.quando.map((t) => +(t >= 0)).join('')])
  if (retrato(a) !== retrato(b)) anotar('partida retomada diferente', `${a.colocadas}/${b.colocadas} peças, ${a.moedas}/${b.moedas} moedas`)
  if (!b.mapa.livre(b.voce.x, b.voce.z)) anotar('retomou dentro de obra ou rio', '')
  for (let q = 0; !b.pronta && q < 30 * 60 * 20; q++) passo(b)
  if (!b.pronta || b.quando.some((t) => t < 0)) anotar('partida retomada não termina', `${b.colocadas}/${b.total}`)
  return falhas
}

if (!isMainThread) parentPort.postMessage(workerData.map((n) => {
  const vila = gerarVila(vilaAleatoria(n), { nova: true }), a = jogar(vila, 'sozinho'), b = jogar(vila, 'equipe')
  if (b.seg >= a.seg * 0.75) b.falhas.push(['contratar quase não acelera', `semente ${n}: ${a.seg.toFixed(0)} s sozinho, ${b.seg.toFixed(0)} s com equipe`])
  b.falhas.push(...aEsmo(vila), ...guardado(vila))
  return { a, b }
}))
else {
  const quantas = Number(process.argv[2] ?? 24), n = Math.max(1, Math.min(8, availableParallelism() - 4)), sementes = Array.from({ length: quantas }, (_, i) => 3000 + i)
  const r = (await Promise.all(Array.from({ length: n }, (_, k) => new Promise((ok, erro) => new Worker(new URL(import.meta.url), { workerData: sementes.filter((_, i) => i % n === k) }).once('message', ok).once('error', erro))))).flat()
  const media = (f) => { const v = r.map(f); return `${Math.min(...v).toFixed(0)} a ${Math.max(...v).toFixed(0)}` }
  console.log(`${quantas} vilas jogadas duas vezes | sozinho: ${media((x) => x.a.seg)} s | com equipe: ${media((x) => x.b.seg)} s | primeira contratação aos ${media((x) => x.b.primeira)} s | contratados: ${media((x) => x.b.contratados)} | moedas no fim: ${media((x) => x.b.sobra)}`)
  const falhas = Object.groupBy(r.flatMap((x) => [...x.a.falhas, ...x.b.falhas]), ([t]) => t)
  for (const [k, l] of Object.entries(falhas)) console.log(`FALHA ${k}: ${l.length}`, l.slice(0, 6).map((f) => f[1]))
  if (!Object.keys(falhas).length) console.log('ok: toda obra é alcançável, a vila sempre termina, ninguém atravessa parede ou rio, peças em ordem, moedas fecham, a ajuda vai embora, contratar acelera, ninguém prende, a partida guardada volta igual')
  process.exitCode = Object.keys(falhas).length ? 1 : 0
}
