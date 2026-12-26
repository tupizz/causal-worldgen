// People: where a village can live, which way the roads take, and what goes on every lot. Everything answers to the land under it.
import { sorteioEm, degrau, limitar, peso } from './nucleo.js'
import { NO } from './terra.js'

export const VILA = 230
// Houses a village still has room for, raised one after the other while somebody watches.
export const FUTUROS = 6
const NOMES = [['Vale', 'Ribeira', 'Monte', 'Fonte', 'Aldeia', 'Souto', 'Lapa', 'Vila', 'Casal', 'Outeiro'], ['do Moinho', 'dos Frades', 'do Sino', 'da Cruz', 'do Lobo', 'da Pedra', 'das Hortas', 'do Ferreiro', 'da Figueira', 'das Cabras', 'do Trigo', 'da Névoa', 'de Cima', 'da Rainha']]
export const metros = (d) => `${Math.max(1, Math.round(d))} m`

// The side of a field where its fence has a gate: +1 the front, -1 the back.
export const portaDoCampo = (t) => (t.semente & 1 ? -1 : 1)

// --- shapes on the plan ---
export const paraDentro = (t, x, z) => { const dx = x - t.x, dz = z - t.z, c = Math.cos(t.giro), k = Math.sin(t.giro); return [dx * c - dz * k, dx * k + dz * c] }
export const paraFora = (t, u, v) => { const c = Math.cos(t.giro), k = Math.sin(t.giro); return [t.x + u * c + v * k, t.z - u * k + v * c] }
export const distancia = (t, x, z) => { const dx = x - t.x, dz = z - t.z, c = Math.cos(t.giro), k = Math.sin(t.giro), a = Math.abs(dx * c - dz * k) - t.L / 2, b = Math.abs(dx * k + dz * c) - t.D / 2; return a > 0 && b > 0 ? Math.hypot(a, b) : Math.max(a, b) }
const cantos = (t, f = 0) => [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => paraFora(t, a * (t.L / 2 + f), b * (t.D / 2 + f)))
const encostam = (a, b, folga) => {
  if (Math.hypot(a.x - b.x, a.z - b.z) > (Math.hypot(a.L, a.D) + Math.hypot(b.L, b.D)) / 2 + folga * 1.5) return false
  const A = cantos(a, folga), B = cantos(b)
  for (const [p, q] of [[A[0], A[1]], [A[1], A[2]], [B[0], B[1]], [B[1], B[2]]]) {
    const n = [q[1] - p[1], p[0] - q[0]], ver = (C) => C.map((c) => c[0] * n[0] + c[1] * n[1]), x = ver(A), y = ver(B)
    if (Math.max(...x) < Math.min(...y) || Math.max(...y) < Math.min(...x)) return false
  }
  return true
}
const aoLongo = (pts, passo) => {
  const r = []
  let falta = 0, soma = 0
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], d = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (d < 1e-6) continue
    for (; falta <= d; falta += passo) { const t = falta / d; r.push({ x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, dir: [(b[0] - a[0]) / d, (b[1] - a[1]) / d], s: soma + falta }) }
    falta -= d; soma += d
  }
  return r
}

