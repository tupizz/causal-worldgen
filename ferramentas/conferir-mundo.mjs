// Walks through many worlds without drawing them and measures each promise of the engine with its own ruler.
//   node ferramentas/conferir-mundo.mjs [how many seeds] [first seed]
import { Worker, isMainThread, parentPort } from 'node:worker_threads'
import { criarEngine } from '../engine/engine.js'
import { REGRAS } from '../engine/regras.js'
import { NO } from '../engine/terra.js'
import { criarOficina, N, LADO } from '../mundo/oficina.js'
import { vidaDaVila, estadoDe } from '../engine/crescer.js'
import { planoDeObra, ETAPAS } from '../engine/obra.js'
import { construir } from '../engine/construir.js'
import { paraDentro } from '../engine/povo.js'
import { DIA, horaDe, segundoDe } from '../engine/hora.js'
import { neblinaNaHora } from '../engine/neblina.js'
import { terraSeca } from '../engine/poeira.js'
import { limites } from '../gerador/base.js'

const VILA = 230, longe = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const canto = (t, u, v) => { const c = Math.cos(t.giro), k = Math.sin(t.giro); return [t.x + u * c + v * k, t.z - u * k + v * c] }
const dentroDe = (t, x, z, f = 0) => { const dx = x - t.x, dz = z - t.z, c = Math.cos(t.giro), k = Math.sin(t.giro); return Math.abs(dx * c - dz * k) < t.L / 2 + f && Math.abs(dx * k + dz * c) < t.D / 2 + f }
const lado = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), cruza = (p, r, s, u) => lado(p, r, s) * lado(p, r, u) < 0 && lado(s, u, p) * lado(s, u, r) < 0

