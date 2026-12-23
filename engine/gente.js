// Who walks where, and what for. Every errand joins two places that need each other, over streets and bridges.
import { sorteioEm } from './nucleo.js'
import { paraFora, distancia, metros } from './povo.js'

const DONO = { pescador: 'Pescador', padeiro: 'Padeiro', taberneiro: 'Taberneiro', ferreiro: 'Ferreiro', carpinteiro: 'Carpinteiro', oleiro: 'Oleiro', tecela: 'Tecelã', lavrador: 'Lavrador', apicultora: 'Apicultora' }
const FEM = new Set(['tecela', 'apicultora'])
export function criarGente({ semente, terra, povo }) {
  const { solo, V, T } = povo, { P } = terra, PASSO = 1.1
  // Top of a bridge, the same curve the masons follow.
  const naPonte = (p, x, z) => { const u = Math.abs((x - p.x) * Math.cos(p.giro) - (z - p.z) * Math.sin(p.giro)); if (p.tipo === 'pinguela') return p.y + 0.14; const topo = 0.46 + p.vao / 4, plano = p.vao / 2 + 0.2; return p.y + 0.12 + Math.max(0, Math.min(topo, topo - (u - plano) * (topo / 3.4))) }

  return (v) => {
    const { lotes, alcance } = povo.planta.em(v.i, v.j), s = sorteioEm(semente, 61, v.i, v.j), R = alcance + 46, n = Math.ceil((R * 2) / PASSO), x0 = v.x - R, z0 = v.z - R, pontes = povo.pontesPerto(v.x, v.z, R).map((p) => ({ ...p, L: p.meia * 2 + 0.6, D: 1.9 }))
    const contas = new Float32Array(n * n).fill(-1), chao = (x, z) => { const p = pontes.find((q) => distancia(q, x, z) < 0); return p ? Math.max(naPonte(p, x, z), solo(x, z)) : solo(x, z) }
    // How hard it is to walk on a cell, worked out only when somebody gets there. Zero means nobody can.
    const custo = (c) => {
      if (contas[c] >= 0) return contas[c]
      const x = x0 + (c % n) * PASSO, z = z0 + Math.floor(c / n) * PASSO, h = solo(x, z), via = V.via, ponte = pontes.some((q) => distancia(q, x, z) < 0)
      return (contas[c] = ponte ? 1 : Math.min(P.rio, P.lago) < 0.5 || h < 0.3 || T.lote < 0.25 || T.campo < 0.3 ? 0 : via < -0.1 ? 1 : T.acesso < 0.1 ? 1.15 : 2.3 + Math.max(0, 0.9 - T.lote))
    }
    const perto = ([x, z]) => { const a = Math.round((x - x0) / PASSO), b = Math.round((z - z0) / PASSO); let m = -1, e = 1e9; for (let j = b - 4; j <= b + 4; j++) for (let i = a - 4; i <= a + 4; i++) { if (i < 0 || j < 0 || i >= n || j >= n || !custo(i + j * n)) continue; const d = (i - a) ** 2 + (j - b) ** 2; if (d < e) { e = d; m = i + j * n } } return m }
    // Cheapest way from one cell to all others, in growing circles of cost.
    const alcancar = (de, ate) => {
      const g = new Float32Array(n * n).fill(1e9), veio = new Int32Array(n * n).fill(-1), baldes = [[de]]
      g[de] = 0
      for (let k = 0; k < baldes.length; k++) for (const c of baldes[k] ?? []) {
        if (Math.floor(g[c] * 2) < k) continue
        if (c === ate) return veio
        const i = c % n, j = (c - i) / n
        for (const [u, w, d] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [-1, 1, 1.414], [1, -1, 1.414], [-1, -1, 1.414]]) {
          const a = i + u, b = j + w, q = a + b * n
          if (a < 0 || b < 0 || a >= n || b >= n || !custo(q) || (u && w && (!custo(c + u) || !custo(c + w * n)))) continue
          const t = g[c] + d * custo(q)
          if (t < g[q] - 1e-4) { g[q] = t; veio[q] = c; (baldes[Math.floor(t * 2)] ??= []).push(q) }
        }
      }
      return null
    }
    const caminho = (a, b) => {
      const de = perto(a), ate = perto(b)
      if (de < 0 || ate < 0 || de === ate) return null
      const veio = alcancar(de, ate)
      if (!veio) return null
      let pts = []
      for (let c = ate; c >= 0; c = veio[c]) pts.unshift([x0 + (c % n) * PASSO, z0 + Math.floor(c / n) * PASSO])
      for (let k = 0; k < 4; k++) pts = pts.map((p, i) => (i && i < pts.length - 1 ? [(pts[i - 1][0] + 2 * p[0] + pts[i + 1][0]) / 4, (pts[i - 1][1] + 2 * p[1] + pts[i + 1][1]) / 4] : p))
      const r = new Float32Array(pts.length * 3)
      let comp = 0
      pts.forEach(([x, z], i) => { r.set([x - v.x, chao(x, z), z - v.z], i * 3); if (i) comp += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]) })
      return { pts: r, comp }
    }
    const porta = (t) => (t.regra === 'poço' ? [t.x + 1.4, t.z + 0.4] : t.campo ? [[0, t.D / 2 + 0.7], [0, -t.D / 2 - 0.7]].map((q) => paraFora(t, ...q)).sort((a, b) => Math.hypot(a[0] - v.x, a[1] - v.z) - Math.hypot(b[0] - v.x, b[1] - v.z))[0] : t.tipo === 'cais' ? paraFora(t, 0, -t.D / 2 - 0.4) : paraFora(t, 0, t.D / 2 + 0.6))
    const achar = (t, f) => lotes.filter((o) => o !== t && f(o)).sort((a, b) => Math.hypot(a.x - t.x, a.z - t.z) - Math.hypot(b.x - t.x, b.z - t.z))[0], cultura = (...c) => (o) => c.includes(o.cultura)
    const RUMO = {
      padeiro: (t) => [achar(t, (o) => o.tipo.startsWith('moinho')), 'Vai ao moinho buscar farinha'], lavrador: (t) => [achar(t, cultura('trigo', 'horta')), 'Vai cuidar da lavoura'], tecela: (t) => [achar(t, cultura('pasto')), 'Vai ver as ovelhas, que dão a lã'], apicultora: (t) => [achar(t, cultura('flores', 'pomar')), 'Vai olhar as colmeias perto das flores'],
      pescador: (t) => [achar(t, (o) => o.tipo === 'cais'), 'Vai ao barco'], ferreiro: (t) => [achar(t, (o) => o.oficio === 'taberneiro'), 'Vai à taberna, onde param os cavalos'], taberneiro: (t) => [achar(t, (o) => o.oficio === 'padeiro'), 'Vai à padaria buscar pão para os viajantes'], carpinteiro: (t) => [achar(t, (o) => o.tipo === 'igreja'), 'Vai consertar os bancos da igreja'], oleiro: (t) => [achar(t, (o) => o.tipo === 'barraca'), 'Vai vender potes na feira'],
    }
    const saida = []
    for (const t of lotes.filter((q) => q.tipo === 'casa')) {
      let [alvo, faz] = (t.oficio && RUMO[t.oficio]?.(t)) || []
      if (!alvo) { alvo = achar(t, (o) => o.tipo === 'poço'); faz = 'Vai ao poço buscar água' }
      const c = alvo && caminho(porta(t), porta(alvo))
      if (!c || c.comp < 5) continue
      const fem = t.oficio ? FEM.has(t.oficio) : s.chance(0.5)
      saida.push({ id: Math.floor(s.r() * 1e6), nome: t.oficio ? DONO[t.oficio] : fem ? 'Moradora' : 'Morador', fem, de: t.id, faz: `${faz}, a ${metros(c.comp)} de casa.`, x: v.x, z: v.z, comp: c.comp, pts: c.pts, fase: s.r(), vel: s.entre(0.85, 1.15) })
    }
    return saida
  }
}