export function criarPovo({ semente, ajustes, camada, terra, regras, diz, partida }) {
  const { gente } = ajustes, { solo: solo1, P } = terra

  // --- a place to live: water close by, but above the floods; flat; with soil that grows something ---
  const sitios = camada('sítios', VILA, (i, j) => {
    const s = sorteioEm(semente, 21, i, j), corte = 1.3 - gente
    let m = null
    for (let a = 0; a < 7; a++) for (let b = 0; b < 7; b++) {
      const x = (i + 0.24 + (0.52 * (a + s.r())) / 7) * VILA, z = (j + 0.24 + (0.52 * (b + s.r())) / 7) * VILA, sorte = s.r(), h = solo1(x, z)
      if (h < 1.2 || h > 30 || P.rio < 10 || P.lago < 10) continue
      let lo = h, hi = h, mar = 99
      for (let k = 0; k < 12; k++) { const g = (k / 12) * 6.283, q = solo1(x + Math.cos(g) * (k % 2 ? 9 : 17), z + Math.sin(g) * (k % 2 ? 9 : 17)); lo = Math.min(lo, q); hi = Math.max(hi, q) }
      if (lo < 0.4 || hi - lo > 6) continue
      for (let k = 0; k < 8; k++) for (const d of [26, 38, 52]) if (terra.macro(x + Math.cos(k * 0.785) * d, z + Math.sin(k * 0.785) * d) < 0) mar = Math.min(mar, d)
      const c = terra.clima(x, z), fertil = degrau(0.22, 0.5, c.umido) * (1 - c.serra), agua = terra.aguaPerto(x, z, 60), bebe = agua ? Math.exp(-(((agua.d - 19) / 17) ** 2)) : 0
      const nota = bebe + (mar < 60 ? 0.3 : 0) + 0.75 * fertil - (hi - lo) * 0.16 - h * 0.012 + sorte * 0.2
      if (nota > corte && nota > (m?.nota ?? -9)) m = { x, z, nota, desnivel: hi - lo, fertil, agua, mar, umido: c.umido }
    }
    if (!m) return null
    const casas = Math.round(limitar(4.2 + (m.nota - corte) * 8.5 + s.mais(1.5), 3, 14) * (0.75 + 0.5 * gente))
    return { ...m, i, j, id: `v${i},${j}`, y: solo1(m.x, m.z), casas, r: casas > 7 ? 3.7 : 2.7, nome: `${s.um(NOMES[0])} ${s.um(NOMES[1])}`, tipo: casas > 9 ? 'Vila' : casas > 5 ? 'Aldeia' : 'Lugarejo' }
  }, partida?.locais)
  const vilasPerto = (i, j, n) => { const r = []; for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) { const v = sitios.em(i + a, j + b); if (v) r.push(v) } return r }

  // --- who needs a road to whom: two villages are joined unless a third one stands between them ---
  const longe = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
  const ligacoes = camada('ligações', VILA, (i, j) => {
    const a = sitios.em(i, j)
    if (!a) return []
    const l = vilasPerto(i, j, 2).filter((b) => b.id !== a.id && longe(a, b) < 440)
    return l.filter((b) => (b.i > i || (b.i === i && b.j > j)) && !l.some((c) => c.id !== b.id && Math.max(longe(a, c), longe(b, c)) < longe(a, b)))
  })

  // --- where a bridge fits: a few points of each river, only those with firm ground at both feet ---
  const MARCAS = [[3, 0], [7, 0], [11, 0], [5, 24], [9, 24]] // point of the stretch and how much a road prefers to avoid it, so two roads share one bridge
  const vaos = camada('vãos de ponte', NO, (i, j) => {
    const t = terra.trechos.em(i, j)
    if (!t) return []
    const cabe = (k, estica) => {
      const [x, z, nivel, m] = t.pts[k], [p, q] = [t.pts[k - 1], t.pts[k + 1]], d = Math.hypot(q[0] - p[0], q[1] - p[1]), ex = -(q[1] - p[1]) / d, ez = (q[0] - p[0]) / d, tipo = m * 2 > 2.9 ? 'ponte' : 'pinguela', meia = m + (tipo === 'ponte' ? 3.6 : 1.2) + estica, fora = meia + 2.2, em = (f) => [x + ex * f, z + ez * f]
      for (const s of [-1, 1]) for (const f of [meia, meia + 1.3, fora]) { const h = solo1(...em(s * f)); if (P.rio < 0.35 || P.lago < 0.9 || h < Math.max(0.3, nivel - 0.9)) return null }
      // Nothing else to cross under it.
      if (atravessa(em(-fora), em(0.01 - m), t) || atravessa(em(m), em(fora), t)) return null
      return { id: `p${i},${j},${k}`, tipo, x, z, giro: Math.atan2(-ez, ex), nivel, y: nivel + 0.25, vao: m * 2, meia, rio: t.nome, fluxo: t.fluxo, pontas: [em(-fora), em(fora)], pes: [em(-meia), em(meia)] }
    }
    return MARCAS.filter(([k]) => k < t.pts.length - 1).map(([k, evita]) => { for (const e of [0, 1.2, 2.4]) { const v = cabe(k, e); if (v) return { ...v, evita } } return null }).filter(Boolean)
  })
  // Does a straight step go over running water? `menos` is a stretch that may be ignored.
  const lado3 = (ax, az, bx, bz, cx, cz) => (bx - ax) * (cz - az) - (bz - az) * (cx - ax)
  function atravessa(a, b, menos) {
    const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), z0 = Math.min(a[1], b[1]), z1 = Math.max(a[1], b[1])
    for (const { pts, caixa: c, nasce } of terra.aguas.no((x0 + x1) / 2, (z0 + z1) / 2).rios) {
      if (pts === menos?.pts || c[0] > x1 + 2 || c[2] < x0 - 2 || c[1] > z1 + 2 || c[3] < z0 - 2) continue
      for (let k = 1; k < pts.length; k++) {
        const q = pts[k]
        let p = pts[k - 1]
        // The wet ground above a spring counts too.
        if (k === 1 && nasce) { const f = 1.7 / (Math.hypot(q[0] - p[0], q[1] - p[1]) || 1); p = [p[0] - (q[0] - p[0]) * f, p[1] - (q[1] - p[1]) * f] }
        if (lado3(p[0], p[1], q[0], q[1], a[0], a[1]) * lado3(p[0], p[1], q[0], q[1], b[0], b[1]) <= 0 && lado3(a[0], a[1], b[0], b[1], p[0], p[1]) * lado3(a[0], a[1], b[0], b[1], q[0], q[1]) <= 0) return true
      }
    }
    return false
  }

  // --- the way a person would walk: around the hills and the lakes, and over a river only where a bridge fits ---
  const PA = 6, VIZ = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142], ...[[2, 1], [1, 2]].flatMap(([a, b]) => [[a, b], [-a, b], [a, -b], [-a, -b]].map((q) => [...q, 2.2361]))]
  // Returns dry stretches of path with the bridges between them.
  function caminhar(a, b) {
    const M = 66, x0 = Math.floor((Math.min(a.x, b.x) - M) / PA), z0 = Math.floor((Math.min(a.z, b.z) - M) / PA), W = Math.ceil((Math.max(a.x, b.x) + M) / PA) - x0 + 1, H = Math.ceil((Math.max(a.z, b.z) + M) / PA) - z0 + 1
    const alt = new Float32Array(W * H).fill(NaN), rio = new Float32Array(W * H), custo = new Float32Array(W * H).fill(Infinity), veio = new Int32Array(W * H).fill(-1), por = new Map(), feito = new Uint8Array(W * H)
    const lugar = (c) => [((c % W) + x0) * PA, (Math.floor(c / W) + z0) * PA]
    const ler = (c) => { if (alt[c] === alt[c]) return alt[c]; const [x, z] = lugar(c); let h = solo1(x, z); rio[c] = P.rio; if (h < 0.35 || P.lago < 1.8 || P.rio < 1.1) h = -99; return (alt[c] = h) }
    const cel = (v) => Math.round(v.x / PA) - x0 + (Math.round(v.z / PA) - z0) * W, de = cel(a), ate = cel(b), ex = ate % W, ez = Math.floor(ate / W)
    // Each end of a bridge opens onto the dry cells beside it.
    const portas = new Map()
    for (let i = Math.floor((x0 * PA) / NO); i * NO < (x0 + W) * PA; i++) for (let j = Math.floor((z0 * PA) / NO); j * NO < (z0 + H) * PA; j++) for (const v of vaos.em(i, j)) {
      const lados = v.pontas.map(([x, z]) => { const l = [], u = Math.floor(x / PA) - x0, w = Math.floor(z / PA) - z0; for (let q = w - 1; q <= w + 2; q++) for (let p = u - 1; p <= u + 2; p++) { const c = p + q * W; if (p < 0 || q < 0 || p >= W || q >= H || ler(c) < -90) continue; const y = lugar(c), d = Math.hypot(y[0] - x, y[1] - z); if (d < 9 && !atravessa(y, [x, z])) l.push([d, c]) } return l.sort((p, q) => p[0] - q[0]).slice(0, 5) })
      for (const s of [0, 1]) for (const [d, c] of lados[s]) for (const [d2, c2] of lados[1 - s]) { if (!portas.has(c)) portas.set(c, []); portas.get(c).push({ c: c2, v, s, g: (d + d2 + v.meia * 2) * 1.35 + 34 + v.vao * 6 + v.evita }) }
    }
    const fila = [], menor = (p, q) => p[0] < q[0]
    const entra = (n) => { let k = fila.push(n) - 1; while (k) { const p = (k - 1) >> 1; if (!menor(fila[k], fila[p])) break; [fila[k], fila[p]] = [fila[p], fila[k]]; k = p } }
    const sai = () => { const t = fila[0], u = fila.pop(); if (fila.length) { fila[0] = u; let k = 0; for (;;) { let m = k; for (const c of [2 * k + 1, 2 * k + 2]) if (c < fila.length && menor(fila[c], fila[m])) m = c; if (m === k) break; [fila[k], fila[m]] = [fila[m], fila[k]]; k = m } } return t }
    const chegar = (n, c, g, porta) => { if (feito[n] || g >= custo[n]) return; custo[n] = g; veio[n] = c; if (porta) por.set(n, porta); else por.delete(n); entra([g + Math.hypot((n % W) - ex, Math.floor(n / W) - ez) * PA, n]) }
    custo[de] = 0
    entra([0, de])
    while (fila.length) {
      const c = sai()[1]
      if (feito[c]) continue
      feito[c] = 1
      if (c === ate) break
      const i = c % W, j = Math.floor(c / W), h = ler(c)
      for (const o of portas.get(c) ?? []) chegar(o.c, c, custo[c] + o.g, o)
      for (const [u, v, d] of VIZ) {
        const x = i + u, z = j + v
        if (x < 0 || z < 0 || x >= W || z >= H) continue
        const n = x + z * W
        if (feito[n]) continue
        const q = ler(n)
        if (q < -90) continue
        const comp = d * PA, s = Math.abs(q - h) / comp, g = custo[c] + comp * (1.35 + 0.7 * terra.ruidoDe(7, (x + x0) * 0.11, (z + z0) * 0.11) + 7 * s + 45 * s * s)
        if (g >= custo[n]) continue
        // A long step also looks at the two cells it passes between.
        if (d > 2 && (ler(i + (u >> 1) + (z - (v >> 1)) * W) < -90 || ler(x - (u >> 1) + (j + (v >> 1)) * W) < -90)) continue
        if (Math.min(rio[c], rio[n]) < comp && atravessa(lugar(c), lugar(n))) continue
        chegar(n, c, g)
      }
    }
    if (custo[ate] === Infinity) return null
    const secos = [[]], pontes = []
    for (let c = ate; c >= 0; c = veio[c]) { secos[0].unshift(lugar(c)); const o = por.get(c); if (o) { pontes.unshift(o); secos.unshift([]) } }
    secos[0][0] = [a.x, a.z]; secos.at(-1)[secos.at(-1).length - 1] = [b.x, b.z]
    return { secos, pontes }
  }
  const alisar = (pts, n) => { for (let k = 0; k < n; k++) pts = pts.map((p, i) => (i && i < pts.length - 1 ? [(pts[i - 1][0] + 2 * p[0] + pts[i + 1][0]) / 4, (pts[i - 1][1] + 2 * p[1] + pts[i + 1][1]) / 4] : p)); return pts }
  const repartir = (pts, passo) => { const r = aoLongo(pts, passo).map((p) => [p.x, p.z]), f = pts.at(-1); if (!r.length) return [pts[0], f]; if (Math.hypot(r.at(-1)[0] - f[0], r.at(-1)[1] - f[1]) < passo * 0.4) r.pop(); return [...r, f] }
  const encurtar = (pts, max) => pts.flatMap((p, k) => { if (!k) return [p]; const a = pts[k - 1], n = Math.max(1, Math.ceil(Math.hypot(p[0] - a[0], p[1] - a[1]) / max)); return Array.from({ length: n }, (_, q) => (q === n - 1 ? p : [a[0] + ((p[0] - a[0]) * (q + 1)) / n, a[1] + ((p[1] - a[1]) * (q + 1)) / n])) })
  const enxuto = (pts) => pts.every((p, k) => { if (k && atravessa(pts[k - 1], p)) return false; if (!k || k === pts.length - 1) return true; solo1(p[0], p[1]); return P.rio > 0.55 && P.lago > 0.9 })
  // A bend of the river may still touch the path: step aside.
  const afastar = (pts) => pts.map((p, k) => { if (!k || k === pts.length - 1) return p; let [x, z] = p; for (let n = 0; n < 3; n++) { solo1(x, z); if (P.rio > 0.75) break; const r = terra.aguaPerto(x, z, 9); if (r?.tipo !== 'rio') break; const d = Math.hypot(x - r.x, z - r.z) || 1, f = 0.9 - P.rio; x += ((x - r.x) / d) * f; z += ((z - r.z) / d) * f } return [x, z] })
  // Feet never draw a straight line; but near water the path keeps to what was found dry.
  const suave = (cru) => {
    const largo = repartir(alisar(repartir(alisar(cru, 3), 3), 5), 2.5), solto = largo.map(([x, z], k) => { const f = Math.min(1, k / 9, (largo.length - 1 - k) / 9); return [x + terra.ruidoDe(6, x / 31, z / 31) * 3.4 * f, z + terra.ruidoDe(6, x / 31 + 50, z / 31) * 3.4 * f] })
    for (const pts of [solto, largo, repartir(alisar(repartir(cru, 3), 4), 2.5), repartir(alisar(repartir(cru, 3), 1), 2.5)]) { const q = afastar(pts); if (enxuto(q)) return q }
    return afastar(encurtar(cru, 2.5))
  }

  const feitas = partida?.estradas ?? new Map()
  const estrada = (a, b) => {
    const id = `${a.id}>${b.id}`
    if (feitas.has(id)) return feitas.get(id)
    if (feitas.size > 600) feitas.delete(feitas.keys().next().value)
    const achado = caminhar(a, b)
    let e = null
    if (achado) {
      const { secos, pontes: usadas } = achado, pontes = usadas.map((o) => o.v)
      let pts = []
      secos.forEach((cru, k) => {
        const vem = usadas[k - 1], vai = usadas[k], trecho = [...(vem ? [vem.v.pontas[1 - vem.s]] : []), ...cru, ...(vai ? [vai.v.pontas[vai.s]] : [])]
        pts.push(...suave(trecho))
        if (vai) pts.push(vai.v.pes[vai.s], [vai.v.x, vai.v.z], vai.v.pes[1 - vai.s])
      })
      pts = encurtar(pts, 3.2)
      const naPonte = (x, z) => pontes.find((q) => Math.hypot(q.x - x, q.z - z) < q.meia + 0.4)
      let y = pts.map(([x, z]) => naPonte(x, z)?.y ?? solo1(x, z))
      // Cut the humps and fill the dips, so a cart gets through.
      for (let n = 0; n < 10; n++) y = y.map((v, i) => (i && i < y.length - 1 && !naPonte(...pts[i]) ? (y[i - 1] + 2 * v + y[i + 1]) / 4 : v))
      pts = pts.map((p, i) => [p[0], p[1], y[i]])
      const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1])
      e = { id, a, b, pts, pontes, larg: Math.min(a.casas, b.casas) > 6 ? 2.2 : 1.8, comp: aoLongo(pts, 5).length * 5, caixa: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] }
    }
    feitas.set(id, e)
    return e
  }
  const estradasDe = (v) => vilasPerto(v.i, v.j, 2).concat(v).flatMap((a) => ligacoes.em(a.i, a.j).filter((b) => a.id === v.id || b.id === v.id).map((b) => estrada(a, b))).filter(Boolean)

  // --- streets of one village: the roads that arrive, plus lanes that keep to one height ---
  const ruas = camada('ruas', VILA, (i, j) => {
    const v = sitios.em(i, j)
    if (!v) return null
    const s = sorteioEm(semente, 22, i, j)
    const entradas = estradasDe(v).map((e) => {
      const ida = e.a.id === v.id, pts = ida ? e.pts : [...e.pts].reverse()
      return { tipo: 'estrada', estrada: e, destino: ida ? e.b : e.a, larg: e.larg, pts }
    })
    const alcance = 15 + v.casas * 2.3, angulos = entradas.map((e) => { const p = e.pts.find((q) => Math.hypot(q[0] - v.x, q[1] - v.z) > 10) ?? e.pts.at(-1); return Math.atan2(p[1] - v.z, p[0] - v.x) }), vielas = []
    let frente = entradas.length * alcance
    for (let n = 0; n < 4 && frente < v.casas * 5.2 + 8; n++) {
      let melhor = null
      for (let k = 0; k < 28; k++) {
        const g = (k / 28) * 6.283 + s.mais(0.1), abre = Math.min(3.2, ...angulos.map((a) => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g)))))
        if (abre < 0.75) continue
        // Follow the slope sideways, step by step, and stop before water or a cliff.
        const pts = [[v.x, v.z, v.y]]
        let x = v.x, z = v.z, r = g, h = v.y, sobe = 0
        while (pts.length * 3 < alcance + 3) {
          const op = [-0.16, 0, 0.16].map((q) => [r + q, solo1(x + Math.cos(r + q) * 3, z + Math.sin(r + q) * 3), Math.min(P.rio, P.lago)]).filter((q) => q[2] > 2.6 && q[1] > 0.6)
          if (!op.length) break
          const o = op.sort((a, b) => Math.abs(a[1] - h) - Math.abs(b[1] - h))[0]
          if (Math.abs(o[1] - h) > 1.1) break
          r = o[0]; x += Math.cos(r) * 3; z += Math.sin(r) * 3; sobe += Math.abs(o[1] - h); h = o[1]
          if (pts.length > 3 && [...entradas, ...vielas].some((e) => e.pts.some((p) => Math.hypot(p[0] - x, p[1] - z) < 7))) break
          pts.push([x, z, h])
        }
        const nota = pts.length * 3 - sobe * 3 + abre * 6
        if (pts.length > 4 && nota > (melhor?.nota ?? 0)) melhor = { nota, pts, g }
      }
      if (!melhor) break
      vielas.push({ tipo: 'viela', larg: 1.7, pts: melhor.pts })
      angulos.push(melhor.g)
      frente += melhor.pts.length * 3
    }
    return { v, entradas, vielas, alcance }
  })

  // --- every stretch of road or street near a point, as plain numbers ---
  // [x0, z0, y0, x1, z1, y1, width, kind: 0 road, 1 street, 2 square]
  const LARGO = 9
  const vias = camada('vias por perto', NO, (i, j) => {
    const x0 = i * NO - LARGO, z0 = j * NO - LARGO, x1 = x0 + NO + LARGO * 2, z1 = z0 + NO + LARGO * 2, seg = [], donos = [], vi = Math.floor(((i + 0.5) * NO) / VILA), vj = Math.floor(((j + 0.5) * NO) / VILA)
    const juntar = (pts, larg, tipo, dono) => {
      let usado = false
      for (let k = 1; k < pts.length; k++) {
        const a = pts[k - 1], b = pts[k]
        if (Math.max(a[0], b[0]) < x0 || Math.min(a[0], b[0]) > x1 || Math.max(a[1], b[1]) < z0 || Math.min(a[1], b[1]) > z1) continue
        seg.push(a[0], a[1], a[2], b[0], b[1], b[2], larg, tipo, donos.length)
        usado = true
      }
      if (usado) donos.push(dono)
    }
    for (const a of vilasPerto(vi, vj, 3)) {
      const perto = Math.abs(a.i - vi) <= 1 && Math.abs(a.j - vj) <= 1
      if (perto && Math.hypot(a.x - (x0 + x1) / 2, a.z - (z0 + z1) / 2) < 130) {
        juntar([[a.x, a.z, a.y], [a.x + 0.01, a.z, a.y]], a.r * 2, 2, { tipo: 'praça', vila: a })
        for (const r of ruas.em(a.i, a.j).vielas) juntar(r.pts, r.larg, 1, { tipo: 'viela', vila: a })
      }
      for (const b of ligacoes.em(a.i, a.j)) {
        if (Math.min(a.x, b.x) - 72 > x1 || Math.max(a.x, b.x) + 72 < x0 || Math.min(a.z, b.z) - 72 > z1 || Math.max(a.z, b.z) + 72 < z0) continue
        const e = estrada(a, b)
        if (e && e.caixa[0] < x1 && e.caixa[2] > x0 && e.caixa[1] < z1 && e.caixa[3] > z0) juntar(e.pts, e.larg, 0, { tipo: 'estrada', estrada: e })
      }
    }
    return { seg: Float64Array.from(seg), n: seg.length / 9, donos }
  })

  // --- the ground with its roads. V: distance to the edge of the nearest one and what it is ---
  const V = { via: 99, tipo: 0, dono: null }
  let vi = NaN, vj = NaN, lv = null
  const solo2 = (x, z) => {
    const i = Math.floor(x / NO), j = Math.floor(z / NO)
    if (i !== vi || j !== vj) { lv = vias.em(i, j); vi = i; vj = j }
    const h = solo1(x, z)
    V.via = 99; V.dono = null
    const { seg: g, n } = lv
    if (!n) return h
    let soma = 0, W = 0, B = 0
    const seco = degrau(0.05, 1, P.rio)
    for (let k = 0, o = 0; k < n; k++, o += 9) {
      const dx = g[o + 3] - g[o], dz = g[o + 4] - g[o + 1], t = limitar(((x - g[o]) * dx + (z - g[o + 1]) * dz) / (dx * dx + dz * dz)), ex = g[o] + dx * t - x, ez = g[o + 1] + dz * t - z, d = Math.sqrt(ex * ex + ez * ez) - g[o + 6] / 2
      if (d < V.via) { V.via = d; V.tipo = g[o + 7]; V.dono = lv.donos[g[o + 8]] }
      if (d > 7) continue
      const y = g[o + 2] + (g[o + 5] - g[o + 2]) * t, b = (1 - degrau(0.25, 1.5 + 1.5 * Math.abs(h - y), d)) * seco
      if (b <= 0) continue
      const w = peso(b)
      soma += w * y; W += w; B = Math.max(B, b)
    }
    return B > 0 ? h + (soma / W - h) * B : h
  }

  // --- the plan of a village: each rule looks for the best free spot of its kind ---
  const planta = camada('plantas das vilas', VILA, (i, j) => {
    const R = ruas.em(i, j)
    if (!R) return null
    const { v } = R, s = sorteioEm(semente, 23, i, j), lotes = [], acessos = [], todas = [...R.entradas, ...R.vielas], raio = R.alcance + 6
    const pontes = pontesPerto(v.x, v.z, 90).map((p) => ({ x: p.x, z: p.z, giro: p.giro, L: p.meia * 2 + 1.5, D: 2.4 }))
    const proximas = todas.map((r) => ({ ...r, passos: aoLongo(r.pts, 1.3).filter((p) => Math.hypot(p.x - v.x, p.z - v.z) < raio) }))
    const borda = (t) => { const c = cantos(t, 0.1), p = [...c, [t.x, t.z]]; c.forEach((a, k) => { const b = c[(k + 1) % 4], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.6); for (let q = 1; q < n; q++) p.push([a[0] + ((b[0] - a[0]) * q) / n, a[1] + ((b[1] - a[1]) * q) / n]) }); return p }
    // Does the lot fit? Also measures the land under it.
    const cabe = (t, { folga = 0.95, rua = 0.32, molhado = false, desnivel = 1.7, seco = 1.1 }) => {
      if (lotes.some((o) => encostam(t, o, Math.max(folga, o.folga ?? 0))) || pontes.some((o) => encostam(t, o, 1.2))) return false
      let lo = Infinity, hi = -Infinity
      for (const [x, z] of borda(t)) {
        const h = solo2(x, z), agua = Math.min(P.rio, P.lago)
        if (V.via < rua || (!molhado && (agua < seco || h < 0.5))) return false
        if (molhado && agua < 1) continue
        lo = Math.min(lo, h); hi = Math.max(hi, h)
      }
      t.desnivel = hi - lo
      return t.desnivel <= desnivel
    }
    const medir = (t) => {
      const c = terra.clima(t.x, t.z)
      t.centro = Math.hypot(t.x - v.x, t.z - v.z); t.alt = solo2(t.x, t.z); t.umido = c.umido; t.serra = c.serra; t.rocha = terra.rocha(t.x, t.z)
      t.agua = terra.aguaPerto(t.x, t.z, 60)
      const fx = (t.x - v.x) / (t.centro || 1), fz = (t.z - v.z) / (t.centro || 1)
      t.mata = 99
      for (let d = 6; d < 70; d += 6) { const x = t.x + fx * d, z = t.z + fz * d; if (Math.hypot(x - v.x, z - v.z) > R.alcance + 8 && terra.bosque(x, z) > 0.4) { t.mata = d; break } }
      return t
    }
    // Places of each kind, before any size is known.
    const ANCORAS = {
      praça: () => [{ x: v.x, z: v.z, giro: 0.5 }, ...Array.from({ length: 48 }, (_, k) => { const g = k * 2.4, d = v.r * (0.72 + 0.22 * (k / 48)); return { x: v.x + Math.cos(g) * d, z: v.z + Math.sin(g) * d } })],
      rua: (r) => proximas.flatMap((q) => q.passos.filter((p) => p.s > v.r + 2.2 && p.s < R.alcance + 5).flatMap((p) => [-1, 1].map((k) => ({ rua: q, s: p.s, giro: Math.atan2(k * p.dir[1], -k * p.dir[0]), de: [p.x - k * p.dir[1] * (q.larg / 2 + r.recuo), p.z + k * p.dir[0] * (q.larg / 2 + r.recuo)], n: [-k * p.dir[1], k * p.dir[0]] })))),
      entorno: () => Array.from({ length: 150 }, (_, k) => { const g = k * 2.4, d = 7 + (k / 150) * (raio - 4); return { x: v.x + Math.cos(g) * d, z: v.z + Math.sin(g) * d, giro: Math.atan2(-Math.cos(g), -Math.sin(g)) } }),
      alto: () => Array.from({ length: 170 }, (_, k) => { const g = k * 2.4, d = 20 + (k / 170) * 62; return { x: v.x + Math.cos(g) * d, z: v.z + Math.sin(g) * d } }),
      campo: () => Array.from({ length: 260 }, (_, k) => {
        const g = k * 2.4, d = 11 + Math.sqrt(k / 260) * (R.alcance + 20), x = v.x + Math.cos(g) * d, z = v.z + Math.sin(g) * d
        let m = null, e = Infinity
        for (const q of proximas) for (let n = 0; n < q.passos.length; n += 2) { const p = q.passos[n], w = Math.hypot(p.x - x, p.z - z); if (w < e) { e = w; m = p } }
        return { x, z, giro: m ? Math.atan2(-m.dir[1], m.dir[0]) : g }
      }),
      // Along the current, on both banks; the +x side of the lot looks at the water.
      margem: () => {
        const r = [], visto = new Set()
        for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (const t of terra.aguas.no(v.x + a * NO, v.z + b * NO).rios) {
          if (visto.has(t)) continue
          visto.add(t)
          t.pts.forEach((p, k) => { solo1(p[0], p[1]); if (k > 1 && k < t.pts.length - 2 && P.lago > 4) { const q = t.pts[k + 1], d = Math.hypot(q[0] - p[0], q[1] - p[1]), n = [-(q[1] - p[1]) / d, (q[0] - p[0]) / d]; for (const l of [-1, 1]) r.push({ trecho: t, nivel: p[2], meia: p[3], queda: (p[2] - q[2]) / d, eixo: [p[0], p[1]], n: [n[0] * l, n[1] * l], giro: Math.atan2(n[1] * l, -n[0] * l) }) } })
        }
        return r
      },
      // Where dry land meets still water; +z looks at the water.
      beira: () => Array.from({ length: 48 }, (_, k) => {
        const g = (k / 48) * 6.283, c = Math.cos(g), q = Math.sin(g)
        for (let d = 12; d < 84; d += 1.5) { const x = v.x + c * d, z = v.z + q * d, h = solo1(x, z); if (P.rio < 1.5) return null; const parada = P.lago < 0 ? P.oLago.nivel : h < 0 ? 0 : null; if (parada !== null) return { x: x - c * 0.6, z: z - q * 0.6, giro: Math.atan2(c, q), nivel: parada, lago: P.lago < 0 ? P.oLago : null } }
        return null
      }).filter(Boolean),
    }
    const contexto = { v, s, ruas: proximas, entradas: R.entradas, lotes, terra, solo: solo2, alcance: R.alcance, cruzes: R.entradas.length, diz }
    for (const regra of regras) {
      const quantos = regra.quantos(v, contexto)
      if (!(quantos > 0)) continue
      const lugares = ANCORAS[regra.ancora](regra)
      for (let n = 0; n < quantos; n++) {
        let melhor = null
        for (const l of lugares) {
          const [L, D] = regra.tamanho(contexto, n, l), t = { ...l, L, D }
          if (l.de) { t.x = l.de[0] + l.n[0] * (D / 2); t.z = l.de[1] + l.n[1] * (D / 2) }
          if (l.eixo) { const d = l.meia + regra.afasta; t.x = l.eixo[0] + l.n[0] * d; t.z = l.eixo[1] + l.n[1] * d }
          if (regra.vira) t.giro = regra.vira(t, contexto)
          const previa = regra.previa?.(t, contexto) ?? 0
          if (previa === false || (melhor && previa + (regra.teto ?? 1) < melhor.nota)) continue
          if (!cabe(t, regra)) continue
          medir(t)
          const nota = previa + regra.nota(t, contexto)
          if (Number.isFinite(nota) && nota > (melhor?.nota ?? -Infinity)) melhor = { nota, t }
        }
        if (!melhor) break
        const t = melhor.t
        t.regra = regra.nome; t.tipo = regra.nome; t.folga = regra.reserva; t.nivela = regra.nivela !== false; t.livre = regra.livre; t.vila = v; t.ordem = lotes.length; t.id = `${v.id}/${lotes.length}`; t.semente = Math.floor(s.r() * 1e9)
        t.y = regra.piso ? regra.piso(t, contexto) : t.de ? limitar(solo2(t.de[0], t.de[1]), t.alt - 0.8, t.alt + 0.8) : t.alt
        regra.planejar?.(t, contexto, n)
        lotes.push(t)
        // A trodden path from the door to the nearest street.
        if (regra.acesso) {
          const [ax, az] = paraFora(t, ...regra.acesso(t)), seca = (p) => { const n = Math.ceil(Math.hypot(p.x - ax, p.z - az) / 1.2); for (let k = 1; k <= n; k++) { solo1(ax + ((p.x - ax) * k) / n, az + ((p.z - az) * k) / n); if (Math.min(P.rio, P.lago) < 0.6) return false } return true },
            alvo = proximas.flatMap((q) => q.passos.filter((_, k) => k % 3 === 0)).map((p) => [Math.hypot(p.x - ax, p.z - az), p]).filter((q) => q[0] < 70).sort((a, b) => a[0] - b[0]).find((q) => seca(q[1]))?.[1]
          if (alvo) acessos.push([[ax, az], [(ax + alvo.x) / 2 + s.mais(0.7), (az + alvo.z) / 2 + s.mais(0.7)], [alvo.x, alvo.z]])
        }
      }
    }
    for (const regra of regras) regra.depois?.(contexto)
    for (const t of lotes) t.porque = regras.find((r) => r.nome === t.regra).porque(t, contexto)
    const futuros = crescimento(contexto, todas, cabe, medir, acessos)
    return { v, lotes, futuros, acessos, alcance: R.alcance, entradas: R.entradas }
  }, partida?.plantas)

  // --- the next houses: the rule that made the village goes on looking, a little further along the same streets ---
  // They come from a drawing of their own, so asking for them never moves what already stands.
  function crescimento(contexto, todas, cabe, medir, acessos) {
    const casa = regras.find((r) => r.nome === 'casa'), { v, lotes, alcance } = contexto
    if (!casa?.destinar) return []
    const s = sorteioEm(semente, 25, v.i, v.j), feitos = lotes.length, futuros = []
    // Never into the reach of the village next door, nor over a watchtower.
    const vizinha = Math.min(999, ...vilasPerto(v.i, v.j, 2).filter((o) => o.id !== v.id).map((o) => Math.hypot(o.x - v.x, o.z - v.z)))
    const torres = []
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const m = marcos.em(Math.floor(v.x / MARCO) + a, Math.floor(v.z / MARCO) + b); if (m) torres.push(m) }
    const passos = todas.flatMap((q) => aoLongo(q.pts, 1.3).filter((p) => p.s > v.r + 2.2 && p.s < alcance + 30 && Math.hypot(p.x - v.x, p.z - v.z) < Math.min(alcance + 24, vizinha * 0.45)).map((p) => [q, p]))
    const lugares = passos.flatMap(([q, p]) => [-1, 1].flatMap((k) => [casa.recuo, casa.recuo + 3.4].map((recuo) => ({ rua: q, s: p.s, giro: Math.atan2(k * p.dir[1], -k * p.dir[0]), de: [p.x - k * p.dir[1] * (q.larg / 2 + recuo), p.z + k * p.dir[0] * (q.larg / 2 + recuo)], n: [-k * p.dir[1], k * p.dir[0]], recuo }))))
    for (let n = 0; n < FUTUROS && v.casas + n < 24; n++) {
      let melhor = null
      const porte = casa.porteNovo(contexto, n), beiral = porte.andar ? 1.15 : 0.78, L = porte.L + beiral, D = porte.D + beiral
      for (const l of lugares) {
        const t = { ...l, L, D, x: l.de[0] + l.n[0] * (D / 2), z: l.de[1] + l.n[1] * (D / 2) }
        const previa = -Math.max(0, t.s - v.r) * 0.09 - (l.recuo - casa.recuo) * 0.2
        if (melhor && previa + 0.4 < melhor.nota) continue
        // Room to walk all around while it goes up.
        if (torres.some((m) => Math.hypot(m.x - t.x, m.z - t.z) < (L + D) / 2 + 5) || !cabe(t, { folga: 1.7, desnivel: casa.desnivel })) continue
        medir(t)
        const nota = previa + casa.nota(t, contexto)
        if (nota > (melhor?.nota ?? -Infinity)) melhor = { nota, t }
      }
      if (!melhor) break
      const t = melhor.t
      Object.assign(t, { regra: 'casa', tipo: 'casa', nome: diz('Casa', 'House'), futuro: n + 1, folga: 1.7, nivela: true, vila: v, ordem: feitos + n, id: `${v.id}/f${n}`, semente: Math.floor(s.r() * 1e9), casa: null })
      t.casa = porte
      t.y = limitar(solo2(t.de[0], t.de[1]), t.alt - 0.8, t.alt + 0.8)
      casa.destinar(t, contexto)
      t.porque = [t.motivo ?? diz(`Os moradores de ${v.nome} a levantaram para a família que cresceu, no lote livre mais perto da praça.`, `The people of ${v.nome} raised it for a family that had grown, on the free plot nearest the square.`), ...casa.porque(t, contexto).slice(1)]
      const [quem, ...feita] = casa.prever(t, contexto)
      t.plano = [quem ?? diz(`Os moradores de ${v.nome} vão levantá-la para a família que cresceu, no lote livre mais perto da praça.`, `The people of ${v.nome} will raise it for a family that has grown, on the free plot nearest the square.`), ...feita]
      const [ax, az] = paraFora(t, 0, t.D / 2 + 0.3), alvo = passos.map(([, p]) => [Math.hypot(p.x - ax, p.z - az), p]).sort((a, b) => a[0] - b[0])[0]
      if (alvo && alvo[0] < 30) acessos.push([[ax, az], [(ax + alvo[1].x) / 2 + s.mais(0.5), (az + alvo[1].z) / 2 + s.mais(0.5)], [alvo[1].x, alvo[1].z]])
      lotes.push(t); futuros.push(t)
    }
    lotes.length = feitos
    return futuros
  }

  // --- old things far from the villages: a watchtower on the hill that saw the road ---
  const MARCO = 190
  const marcos = camada('marcos', MARCO, (i, j) => {
    const s = sorteioEm(semente, 24, i, j)
    let m = null
    for (let k = 0; k < 40; k++) {
      const x = (i + s.entre(0.12, 0.88)) * MARCO, z = (j + s.entre(0.12, 0.88)) * MARCO, h = solo1(x, z)
      if (h < 5 || h > 33 || P.rio < 12 || P.lago < 12) continue
      let volta = 0, lo = h, hi = h
      for (let q = 0; q < 8; q++) { volta += solo1(x + Math.cos(q * 0.785) * 32, z + Math.sin(q * 0.785) * 32) / 8; const w = solo1(x + Math.cos(q * 0.785) * 3.2, z + Math.sin(q * 0.785) * 3.2); lo = Math.min(lo, w); hi = Math.max(hi, w) }
      if (h - volta < 2.2 || hi - lo > 2.4) continue
      if (h - volta - (hi - lo) * 0.5 > (m?.nota ?? 0)) m = { nota: h - volta - (hi - lo) * 0.5, x, z, h, acima: h - volta }
    }
    if (!m) return null
    const vi = Math.floor(m.x / VILA), vj = Math.floor(m.z / VILA)
    if (vilasPerto(vi, vj, 1).some((v) => Math.hypot(v.x - m.x, v.z - m.z) < 62)) return null
    let e = null, d = 95
    for (const a of vilasPerto(vi, vj, 2)) for (const b of ligacoes.em(a.i, a.j)) for (const p of estrada(a, b)?.pts ?? []) { const q = Math.hypot(p[0] - m.x, p[1] - m.z); if (q < d) { d = q; e = estrada(a, b) } }
    if (!e || d < 9) return null
    return { id: `m${i},${j}`, tipo: 'ruína', regra: 'ruína', x: m.x, z: m.z, y: m.h, giro: s.mais(0.5), L: 5, D: 5, nivela: true, livre: 3.4, semente: Math.floor(s.r() * 1e9), alt: m.h, porque: [diz(`Fica ${metros(m.acima)} acima do vale, com vista para a estrada entre ${e.a.nome} e ${e.b.nome}, a ${metros(d)} daqui.`, `It stands ${metros(m.acima)} above the valley, looking down on the road between ${e.a.nome} and ${e.b.nome}, ${metros(d)} from here.`), diz('Era a torre de vigia dessa estrada. Sem uso, as pedras do alto foram caindo.', 'It was the watchtower for that road. Left unused, it has been losing its top stones ever since.')] }
  })

  const lotesPerto = camada('lotes por perto', NO, (i, j) => {
    const x = (i + 0.5) * NO, z = (j + 0.5) * NO, r = [], acessos = [], alcance = NO * 0.71 + 6
    for (const v of vilasPerto(Math.floor(x / VILA), Math.floor(z / VILA), 1)) {
      if (Math.hypot(v.x - x, v.z - z) > 150) continue
      const p = planta.em(v.i, v.j)
      for (const t of [...p.lotes, ...p.futuros]) if (distancia(t, x, z) < alcance) r.push(t)
      for (const a of p.acessos) if (a.some(([u, w]) => Math.hypot(u - x, w - z) < alcance + 14)) acessos.push(a)
    }
    const a = Math.floor(x / MARCO), b = Math.floor(z / MARCO)
    for (let u = -1; u <= 1; u++) for (let w = -1; w <= 1; w++) { const m = marcos.em(a + u, b + w); if (m && distancia(m, x, z) < alcance) r.push(m) }
    return { lotes: r, acessos }
  })

  // --- the final ground: terraces under the houses ---
  // T: distance to the nearest building lot, to the nearest field and to the nearest lot still to be built on
  const T = { lote: 99, oLote: null, campo: 99, oCampo: null, futuro: 99, oFuturo: null, acesso: 99 }
  let li = NaN, lj = NaN, ll = null
  const solo = (x, z) => {
    const i = Math.floor(x / NO), j = Math.floor(z / NO)
    if (i !== li || j !== lj) { ll = lotesPerto.em(i, j); li = i; lj = j }
    const h = solo2(x, z)
    T.lote = T.campo = T.futuro = T.acesso = 99; T.oLote = T.oCampo = T.oFuturo = null
    if (!ll.lotes.length && !ll.acessos.length) return h
    let soma = 0, W = 0, B = 0
    const livre = degrau(0.05, 0.9, P.rio) * degrau(-0.1, 0.7, V.via)
    for (const t of ll.lotes) {
      const d = distancia(t, x, z)
      if (t.futuro) { if (d < T.futuro) { T.futuro = d; T.oFuturo = t } } else if (t.campo) { if (d < T.campo) { T.campo = d; T.oCampo = t } } else if (d < T.lote) { T.lote = d; T.oLote = t }
      if (!t.nivela || d > 6) continue
      const b = (1 - degrau(0.3, 1.2 + 1.35 * Math.abs(h - t.y), d)) * (d < 0 ? degrau(0.05, 0.9, P.rio) : livre)
      if (b <= 0) continue
      const w = peso(b)
      soma += w * t.y; W += w; B = Math.max(B, b)
    }
    for (const a of ll.acessos) for (let k = 0; k < 2; k++) { const p = a[k], q = a[k + 1], dx = q[0] - p[0], dz = q[1] - p[1], t = limitar(((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz)); T.acesso = Math.min(T.acesso, Math.hypot(p[0] + dx * t - x, p[1] + dz * t - z) - 0.45) }
    return B > 0 ? h + (soma / W - h) * B : h
  }
  // How much of the forest people have cleared here.
  const limpo = (x, z) => { let m = 0; const torto = terra.ruidoDe(6, x / 26, z / 26) * 13 + terra.ruidoDe(7, x / 9, z / 9) * 3; for (const v of vilasPerto(Math.floor(x / VILA), Math.floor(z / VILA), 1)) { const d = Math.hypot(v.x - x, v.z - z) + torto, r = d < 90 ? ruas.em(v.i, v.j).alcance : 0; m = Math.max(m, 1 - degrau(r + 6, r + 26, d)) } return m }
  const pontesPerto = (x, z, raio) => { const r = new Map(); for (const a of vilasPerto(Math.floor(x / VILA), Math.floor(z / VILA), 3)) for (const b of ligacoes.em(a.i, a.j)) { if (Math.min(a.x, b.x) - 72 - raio > x || Math.max(a.x, b.x) + 72 + raio < x || Math.min(a.z, b.z) - 72 - raio > z || Math.max(a.z, b.z) + 72 + raio < z) continue; for (const p of estrada(a, b)?.pontes ?? []) if (Math.hypot(p.x - x, p.z - z) < raio) { const q = r.get(p.id); if (q) q.estradas.push(estrada(a, b)); else r.set(p.id, { ...p, estradas: [estrada(a, b)] }) } } return [...r.values()] }
  return { sitios, ligacoes, estrada, ruas, vias, planta, marcos, lotesPerto, vilasPerto, pontesPerto, limpo, solo, solo2, V, T, estradasDe }
}
