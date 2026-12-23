// Walks through many worlds without drawing them and measures each promise of the engine with its own ruler.
//   node ferramentas/conferir-mundo.mjs [how many seeds] [first seed]
import { Worker, isMainThread, parentPort } from 'node:worker_threads'
import { criarEngine } from '../engine/engine.js'
import { REGRAS } from '../engine/regras.js'
import { NO } from '../engine/terra.js'
import { criarOficina, N, LADO } from '../mundo/oficina.js'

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
    const { lotes } = m.planta(v)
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
    // 4. People: from the door to the place they said, without swimming or climbing walls.
    for (const g of m.gente(v)) {
      const casa = lotes.find((t) => t.id === g.de), a = [g.pts[0] + v.x, g.pts[2] + v.z]
      exigir(casa && Math.hypot(a[0] - casa.x, a[1] - casa.z) < Math.hypot(casa.L, casa.D) / 2 + 5, 'morador sai da própria casa', `${g.nome} de ${v.nome}`)
      let nada = 0, parede = 0
      for (let k = 0; k < g.pts.length; k += 3) { const x = g.pts[k] + v.x, z = g.pts[k + 2] + v.z; m.solo(x, z); if (Math.min(m.P.rio, m.P.lago) < 0 && ![...pontes.values()].some((p) => dentroDe({ ...p, L: p.meia * 2 + 1, D: 2.6 }, x, z))) nada++; if (m.T.lote < -0.35 && !['placa', 'poço', 'barraca', 'cais'].includes(m.T.oLote.tipo)) parede++ }
      exigir(!nada, 'morador não anda na água', `${g.nome} de ${v.nome}: ${nada} passos`); exigir(!parede, 'morador não atravessa parede', `${g.nome} de ${v.nome}: ${parede} passos`)
    }
  }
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
  exigir(ida.every((v, k) => v === volta[k]), 'mesmo número, mesmo mundo, em qualquer ordem', `${ida.findIndex((v, k) => v !== volta[k])}`)
  exigir(pontos.every((p) => { const r = m.porque(...p); return r.nome && r.razoes.length && !/undefined|NaN|null|Infinity/.test(r.razoes.join()) }), 'todo lugar tem resposta', '')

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
  const quantas = +(process.argv[2] ?? 12), primeira = +(process.argv[3] ?? 1), fila = ['agua', 'serra', 'mata', 'gente', 'regra', ...Array.from({ length: quantas }, (_, k) => primeira + k)], total = {}, todas = [], tempos = [], t0 = performance.now()
  await Promise.all(Array.from({ length: Math.min(4, fila.length) }, () => new Promise((fim) => {
    const w = new Worker(new URL(import.meta.url)), pede = () => { const s = fila.shift(); if (s === undefined) { w.terminate(); fim() } else w.postMessage(s) }
    w.on('message', (r) => { if (r.nota) console.log('     ', r.nota); tempos.push(r.ms); for (const [k, v] of Object.entries(r.n)) total[k] = (total[k] ?? 0) + v; for (const f of r.falhas) todas.push([r.semente, ...f]); pede() }); w.on('error', (e) => { todas.push(['?', 'não quebra', String(e)]); fim() })
    pede()
  })))
  const por = {}; for (const [s, regra, onde] of todas) (por[regra] ??= []).push(`mundo ${s}: ${onde}`)
  for (const [k, v] of Object.entries(total)) console.log(por[k] ? `FALHA ${k}: ${por[k].length} de ${Math.round(v)}\n      ${por[k].slice(0, 4).join('\n      ')}` : `ok    ${k} (${Math.round(v).toLocaleString('pt-BR')})`)
  if (por['não quebra']) console.log('FALHA quebrou:', por['não quebra'].slice(0, 3).join('\n'))
  console.log(`${quantas} mundos, ${todas.length} falhas, ${Math.round((performance.now() - t0) / 1000)} s (o mais demorado levou ${Math.round(Math.max(...tempos) / 1000)} s)`)
  process.exit(todas.length ? 1 : 0)
}