function conferir(semente) {
  const falhas = [], n = {}, conta = (k, v = 1) => (n[k] = (n[k] ?? 0) + v), exigir = (ok, regra, onde) => { conta(regra); if (!ok) falhas.push([regra, onde]) }
  const m = criarEngine({ semente }), { terra, povo } = m, R = 10, at = (x, z) => `(${x.toFixed(0)}, ${z.toFixed(0)})`

  // 1. Water only goes down, reaches a lake or the sea, never crosses itself and stays inside its bed.
  const rios = []
  for (let i = -R; i < R; i++) for (let j = -R; j < R; j++) { const t = terra.trechos.em(i, j); if (t) rios.push(t) }
  for (const t of rios) {
    exigir(t.pts.every((p, k) => !k || p[2] <= t.pts[k - 1][2] + 1e-9), 'rio só desce', `${i(t)}`)
    let a = t.de, voltas = 0
    while (voltas++ < 600) { const b = terra.desce.em(a.i, a.j); if (!b) break; a = b }
    const lago = terra.lagos.em(a.i, a.j)
    exigir(voltas < 600 && (a.h <= 0 || lago), 'rio termina em lago ou mar', `${i(t)} acaba a ${a.h?.toFixed(1)} m`)
    for (const k of [3, 7, 11]) { const p = t.pts[k]; if (!p) continue; const h = m.solo(p[0], p[1]); exigir(h < Math.max(p[2], 0), 'há água no meio do rio', `${at(p[0], p[1])} chão ${h.toFixed(2)} água ${p[2].toFixed(2)}`) }
  }
  function i(t) { return `trecho ${t.i},${t.j}` }
  for (let a = 0; a < rios.length; a++) for (let b = a + 1; b < rios.length; b++) {
    const A = rios[a], B = rios[b]
    if (Math.abs(A.i - B.i) > 2 || Math.abs(A.j - B.j) > 2 || A.para === B.para || A.de === B.para || A.para === B.de || A.lago || B.lago || A.origem || B.origem) continue
    let x = false
    for (let k = 1; k < A.pts.length - 1 && !x; k++) for (let q = 1; q < B.pts.length - 1 && !x; q++) x = cruza(A.pts[k - 1], A.pts[k], B.pts[q - 1], B.pts[q])
    exigir(!x, 'rios não se cruzam', `${i(A)} x ${i(B)}`)
  }

  // 2. Villages, roads and bridges.
  const vilas = povo.vilasPerto(0, 0, 2), estradas = new Map(), pontes = new Map()
  for (const v of vilas) { for (const e of povo.estradasDe(v)) estradas.set(e.id, e); const h = m.solo(v.x, v.z); exigir(h > 0.4 && m.P.rio > 0 && m.P.lago > 0, 'vila em terra seca', `${v.nome} ${at(v.x, v.z)}`) }
  conta('vilas com estrada', vilas.filter((v) => [...estradas.values()].some((e) => e.a.id === v.id || e.b.id === v.id)).length)
  for (const e of estradas.values()) {
    exigir(longe(e.a, { x: e.pts[0][0], z: e.pts[0][1] }) < 8 && longe(e.b, { x: e.pts.at(-1)[0], z: e.pts.at(-1)[1] }) < 8, 'estrada liga as duas vilas', e.id)
    let pior = 0
    for (let k = 1; k < e.pts.length; k++) pior = Math.max(pior, Math.hypot(e.pts[k][0] - e.pts[k - 1][0], e.pts[k][1] - e.pts[k - 1][1]))
    exigir(pior < 9, 'estrada sem buraco', `${e.id} salto de ${pior.toFixed(1)} m`)
    for (const p of e.pontes) pontes.set(p.id, p)
    for (let k = 1; k < e.pts.length; k++) for (const u of [0.25, 0.75]) {
      const [a, b] = [e.pts[k - 1], e.pts[k]], x = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u
      m.solo(x, z)
      if (Math.min(m.P.rio, m.P.lago) < -0.15) exigir([...pontes.values()].some((p) => Math.hypot(p.x - x, p.z - z) < p.meia + 1), 'estrada só passa água por ponte', `${e.id} ${at(x, z)}`)
      else conta('metros de estrada', Math.hypot(b[0] - a[0], b[1] - a[1]) / 2)
    }
  }
  for (const p of pontes.values()) for (const q of [-1, 1]) { const [x, z] = canto(p, q * p.meia, 0), h = m.solo(x, z); exigir(m.P.rio > 0 && h > p.nivel - 0.1, 'ponte apoia nas duas margens', `${p.id} ${at(x, z)} chão ${h.toFixed(2)} água ${p.nivel.toFixed(2)}`) }

  // 3. What people built.
  const casas = []
  for (const v of vilas) {
    const { futuros } = m.planta(v), lotes = [...m.planta(v).lotes, ...futuros]
    for (let a = 0; a < lotes.length; a++) for (let b = a + 1; b < lotes.length; b++) {
      const A = lotes[a], B = lotes[b]
      if (longe(A, B) > 20) continue
      let bate = false
      for (let u = 0; u <= 6 && !bate; u++) for (let w = 0; w <= 6 && !bate; w++) { const [x, z] = canto(A, (u / 6 - 0.5) * A.L, (w / 6 - 0.5) * A.D), [x2, z2] = canto(B, (u / 6 - 0.5) * B.L, (w / 6 - 0.5) * B.D); bate = dentroDe(B, x, z, -0.02) || dentroDe(A, x2, z2, -0.02) }
      exigir(!bate, 'construções não se encostam', `${A.id} ${A.tipo} x ${B.tipo}`)
    }
    for (const t of lotes) for (const p of pontes.values()) if (longe(t, p) < 16 && !['cais'].includes(t.tipo)) { let bate = false; for (let u = -8; u <= 8; u++) for (const w of [-1.1, 0, 1.1]) { const [x, z] = canto(p, (u / 8) * p.meia, w); bate ||= dentroDe(t, x, z) } exigir(!bate, 'nada construído em cima da ponte', `${t.id} ${t.tipo} x ${p.id}`) }
    for (const t of lotes) {
      exigir(t.porque?.length > 0 && t.porque.every((s) => typeof s === 'string' && s.length > 15 && !/undefined|NaN|null|Infinity|object/.test(s)), 'tudo explica por que está ali', `${t.id} ${t.tipo}: ${t.porque}`)
      if (t.tipo === 'casa') casas.push([t, v])
      if (['casa', 'igreja', 'moinho de vento', 'campo', 'feno'].includes(t.tipo)) for (const [u, w] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) { const [x, z] = canto(t, (u * t.L) / 2, (w * t.D) / 2), h = m.solo(x, z); exigir(m.P.rio > 0 && m.P.lago > 0 && h > 0, 'nada construído dentro da água', `${t.id} ${t.tipo} ${at(x, z)}`); exigir(m.V.via > 0, 'nada construído em cima da estrada', `${t.id} ${t.tipo} ${at(x, z)} via ${m.V.via.toFixed(2)}`) }
      if (t.tipo === 'moinho d’água') { let perto = 9; for (let k = 0; k < 40; k++) { const g = k * 0.157; for (const d of [2, 3, 4]) { m.solo(t.x + Math.cos(g) * d, t.z + Math.sin(g) * d); if (m.P.rio < -0.3) perto = Math.min(perto, d) } } exigir(perto < 5, 'a roda do moinho toca o rio', `${t.id} ${at(t.x, t.z)}`) }
      if (t.tipo === 'cais') { const [x, z] = canto(t, 0, t.D / 2); const h = m.solo(x, z); exigir(m.P.lago < 0 || h < 0, 'o cais chega na água', `${t.id} ${at(x, z)}`) }
      // The numbers in the sentences, measured again from scratch.
      const texto = t.porque.join(' '), num = (re) => { const q = texto.match(re); return q ? +q[1].replace(',', '.') : null }
      const perto = (f) => Math.min(...lotes.filter((o) => o !== t && f(o)).map((o) => longe(o, t)))
      const moinho = num(/moinho fica a (\d+) m/), ovelha = num(/ovelhas pastam a (\d+) m/), lavoura = num(/lavoura dele fica a (\d+) m/), praca = num(/Fica a (\d+) m da praça/), agua = num(/A água está a (\d+) m da porta/)
      if (moinho) exigir(Math.abs(perto((o) => o.tipo.startsWith('moinho')) - moinho) <= 0.51, 'os números das explicações conferem', `${t.id}: moinho a ${moinho}`)
      if (ovelha) exigir(Math.abs(perto((o) => o.cultura === 'pasto') - ovelha) <= 0.51, 'os números das explicações conferem', `${t.id}: ovelhas a ${ovelha}`)
      if (lavoura) exigir(Math.abs(perto((o) => ['trigo', 'horta'].includes(o.cultura)) - lavoura) <= 0.51, 'os números das explicações conferem', `${t.id}: lavoura a ${lavoura}`)
      if (praca) exigir(Math.abs(longe(t, v) - praca) <= 0.51, 'os números das explicações conferem', `${t.id}: praça a ${praca}`)
      if (agua) { let d = 99; for (let q = 0; q < agua + 4 && d === 99; q += 0.5) for (let k = 0; k < 72; k++) { m.solo(t.x + Math.cos(k * 0.0873) * q, t.z + Math.sin(k * 0.0873) * q); if (m.P.rio < 0 || m.P.lago < 0) { d = q; break } } exigir(Math.abs(d - agua) <= 1.6, 'os números das explicações conferem', `${t.id}: água a ${agua}, medi ${d}`) }
    }
  }
  // 4. People and the houses they build, in the largest and the smallest village of the world.
  const porPorte = [...vilas].sort((a, b) => b.casas - a.casas)
  for (const v of new Set([porPorte[0], porPorte.at(-1)].filter(Boolean))) conferirVida(m, v, exigir, conta, pontes)
  if (vilas.length) semLote(semente, porPorte.at(-1), exigir)
  conta('casas', casas.length); conta('vilas', vilas.length); conta('trechos de rio', rios.length)

  // 5. Trees, all around the first village.
  const c = vilas[0] ?? { x: 0, z: 0 }, x0 = Math.floor(c.x / 64) * 64 - 64, z0 = Math.floor(c.z / 64) * 64 - 64, mata = m.mato.arvores(x0, z0, 192)
  for (const p of mata) { m.solo(p.x, p.z); exigir(m.P.rio > 0 && m.P.lago > 0 && m.V.via > 0 && m.T.lote > 0 && m.T.campo > 0, 'árvore fora de água, estrada, casa e lavoura', `${p.sp} ${at(p.x, p.z)}`) }
  // One big square or nine small ones: the very same trees.
  const chaves = (l) => l.map((p) => `${p.sp}${p.x}|${p.z}|${p.k}`).sort().join(), nove = [0, 1, 2].flatMap((a) => [0, 1, 2].flatMap((b) => m.mato.arvores(x0 + a * 64, z0 + b * 64, 64)))
  exigir(chaves(mata) === chaves(nove), 'a mata não muda com o tamanho do quadrado', `${mata.length} x ${nove.length}`)

  // 6. The same world, whatever the order of the questions and whoever asks.
  const outro = criarEngine({ semente }), pontos = Array.from({ length: 300 }, (_, k) => [Math.sin(k * 12.9898) * 330, Math.sin(k * 78.233) * 330])
  const ler = (e, [x, z]) => { const h = e.solo(x, z); return [h, e.P.rio, e.P.lago, e.V.via, e.T.lote, e.terra.rocha(x, z), e.porque(x, z).nome].join() }, ida = pontos.map((p) => ler(m, p)), volta = [...pontos].reverse().map((p) => ler(outro, p)).reverse()
  if (porPorte[0]) { const resumo = (e) => { const r = vidaDaVila(e, e.povo.sitios.em(porPorte[0].i, porPorte[0].j)); return JSON.stringify([r.obras.map((o) => [o.lote.x, o.lote.z, o.t0, o.t1, Array.from(o.camadas.fica.poe.slice(0, 40))]), r.gente.map((p) => estadoDe(p, 700)?.x)]) }; const fresca = criarEngine({ semente }); exigir(resumo(fresca) === resumo(outro), 'mesmo número, mesmas obras e mesma gente, em qualquer ordem', porPorte[0].nome) }
  exigir(ida.every((v, k) => v === volta[k]), 'mesmo número, mesmo mundo, em qualquer ordem', `${ida.findIndex((v, k) => v !== volta[k])}`)
  exigir(pontos.every((p) => { const r = m.porque(...p); return r.nome && r.razoes.length && !/undefined|NaN|null|Infinity/.test(r.razoes.join()) }), 'todo lugar tem resposta', '')

  // The mist: gone from mid-morning until late in the evening, low over the land, thicker by the water than on dry heights, and spoken of only where it lies.
  let naAgua = [0, 0], noAlto = [0, 0]
  for (let h = 9.5; h <= 22.5; h += 0.25) exigir(neblinaNaHora(h) === 0, 'sem neblina das nove e meia da manhã às dez e meia da noite', `${h} h`)
  for (let h = 0; h < 24; h += 0.05) exigir(Math.abs(neblinaNaHora((h + 0.05) % 24) - neblinaNaHora(h)) < 0.05, 'a neblina vem e vai aos poucos, também à meia-noite', `${h.toFixed(2)} h`)
  for (const [x, z] of pontos) {
    const q = m.neblina.em(x, z), h = m.solo(x, z), beira = Math.min(m.P.rio, m.P.lago), chao = Math.max(h, m.P.rio < 0 ? m.P.nivel : -99, m.P.lago < 0 ? m.P.oLago.nivel : -99)
    if (beira < 6 && h < 20) naAgua = [naAgua[0] + q.forca, naAgua[1] + 1]
    if (beira > 40 && h > 20) noAlto = [noAlto[0] + q.forca, noAlto[1] + 1]
    exigir(q.forca >= 0 && q.forca <= 1 && q.topo - Math.max(chao, terra.macro(x, z)) < 9, 'a neblina fica junto do chão', `${at(x, z)} ${(q.topo - chao).toFixed(1)} m`)
    // Dust: none from water, from grass away from roads and houses, from paving, or while the dew is on the ground.
    const { V, T } = m, chaoSeco = { via: V.via, lote: T.lote, acesso: T.acesso, agua: beira, umido: terra.clima(x, z).umido }
    if (beira < 0 || (V.via > 1 && T.lote > 1 && T.acesso > 1)) exigir(terraSeca(chaoSeco) < 0.05, 'água e capim não soltam poeira', at(x, z))
    exigir(terraSeca({ ...chaoSeco, calcado: 1 }) === 0 && terraSeca({ ...chaoSeco, orvalho: 1 }) === 0, 'calçada e orvalho não soltam poeira', at(x, z))
    const frase = m.porque(x, z, 6.5).razoes.length - m.porque(x, z).razoes.length
    exigir(frase === (q.forca * neblinaNaHora(6.5) >= 0.22 ? 1 : 0) && m.porque(x, z, 12).razoes.length === m.porque(x, z).razoes.length, 'o mundo fala da neblina onde ela está', at(x, z))
  }
  if (naAgua[1] > 5 && noAlto[1] > 5) exigir(naAgua[0] / naAgua[1] > 2 * (noAlto[0] / noAlto[1]), 'mais neblina na beira da água do que no alto', `${(naAgua[0] / naAgua[1]).toFixed(2)} e ${(noAlto[0] / noAlto[1]).toFixed(2)}`)

  // 7. Squares drawn by different workers meet without a gap.
  const A = criarOficina(), B = criarOficina(), mundo = { semente, ajustes: {} }
  for (const nivel of [0, 1, 2]) {
    const L = LADO[nivel], q = [Math.floor(c.x / L), Math.floor(c.z / L)], a = A.fazer({ faz: 'terreno', mundo, nivel, i: q[0], j: q[1] }), b = B.fazer({ faz: 'terreno', mundo, nivel, i: q[0] + 1, j: q[1] }), V1 = N + 1
    let d = 0
    for (let k = 0; k < V1; k++) d = Math.max(d, Math.abs(a.altura[N + k * V1] - b.altura[k * V1]), ...[0, 1, 2].map((e) => Math.abs(a.normal[(N + k * V1) * 4 + e] - b.normal[k * V1 * 4 + e])))
    exigir(d < 1e-6, 'quadrados vizinhos se encaixam', `nível ${nivel}: ${d}`)
  }
  return { semente, falhas, n }
}

