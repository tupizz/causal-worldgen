// The heavy work, one order at a time: squares of land, buildings and answers. Runs in workers, or in the page itself where workers are not allowed.
import { criarEngine } from '../engine/engine.js'
import { construir, ALTURA } from '../engine/construir.js'
import { paraDentro, distancia } from '../engine/povo.js'
import { NO } from '../engine/terra.js'
import { vidaDaVila, estadoDe } from '../engine/crescer.js'
import { malhaDe } from '../jogo/gente/malha.js'
import { vestirVila } from './moradores.js'
import { planoDeObra } from '../engine/obra.js'
import { degrau } from '../engine/nucleo.js'
import { nevoaDoPedaco, nevoaFina, FINO } from './nevoa.js'
import { limites } from '../gerador/base.js'
import { FICHAS, fichaDe, moldar, contornoDe } from './fichas.js'
import { montar, juntarEsbocos } from './montar.js'
import { sombraRente } from './rente.js'
import { lampadaDe } from './lampadas.js'
import { pintar, MAT } from '../gerador/materiais.js'
import { RUMO_DO_SOL as SOL } from '../cena/sol.js'
import { pintarSolos } from '../cena/pintar-solo.js'
import { pintarPele } from '../cena/pintar-pele.js'

export const N = 128, LADO = [32, 64, 128] // squares per side of a piece of land, and its size in metres for each distance
const GRAUDAS = new Set(['moita', 'roseira', 'junco', 'toco', 'capimAlto', 'papoula', 'lavanda', 'dente', 'centaurea', 'margarida'])
const CULTURA = { trigo: 1, horta: 2, flores: 3, pomar: 4, pasto: 5 }, V1 = N + 1, byte = (v, a, b) => Math.max(0, Math.min(255, Math.round(((v - a) / (b - a)) * 255)))
const rochas = new Set(FICHAS.map((f, i) => (f.sp.startsWith('rochedo') ? i : -1)).filter((i) => i >= 0))
export const DIST = [-3, 7] // range of the distances that travel in one byte

