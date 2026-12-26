// The body and what it wears, built around the person's own joints: one continuous surface from neck to ankle, clothes in layers over it.
import { sombrear, misturar, FINA } from './forma.js'

const PI = Math.PI, lerp = (a, b, t) => a + (b - a) * t, suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const LINHO = 0xe9e0cb, FERRO = 0x6a7076

// Half width, half depth and forward offset of the trunk at height y.
export function tronco(r, m) {
  const { g, gr, lo, lq } = m, f = r.fem && r.idade !== 'crianca', bar = Math.max(0, g - 1)
  const l = [
    [m.H - 0.04, lq + 0.04 * gr, 0.052 * gr, 0], [m.H + 0.015, lq + 0.062 * gr, 0.08 * gr, 0], [m.H + 0.06, 0.103 * gr * (f ? 1.02 : 1), 0.082 * gr + bar * 0.03, bar * 0.025],
    [m.cintura + 0.015, 0.106 * gr * (f ? 0.88 : 1), 0.077 * gr + bar * 0.074, bar * 0.055], [lerp(m.cintura, m.peito, 0.55), 0.115 * gr * (f ? 0.94 : 1), 0.085 * gr + bar * 0.048, bar * 0.035],
    [m.peito + 0.04, Math.max(lo * 0.8, 0.11 * gr), 0.088 * gr + (f ? 0.012 : 0), f ? 0.01 : 0.004], [m.ombroY - 0.015, lo * 0.93, 0.08 * gr, 0], [m.ombroY + 0.022, lo * 0.64, 0.064 * gr, -0.004], [m.pescoco + 0.012, 0.052, 0.05, -0.004],
  ]
  return (y) => { let i = 0; while (i < l.length - 2 && y > l[i + 1][0]) i++; const a = l[i], b = l[i + 1], t = (y - a[0]) / (b[0] - a[0]); return [lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t)] }
}
// Which bones carry the trunk at height y.
const doTronco = (m) => (y, z = 0, topo = 'peito') => {
  if (y <= m.H + 0.02) return 'quadril'
  if (y >= m.peito) return topo
  // The inside of a bend has less room. Spread it over the belly so the lower rows never roll up through the chest.
  const baixo = m.H + 0.02, meio = m.cintura + 0.02, q = Math.max(0, (meio - y) / (meio - baixo))
  const peito = lerp(Math.max(0, (y - meio) / (m.peito - meio)), (y - baixo) / (m.peito - baixo), suave(0, 0.08 * m.gr, z))
  return ['quadril', 'cintura', topo, q, 1 - q - peito]
}

// Where the hem of the skirt or tunic falls, how wide it hangs, and whether it is short: cloth that ends by the knee or above it lies on the lap
// of whoever sits, and what passes `dobra` hangs over the knee.
export function panoDe(r, m) {
  const { gr, lq } = m, saia = r.saia, [wX, wZ] = tronco(r, m)(m.cintura + 0.005), joelho = m.H - m.coxa
  const yb = r.idade === 'crianca' && saia ? m.H * 0.5 : saia ? (r.roupaTopo === 'vestido' || r.comprimento > 0.3 ? lerp(0.17, 0.065, r.comprimento) : m.H * 0.45) : r.roupaTopo === 'camisa' ? m.H - 0.015 : r.roupaTopo === 'gibao' ? m.H - 0.05 : m.H - lerp(0.07, 0.16, r.comprimento)
  const roda = saia ? lerp(0.075, 0.15, r.rodado) : lerp(0.01, 0.036, r.rodado)
  return { yb, wX, wZ, hX: Math.max(wX + 0.015, lq + (saia ? 0.052 : 0.062) * gr + roda), hZ: Math.max(wZ + 0.012, 0.07 * gr + roda * 0.85), joelho, curto: yb >= joelho - 0.06, dobra: joelho + 0.085 }
}