const separados = (a, b) => Math.max(0, ...[0, 1, 2].map((k) => Math.max(a.min[k] - b.max[k], b.min[k] - a.max[k])))
function conferirVida(m, v, exigir, conta, pontes) {
  const r = vidaDaVila(m, v), { lotes, futuros } = m.planta(v), quem = (p) => `${p.nome} de ${v.nome}`
  exigir(r.obras.length === futuros.length, 'cada lote reservado vira uma obra', `${v.nome}: ${r.obras.length} de ${futuros.length}`)
  conta('obras', r.obras.length); conta('moradores', r.gente.length)

  // From the first order to a full day after the village is finished, every second and a half.
  const PASSO = 1.5, ate = r.fim + DIA, paredes = r.obras.map((o) => o.etapas.find((e) => e.id === 'paredes' || e.id === 'esqueleto')?.t1 ?? o.t1)
  // Where the walls of each new house stand, from its own wall stones.
  const muros = futuros.slice(0, r.obras.length).map((t) => limites(construir(t, m).filter((p) => p.parte === 'parede').flatMap((p) => p.solidos).flat()))
  const entreParedes = (k, x, z) => { const [u, w] = paraDentro(futuros[k], x, z), b = muros[k]; return u > b.min[0] + 0.25 && u < b.max[0] - 0.25 && w > b.min[2] + 0.25 && w < b.max[2] - 0.25 }
  for (const p of r.gente) {
    let antes = null, agua = 0, parede = 0, salto = 0, onde = ''
    for (let t = 0; t < ate; t += PASSO) {
      const q = estadoDe(p, t)
      if (!q || q.s.some) { antes = null; continue }
      const x = v.x + q.x, z = v.z + q.z
      if (antes && Math.hypot(x - antes[0], q.y - antes[1], z - antes[2]) > 3 * PASSO) { salto++; onde = `t=${t}` }
      antes = [x, q.y, z]
      const chao = m.solo(x, z)
      if (q.y - chao > 0.35) continue // on a bridge or up on a scaffold
      if (Math.min(m.P.rio, m.P.lago) < 0 && ![...pontes.values()].some((b) => dentroDe({ ...b, L: b.meia * 2 + 1, D: 2.6 }, x, z))) agua++
      if (m.T.lote < -0.35 && m.T.oLote && !['placa', 'poço', 'barraca', 'cais', 'campo'].includes(m.T.oLote.tipo)) { parede++; onde = `t=${t} ${m.T.oLote.tipo} ${q.s.f}` }
      for (let k = 0; k < r.obras.length; k++) if (t > paredes[k] && entreParedes(k, x, z)) { parede++; onde = `t=${t} casa nova ${k} ${q.s.f}` }
    }
    exigir(!agua, 'ninguém anda na água, o dia todo e durante a obra', `${quem(p)}: ${agua} amostras`)
    exigir(!parede, 'ninguém atravessa parede, nem das casas novas', `${quem(p)}: ${parede} amostras ${onde}`)
    exigir(!salto, 'ninguém salta de um lugar a outro', `${quem(p)}: ${salto} saltos ${onde}`)
  }

  conferirNoite(r, lotes, futuros, exigir, quem)

  for (const [k, o] of r.obras.entries()) {
    const t = futuros[k], pecas = construir(t, m), plano = planoDeObra(t, pecas), de = `${v.nome} casa ${k}`
    const ordem = o.etapas.map((e) => ETAPAS.findIndex((x) => x[0] === e.id))
    exigir(ordem.every((q, i) => !i || q > ordem[i - 1]) && o.etapas.every((e, i) => e.t1 > e.t0 && (!i || Math.abs(e.t0 - o.etapas[i - 1].t1) < 1e-3)), 'etapas na ordem de uma obra, sem buraco', `${de}: ${o.etapas.map((e) => e.id)}`)
    exigir(['marcar', 'cavar', 'fundacao', 'paredes', 'caibros', 'ripas', 'cobertura', 'esquadrias', 'desmontar', 'limpar'].every((e) => o.etapas.some((q) => q.id === e) || (e === 'desmontar' && !plano.decks.length)), 'nenhuma etapa essencial falta', `${de}: ${o.etapas.map((e) => e.id)}`)
    exigir(o.camadas.fica.n === pecas.filter((p) => !p.flora).length, 'a casa pronta tem as mesmas peças que a regra faria', `${de}: ${o.camadas.fica.n}`)

    // Replay: every piece that shows up rests on the ground or on one already there.
    const eventos = []
    for (const [nome, c] of Object.entries(o.camadas)) for (let i = 0; i < c.n; i++) {
      const caixas = plano.camadas[nome][i].solidos.map((f) => limites(f)), chave = `${nome}/${i}`
      eventos.push({ t: nome === 'mato' ? o.t0 : c.poe[i], poe: 1, caixas, chave, nome, i })
      if (c.tira[i] < 1e8) eventos.push({ t: c.tira[i], poe: 0, chave, nome, i, caixas })
      if (nome === 'fica') exigir(c.poe[i] >= o.t0 && c.poe[i] <= o.t1 && c.tira[i] >= 1e8, 'ao fim a casa inteira está de pé', `${de}: peça ${i} em ${c.poe[i]}`)
      else exigir(c.tira[i] <= o.t1, 'ao fim não sobra andaime, corda, vala nem mato', `${de}: ${chave}`)
    }
    eventos.sort((a, b) => a.t - b.t || a.i - b.i)
    const de_pe = new Map()
    for (const e of eventos) {
      if (!e.poe) { de_pe.delete(e.chave); continue }
      if (e.nome !== 'mato') exigir(e.caixas.some((b) => b.min[1] <= 0.23) || [...de_pe.values()].some((l) => l.some((a) => e.caixas.some((b) => separados(a, b) <= 0.08))), 'nenhuma peça aparece sem apoio', `${de}: ${e.chave} a ${Math.min(...e.caixas.map((b) => b.min[1])).toFixed(2)} m, t=${e.t.toFixed(0)}`)
      de_pe.set(e.chave, e.caixas)
    }

    // Whoever lays a piece is there, with the right tool in hand.
    const postas = new Map()
    for (const p of r.gente) for (const s of p.obra ?? []) if (s.obra === k && s.poe) for (const [camada, i, modo] of s.poe) postas.set(`${camada}/${i}/${modo}`, p)
    let longeDe = 0, ninguem = 0, pior = 0
    for (const e of eventos) {
      if (e.nome === 'mato' && e.poe) continue
      const quando = e.poe ? o.camadas[e.nome].poe[e.i] : o.camadas[e.nome].tira[e.i], p = postas.get(`${e.chave}/${e.poe ? 'poe' : 'tira'}`)
      if (!p) { ninguem++; continue }
      const q = estadoDe(p, quando), [u, w] = paraDentro(t, v.x + q.x, v.z + q.z)
      const d = Math.min(...e.caixas.map((b) => Math.hypot(Math.max(0, b.min[0] - u, u - b.max[0]), Math.max(0, b.min[2] - w, w - b.max[2]))))
      pior = Math.max(pior, d); if (d > 2.6) longeDe++
    }
    exigir(!ninguem && !longeDe, 'cada peça é posta ou tirada por alguém que está ali', `${de}: ${ninguem} sem ninguém, ${longeDe} de longe (até ${pior.toFixed(1)} m)`)

    // Heaps: nothing is used before it arrived and nothing is left over.
    const usado = {}
    for (const a of plano.atos) if (a.material && a.modo === 'poe') usado[a.material] = (usado[a.material] ?? 0) + a.unidades
    for (const mt of o.montes) {
      let tem = 0, menor = 0, chegou = 0
      for (const [, n] of mt.eventos) { tem += n; menor = Math.min(menor, tem); if (n > 0) chegou += n }
      exigir(menor >= 0 && tem === 0 && chegou === usado[mt.m], 'o material que chega ao monte é o que entra na obra', `${de} ${mt.m}: chegou ${chegou}, usou ${usado[mt.m]}, menor ${menor}, sobrou ${tem}`)
    }
  }

  return r
}
// One day for all: at night most are asleep at home, and whoever is not can say why. Looked at from the moment the page first opens
// to the end of the first whole day after the last house is finished, a few seconds apart.
const ABRE = segundoDe(11)
const MOTIVOS = { forno: ['padeiro'], taberna: ['taberneiro'], pesca: ['pescador'], ronda: null } // who may give each reason; anybody may take the round
function conferirNoite(r, lotes, futuros, exigir, quem) {
  const PASSO = 1.5, ate = (Math.ceil(r.fim / DIA) + 1) * DIA, casas = new Map([...lotes, ...futuros].map((t) => [t.id, t])), v = r.v
  const lista = r.gente.map((p) => ({ p, dorme: 0, saiu: null, voltou: null, dia: new Set(), noite: [], escuro: '', porta: '', antes: undefined }))
  let pior = 0, quando = '', demais = 0, vazia = 0, madrugadas = 0
  for (let t = ABRE; t < ate; t += PASSO) {
    const h = horaDe(t), funda = h >= 23.5 || h < 2.8, noite = h >= 21.8 || h < 4
    let fora = 0, todos = 0
    for (const q of lista) {
      const e = estadoDe(q.p, t); if (!e) continue
      todos++
      const rua = !e.s.some
      if (rua) {
        fora++
        if (noite) { q.noite.push([h, e.s]); if (e.s.anda && !e.s.luz) q.escuro = `${h.toFixed(1)}h ${e.s.f}` } else if (h > 7 && h < 19) q.dia.add(e.s.f)
        // Whoever was indoors comes out of the door of their own house.
        const casa = casas.get(q.p.casa)
        if (q.antes === false && casa && Math.hypot(v.x + e.x - casa.x, v.z + e.z - casa.z) > Math.hypot(casa.L, casa.D) / 2 + 1.6 + PASSO * 3) q.porta = `t=${t.toFixed(0)} ${e.s.f}`
      }
      q.antes = rua
      // The last whole day: how long each one sleeps, and when they first go out and last come home.
      if (t >= ate - DIA) { if (e.s.dorme && !rua) q.dorme += PASSO; if (rua && h > 4.25 && h < 21) { q.saiu ??= t; q.voltou = t } }
    }
    if (!funda) continue
    madrugadas++
    if (fora / todos > pior) { pior = fora / todos; quando = `${fora} de ${todos} fora às ${h.toFixed(1)}h` }
    if (fora > Math.max(2, todos * 0.25)) demais++
  }
  exigir(!demais, 'de madrugada quase todos estão em casa', `${v.nome}: ${quando}, em ${demais} de ${madrugadas} momentos`)
  for (const q of lista) {
    const sem = q.noite.find(([, s]) => !(s.motivo in MOTIVOS) || (MOTIVOS[s.motivo] && !MOTIVOS[s.motivo].includes(q.p.papel)) || !s.f || q.dia.has(s.f))
    exigir(!sem, 'quem está fora à noite tem um motivo da noite', `${quem(q.p)}: ${sem?.[0].toFixed(1)}h ${sem?.[1].f}`)
    exigir(!q.escuro, 'quem anda no escuro leva uma luz', `${quem(q.p)}: ${q.escuro}`)
    exigir(!q.porta, 'quem estava em casa sai pela porta de casa', `${quem(q.p)}: ${q.porta}`)
    exigir(q.dorme >= DIA / 9.6, 'todo mundo dorme', `${quem(q.p)}: ${q.dorme} s de ${DIA}`)
  }
  // Out in the morning and home in the evening, but not all at the same moment.
  const ativos = lista.filter((q) => q.saiu !== null), QUARTO = segundoDe(12.25) - segundoDe(12)
  for (const [nome, k] of [['saem', 'saiu'], ['voltam', 'voltou']]) { const l = ativos.map((q) => q[k]).sort((a, b) => a - b), juntos = Math.max(0, ...l.map((a) => l.filter((b) => b >= a && b < a + QUARTO).length)); if (l.length >= 6) exigir(juntos <= l.length * 0.45, `de manhã saem e de tarde voltam aos poucos`, `${v.nome}: ${juntos} de ${l.length} ${nome} no mesmo quarto de hora`) }
  const cedo = ativos.filter((q) => horaDe(q.saiu) < 11).length
  exigir(cedo >= ativos.length * 0.8, 'de manhã quase todos já saíram', `${v.nome}: ${cedo} de ${ativos.length} antes das 11h`)
}

