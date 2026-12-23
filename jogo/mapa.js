// Where people can walk: river, bridge and building lots, plus path finding. No Three.js here.
const PASSO = 0.4, RAIO = 0.28
const LIMITE = { x: 20.4, z: 18.6 }
const TAMANHO = { poço: [2.1, 1.8], barraca: [2.8, 2], barco: [3, 1.1] }

export function criarMapa(vila) {
  const { margem } = vila.agua, z0 = margem[0][1], dz = margem[1][1] - z0
  const rio = (z) => {
    const t = Math.min(margem.length - 1.001, Math.max(0, (z - z0) / dz)), i = Math.floor(t), k = t - i
    return [margem[i][0] * (1 - k) + margem[i + 1][0] * k, margem[i][2] * (1 - k) + margem[i + 1][2] * k]
  }
  const naAgua = (x, z, folga = 0) => { const [c, m] = rio(z); return Math.abs(x - c) < m + folga }
  const lotes = [...vila.terrenos, ...vila.avulsas].map((t) => ({ ...t, L: t.L ?? TAMANHO[t.tipo][0], D: t.D ?? TAMANHO[t.tipo][1], giro: t.giro ?? 0 }))
  const ponte = lotes.find((l) => l.id === vila.ponte.id)
  let ponteAberta = false

  const local = (l, x, z) => { const a = x - l.x, b = z - l.z, c = Math.cos(l.giro), k = Math.sin(l.giro); return [a * c - b * k, a * k + b * c] }
  const mundo = (l, u, v) => [l.x + u * Math.cos(l.giro) + v * Math.sin(l.giro), l.z - u * Math.sin(l.giro) + v * Math.cos(l.giro)]
  const distancia = (l, x, z) => {
    const [u, v] = local(l, x, z), a = Math.abs(u) - l.L / 2, b = Math.abs(v) - l.D / 2
    return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0)
  }
  const naPonte = (x, z) => ponteAberta && Math.abs(x - ponte.x) < ponte.L / 2 + 0.3 && Math.abs(z - ponte.z) < 0.95
  const livre = (x, z) => {
    if (Math.abs(x) > LIMITE.x || Math.abs(z) > LIMITE.z) return false
    if (naPonte(x, z)) return true
    return !naAgua(x, z, 0.15) && !lotes.some((l) => distancia(l, x, z) < RAIO)
  }

  // --- grid, with a label per connected area so unreachable goals are refused at once ---
  const NX = Math.ceil((LIMITE.x * 2) / PASSO), NZ = Math.ceil((LIMITE.z * 2) / PASSO)
  const centro = (c) => [((c % NX) + 0.5) * PASSO - LIMITE.x, (Math.floor(c / NX) + 0.5) * PASSO - LIMITE.z]
  const celula = (x, z) => Math.min(NX - 1, Math.max(0, Math.floor((x + LIMITE.x) / PASSO))) + NX * Math.min(NZ - 1, Math.max(0, Math.floor((z + LIMITE.z) / PASSO)))
  const area = new Int16Array(NX * NZ)
  const VIZINHOS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]
  const vizinhos = function* (c) {
    const i = c % NX, k = (c - i) / NX
    for (const [a, b] of VIZINHOS) {
      const x = i + a, z = k + b
      if (x < 0 || z < 0 || x >= NX || z >= NZ || !area[x + z * NX]) continue
      if (a && b && (!area[x + k * NX] || !area[i + z * NX])) continue // no cutting corners
      yield [x + z * NX, a && b ? 1.4142 : 1]
    }
  }
  function refazer() {
    for (let c = 0; c < area.length; c++) area[c] = livre(...centro(c)) ? -1 : 0
    let n = 0
    for (let c = 0; c < area.length; c++) if (area[c] === -1) {
      n++
      const fila = [c]
      area[c] = n
      while (fila.length) for (const [d] of vizinhos(fila.pop())) if (area[d] === -1) { area[d] = n; fila.push(d) }
    }
  }
  refazer()

  // Nearest free cell, optionally inside a given area.
  function perto(x, z, daArea = 0) {
    let melhor = null, d = Infinity
    for (let r = 2; r < 64 && melhor === null; r *= 2) {
      const ci = Math.floor((x + LIMITE.x) / PASSO), ck = Math.floor((z + LIMITE.z) / PASSO)
      for (let k = Math.max(0, ck - r); k <= Math.min(NZ - 1, ck + r); k++) for (let i = Math.max(0, ci - r); i <= Math.min(NX - 1, ci + r); i++) {
        const c = i + k * NX
        if (!area[c] || (daArea && area[c] !== daArea)) continue
        const p = centro(c), e = Math.hypot(p[0] - x, p[1] - z)
        if (e < d) { d = e; melhor = c }
      }
    }
    return melhor
  }
  const areaDe = (x, z) => area[celula(x, z)] || area[perto(x, z)]
  const reta = (a, b) => {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.12)
    for (let i = 1; i <= n; i++) if (!livre(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)) return false
    return true
  }

  // A* over the grid, then straightened. Goals out of reach become the closest reachable point.
  function caminho(de, para) {
    const inicio = area[celula(...de)] ? celula(...de) : perto(...de), casa = area[inicio]
    const alvoLivre = livre(...para) && area[celula(...para)] === casa
    const fim = alvoLivre ? celula(...para) : perto(...para, casa)
    const custo = new Map([[inicio, 0]]), veio = new Map(), monte = [[0, inicio]]
    const [fx, fz] = centro(fim), reto = (c) => { const p = centro(c); return Math.hypot(p[0] - fx, p[1] - fz) / PASSO }
    const subir = (no) => { let i = monte.push(no) - 1; while (i) { const p = (i - 1) >> 1; if (monte[p][0] <= no[0]) break; monte[i] = monte[p]; i = p } monte[i] = no }
    const tirar = () => {
      const topo = monte[0], no = monte.pop()
      if (monte.length) { let i = 0; for (;;) { let f = 2 * i + 1; if (f >= monte.length) break; if (f + 1 < monte.length && monte[f + 1][0] < monte[f][0]) f++; if (monte[f][0] >= no[0]) break; monte[i] = monte[f]; i = f } monte[i] = no }
      return topo
    }
    const fechado = new Set()
    while (monte.length) {
      const [, c] = tirar()
      if (c === fim) break
      if (fechado.has(c)) continue
      fechado.add(c)
      for (const [d, p] of vizinhos(c)) {
        const g = custo.get(c) + p
        if (g < (custo.get(d) ?? Infinity)) { custo.set(d, g); veio.set(d, c); subir([g + reto(d), d]) }
      }
    }
    const pontos = [alvoLivre ? [...para] : centro(fim)]
    for (let c = veio.get(fim); c !== undefined && c !== inicio; c = veio.get(c)) pontos.push(centro(c))
    pontos.push([...de])
    pontos.reverse()
    const curto = []
    for (let i = 0; i < pontos.length - 1;) {
      let j = pontos.length - 1
      while (j > i + 1 && !reta(pontos[i], pontos[j])) j--
      curto.push(pontos[j])
      i = j
    }
    return curto
  }

  // Free spots around a lot from which a builder in `daArea` can work.
  function postos(l, daArea) {
    const r = [], a = l.L / 2 + 0.55, b = l.D / 2 + 0.55
    const testar = (u, v) => { const [x, z] = mundo(l, u, v); if (livre(x, z) && area[celula(x, z)] === daArea) r.push([x, z]) }
    for (let u = -a; u <= a; u += 0.45) for (const v of [-b, b]) testar(u, v)
    for (let v = -b + 0.45; v < b; v += 0.45) for (const u of [-a, a]) testar(u, v)
    // Boxed in on every side: with the whole map open, work from the closest spot instead.
    if (!r.length && ponteAberta) { const p = centro(perto(l.x, l.z, daArea)); if (distancia(l, ...p) < 5) r.push(p) }
    return r
  }

  return {
    lotes, ponte, livre, naAgua, distancia, caminho, postos, areaDe, perto: (x, z, a) => centro(perto(x, z, a)), mundo,
    abrirPonte() { ponteAberta = true; refazer() },
    altura: (x, z) => (ponteAberta && Math.abs(z - ponte.z) < 1.3 && Math.abs(x - ponte.x) < ponte.L / 2 ? vila.ponte.alto(x - ponte.x) : vila.relevo(x, z)),
  }
}