export function corpo(F, r, m, nivel) {
  const { gr, lo, lq, alcasDeCarga } = m, t = tronco(r, m), P = doTronco(m), S = [18, 11, 7][nivel]
  const saia = r.saia, longa = saia && (r.roupaTopo === 'vestido' || r.comprimento > 0.3)
  const topo = r.roupaTopo === 'blusa' ? (r.colete ? r.tunica2 : misturar(r.tunica2, 0xf2ead8, 0.6)) : r.roupaTopo === 'camisa' ? misturar(r.tunica, LINHO, 0.45) : r.tunica
  const saiaCor = r.tunica, calca = r.calca, pele = r.pele
  // Trunk, with the folds a belt pulls above itself.
  const alturas = [[m.H - 0.04, m.H + 0.015, m.H + 0.06, m.cintura + 0.015, lerp(m.cintura, m.peito, 0.25), lerp(m.cintura, m.peito, 0.55), m.peito + 0.04, m.ombroY - 0.015, m.ombroY + 0.022, m.pescoco + 0.012], [m.H - 0.04, m.H + 0.04, m.cintura + 0.015, lerp(m.cintura, m.peito, 0.55), m.peito + 0.04, m.ombroY - 0.01, m.pescoco + 0.012], [m.H - 0.04, m.cintura, m.peito + 0.03, m.ombroY, m.pescoco + 0.01]][nivel]
  F.parte('tronco', () => F.anel(alturas.map((y) => { const [rx, rz, z] = t(y), baixo = y < (saia ? m.cintura - 0.005 : m.H + 0.03), dobra = y > m.cintura && y < m.peito; return { p: [0, y, z], rx, rz, peso: (c, s) => P(y, z + s * rz), cor: (c, s, g) => (baixo ? (saia || r.roupaTopo !== 'camisa' ? saiaCor : calca) : sombrear(topo, (dobra && nivel === 0 ? 1 + 0.09 * Math.cos(g * 7 + y * 60) : 1) * (y < m.cintura + 0.03 ? 0.93 : 1) )) } }), S, { pontaA: true, pontaB: true }))
  // Neck
  F.anel([{ p: [0, m.pescoco - 0.025, -0.004], rx: 0.049 * Math.sqrt(gr), rz: 0.049 * Math.sqrt(gr), peso: 'peito', cor: sombrear(pele, 0.85) }, { p: [0, m.cabeca - 0.008, -0.004], rx: 0.04 * gr, rz: 0.041 * gr, peso: ['pescoco', 'peito', 0.75], cor: sombrear(pele, 0.9) }, { p: [0, m.cabeca + 0.05, 0.004], rx: 0.036 * gr, rz: 0.034 * gr, peso: ['cabeca', 'pescoco', 0.7], cor: pele }], [12, 8, 5][nivel])
  // Collar
  if (nivel < 2 && r.gola !== 'nenhuma') {
    const branco = r.gola === 'redonda' ? LINHO : sombrear(topo, 0.72)
    F.parte('gola', () => F.anel([{ p: [0, m.pescoco - 0.022, 0.001], rx: 0.064, rz: 0.062 }, { p: [0, m.pescoco + 0.006, -0.003], rx: 0.05, rz: 0.049 }], [14, 9, 6][nivel], { cor: branco, peso: 'peito' }))
    const frente = (y) => { const [, rz, z] = t(y); return z + rz + 0.003 }
    if (r.gola === 'laco' && nivel === 0) for (let i = 0; i < 3; i++) { const y = m.ombroY - 0.015 - i * 0.022; F.haste([-0.016, y, frente(y) + 0.001], [0.016, y - 0.018, frente(y - 0.018) + 0.001], 0.0028, 0.0028, 0x4a3426, 'peito', 4); F.haste([0.016, y, frente(y) + 0.001], [-0.016, y - 0.018, frente(y - 0.018) + 0.001], 0.0028, 0.0028, 0x4a3426, 'peito', 4) }
  }

  const { yb, hX, hZ, joelho, curto, dobra: naDobra } = panoDe(r, m)
  for (const [s, d] of [['E', -1], ['D', 1]]) {
    // --- arm: shoulder, elbow and wrist in one skin ---
    const sx = d * lo, sy = m.ombroY, ex = d * (lo + 0.018), ey = sy - m.braco, wx = d * (lo + 0.026), wy = ey - m.ante, br = 'braco' + s, an = 'ante' + s, q = Math.sqrt(gr)
    const manga = r.roupaTopo === 'corpete' ? LINHO : topo, punho = sombrear(r.roupaTopo === 'tunica' ? r.tunica2 : manga, 0.9), curto = r.mangas, luva = r.luvas ?? pele
    const a = (x, y, rr, peso, cor, rz = rr) => ({ p: [x, y, 0], rx: rr * 1.08, rz: rz * 1.08, peso, cor })
    const braco = [a(sx - d * 0.062, sy - 0.022, 0.018 * gr, 'peito', manga), a(sx - d * 0.033, sy - 0.018, 0.024 * gr, ['peito', br, 0.65], manga, 0.029 * gr), a(sx - d * 0.008, sy - 0.03, 0.032 * gr, ['peito', br, 0.2], manga), a((sx + ex) / 2, (sy + ey) / 2, 0.037 * gr, br, manga), a(ex, ey + 0.026, 0.035 * q, [br, an, 0.85], manga)]
    if (curto) braco.push(a(ex, ey + 0.012, 0.041 * q, [br, an, 0.6], sombrear(manga, 0.84)), a(ex, ey - 0.006, 0.039 * q, [br, an, 0.4], sombrear(manga, 1.06)), a(ex, ey - 0.008, 0.033 * q, [br, an, 0.4], pele), a(lerp(ex, wx, 0.35), lerp(ey, wy, 0.35), 0.036 * q, an, pele), a(lerp(ex, wx, 0.75), lerp(ey, wy, 0.75), 0.026 * q, an, pele), a(wx, wy, 0.0215 * q, an, pele, 0.025 * q), a(wx, wy - 0.008, 0.019, [an, 'mao' + s, 0.4], luva, 0.024))
    else braco.push(a(ex, ey, 0.035 * q, [br, an, 0.5], manga), a(ex, ey - 0.026, 0.036 * q, [an, br, 0.85], manga), a(lerp(ex, wx, 0.45), lerp(ey, wy, 0.45), 0.035 * q, an, manga), a(wx, wy + 0.028, 0.031 * q, an, manga), a(wx, wy + 0.027, 0.035 * q, an, punho), a(wx, wy + 0.006, 0.034 * q, an, punho), a(wx, wy + 0.005, 0.022 * q, an, pele, 0.026 * q), a(wx, wy - 0.008, 0.019, [an, 'mao' + s, 0.4], luva, 0.024))
    F.parte('braco', () => F.anel(nivel === 2 ? [braco[0], braco[2], braco[4], braco.at(-3), braco.at(-1)] : braco, [11, 7, 5][nivel], { pontaA: true }))
    // --- hand: palm, curled fingers and a thumb around the grip ---
    const gx = wx - d * 0.008, gy = wy - 0.045, mao = 'mao' + s, dedos = 'dedos' + s
    F.anel([{ p: [wx, wy + 0.004, 0], rx: 0.02, rz: 0.025 }, { p: [wx + d * 0.006, wy - 0.022, 0], rx: 0.019, rz: 0.034 }, { p: [wx + d * 0.012, wy - 0.044, 0], rx: 0.0135, rz: 0.032 }], [10, 7, 4][nivel], { cor: luva, peso: mao, pontaB: true })
    const arco = (z, raio, grossa, larga, de, ate, n) => F.anel(Array.from({ length: n }, (_, i) => { const g = lerp(de, ate, i / (n - 1)), cg = Math.cos(g) * d, sg = Math.sin(g); return { p: [gx + cg * raio, gy + sg * raio, z], rx: larga, rz: grossa * (i === n - 1 ? 0.75 : 1), u: [0, 0, 1], v: [cg, sg, 0] } }), [6, 5, 4][nivel], { cor: r.luvas ? luva : pele | FINA, peso: dedos, pontaA: true, pontaB: true })
    if (nivel === 0) for (const [z, c] of [[-0.0225, 0.82], [-0.0075, 1], [0.0075, 1.04], [0.0222, 0.96]]) arco(z, 0.0225, 0.009, 0.0078, 0.25, -0.6 - 3.0 * c, 6)
    else if (nivel === 1) arco(0, 0.022, 0.0094, 0.031, 0.25, -3.4, 4)
    else F.bola([gx, gy - 0.008, 0], 0.03, 0.032, 0.032, luva, mao, 5, 3)
    if (nivel < 2) { F.haste([wx - d * 0.006, wy - 0.008, 0.02], [gx - d * 0.012, gy + 0.008, 0.033], 0.0125, 0.0105, luva, mao, [6, 4, 4][nivel]); F.haste([gx - d * 0.012, gy + 0.008, 0.033], [gx - d * 0.022, gy - 0.014, 0.028], 0.0105, 0.0075, luva, mao, [6, 4, 4][nivel]) }

    // --- leg, inside what covers it ---
    const x = d * lq, kx = x, ky = m.H - m.coxa, ay = m.tornozelo, co = 'coxa' + s, ca = 'canela' + s, pe = 'pe' + s, qq = Math.pow(gr, 0.6)
    const perna = [a(x, m.H + 0.012, 0.052 * gr, ['quadril', co, 0.5], calca), a(x, m.H - 0.045, 0.058 * gr, co, calca), a(x, m.H - m.coxa * 0.55, 0.048 * qq, co, calca), a(kx, ky + 0.022, 0.039 * qq, [co, ca, 0.8], calca), a(kx, ky, 0.038 * qq, [co, ca, 0.5], calca), a(kx, ky - 0.025, 0.038 * qq, [ca, co, 0.8], calca), a(x, ky - m.canela * 0.35, 0.042 * qq, ca, calca), a(x, ay + 0.03, 0.028 * qq, ca, calca), a(x, ay - 0.012, 0.027, [ca, pe, 0.45], calca)]
    // Under the cloth the thigh is slimmer, so it never shows through at the hip.
    for (const k of perna) { const q = k.p[1] > yb + 0.03 ? 0.66 : curto && k.p[1] > yb - 0.02 ? 0.82 : 1; k.rx *= q; k.rz *= q }
    for (const k of perna) k.p[2] = k.p[1] > ky - 0.01 && k.p[1] < ky + 0.01 ? 0.005 : 0
    F.parte('perna', () => F.anel(longa ? perna.slice(4) : nivel === 2 ? [perna[0], perna[2], perna[4], perna[6], perna[8]] : perna, [11, 7, 5][nivel], { pontaA: longa }))
    // Boot: a shaft on the shin and a shoe on the foot.
    const bota = r.couroBota, alto = r.botas === 'altas' ? m.canela * 0.66 : r.botas === 'sapato' ? 0.012 : 0.062
    const cano = [a(x, ay + alto, 0.035 * qq + (alto > 0.1 ? 0.012 : 0), ca, bota), a(x, ay + alto * 0.45, 0.033 * qq + 0.004, ca, bota), a(x, ay + 0.006, 0.035, [ca, pe, 0.6], bota), a(x, ay - 0.03, 0.037, pe, bota)]
    if (r.botas === 'altas') cano.unshift(a(x, ay + alto - 0.004, 0.044 * qq + 0.01, ca, sombrear(bota, 1.18)), a(x, ay + alto + 0.014, 0.041 * qq + 0.008, ca, sombrear(bota, 1.18)))
    F.parte('perna', () => F.anel(nivel === 2 ? [cano[0], cano.at(-1)] : cano, [11, 7, 5][nivel]))
    const sola = (c, sn) => (sn < -0.55 ? sombrear(bota, 0.62) : bota), pz = (z, rx, ry) => ({ p: [x, ry, z], rx: rx * 1.06, rz: ry, u: [1, 0, 0], v: [0, 1, 0], chao: 0.001 })
    if (nivel === 2) F.caixa([x, 0.03, 0.028], 0.072, 0.058, 0.145, bota, pe)
    else F.anel([pz(-0.047, 0.018, 0.022), pz(-0.033, 0.034, 0.036), pz(0, 0.038, 0.047), pz(0.035, 0.039, 0.033), pz(0.075, 0.038, 0.026), pz(0.1, 0.028, 0.019), pz(0.108, 0.012, 0.012)], [12, 8, 5][nivel], { cor: sola, peso: pe, pontaA: true, pontaB: true })
  }

  // --- what hangs from the waist: the skirt of a tunic or of a dress ---
  const yc = m.cintura + 0.005, [wX, wZ, wz] = t(yc)
  const pregas = [r.rodado > 0.5 ? 9 : 7, 6, 0][nivel], fase = r.rodado * 7
  // Cloth never follows one leg: the front goes with whichever leg is forward, the back with whichever is behind, and the
  // sides share both, so no edge is ever pulled two ways.
  // Below the knee the cloth also answers to the knee, so it can fall from there.
  const doPano = (k, y) => (c, s) => { const longo = !curto, w = Math.min(1, Math.max(0, (m.cintura + 0.005 - y) / ((m.cintura + 0.005 - joelho) * 0.42))), f = suave(-1, curto ? 0.6 : 1, s)
    // Short cloth folds twice: into the lap, and over the knee if it gets that far.
    if (curto && y < naDobra + 0.002) { const q = Math.min(1, 0.5 + (naDobra + 0.002 - y) / 0.14); return ['joelho', 'saiaF', 'saiaT', q * f, (1 - q) * f] }
    // The row on the knee goes half with the thigh, so lap and seat turn a rounded corner.
    if (longo && Math.abs(y - (joelho - 0.012)) < 0.008) { const q = 0.4 * Math.min(1, Math.abs(f - 0.5) * 3); return [f < 0.5 ? 'saiaT' : 'saiaF', 'joelho', 'joelhoT', q, (1 - q) * f] }; return longo && y < joelho ? ['joelho', 'joelhoT', f + ((s + 1) / 2 - f) * 0.3] : ['quadril', 'saiaF', 'saiaT', 1 - w, w * f] }
  // Where the cloth is at share `k` from the waist to the hem, `mais` outside it.
  const pano = (k, mais, cor, ate = yb, amp = 1) => { const y = lerp(yc, ate, k), e = Math.pow(k, saia ? 0.75 : 0.9), dobra = (g) => (pregas ? Math.cos(g * pregas + fase) * k * amp : 0); return { p: [0, y, wz * (1 - k)], rx: lerp(wX + 0.006, hX, e) + mais, rz: lerp(wZ + 0.006, hZ, e) + mais, r: (g) => 1 + (saia ? 0.075 : 0.05) * dobra(g), peso: doPano(k * Math.min(1, (yc - ate) / (yc - m.H + 0.09)), y), cor: typeof cor === 'function' ? cor : (c, s, g) => sombrear(cor, 1 + 0.2 * dobra(g)) } }
  const filas = [6, 4, 2][nivel], seg = [pregas * 6 || 44, 14, 8][nivel]
  // A long skirt has rows either side of the knee, where it breaks when its owner sits.
  const vincos = [m.H + 0.035, m.H - 0.02, m.H - 0.07, naDobra].slice(nivel), dobras = !curto ? [joelho + 0.115, joelho + 0.06, joelho + 0.018, joelho - 0.012, joelho - 0.042].map((y) => (yc - y) / (yc - yb)) : []
  const corte = curto ? [0, ...vincos.filter((y) => y > yb + 0.015).map((y) => (yc - y) / (yc - yb)), 1] : [...Array.from({ length: filas + 1 }, (_, i) => i / filas).filter((k) => dobras.every((q) => Math.abs(q - k) > 0.05)), ...dobras].sort((x, y) => x - y)
  const aneis = corte.map((k) => pano(k, 0, saiaCor))
  if (nivel < 2) aneis.push(pano(1, -0.002, sombrear(r.tunica2, 0.92)), { ...pano(1, -0.004, sombrear(r.tunica2, 0.92)), p: [0, yb - 0.02, 0], ...(curto && { peso: doPano(1, yb - 0.02) }) })
  F.parte('saia', () => F.anel(aneis, seg))
  // --- vest ---
  if (r.colete != null) {
    // Ring for ring with the trunk, so it never comes through in teeth.
    const ys = [yc + 0.01, ...alturas.filter((y) => y > yc + 0.025 && y <= m.ombroY + 0.025)]
    F.parte('colete', () => F.anel(ys.map((y) => { const [rx, rz, z] = t(y); return { p: [0, y, z], rx: rx + 0.009, rz: rz + 0.009, peso: (c, s) => P(y, z + s * rz), cor: (c, s, g) => sombrear(r.colete, s > 0.85 ? 0.78 : 1) } }), [20, 12, 8][nivel], { arco: [PI / 2 + 0.2, PI / 2 + PI * 2 - 0.2] }))
    if (nivel === 0) for (let i = 0; i < 3; i++) { const y = lerp(yc, m.ombroY, 0.22 + i * 0.22), [rx, rz, z] = t(y); F.bola([Math.sin(0.24) * rx, y, z + (rz + 0.012) * Math.cos(0.24)], 0.0065, 0.0065, 0.004, 0xc7a75a, P(y, z + rz), 6, 3) }
  }
  // --- apron ---
  // Bands lie on whatever is already worn there: each edge finds its own way out, so none sinks into a vest or an apron.
  const alto = m.ombroY - 0.07, CORPO = ['tronco', 'braco', 'gola', 'colete', 'peitilho', 'avental']
  // Near the neck the layers follow the chest. Only the outer shoulder follows the arm.
  const ombro = (x) => ['peito', x < 0 ? 'bracoE' : 'bracoD', 1 - 0.3 * suave(0.55, 1, Math.abs(x) / (lo + 0.034 * gr))]
  // A bag strap runs across the waist fold. The distant mesh bridges that fold in a single span.
  const faixa = (nome, sob, via, larga, grossa, cor, some = false) => {
    const Q = F.pano(sob), folga = some ? 0.005 : nivel === 2 ? 0.015 : 0.007, pares = via.map((p, i) => {
      const a = via[Math.max(0, i - 1)], b = via[Math.min(via.length - 1, i + 1)], h = Math.max(0, p[1] - alto), l = Math.hypot(p[0], h, p[2]), fora = [p[0] / l, h / l, p[2] / l], d = b.map((q, k) => q - a[k])
      let u = [d[1] * fora[2] - d[2] * fora[1], d[2] * fora[0] - d[0] * fora[2], d[0] * fora[1] - d[1] * fora[0]]; const t = Math.hypot(...u); u = u.map((q) => (q * larga) / t)
      const [e, g] = [-1, 1].map((s) => p.map((q, k) => q + s * u[k]))
      return some && i === via.length - 1 ? { a: e, b: g, fora } : { a: F.sobre(Q, e, folga, alto), b: F.sobre(Q, g, folga, alto), fora }
    })
    // Between two points a straight stretch would cut into a round chest: both ends move out by what is missing in the middle.
    const falta = pares.map(() => 0)
    for (let i = 0; i + 1 < pares.length - some; i++) for (const e of ['a', 'b']) for (const t of [0.3, 0.7]) { const m = pares[i][e].map((q, k) => lerp(q, pares[i + 1][e][k], t)), q = F.sobre(Q, m, folga, alto), h = q.reduce((s, v, k) => s + (v - m[k]) * pares[i].fora[k], 0); for (const j of [i, i + 1]) falta[j] = Math.max(falta[j], h) }
    pares.forEach((q, i) => { if (!some || i < pares.length - 1) for (const e of ['a', 'b']) q[e] = q[e].map((v, k) => v + q.fora[k] * falta[i]) })
    F.parte(nome, () => F.tira(pares, grossa, cor, (a) => P(a[1], a[2])))
  }
  // A band thrown over a shoulder at side `x`, front end and back end at those heights.
  const noOmbro = (nome, sob, x, larga, grossa, frente, tras, n, cor, folga, peso, solta = 0) => {
    const [a, meio, b] = [-larga, 0, larga].map((d) => F.porCima(sob, x + d, folga, alto, frente, tras, n))
    for (const l of [a, meio, b]) {
      l[0][2] += solta; l[1][2] += solta / 3
      // Leave room over the moving front fold and taper the clearance behind the shoulder.
      if (solta && r.xale != null) {
        for (const p of l) p[2] += 0.004 * suave(0.03, 0.09, p[2])
        l[n - 1][2] += folga * 0.65; l[n - 2][2] += folga * 0.3
      }
    }
    F.parte(nome, () => F.tira(a.map((p, i) => {
      const q = a[Math.max(0, i - 1)], s = a[Math.min(n - 1, i + 1)], dy = s[1] - q[1], dz = s[2] - q[2], l = Math.hypot(dy, dz) || 1, fora = [0, -dz / l, dy / l]
      const sobe = Math.max(0, (meio[i][1] - (p[1] + b[i][1]) / 2) * fora[1] + (meio[i][2] - (p[2] + b[i][2]) / 2) * fora[2]), em = (v) => v.map((w, k) => w + fora[k] * sobe)
      return { a: em(p), b: em(b[i]), fora }
    }), grossa, cor, peso))
  }
  // Where the front of the chest is at height y and side x.
  const noPeito = (x, y, fora) => { const [rx, rz, z] = t(y); return [x, y, z + rz * Math.sqrt(Math.max(0.08, 1 - (x / rx) ** 2)) + fora] }
  if (r.avental != null) {
    const am = r.avental, ate = saia ? lerp(yc, yb, 0.82) : m.H - m.coxa + 0.015, sujo = r.marca && { farinha: 0xffffff, barro: 0x8a5a38, cal: 0xe8e6de }[r.marca]
    const cor = (c, s, g) => (sujo && nivel === 0 && Math.sin(g * 23 + c * 41) * Math.sin(g * 11) > 0.55 ? misturar(am, sujo, 0.55) : sombrear(am, Math.abs(c) > 0.5 ? 0.85 : 1 + 0.06 * Math.cos(g * 14)))
    // Ring for ring with the skirt and outside its fullest fold, so the two bend together and the skirt never comes through.
    // Each row sits level with a row of the skirt, takes its bones and hangs outside its fullest fold; past the hem it keeps the hem's.
    const folga = curto ? 0.018 : 0.024, fundo = (yc - ate) / (yc - yb), ks = curto ? [0, ...[...vincos, naDobra - 0.035, ...(nivel ? [] : [yb])].filter((y) => y > ate + 0.015).map((y) => (yc - y) / (yc - yb)).sort((x, y) => x - y).filter((k, i, l) => !i || k - l[i - 1] > 0.05), fundo] : [...corte.filter((k) => k < fundo - 0.04 || (dobras.includes(k) && k < fundo)), ...(fundo > 1.04 ? [1] : []), fundo].filter((k, i, l) => l.indexOf(k) === i).sort((x, y) => x - y)
    const av = ks.map((k) => { const q = pano(Math.min(1, k), folga, cor, yb, 0), fora = (saia ? 0.085 : 0.055) * (pregas ? Math.min(1, k) : 0) + (saia ? 0.12 * Math.max(0, 1 - k * 1.6) : 0); q.p[1] = lerp(yc, yb, k); q.peso = doPano(Math.min(1, k) * Math.min(1, (yc - yb) / (yc - m.H + 0.09)), q.p[1]); if (k && q.p[1] > yc - 0.025) { const h = k / corte[1], d = pano(corte[1], 0, cor, yb, 0); q.rx = Math.max(wX + 0.013, lerp(wX + 0.006, d.rx, h) + 0.006); q.rz = Math.max(wZ + 0.013, lerp(wZ + 0.006, d.rz, h) + 0.006); q.p[2] = lerp(wz, d.p[2], h); q.r = null; return q } q.rx *= 1 + fora; q.rz = q.rz * (1 + fora) + (curto ? 0.002 : 0.008); q.r = null; return q })
    av[0].rx = wX + 0.009; av[0].rz = wZ + 0.009 // tied close at the waist, under the belt
    F.parte('avental', () => F.anel(av, [12, 8, 4][nivel], { arco: [PI / 2 - 0.82, PI / 2 + 0.82] }))
    if (r.aventalPeito) {
      // Its rows are those of the trunk and the vest under it.
      const topoY = m.peito + 0.075, ys = [yc + 0.01, ...alturas.filter((y) => y > yc + 0.025 && y < topoY - 0.02), topoY]
      F.parte('peitilho', () => F.anel(ys.map((y) => { const [rx, rz, z] = t(y); return { p: [0, y, z], rx: rx + 0.018, rz: rz + 0.018, peso: (c, s) => P(y, z + s * rz), cor } }), [8, 5, 3][nivel], { arco: [PI / 2 - 0.7, PI / 2 + 0.7] }))
      // Straps: up the chest and over the shoulder.
      if (nivel < 2) for (const d of [-1, 1]) {
        const y0 = topoY - 0.012, y1 = m.ombroY + 0.024, x0 = t(y0)[0] * 0.5
        faixa('alcas', CORPO, [...[0, 0.34, 0.68, 1].map((k) => noPeito(d * lerp(x0, 0.05, k), lerp(y0, y1, k), 0)), [d * 0.044, m.pescoco - 0.012, -0.02]], 0.0085, 0.004, sombrear(am, 0.86), true) // its end goes in under the collar
      }
    }
    if (nivel === 0) { const q = pano(0.3, 0.02, am, yb, 0); F.caixa([0.038, q.p[1] - 0.015, q.p[2] + q.rz - 0.004], 0.058, 0.045, 0.012, sombrear(am, 0.93), doPano(1, q.p[1])(0, 1)); if (r.ferramentas) for (const [dx, c] of [[0.028, FERRO], [0.046, 0x9a744c]]) F.haste([dx, q.p[1], q.p[2] + q.rz - 0.002], [dx + 0.004, q.p[1] + 0.035, q.p[2] + q.rz], 0.005, 0.005, c, 'saiaF', 4) }
  }
  // --- belt ---
  const cinto = r.aventalPeito && r.avental != null ? 0.026 : r.avental != null ? 0.021 : 0.016 // it goes over an apron
  if (r.roupaTopo !== 'blusa' || r.avental != null || r.colete) F.anel([{ p: [0, yc - 0.02, wz], rx: wX + cinto, rz: wZ + cinto }, { p: [0, yc + 0.018, wz], rx: wX + cinto - 0.002, rz: wZ + cinto - 0.002 }], S, { cor: r.faixa, peso: ['quadril', 'cintura', 0.4] })
  if (nivel === 0) F.caixa([0, yc, wz + wZ + cinto + 0.002], 0.034, 0.03, 0.01, 0xc7a75a, ['quadril', 'cintura', 0.4])

  // --- over the tunic ---
  if (r.bolsa != null) {
    // The strap lies on the chest, from one shoulder to the other hip.
    faixa('alcas', [...CORPO, 'alcas'], Array.from({ length: 11 }, (_, i) => { const k = i / 10, y = lerp(m.ombroY + 0.02, yc + 0.02, k); return noPeito(lerp(-0.6, 0.93, k) * t(y)[0], y, 0) }), 0.0095, 0.004, sombrear(r.bolsa, 0.8))
    const bz = r.manto != null ? 0.042 : -0.035 // in front of the edge of a cloak
    F.bola([wX + 0.052, yc - 0.075, bz], 0.033, 0.05, 0.055, r.bolsa, 'quadril', [9, 7, 5][nivel], 4); F.bola([wX + 0.06, yc - 0.048, bz], 0.034, 0.024, 0.058, sombrear(r.bolsa, 0.8), 'quadril', 8, 3)
  }
  if (r.fuso && nivel < 2) { F.haste([-wX - 0.022, yc - 0.01, 0.045], [-wX - 0.05, yc - 0.12, 0.055], 0.006, 0.004, 0x9a744c, 'quadril', 5); F.bola([-wX - 0.042, yc - 0.085, 0.053], 0.024, 0.02, 0.024, 0xf0ead8, 'quadril', 7, 4) }
  if (r.ferramentas && r.avental == null) for (const dx of [-0.06, 0.05]) { F.haste([dx, yc - 0.02, -wZ - 0.025], [dx, yc - 0.1, -wZ - 0.04], 0.008, 0.008, 0x9a744c, 'quadril', 5); F.caixa([dx, yc - 0.015, -wZ - 0.026], 0.045, 0.02, 0.022, FERRO, 'quadril') }
  // A coil of rope slung across the chest: under a cloak, but over a shawl.
  const corda = () => { for (let k = 0; k < 2; k++) {
    // Over one shoulder and under the other arm, resting on what is there all the way round.
    // The cord needs up to its own radius of extra room where it spans the opening of a vest.
    const Q = F.pano([...CORPO.filter((n) => n !== 'braco'), 'manto', 'xale']), volta = Array.from({ length: 18 }, (_, i) => { const u = (i / 18) * PI * 2, g = u - 0.28 * Math.sin(u * 2) * (Math.cos(u) > 0 ? 1 : 0), c = Math.cos(g), sn = Math.sin(g), y = lerp(yc, m.ombroY, 0.55) + c * (m.ombroY - yc) * 0.46, [rx, rz, z] = t(y); return F.sobre(Q, [c > 0 ? c * rx * 0.66 : c * rx, y + k * 0.013, z + sn * rz], 0.013 + (r.colete != null ? 0.008 * Math.max(0, sn) : 0), alto) })
    // Where a straight stretch would cut into the chest, both its ends move out.
    volta.map((p, i) => { const q = volta[(i + 1) % 18]; let fora = [0, 0, 0], h = 0; for (const u of [0.25, 0.5, 0.75]) { const m = p.map((v, e) => lerp(v, q[e], u)), d = F.sobre(Q, m, 0.011, alto).map((v, e) => v - m[e]), l = Math.hypot(...d); if (l > h && d[0] * m[0] + d[2] * m[2] + d[1] * Math.max(0, m[1] - alto) > 0) { h = l; fora = d } } return fora }).forEach((d, i) => { for (const p of [volta[i], volta[(i + 1) % 18]]) for (let e = 0; e < 3; e++) p[e] += d[e] })
    F.parte('rede', () => F.anel([...volta, volta[0]].map((p, i) => { const a = volta[(i + 17) % 18], b = volta[(i + 1) % 18], d = b.map((q, e) => q - a[e]), l = Math.hypot(p[0], p[2]) || 1, f = [p[0] / l, 0, p[2] / l]; let w = [d[1] * f[2] - d[2] * f[1], d[2] * f[0] - d[0] * f[2], d[0] * f[1] - d[1] * f[0]]; const n = Math.hypot(...w); w = w.map((q) => q / n); return { p, rx: 0.008, rz: 0.008, u: f, v: w, peso: r.xale != null && p[1] > m.peito ? ombro(p[0]) : P(p[1], p[2]) } }), 4, { cor: k ? 0xb8a476 : 0xcbb88a, vira: true }))
  } }
  if (r.rede && nivel < 2 && r.xale == null) corda()
  // Straps of a load on the back: over each shoulder and down the chest to under the arm. Under a shawl only a stub shows.
  if (alcasDeCarga && nivel < 2) for (const d of [-1, 1]) {
    noOmbro('alcas', CORPO, d * 0.064, 0.015, 0.005, r.xale != null ? m.ombroY : m.peito - 0.045, m.peito + 0.035, [10, 7][nivel], sombrear(r.cesto ? 0xb48a4e : 0x7d6043, 0.85), 0.005, (p) => P(p[1], p[2]))
  }
  if (r.manto != null) {
    const cor = r.manto
    F.vestirSobre('manto', ['tronco', 'gola', 'colete', 'alcas', 'rede', 'saia'], 0.006, alto, () => F.anel([[m.pescoco - 0.008, 0.06, 0.056, 'peito'], [m.ombroY + 0.025, lo * 0.93, 0.095, r.xale == null ? 'peito' : (c) => ombro(c * lo * 0.93)], [m.peito, lo * 0.9 + 0.01, 0.135 * gr, r.xale == null ? 'peito' : (c) => ombro(c * lo * 0.9)], [(m.peito + m.cintura) / 2, lo * 0.5 + wX * 0.5 + 0.022, wZ + 0.085, P((m.peito + m.cintura) / 2)], [m.cintura, wX + 0.032, wZ + 0.07, P(m.cintura)], [(m.cintura + m.H - m.coxa * 0.75) / 2, (wX + hX) / 2, (wZ + hZ) / 2 + 0.06, ['cintura', 'quadril', 0.3]], [m.H - m.coxa * 0.75, hX - 0.01, hZ + 0.05, ['saiaT', 'quadril', 0.23]]].map(([y, rx, rz, peso], i) => ({ p: [0, y, 0], rx, rz, peso, r: (g) => 1 + 0.05 * Math.cos(g * 10) * (i / 6), cor: (c, s, g) => sombrear(cor, 1 + 0.18 * Math.cos(g * 10) * (i / 6)) })), [20, 12, 7][nivel], { arco: [PI + 0.02, PI * 2 - 0.02] }))
    if (nivel < 2) F.bola([0, m.pescoco - 0.012, 0.062], 0.014, 0.014, 0.008, 0xc7a75a, 'peito', 6, 3)
  }
  if (r.xale != null) {
    const cor = r.xale
    // The hem arches over the upper arm. The front can gather at the collar without pulling up the back.
    const lado = (c, s) => suave(0.12, 0.61, Math.abs(c)) * suave(-0.87, -0.55, s)
    const barra = (g, c, s) => -0.05 * Math.pow(Math.max(0, Math.abs(s) - 0.35), 1.2) * 1.6 + 0.02 * Math.abs(c) + 0.046 * suave(0.24, 0.63, Math.abs(c)) * suave(-0.84, -0.54, s)
    const gola = (c, s) => s > 0 ? ['peito', c < 0 ? 'dobraE' : 'dobraD', 1 - suave(0.02, 0.46, Math.abs(c)) * suave(0.1, 0.52, s)] : ombro(c * lo * 0.82)
    const manga = (peso) => (c, s) => {
      const braco = peso * lado(c, s), dobra = Math.min(1, Math.abs(c) * 2.8) * suave(0.1, 0.55, s)
      return [s > 0.7 ? 'xaleF' : 'peito', c < 0 ? 'xaleE' : 'xaleD', c < 0 ? 'dobraE' : 'dobraD', (1 - braco) * (1 - dobra), braco]
    }
    // The back flares over the cloak all the way to its hem, even between the widely spaced corners of a distant mesh.
    const costas = (g, c, s) => 1 + (r.manto != null ? 0.31 * Math.max(0, -s) ** 2 : 0)
    F.vestirSobre('xale', ['tronco', 'gola', 'colete', 'peitilho', 'alcas', 'rede', 'manto'], alcasDeCarga ? 0.01 : 0.008, alto, () => F.anel([
      { p: [0, m.pescoco + 0.004, -0.004], rx: 0.052, rz: 0.052, cor: sombrear(cor, 0.82), peso: 'peito' },
      { p: [0, m.ombroY + 0.036, -0.004], rx: lo * 0.82, rz: 0.084 * gr, peso: gola },
      { p: [0, m.ombroY - 0.012, 0], rx: lo + 0.037 * gr, rz: 0.1 * gr, peso: manga(0.58), dy: (g, c, s) => barra(g, c, s) * 0.47, r: costas },
      { p: [0, m.peito + 0.055, 0], rx: lo + 0.05 * gr, rz: 0.112 * gr, peso: manga(1), dy: barra, r: costas, cor: (c, s, g) => sombrear(cor, Math.floor(g * 6) & 1 ? 1.1 : 0.9) },
    ], [48, 18, alcasDeCarga ? 14 : 12][nivel], { cor: (c, s, g) => sombrear(cor, 1 + 0.08 * Math.cos(g * 9)) }))
  }
  if (r.rede && nivel < 2 && r.xale != null) corda()
  if (alcasDeCarga) {
    const costas = F.pano(['tronco', 'colete', 'alcas', 'rede', 'manto', 'xale']), z = Math.min(-t(m.peito)[1] - 0.075, ...[[m.cintura + 0.02, 0.06, 0.045], [(m.cintura + m.peito) / 2 + 0.02, 0.0725, 0.0535], [m.peito + 0.02, 0.085, 0.062], [m.ombroY, 0.095, 0.07]].flatMap(([y, rx, rz]) => [-0.8, -0.4, 0, 0.4, 0.8].map((c) => F.fundo(costas, c * rx, y) - 0.012 - rz * Math.sqrt(1 - c * c)))), vime = r.cesto ? 0xb48a4e : 0x7d6043
    F.parte('cesto', () => F.anel([[m.cintura + 0.02, 0.06, 0.045], [m.peito + 0.02, 0.085, 0.062], [m.ombroY, 0.095, 0.07], [m.ombroY + 0.006, 0.08, 0.056]].map(([y, rx, rz], i) => ({ p: [0, y, z], rx, rz, cor: (c, s, g) => sombrear(vime, (Math.floor(g * 5) + i) & 1 && nivel < 2 ? 0.8 : 1.04) })), [14, 9, 6][nivel], { peso: 'peito', pontaA: true, pontaB: true }))
    if (r.cesto && nivel < 2) for (let i = 0; i < 4; i++) F.bola([(i - 1.5) * 0.038, m.ombroY + 0.012 + (i % 2) * 0.012, z], 0.028, 0.024, 0.028, [0xc75d3f, 0xd9b968, 0x8a9a52, 0xc79a4d][i], 'peito', 6, 3)
  }
  if (r.lencoPescoco != null && r.xale == null) {
    F.anel([{ p: [0, m.pescoco - 0.026, 0], rx: 0.068, rz: 0.066 }, { p: [0, m.pescoco + 0.009, -0.003], rx: 0.053, rz: 0.052 }], [12, 8, 5][nivel], { cor: r.lencoPescoco, peso: 'peito' })
    F.haste([0, m.pescoco - 0.015, 0.062], [0.012, m.ombroY - 0.055, t(m.ombroY - 0.055)[1] + 0.014], 0.02, 0.003, sombrear(r.lencoPescoco, 0.9), 'peito', 5)
  }
  // A raised forearm lifts the front end of the towel with the shawl. Its back still hangs free.
  const daToalha = ([x, y, z]) => {
    if (r.xale == null) return P(y, z)
    const topo = z > 0 && y < m.ombroY ? 'xaleF' : 'peito'
    if (y <= m.peito) return P(y, z, topo)
    const lado = suave(0.25, 0.55, Math.abs(x) / (lo + 0.043 * gr))
    const cai = suave(m.ombroY + 0.075, m.ombroY + 0.015, y) * suave(m.ombroY - 0.07, m.ombroY + 0.03, y) * 0.3
    return [topo, x < 0 ? 'xaleE' : 'xaleD', 1 - lado * cai]
  }
  if (r.toalha) {
    const folga = nivel === 2 ? 0.017 : r.manto != null && r.xale != null ? 0.014 : 0.011
    noOmbro('toalha', [...CORPO, 'alcas', 'manto', 'xale'], -lo * 0.55, 0.028, 0.008, m.peito - 0.035, m.peito + 0.02, [13, r.xale == null ? 8 : 9, 5][nivel], LINHO, folga, daToalha, 0.012)
  }
}