// A village with no lot to spare: nobody builds, everybody still has a day.
function semLote(semente, v, exigir) {
  const m = criarEngine({ semente, regras: REGRAS.map((q) => (q.nome === 'casa' ? { ...q, destinar: undefined } : q)) }), w = m.povo.sitios.em(v.i, v.j), r = vidaDaVila(m, w)
  exigir(!r.obras.length && r.gente.length > 0 && r.gente.every((p) => [0, 100, 900].every((t) => { const q = estadoDe(p, t); return q && Number.isFinite(q.x + q.y + q.z) })), 'vila sem lote livre: ninguém constrói e a vida segue', `${w.nome}: ${r.obras.length} obras`)
}

// What does not depend on many seeds: the dials do what they say, and the engine learns a new rule.
const DIAIS = { agua: 'mar', serra: 'alto', mata: 'mata', gente: 'vilas' }
function geral(qual) {
  const falhas = [], n = {}, exigir = (ok, regra, onde) => { n[regra] = (n[regra] ?? 0) + 1; if (!ok) falhas.push([regra, onde]) }
  const medir = (ajustes, mede) => { let r = 0; for (const semente of [3, 8, 21]) { const m = criarEngine({ semente, ajustes }); if (mede === 'vilas') { r += m.povo.vilasPerto(0, 0, 4).length; continue } for (let x = -1100; x <= 1100; x += 55) for (let z = -1100; z <= 1100; z += 55) r += mede === 'mata' ? m.terra.bosque(x, z) > 0.4 : mede === 'mar' ? m.terra.macro(x, z) < 0 : m.terra.macro(x, z) > 24 } return r }
  if (qual !== 'regra') { const mede = DIAIS[qual], a = medir({ [qual]: 0.15 }, mede), b = medir({ [qual]: 0.85 }, mede); exigir(b > a * 1.25, 'cada ajuste muda o que promete', `${qual}: ${a} -> ${b}`); return { semente: qual, falhas, n, nota: `ajuste ${qual}: ${mede} vai de ${a} para ${b}` } }
  const forca = { nome: 'pombal', ancora: 'entorno', folga: 0.6, desnivel: 1.2, quantos: () => 1, tamanho: () => [2, 2], nota: (t) => -t.centro * 0.05, planejar(t) { t.nome = 'Pombal' }, porque: (t) => [`Fica a ${Math.round(t.centro)} m da praça, onde sobra grão da feira.`] }
  const m = criarEngine({ semente: 1, regras: [...REGRAS, forca] }), base = criarEngine({ semente: 1 }), v = m.vilas(0, 0, 500), feitos = v.flatMap((q) => m.planta(q).lotes.filter((t) => t.tipo === 'pombal'))
  exigir(feitos.length > v.length * 0.6, 'uma regra nova vira construção', `${feitos.length} em ${v.length} vilas`)
  exigir(feitos.every((t) => m.porque(t.x, t.z).nome === 'Pombal'), 'a regra nova responde ao toque', '')
  exigir(v.every((q) => base.planta(q).lotes.every((t, k) => m.planta(q).lotes[k].x === t.x)), 'a regra nova não mexe no que já existia', '')
  return { semente: 'geral', falhas, n }
}