export function criarOficina() {
  let m = null, receita = null, lampadas = new Map()
  const lampada = (t) => { if (!lampadas.has(t.id)) lampadas.set(t.id, lampadaDe(m.semente, t)); return lampadas.get(t.id) }
  const oferecer = (o) => { const l = []; const ver = (v) => { if (ArrayBuffer.isView(v)) l.push(v.buffer); else if (v && typeof v === 'object') Object.values(v).forEach(ver) }; ver(o); return [...new Set(l)] }

  function terreno({ nivel, i, j }) {
    const lado = LADO[nivel], passo = lado / N, x0 = i * lado, z0 = j * lado, W = N + 3, alt = new Float32Array(W * W), { P, V, T } = m
    const altura = new Float32Array(V1 * V1), normal = new Int8Array(V1 * V1 * 4), dist = new Uint8Array(V1 * V1 * 4), clima = new Uint8Array(V1 * V1 * 4), lavra = new Uint8Array(V1 * V1 * 4), agua = new Float32Array(V1 * V1).fill(-99), prof = new Float32Array(V1 * V1), fluxo = new Int8Array(V1 * V1 * 4), lume = new Uint8Array(V1 * V1 * 4)
    const F = lado / FINO + 1, longeDaAgua = new Float32Array(F * F)
    let baixo = Infinity, alto = -Infinity
    for (let b = 0; b < W; b++) for (let a = 0; a < W; a++) {
      const x = x0 + (a - 1) * passo, z = z0 + (b - 1) * passo, h = m.solo(x, z)
      alt[a + b * W] = h
      if (!a || !b || a > V1 || b > V1) continue
      const o = a - 1 + (b - 1) * V1, q = o * 4, rio = P.rio, lago = P.lago, mata = m.terra.bosque(x, z) * (1 - m.povo.limpo(x, z)), c = m.terra.clima(x, z)
      altura[o] = h; if (h < baixo) baixo = h; if (h > alto) alto = h
      // Out at sea a river is no longer there.
      const noMar = P.natural < 0 && h < 0 && lago > 0 && P.nivel < 0.12, mar = noMar || (rio > 0.6 && lago > 0.6) ? h * 3 : 9
      if (((a - 1) * passo) % FINO === 0 && ((b - 1) * passo) % FINO === 0) longeDaAgua[((a - 1) * passo) / FINO + (((b - 1) * passo) / FINO) * F] = Math.min(rio, lago, h < 0 ? h * 3 : 99)
      dist[q] = byte(V.via, ...DIST); dist[q + 1] = byte(noMar ? mar : Math.min(rio, lago, mar), ...DIST); dist[q + 2] = byte(T.lote, ...DIST); dist[q + 3] = byte(Math.min(T.campo, 7), ...DIST)
      // Where a fire or a lamp burns behind the walls, its light lies on the ground around them.
      const luz = T.lote < 5 && lampada(T.oLote)
      if (luz) { lume[q] = 255 * Math.min(1, Math.max(0, 1 - Math.max(0, T.lote) / 3)) ** 2; lume[q + 1] = luz[0] * 255; lume[q + 2] = luz[1] * 255 }
      clima[q] = c.umido * 255; clima[q + 1] = P.serra * 255; clima[q + 2] = byte(c.geo, -1, 1); clima[q + 3] = mata * 255
      const f = T.oCampo; if (f) { const [, v] = paraDentro(f, x, z); lavra[q] = CULTURA[f.cultura] * 40; lavra[q + 1] = byte(v, -8, 8) }
      // Streets and the stretch of road inside a village are paved.
      lavra[q + 2] = V.dono && V.via < 2 ? (V.tipo > 0 ? 255 : 255 * Math.max(0, ...[V.dono.estrada.a, V.dono.estrada.b].map((v) => 1 - degrau(12, 19, Math.hypot(v.x - x, v.z - z) + 2.4 * Math.sin(x * 0.7 + z)))) ) : 0; lavra[q + 3] = byte(T.acesso, -1, 3)
      // Water wherever its level stands above the ground, and one step further so the shore closes.
      const folga = 0.5 + passo * 1.6, n = noMar ? 0 : lago < folga ? P.oLago.nivel : rio < folga ? P.nivel : h < 0.6 ? 0 : -99
      if (n > -90) {
        agua[o] = n; prof[o] = n - h
        if (!noMar && n === P.nivel && P.trecho) { const p = P.trecho.pts, e = p[P.k], g = p[P.k + 1], d = Math.hypot(g[0] - e[0], g[1] - e[1]) || 1, k = 1 - degrau(-0.5, 1.5, 0.6 - lago); fluxo[q] = ((g[0] - e[0]) / d) * 127 * k; fluxo[q + 1] = ((g[1] - e[1]) / d) * 127 * k; fluxo[q + 2] = Math.min(127, ((e[2] - g[2]) / d) * 500 + Math.max(0, 2.4 - P.meia) * 45) * k; fluxo[q + 3] = 127 * k }
      }
    }
    for (let b = 0; b < V1; b++) for (let a = 0; a < V1; a++) { const o = a + 1 + (b + 1) * W, q = (a + b * V1) * 4, dx = alt[o - 1] - alt[o + 1], dz = alt[o - W] - alt[o + W], k = 127 / Math.hypot(dx, dz, 2 * passo); normal[q] = dx * k; normal[q + 1] = 2 * passo * k; normal[q + 2] = dz * k }
    // How hollow the land is around each point, the same whatever the detail: water and grass follow it. Fourth number of the normal.
    const G = lado / 4, cava = new Float32Array((G + 3) * (G + 3)), alto4 = new Float32Array(cava.length)
    for (let b = 0; b < G + 3; b++) for (let a = 0; a < G + 3; a++) alto4[a + b * (G + 3)] = m.terra.macro(x0 + (a - 1) * 4, z0 + (b - 1) * 4)
    for (let b = 1; b < G + 2; b++) for (let a = 1; a < G + 2; a++) { const o = a + b * (G + 3); cava[o] = (alto4[o - 1] + alto4[o + 1] + alto4[o - G - 3] + alto4[o + G + 3]) / 4 - alto4[o] }
    for (let b = 0; b < V1; b++) for (let a = 0; a < V1; a++) { const u = (a * passo) / 4 + 1, v = (b * passo) / 4 + 1, i = Math.min(G, Math.floor(u)), j = Math.min(G, Math.floor(v)), o = i + j * (G + 3), fx = u - i, fy = v - j, c = (cava[o] * (1 - fx) + cava[o + 1] * fx) * (1 - fy) + (cava[o + G + 3] * (1 - fx) + cava[o + G + 4] * fx) * fy; normal[(a + b * V1) * 4 + 3] = Math.max(-127, Math.min(127, c * 260)) }
    const molhado = []
    for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) { const p = a + b * V1, l = [p, p + 1, p + V1, p + V1 + 1]; if (l.some((q) => agua[q] > -90 && prof[q] > -0.02)) { const n = Math.max(...l.map((q) => agua[q])); for (const q of l) if (agua[q] < -90) { agua[q] = n; prof[q] = -0.5 } molhado.push(p, p + V1, p + 1, p + 1, p + V1, p + V1 + 1) } }

    // --- what stands on this square: each thing belongs to the square its centre is in ---
    const dentro = (t) => t.x >= x0 && t.z >= z0 && t.x < x0 + lado && t.z < z0 + lado, obras = new Map(), campos = new Set()
    for (let u = Math.floor(x0 / NO); u * NO < x0 + lado; u++) for (let w = Math.floor(z0 / NO); w * NO < z0 + lado; w++) for (const t of m.povo.lotesPerto.em(u, w).lotes) { if (dentro(t) && !t.futuro) obras.set(t.id, t); if (t.campo) campos.add(t) }
    for (const p of m.povo.pontesPerto(x0 + lado / 2, z0 + lado / 2, lado * 0.72)) if (dentro(p)) obras.set(p.id, p)
    const vilas = m.vilas(x0 + lado / 2, z0 + lado / 2, lado).filter(dentro).map((v) => ({ id: v.id, nome: v.nome, tipo: v.tipo, casas: v.casas, i: v.i, j: v.j, x: v.x, y: v.y, z: v.z }))

    // The number of the picture carries, after the point, how deep in the forest the plant stands.
    const plantas = [], por = (p, sp, luz = 1) => plantas.push(p.x - x0, p.y, p.z - z0, p.k, fichaDe(sp, p.v) + (p.mata ?? 0) * 0.45, ((p.v * 0.618) % 1) * 2 - 1, (p.x * 0.35 - p.z * 0.25) % 6.28, (0.9 + ((p.v * 0.382) % 1) * 0.18) * luz)
    // The crowns take the light of the hill they stand on, or a forest hides the shape of the land.
    const encosta = (x, z) => { const e = 7, { macro } = m.terra, a = macro(x - e, z) - macro(x + e, z), b = macro(x, z - e) - macro(x, z + e); return Math.max(0.72, Math.min(1.2, 1 + ((a * SOL[0] + b * SOL[2] + 2 * e * SOL[1]) / Math.hypot(a, b, 2 * e) / SOL[1] - 1) * 0.8)) }
    for (const p of m.mato.arvores(x0, z0, lado)) por(p, p.sp === 'rochedo' ? `rochedo-${p.rocha}` : p.sp, encosta(p.x, p.z))
    for (const t of campos) for (const p of m.mato.lavoura(t)) if (dentro(p)) por(p, p.sp)
    const grandes = plantas.length / 8
    // From a little further only bushes, reeds and stumps are worth their price.
    for (const p of m.mato.miudas(x0, z0, lado, nivel === 2)) if (nivel === 0 || GRAUDAS.has(p.sp)) por(p, p.sp)
    const nevoa = nevoaDoPedaco(m, x0, z0, lado), r = { nevoa, veu: nevoaFina(nevoa, longeDaAgua, lado), altura, normal, dist, clima, lavra, lume, baixo, alto, plantas: Float32Array.from(plantas), grandes, vilas, obras: [...obras.values()].map((t) => ({ id: t.id, tipo: t.tipo, x: t.x, y: t.y, z: t.z, giro: t.giro, L: t.L ?? t.meia * 2, D: t.D ?? 3, raio: Math.hypot(t.L ?? t.meia * 2, t.D ?? 3) / 2 + 1, alto: ALTURA[t.tipo] })) }
    if (molhado.length) r.agua = { nivel: agua, prof, fluxo, causa: espumas(agua, fluxo, x0, z0, lado, plantas), idx: Uint16Array.from(molhado) }
    if (nivel === 2 && obras.size) r.esbocos = juntarEsbocos([...obras.values()].map((t) => ({ pecas: construir(t, m, { perto: false }), x: t.x - x0, y: t.y, z: t.z - z0, giro: t.giro })))
    return r
  }

  // What stands in the water and makes it foam: pillars of bridges, mill wheels, piles of piers and rocks, trailing downstream.
  // Two bytes per point, what was built apart from what is rock, so the page shows foam only around what it is showing.
  function espumas(agua, fluxo, x0, z0, lado, plantas) {
    const passo = lado / N, causas = [], meio = [x0 + lado / 2, z0 + lado / 2], por = (t, u, v, raio, forca) => { const c = Math.cos(t.giro), k = Math.sin(t.giro); causas.push([t.x + u * c + v * k, t.z - u * k + v * c, raio, forca]) }
    for (const p of m.povo.pontesPerto(...meio, lado * 0.72 + 12)) for (const u of [0, -p.vao / 2 + 0.15, p.vao / 2 - 0.15]) for (const v of [-1, 0, 1]) por(p, u, v, u ? 0.55 : 0.75, p.tipo === 'ponte' ? 1 : 0.6)
    for (let u = Math.floor((x0 - 8) / NO); u * NO < x0 + lado + 8; u++) for (let w = Math.floor((z0 - 8) / NO); w * NO < z0 + lado + 8; w++) for (const t of m.povo.lotesPerto.em(u, w).lotes) {
      if (t.futuro) continue
      if (t.tipo === 'moinho d’água') for (const v of [-0.9, 0, 0.9]) por(t, 3, v + 0.1, 0.95, 1)
      if (t.tipo === 'cais') for (const u of [-0.5, 0.5]) for (const v of [0.1, 0.45]) por(t, u * (t.L ?? 3), v * (t.D ?? 1.6), 0.35, 0.55)
    }
    // Rocks already in the list of plants, at twice the height of the picture's size.
    for (let k = 0; k < plantas.length; k += 8) { const x = x0 + plantas[k], z = z0 + plantas[k + 2], h = m.solo(x, z), n = m.P.lago < 0 ? m.P.oLago.nivel : m.P.rio < 0 ? m.P.nivel : h < 0 ? 0 : -99; if (n > h && rochas.has(plantas[k + 4] | 0)) causas.push([x, z, 0.35 + 0.45 * plantas[k + 3], 0.8, 1]) }
    const r = new Uint8Array(V1 * V1 * 2)
    for (const [cx, cz, raio, forca, rocha = 0] of causas) {
      const a0 = Math.max(0, Math.floor((cx - x0 - 5) / passo)), a1 = Math.min(N, Math.ceil((cx - x0 + 5) / passo)), b0 = Math.max(0, Math.floor((cz - z0 - 5) / passo)), b1 = Math.min(N, Math.ceil((cz - z0 + 5) / passo))
      for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) {
        const o = a + b * V1
        if (agua[o] < -90) continue
        const dx = x0 + a * passo - cx, dz = z0 + b * passo - cz, fx = fluxo[o * 4] / 127, fz = fluxo[o * 4 + 1] / 127, corre = Math.hypot(fx, fz), ao = corre > 0.1 ? (dx * fx + dz * fz) / corre : 0, de = Math.sqrt(Math.max(0, dx * dx + dz * dz - ao * ao))
        const d = corre > 0.1 ? Math.hypot(ao > 0 ? ao / (1 + 2.6 * corre) : ao * 1.5, de) : Math.hypot(dx, dz) * 1.2, f = forca * (1 - degrau(raio * 0.4, raio * 1.6, d))
        if (f * 255 > r[o * 2 + rocha]) r[o * 2 + rocha] = f * 255
      }
    }
    return r
  }

  // A house still to be built: each layer of its plan as a mesh of its own, and where its smoke will leave.
  function canteiro({ i, j, k }) {
    const t = m.povo.planta.em(i, j).futuros[k], pecas = construir(t, m), plano = planoDeObra(t, pecas)
    return { camadas: Object.fromEntries(Object.entries(plano.camadas).map(([nome, l]) => [nome, { n: l.length, partes: l.length ? montar(l, { giro: t.giro, lampada: lampada(t) ?? undefined }).partes : [] }])), bocas: bocasDe(t, pecas), janelas: janelasDe(t, pecas), lampada: lampada(t), rente: sombraRente(pecas, t.L, t.D) }
  }

  const achar = ({ id, x, z }) => m.povo.lotesPerto.no(x, z).lotes.find((t) => t.id === id) ?? m.povo.pontesPerto(x, z, 3).find((p) => p.id === id)
  // Chimney mouths, so the page knows where smoke leaves.
  function bocasDe(t, pecas) {
    const bocas = []
    if (t.tipo === 'casa' || t.tipo === 'moinho d’água') for (const p of pecas) if (p.tipo === 'vaso' && p.solidos) { const { min, max } = limites(p.solidos.flat()); if (min[1] > 2.75) bocas.push([(min[0] + max[0]) / 2, max[1], (min[2] + max[2]) / 2]) }
    return bocas
  }
  // Where the light of each pane leaves the building and which way it goes.
  function janelasDe(t, pecas) {
    const r = []
    if (lampada(t)) for (const p of pecas) for (const f of p.solidos ?? []) if (pintar(p, f)[3] === MAT.vidro) {
      const { min, max } = limites(f), c = [0, 1, 2].map((k) => (min[k] + max[k]) / 2), maior = f.map((q) => { const [a, b, d] = q, u = b.map((v, k) => v - a[k]), w = d.map((v, k) => v - a[k]); return [u[1] * w[2] - u[2] * w[1], u[0] * w[1] - u[1] * w[0]] }).sort((a, b) => Math.hypot(...b) - Math.hypot(...a))[0], l = Math.hypot(...maior) || 1, s = maior[0] * c[0] + maior[1] * c[2] < 0 ? -1 : 1
      r.push([...c, (s * maior[0]) / l, (s * maior[1]) / l])
    }
    return r
  }
  function obra(pedido) {
    const t = achar(pedido), pecas = construir(t, m), r = montar(pecas, { giro: t.giro, lampada: lampada(t) ?? undefined })
    // A bridge stands over water and banks, not on a level plot.
    return { ...r, rente: t.L && t.D ? sombraRente(pecas, t.L, t.D) : null, bocas: bocasDe(t, pecas), janelas: janelasDe(t, pecas), lampada: lampada(t), plantas: r.plantas.map((p) => ({ ...p, ficha: p.sp === 'hera' ? -1 : fichaDe(p.sp, p.v ?? 0) })) }
  }
  // The same building again, only for the order of its faces, now without those nobody can see. Asked for when there is nothing else to do.
  function enxugar(pedido) {
    const t = achar(pedido)
    return { partes: montar(construir(t, m), { giro: t.giro, sombra: false, enxuto: true }).partes.map(({ idx, faces }) => (faces ? { idx, faces } : null)) }
  }

  // Walks along the line of sight until something is in the way, then asks the engine about that place.
  function tocar({ de, para, hora }) {
    const n = Math.ceil(Math.hypot(para[0] - de[0], para[1] - de[1], para[2] - de[2]) / 0.35)
    let p = para
    for (let k = 0; k <= n; k++) {
      const q = de.map((v, e) => v + ((para[e] - v) * k) / n), h = m.solo(q[0], q[2]), t = m.T.oLote
      if (q[1] <= Math.max(h, m.P.lago < 0 ? m.P.oLago.nivel : m.P.rio < 0 ? m.P.nivel : 0)) { p = q; break }
      if (t && m.T.lote < -0.2 && q[1] < t.y + (t.casa?.andar ? 2 : 0) + (ALTURA[t.tipo] ?? 1) * 0.85 && t.tipo !== 'campo') { p = q; break }
    }
    const r = m.porque(p[0], p[2], hora), f = r.forma
    let volta = null
    // The outline follows the ground.
    if (f) {
      const pts = [], por = (x, z) => pts.push(x, Math.max(m.solo(x, z), m.P.rio < 0 ? m.P.nivel : -99, m.P.lago < 0 ? m.P.oLago.nivel : -99) + 0.08, z)
      if (f.r) for (let k = 0; k <= 72; k++) { const a = (k / 72) * 6.2832; const R = r.nome.startsWith('Lagoa') ? m.terra.margemDoLago(m.terra.lagos.no(f.x, f.z) ?? { ...f, R: f.r, fases: [0, 0] }, f.x + Math.cos(a), f.z + Math.sin(a)) : f.r; por(f.x + Math.cos(a) * R, f.z + Math.sin(a) * R) }
      else { const c = Math.cos(f.giro), k = Math.sin(f.giro), q = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]]; for (let e = 0; e < 4; e++) for (let w = 0; w < 10; w++) { const u = (q[e][0] + ((q[e + 1][0] - q[e][0]) * w) / 10) * (f.L / 2 + 0.12), v = (q[e][1] + ((q[e + 1][1] - q[e][1]) * w) / 10) * (f.D / 2 + 0.12); por(f.x + u * c + v * k, f.z - u * k + v * c) } pts.push(pts[0], pts[1], pts[2]) }
      volta = Float32Array.from(pts)
    }
    return { nome: r.nome, onde: r.onde, razoes: r.razoes, ponto: p, volta, casa: f?.tipo === 'casa' ? f.id : null }
  }

  // A good place to start: the largest village near the centre of the world.
  function comecar() {
    let v = null
    for (let raio = 1; raio < 5 && !v; raio++) for (const q of m.povo.vilasPerto(0, 0, raio)) if (!v || q.casas - Math.hypot(q.x, q.z) * 0.006 > v.casas - Math.hypot(v.x, v.z) * 0.006) v = q
    if (!v) return { x: 0, y: m.solo(0, 0), z: 0 }
    // Between the square and the first house to be built, so the work is in sight on arrival.
    const f = m.planta(v).futuros[0]
    const vila = { i: v.i, j: v.j }
    return f ? { vila, x: (v.x + f.x * 2) / 3, y: f.y, z: (v.z + f.z * 2) / 3, nome: v.nome } : { vila, x: v.x, y: v.y, z: v.z, nome: v.nome }
  }
  // Send the starting village with its residents already dressed. The clock and the current gesture
  // still choose who is visible and what they carry on each frame, including after a change of tool.
  function vida({ i, j, preparar }) {
    const v = m.povo.sitios.em(i, j)
    if (!v) return null
    const r = vidaDaVila(m, v)
    if (preparar != null) {
      vestirVila(r)
      for (const p of r.gente) {
        const estado = estadoDe(p, preparar)
        if (estado && !estado.s.some) p.vivo.malhas = [0, 1].map((n) => malhaDe(p.vivo.roupa, n))
      }
    }
    return r
  }
  const FAZER = { solos: ({ lado }) => ({ dados: pintarSolos(lado) }), pele: () => ({ dados: pintarPele() }), terreno, obra, enxugar, tocar, comecar, vida, canteiro, modelo: ({ ficha }) => { const { pos, nor, cor, vento, fol, idx, tronco } = moldar(FICHAS[ficha]); return { pos: pos.slice(), nor: nor.slice(), cor: cor.slice(), vento: vento.slice(), fol: fol.slice(), idx: idx.slice(), tronco, contorno: FICHAS[ficha].lado ? contornoDe(pos) : null } } }
  return {
    fazer(pedido) {
      const k = pedido.mundo && JSON.stringify(pedido.mundo)
      // Share only the work done to choose a fresh starting point, never the history of a visit.
      // The worker message copies the maps, so every engine can evict cells independently.
      const partida = k && k !== receita && pedido.repartir ? { locais: new Map(), plantas: new Map(), estradas: new Map() } : null
      if (k && k !== receita) { m = criarEngine({ ...pedido.mundo, partida: partida ?? pedido.partida }); receita = k; lampadas = new Map() }
      const r = FAZER[pedido.faz](pedido)
      if (partida) r.partida = partida
      return r
    },
    oferecer,
  }
}