if (!isMainThread) parentPort.on('message', (s) => { const t = performance.now(); let r; try { r = typeof s === 'string' ? geral(s) : conferir(s) } catch (e) { r = { semente: s, falhas: [['não quebra', e.stack.slice(0, 600)]], n: {} } } parentPort.postMessage({ ...r, ms: performance.now() - t }) })
else {
  // Worlds where somebody once walked on water, one for each way it happened, checked along with whatever range is asked for:
  // a way that failed and became a straight line over the river, a tree worked from its wet side, the door of a water mill over the river.
  // And two where children playing in a ring ran through a wall.
  const JA_FALHARAM = [202, 240, 546, 324, 767]
  const quantas = +(process.argv[2] ?? 12), primeira = +(process.argv[3] ?? 1), mundos = [...new Set([...Array.from({ length: quantas }, (_, k) => primeira + k), ...JA_FALHARAM])], fila = ['agua', 'serra', 'mata', 'gente', 'regra', ...mundos], total = {}, todas = [], tempos = [], t0 = performance.now()
  await Promise.all(Array.from({ length: Math.min(4, fila.length) }, () => new Promise((fim) => {
    const w = new Worker(new URL(import.meta.url)), pede = () => { const s = fila.shift(); if (s === undefined) { w.terminate(); fim() } else w.postMessage(s) }
    w.on('message', (r) => { if (r.nota) console.log('     ', r.nota); tempos.push(r.ms); for (const [k, v] of Object.entries(r.n)) total[k] = (total[k] ?? 0) + v; for (const f of r.falhas) todas.push([r.semente, ...f]); pede() }); w.on('error', (e) => { todas.push(['?', 'não quebra', String(e)]); fim() })
    pede()
  })))
  const por = {}; for (const [s, regra, onde] of todas) (por[regra] ??= []).push(`mundo ${s}: ${onde}`)
  for (const [k, v] of Object.entries(total)) console.log(por[k] ? `FALHA ${k}: ${por[k].length} de ${Math.round(v)}\n      ${por[k].slice(0, 4).join('\n      ')}` : `ok    ${k} (${Math.round(v).toLocaleString('pt-BR')})`)
  if (por['não quebra']) console.log('FALHA quebrou:', por['não quebra'].slice(0, 3).join('\n'))
  console.log(`${mundos.length} mundos, ${todas.length} falhas, ${Math.round((performance.now() - t0) / 1000)} s (o mais demorado levou ${Math.round(Math.max(...tempos) / 1000)} s)`)
  process.exit(todas.length ? 1 : 0)
}
