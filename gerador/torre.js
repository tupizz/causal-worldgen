// The recipe: turns a seed and a few measures into an ordered list of pieces.
// y is up. The camera looks from (+x, +y, +z), so the +z wall is the lit one and +x is in shade.
import { criarSorteio, pedra, tabua, viga, torneado, mover, pousar, cortar, limites, girar } from './base.js'
import { arvore, pinheiro, samambaia, capim } from './plantas.js'

export const TIPOS = ['planta', 'andaime', 'vaso', 'viga', 'talhada', 'bloco', 'entulho']

const ANEL = 0.3 // thickness of an arch ring
export const TOM = { pedra: 1, madeira: 0.42, barro: 0.24 }

export const TORRES = [
  { nome: 'Torre do lago', semente: 11, L: 4.4, D: 4.2, base: 1.1, alta: 8.6, baixa: 4.4, andares: 3, anexo: true, andaime: true, lago: true },
  { nome: 'Torre partida', semente: 27, L: 4.6, D: 4.6, base: 0.8, alta: 7.8, baixa: 1.6, andares: 3, anexo: false, andaime: true, lago: false },
  { nome: 'Atalaia', semente: 42, L: 3.4, D: 3.4, base: 1.7, alta: 10.2, baixa: 7.2, andares: 4, anexo: true, andaime: false, lago: true },
  { nome: 'Torre do capitão', semente: 63, L: 5.4, D: 4.2, base: 0.7, alta: 6.6, baixa: 3.6, andares: 2, anexo: true, andaime: true, lago: false },
  { nome: 'Sentinela', semente: 88, L: 3.8, D: 3.8, base: 1.4, alta: 9.2, baixa: 3.2, andares: 3, anexo: false, andaime: true, lago: true },
  { nome: 'Torre caída', semente: 105, L: 5, D: 5, base: 1, alta: 5.2, baixa: 1.2, andares: 2, anexo: true, andaime: false, lago: false },
]

export function receitaAleatoria(semente) {
  const s = criarSorteio(semente * 7919 + 13)
  const alta = s.entre(5.4, 10)
  return {
    nome: `Torre ${semente}`,
    semente,
    L: s.entre(3.4, 5.4),
    D: s.entre(3.4, 5),
    base: s.entre(0.7, 1.7),
    alta,
    baixa: Math.max(1.2, alta * s.entre(0.2, 0.7)),
    andares: Math.max(2, Math.round(alta / 2.7)),
    anexo: s.chance(0.6),
    andaime: s.chance(0.7),
    lago: s.chance(0.5),
  }
}

const limitar = (v, a, b) => Math.min(b, Math.max(a, v))

function ruido(s, nos) {
  const v = Array.from({ length: nos }, () => s.mais(1))
  return (t) => {
    const p = (((t % 1) + 1) % 1) * nos, i = Math.floor(p), f = p - i
    return v[i] + (v[(i + 1) % nos] - v[i]) * f * f * (3 - 2 * f)
  }
}

// Side frames: `u` runs along the wall and local +z points outwards. `rec` is how far this storey steps in.
const LADOS = [
  { giro: 0, em: (r, u, rec) => [r.cx + u, r.cz + r.D / 2 - rec - r.esp / 2], comp: (r, rec) => r.L - rec * 2 },
  { giro: Math.PI / 2, em: (r, u, rec) => [r.cx + r.L / 2 - rec - r.esp / 2, r.cz - u], comp: (r, rec) => r.D - rec * 2 },
  { giro: Math.PI, em: (r, u, rec) => [r.cx - u, r.cz - r.D / 2 + rec + r.esp / 2], comp: (r, rec) => r.L - rec * 2 },
  { giro: -Math.PI / 2, em: (r, u, rec) => [r.cx - r.L / 2 + rec + r.esp / 2, r.cz + u], comp: (r, rec) => r.D - rec * 2 },
]

const sobra = (a, b) =>
  Math.max(0, Math.min(a[1], b[1]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[2], b[2]))
const area = (a) => (a[1] - a[0]) * (a[3] - a[2])

// Lay a wall course by course: split around openings, drop what the ruin took and what has no support.
// Options for whole buildings: `inteira` fits the courses to the height, `recorte` trims stones to the roof planes,
// `livre` ends both faces flush, `fiada` and `pedras` set the stone sizes, `alinho` how flat the wall is and `gasto` how round its stones.
export function planejarMuralha(s, r) {
  const fiadas = [], alturas = [], juntas = [r.y0]
  while (juntas.at(-1) < r.maximo) {
    alturas.push(s.entre(...(r.fiada ?? [0.24, 0.42])))
    juntas.push(juntas.at(-1) + alturas.at(-1))
  }
  if (r.inteira) {
    const k = (r.maximo - r.y0) / (juntas.at(-1) - r.y0)
    alturas.forEach((h, i) => { alturas[i] = h * k; juntas[i + 1] = juntas[i] + h * k })
  }
  // The crown of an arch ends on a joint, so the next course rests flat on it.
  for (const a of r.aberturas) {
    if (!a.arco) continue
    const coroa = a.y1 + (a.u1 - a.u0) / 2 + ANEL
    a.y1 += juntas.reduce((m, j) => (Math.abs(j - coroa) < Math.abs(m - coroa) ? j : m)) - coroa
  }
  let y = r.y0, abaixo = null
  for (let i = 0; i < alturas.length; i++) {
    const h = alturas[i]
    const meio = y + h / 2
    const rec = r.recuo ? r.recuo(meio) : 0
    const fiada = [], arcos = []
    for (const l of r.lados) {
      const lado = LADOS[l]
      const donoDoCanto = (l % 2 === 0) === (i % 2 === 0)
      const metade = lado.comp(r, rec) / 2 - (donoDoCanto || r.livre ? 0 : r.esp)
      let trechos = [[-metade, metade]]
      const vergas = []
      for (const a of r.aberturas) {
        if (a.lado !== l) continue
        if (a.arco) {
          // The courses step around the ring of the arch; the ring itself is laid once they pass its crown.
          const R = (a.u1 - a.u0) / 2, fora = R + ANEL, dy = Math.max(0, y - a.y1), c = (a.u0 + a.u1) / 2
          if (meio < a.y0 || dy >= fora - 1e-6) continue
          const abre = meio < a.y1 ? R : Math.sqrt(fora * fora - dy * dy) - 0.03
          trechos = trechos.flatMap(([p, q]) => [[p, Math.min(q, c - abre)], [Math.max(p, c + abre), q]].filter(([m, n]) => n - m > 0.16))
          if (meio > a.y1 && !a.fechada) {
            a.fechada = true
            const [ax, az] = lado.em(r, c - fora, rec), [bx, bz] = lado.em(r, c + fora, rec)
            a.inteiro = r.topo(ax, az) > a.y1 + fora && r.topo(bx, bz) > a.y1 + fora
            r.arcos.push({ a, c, R, lado, rec, fiada: i, y })
          }
          if (meio > a.y1 && a.inteiro) {
            const [x, z] = lado.em(r, c, rec)
            arcos.push({ planta: l % 2 === 0 ? [x - abre, x + abre, z - r.esp / 2, z + r.esp / 2] : [x - r.esp / 2, x + r.esp / 2, z - abre, z + abre], arco: true })
          }
          continue
        }
        const dentro = meio > a.y0 && meio < a.y1
        if (!dentro && !(meio >= a.y1 && !a.fechada)) continue
        const folga = dentro ? 0 : 0.28
        if (!dentro) {
          a.fechada = true
          vergas.push([a.u0 - folga, a.u1 + folga])
        }
        trechos = trechos.flatMap(([p, q]) => [[p, Math.min(q, a.u0 - folga)], [Math.max(p, a.u1 + folga), q]].filter(([m, n]) => n - m > 0.16))
      }
      const partes = vergas.map((v) => ({ v, verga: true }))
      for (const [p, q] of trechos) {
        const cortes = [p]
        let u = p + s.entre(0.35, 1.05)
        while (u < q - 0.35) {
          cortes.push(u)
          u += s.entre(...(r.pedras ?? [0.5, 1.15]))
        }
        cortes.push(q)
        for (let k = 0; k < cortes.length - 1; k++) partes.push({ v: [cortes[k], cortes[k + 1]] })
      }
      for (const { v, verga } of partes) {
        const u = (v[0] + v[1]) / 2, comp = v[1] - v[0]
        const [x, z] = lado.em(r, u, rec)
        const mx = l % 2 === 0 ? comp / 2 : r.esp / 2, mz = l % 2 === 0 ? r.esp / 2 : comp / 2
        const planta = [x - mx, x + mx, z - mz, z + mz]
        if (meio > r.topo(x, z)) continue
        if (abaixo) {
          const apoiada = (r) => abaixo.reduce((t, b) => t + sobra(r, b.planta), 0) / area(r)
          if (verga) {
            // A lintel needs a wall under both ends.
            const ponta = 0.24, [x0, x1, z0, z1] = planta
            const pontas = l % 2 === 0 ? [[x0, x0 + ponta, z0, z1], [x1 - ponta, x1, z0, z1]] : [[x0, x1, z0, z0 + ponta], [x0, x1, z1 - ponta, z1]]
            if (pontas.some((p) => apoiada(p) < 0.5)) continue
          } else if (apoiada(planta) < 0.5) continue
        }
        fiada.push({ x, z, y, h, comp, giro: lado.giro, planta, verga, ordem: l * 100 + u, fiada: i })
      }
    }
    if (!fiada.length) break
    fiadas.push(fiada)
    abaixo = [...fiada, ...arcos]
    y += h
  }
  return fiadas
}

export function assentar(s, r, fiadas, por) {
  fiadas.forEach((fiada, i) => {
    const acima = fiadas[i + 1] ?? []
    fiada.sort((a, b) => a.ordem - b.ordem)
    fiada.forEach((b, k) => {
      const coberto = acima.reduce((t, c) => t + sobra(b.planta, c.planta), 0) / area(b.planta)
      const solto = !r.inteira && coberto < 0.35
      const h = b.h * (solto ? s.entre(1, 1.3) : 1) + 0.014
      const fundo = r.esp + s.mais(0.05) * (r.alinho ?? 1) + (b.verga ? 0.1 : 0)
      const faces = pedra(s, b.comp + 0.012, h, fundo, {
        gasto: solto ? 0.13 : r.gasto ?? 0.085,
        lascas: solto ? s.inteiro(2, 4) : s.inteiro(0, 2),
        tamanhoLasca: solto ? 0.55 : 0.34,
        torto: solto ? 0.1 : 0.075,
      })
      const fora = s.mais(0.055) * (r.alinho ?? 1)
      const tipo = b.verga || (solto && s.chance(0.35)) ? 'talhada' : 'bloco'
      let posta = mover(faces, [b.x + Math.sin(b.giro) * fora, b.y + h / 2, b.z + Math.cos(b.giro) * fora], [0, b.giro + s.mais(solto ? 0.08 : 0.022), s.mais(solto ? 0.035 : 0.012)])
      if (r.recorte) {
        for (const [n, d] of r.recorte) posta = cortar(posta, n, d)
        if (posta.length < 4) return
        const { min, max } = limites(posta)
        if (max[1] - min[1] < 0.06 || min[1] > b.y + 0.1) return
      }
      por(tipo, 2 + i + k / fiada.length, [posta], TOM.pedra * s.entre(0.88, 1.06), { apoio: { planta: b.planta, y: b.y, fiada: i, verga: !!b.verga, muralha: r.id } })
    })
  })
  for (const { a, c, R, lado, rec, fiada, y } of r.arcos) {
    const n = 7, grosso = ANEL
    // Impost: fills from the last course of the jamb up to where the ring starts.
    if (a.y1 - y > 0.02) for (const sinal of [-1, 1]) {
      const [x, z] = lado.em(r, c + sinal * (R + grosso / 2), rec)
      if (r.topo(x, z) < a.y1 + 0.2) continue
      const h = a.y1 - y + 0.03
      por('talhada', 1.999 + fiada, [mover(pedra(s, grosso + 0.05, h, r.esp + 0.12, { gasto: 0.08, lascas: 0, torto: 0.02 }), [x, y + h / 2 - 0.01, z], [0, lado.giro, 0])], 1)
    }
    for (let i = 0; i < n; i++) {
      const t = ((i + 0.5) / n) * Math.PI
      // A broken arch keeps only the stones that still lean on the wall.
      if (!a.inteiro && Math.sin(t) > 0.5) continue
      const m = R + grosso / 2
      const [x, z] = lado.em(r, c - Math.cos(t) * m, rec)
      if (r.topo(x, z) < a.y1 + 0.2) continue
      const cunha = pedra(s, (Math.PI * (R + grosso)) / n + 0.02, grosso + s.mais(0.02), r.esp + 0.1, { gasto: 0.08, lascas: 1, tamanhoLasca: 0.25, torto: 0.03 })
        .map((f) => f.map((p) => [p[0] * (1 + (p[1] / m) * 0.9), p[1], p[2]]))
      por('talhada', 2 + fiada + Math.sin(t) * 0.5, [mover(cunha, [x, a.y1 + Math.sin(t) * m, z], [0, lado.giro, Math.PI / 2 - t])], s.entre(0.95, 1.05))
    }
  }
}

export function gerarTorre(receita) {
  const s = criarSorteio(receita.semente)
  const { L, D, base: B } = receita
  const pecas = []
  const por = (tipo, ordem, solidos, tom, extra = {}) => pecas.push({ tipo, ordem, solidos, tom, ...extra })
  const porPlanta = (ordem, planta, tom = 0.8) => pecas.push({ tipo: 'planta', ordem, planta, tom })
  const esp = 0.52
  const H = B + receita.alta

  // Pond outline, in front of the corner the camera sees.
  let lago = null
  if (receita.lago) {
    const borda = ruido(s, 9), fino = ruido(s, 29)
    const c = [L / 2 + 0.7, D / 2 + 2.1], rx = L * 0.35 + 1.75, rz = 2.5
    lago = { c, raio: (a) => 1 + borda(a / (Math.PI * 2)) * 0.17 + fino(a / (Math.PI * 2)) * 0.035, rx, rz }
    lago.dentro = (x, z, folga = 0) => {
      const dx = (x - c[0]) / (rx + folga), dz = (z - c[1]) / (rz + folga)
      return Math.hypot(dx, dz) < lago.raio(Math.atan2(dz, dx))
    }
  }
  const naAgua = (x, z, folga = 0) => !!lago && lago.dentro(x, z, folga)

  const porta = { u: -L * 0.2, larg: 1.05 }
  const degraus = Math.max(3, Math.round(B / 0.2))
  const passo = 0.34
  const fimEscada = D / 2 + 0.25 + degraus * passo
  const naEscada = (x, z, folga = 0.35) => Math.abs(x - porta.u) < porta.larg / 2 + 0.25 + folga && z > D / 2 && z < fimEscada + folga + 0.5

  // Rock the tower stands on: long slabs under it, boulders around.
  const PL = L + 0.9, PD = D + 0.9
  let x = -PL / 2
  while (x < PL / 2 - 0.1) {
    let w = Math.min(s.entre(1, 1.9), PL / 2 - x)
    if (PL / 2 - x - w < 0.6) w = PL / 2 - x
    const h = B + s.entre(-0.02, 0.02)
    por('talhada', 0.1 + (x + PL / 2) / PL * 0.5, [mover(pedra(s, w + 0.05, h, PD + s.mais(0.25), { gasto: 0.07, lascas: 3, tamanhoLasca: 0.32, torto: 0.05 }), [x + w / 2, h / 2, s.mais(0.1)])], s.entre(0.95, 1.03))
    x += w
  }
  const perimetro = 2 * (PL + PD)
  for (let t = 0; t < perimetro; t += s.entre(0.65, 1.05)) {
    const a = t < PL ? [t - PL / 2, PD / 2, 0, 1] : t < PL + PD ? [PL / 2, PL + PD / 2 - t, 1, 0] : t < 2 * PL + PD ? [PL * 1.5 + PD - t, -PD / 2, 0, -1] : [-PL / 2, t - 2 * PL - PD * 1.5, -1, 0]
    for (let anel = 0; anel < 2; anel++) {
      if (anel === 1 && s.chance(0.5)) continue
      const fora = anel * s.entre(0.65, 0.95) + s.entre(0, 0.25)
      const px = a[0] + a[2] * fora + s.mais(0.15), pz = a[1] + a[3] * fora + s.mais(0.15)
      if (naEscada(px, pz, 0.3)) continue
      const h = B * (anel ? s.entre(0.3, 0.55) : s.entre(0.55, 0.95)) + 0.12
      const faces = pedra(s, s.entre(0.75, 1.25) * (0.75 + h * 0.4), h * 1.15, s.entre(0.7, 1.2) * (0.75 + h * 0.4), { gasto: 0.09, lascas: 4, tamanhoLasca: 0.5, torto: 0.16 })
      por('talhada', 0.6 + anel * 0.5 + s.entre(0, 0.6), [pousar(mover(faces, [px, 0, pz], [s.mais(0.09), s.entre(0, 3.14), s.mais(0.09)]), -0.06)], s.entre(0.94, 1.04))
    }
  }

  // Steps up to the door.
  for (let i = 0; i < degraus; i++) {
    const topo = (B * (i + 1)) / (degraus + 0.001)
    const z = fimEscada - i * passo - passo / 2
    por('talhada', 1.2 + i * 0.05, [mover(pedra(s, porta.larg + 0.45 + s.mais(0.06), topo, passo + 0.06, { gasto: 0.05, lascas: 1, tamanhoLasca: 0.14, torto: 0.02 }), [porta.u, topo / 2, z])], s.entre(0.97, 1.04))
  }
  por('talhada', 1.55, [mover(pedra(s, porta.larg + 0.55, B, 0.6, { gasto: 0.05, lascas: 1, tamanhoLasca: 0.12, torto: 0.02 }), [porta.u, B / 2, D / 2 + 0.05])], 1)

  // Stone floor inside.
  const IL = L - esp * 2, ID = D - esp * 2
  for (let i = 0, z = -ID / 2; z < ID / 2 - 0.05; i++) {
    const f = Math.min(s.entre(0.6, 0.85), ID / 2 - z)
    for (let u = -IL / 2 - (i % 2) * 0.4; u < IL / 2 - 0.05;) {
      const w = s.entre(0.8, 1.2), p = Math.max(u, -IL / 2), q = Math.min(u + w, IL / 2)
      if (q - p > 0.15) por('talhada', 1.6 + i * 0.05, [mover(pedra(s, q - p, 0.14, f, { gasto: 0.12, lascas: 1, tamanhoLasca: 0.3, torto: 0.01 }), [(p + q) / 2, B + 0.045, z + f / 2])], s.entre(0.92, 1.04))
      u += w
    }
    z += f
  }

  // Tower walls. The back corner stays tall and the one facing the camera falls, so the inside shows.
  const onda = ruido(s, 11), dente = ruido(s, 31)
  const topo = (px, pz) => {
    const k = limitar((px / (L / 2) + pz / (D / 2) + 2) / 4, 0, 1)
    const volta = Math.atan2(pz, px) / (Math.PI * 2)
    const canto = Math.abs(px) > L / 2 - 0.75 && Math.abs(pz) > D / 2 - 0.75 ? 0.35 : 0
    return B + receita.baixa + (receita.alta - receita.baixa) * (1 - k) ** 1.35 + onda(volta) * 0.8 + dente(volta) * 0.4 + canto
  }
  const andar = (receita.alta - 0.4) / receita.andares
  const aberturas = [{ lado: 0, u0: porta.u - porta.larg / 2, u1: porta.u + porta.larg / 2, y0: B, y1: B + 1.5, arco: true }]
  const niveis = []
  for (let k = 1; k < receita.andares; k++) {
    const y = B + 0.35 + k * andar
    niveis.push(y)
    for (const lado of [0, 1, 2, 3]) {
      const larg = s.entre(0.5, 0.85), u = s.mais(0.55) + (lado === 0 ? L * 0.08 : 0)
      const arco = lado === 0 && k === 1
      const l2 = arco ? 0.55 : larg / 2
      aberturas.push({ lado, u0: u - l2, u1: u + l2, y0: y + 0.4, y1: y + (arco ? 1.05 : s.entre(1.3, 1.7)), arco })
    }
  }
  if (s.chance(0.8)) aberturas.push({ lado: 1, u0: 0.55, u1: 0.95, y0: B + 1, y1: B + 1.8 })
  const recuo = (y) => niveis.filter((n) => y > n + 0.1).length * 0.11
  const torre = { id: 'torre', cx: 0, cz: 0, L, D, esp, y0: B, maximo: H + 2, lados: [0, 1, 2, 3], aberturas, topo, recuo, arcos: [] }
  const fiadas = planejarMuralha(s, torre)
  assentar(s, torre, fiadas, por)
  const fim = 2 + fiadas.length
  const ordemDaAltura = (y) => {
    const i = fiadas.findIndex((f) => f[0].y + f[0].h > y + 0.1)
    return 3 + (i < 0 ? fiadas.length : i)
  }
  // Is there really a stone here to rest on, after the ruin and the support rule took theirs?
  const temParede = (px, pz, y) => fiadas.some((f) => f[0].y < y && f[0].y + f[0].h > y - 0.07 && f.some((b) => px > b.planta[0] && px < b.planta[1] && pz > b.planta[2] && pz < b.planta[3]))

  // Timber floors: joists only where both ends still find a wall, boards only over two joists.
  for (const y of niveis) {
    const barrotes = []
    for (let px = -IL / 2 + 0.25; px <= IL / 2 - 0.1; px += 0.62) {
      const zA = -D / 2 + recuo(y) + esp * 0.5, zB = -zA
      const atras = temParede(px, zA, y), frente = temParede(px, zB, y)
      if (!atras) continue
      if (!frente && s.chance(0.2)) continue
      const caiu = !frente && s.chance(0.3)
      const corte = frente ? zB : -ID / 2 + ID * s.entre(0.3, 0.7)
      const ponta = caiu ? [px + s.mais(0.5), Math.max(B + 0.15, y - andar + 0.15), s.entre(-0.1, 0.8)] : [px + s.mais(0.03), y - (frente ? 0 : s.entre(0, 0.08)), corte]
      if (!caiu) barrotes.push({ x: px, ate: corte })
      por('viga', ordemDaAltura(y) + 0.3 + px * 0.02, [viga(s, [px, y, zA], ponta, 0.16, 0.14)], TOM.madeira * s.entre(0.85, 1.1))
    }
    for (let pz = -ID / 2 + 0.13; pz < ID / 2; pz += 0.27) {
      const firmes = barrotes.filter((b) => b.ate > pz + 0.1).map((b) => b.x)
      for (let i = 0; i < firmes.length - 1;) {
        let j = i + 1
        for (const alvo = i + s.inteiro(2, 4); j < firmes.length - 1 && j < alvo && firmes[j + 1] - firmes[j] < 0.7; j++);
        const perdida = pz > 0 ? 0.5 : 0.3
        if (firmes[j] - firmes[i] < 2.6 && !s.chance(perdida)) {
          por('viga', ordemDaAltura(y) + 0.9 + pz * 0.02, [mover(tabua(s, firmes[j] - firmes[i] + s.entre(0.1, 0.3), 0.05, 0.24), [(firmes[i] + firmes[j]) / 2, y + 0.11, pz], [0, s.mais(0.025), s.mais(0.008)])], TOM.madeira * s.entre(0.85, 1.2))
        }
        i = j
      }
    }
  }

  // Low side room: three walls against the tower's shaded side.
  let anexo = null
  if (receita.anexo) {
    const l = s.entre(2.7, 3.4), d = D * 0.62, y0 = 0.32
    anexo = { id: 'anexo', cx: L / 2 + l / 2 - 0.02, cz: -D / 2 + d / 2 - 0.15, L: l, D: d, esp: 0.46, y0, maximo: 5, lados: [0, 1, 2], arcos: [] }
    const o = ruido(s, 9)
    const altura = s.entre(2.2, 3)
    anexo.topo = (px, pz) => {
      const longe = (px - (anexo.cx - l / 2)) / l
      const perto = (pz - (anexo.cz - d / 2)) / d
      return y0 + altura * (1 - longe * 0.45) * (1 - perto * 0.62) + o(Math.atan2(pz - anexo.cz, px - anexo.cx) / 6.283) * 0.45
    }
    anexo.aberturas = [{ lado: 0, u0: -0.1, u1: 0.8, y0, y1: y0 + 1.8 }, { lado: 2, u0: -0.4, u1: 0.25, y0: y0 + 1, y1: y0 + 1.7 }]
    for (let pz = anexo.cz - d / 2; pz < anexo.cz + d / 2 - 0.05;) {
      const f = Math.min(s.entre(0.7, 1), anexo.cz + d / 2 - pz)
      for (let px = L / 2; px < L / 2 + l - 0.05;) {
        const w = Math.min(s.entre(0.9, 1.5), L / 2 + l - px)
        por('talhada', 1.5 + (px - L / 2) * 0.1, [mover(pedra(s, w, y0 + 0.02, f, { gasto: 0.1, lascas: 2, tamanhoLasca: 0.3, torto: 0.03 }), [px + w / 2 + s.mais(0.03), y0 / 2, pz + f / 2])], s.entre(0.94, 1.04))
        px += w
      }
      pz += f
    }
    assentar(s, anexo, planejarMuralha(s, anexo), por)
  }

  // Scaffold on the shaded wall.
  if (receita.andaime) {
    const x0 = L / 2 + 0.12, x1 = L / 2 + 1.35
    const z1 = D / 2 - 0.05, z0 = anexo ? anexo.cz + anexo.D / 2 + 0.3 : -D / 2 + 0.9
    const alturas = [B + 1.5, B + 3.3].filter((y, i) => i === 0 || y < H - 2)
    let chao = 0
    alturas.forEach((y, n) => {
      const partes = []
      const zs = z1 - z0 > 1.8 ? [z0, (z0 + z1) / 2, z1] : [z0, z1]
      const alto = n === alturas.length - 1 ? 0.75 : 0
      for (const z of zs) {
        for (const px of [x0, x1]) partes.push(viga(s, [px, chao, z], [px, y + (px === x1 ? alto : 0), z], 0.11))
        partes.push(viga(s, [x0 - 0.1, y - 0.08, z], [x1 + 0.12, y - 0.08, z], 0.1))
      }
      partes.push(viga(s, [x1, chao + 0.2, zs[0]], [x1, y - 0.15, zs[1]], 0.06))
      if (alto) partes.push(viga(s, [x1, y + alto - 0.08, z0 - 0.1], [x1, y + alto - 0.08, z1 + 0.1], 0.07))
      for (let px = x0 + 0.05; px < x1; px += 0.23) {
        if (s.chance(0.1)) continue
        partes.push(mover(tabua(s, z1 - z0 + s.entre(0.15, 0.4), 0.05, 0.2), [px, y, (z0 + z1) / 2 + s.mais(0.06)], [0, Math.PI / 2 + s.mais(0.02), 0]))
      }
      por('andaime', fim + 0.5 + n * 0.6, partes, TOM.madeira * s.entre(0.9, 1.05))
      const pe = [x1 + 0.55, chao, z1 - 0.35 - n * 0.7], cabeca = [x1 + 0.02, y + 0.35, z1 - 0.35 - n * 0.7]
      if (n) { pe[0] = x0 + 0.95; cabeca[0] = x0 + 0.45 }
      const escada = []
      for (const dz of [-0.17, 0.17]) escada.push(viga(s, [pe[0], pe[1], pe[2] + dz], [cabeca[0], cabeca[1], cabeca[2] + dz], 0.05))
      const n2 = Math.round((y - chao) / 0.27)
      for (let i = 1; i <= n2; i++) {
        const t = i / (n2 + 1), px = pe[0] + (cabeca[0] - pe[0]) * t, py = pe[1] + (cabeca[1] - pe[1]) * t
        escada.push(viga(s, [px, py, pe[2] - 0.18], [px, py, pe[2] + 0.18], 0.035))
      }
      por('andaime', fim + 0.8 + n * 0.6, escada, TOM.madeira * 1.05)
      if (s.chance(0.7)) por('vaso', fim + 2.2, [torneado(s.chance(0.5) ? BARRIL : VASO(s)).map((f) => f.map((p) => [p[0] * 0.8 + (x0 + x1) / 2 + 0.1, p[1] * 0.8 + y + 0.03, p[2] * 0.8 + z0 + 0.35]))], TOM.barro, { liso: true })
      chao = y
    })
  }

  // Table with jars by the steps.
  const mesa = [porta.u - 2.15, D / 2 + 1.75]
  if (!naAgua(...mesa, 0.6)) {
    const g = s.mais(0.35)
    const partes = []
    for (let i = 0; i < 4; i++) partes.push(tabua(s, 1.5 + s.mais(0.06), 0.06, 0.19).map((f) => f.map((p) => [p[0], p[1] + 0.62, p[2] - 0.3 + i * 0.2])))
    for (const px of [-0.55, 0.55]) for (const pz of [-0.24, 0.24]) partes.push(viga(s, [px, 0, pz], [px, 0.6, pz], 0.08))
    for (const px of [-0.55, 0.55]) partes.push(viga(s, [px, 0.2, -0.24], [px, 0.2, 0.24], 0.06))
    por('andaime', fim + 1.8, partes.map((f) => mover(f, [mesa[0], 0, mesa[1]], [0, g, 0])), TOM.madeira)
    por('vaso', fim + 2.4, [torneado(VASO(s)).map((f) => f.map((p) => { const q = girar([p[0] * 0.6 + 0.35, 0, p[2] * 0.6], [0, g, 0]); return [q[0] + mesa[0], p[1] * 0.6 + 0.65, q[2] + mesa[1]] }))], TOM.barro, { liso: true })
  }
  const cantos = [[porta.u + 1.25, fimEscada - 0.25], [porta.u + 1.6, fimEscada - 0.65], [porta.u - 1.15, fimEscada - 0.1]]
  if (anexo) cantos.push([anexo.cx + 0.6, anexo.cz + 0.1, anexo.y0], [anexo.cx + 0.95, anexo.cz - 0.35, anexo.y0])
  for (const [px, pz, py = 0] of cantos) {
    if (naAgua(px, pz, 0.25) || s.chance(0.15)) continue
    const k = s.entre(0.75, 1.1)
    por('vaso', fim + 2.5 + s.r(), [torneado(s.chance(0.4) ? BARRIL : VASO(s)).map((f) => f.map((p) => [p[0] * k + px, p[1] * k + py, p[2] * k + pz]))], TOM.barro, { liso: true })
  }

  // Fallen blocks and rubble, denser near the walls and on the side that collapsed.
  const solto = (px, pz, folga = 0.1) => !naEscada(px, pz) && !naAgua(px, pz, folga) && !(Math.abs(px) < PL / 2 + 0.5 && Math.abs(pz) < PD / 2 + 0.5) && !(anexo && Math.abs(px - anexo.cx) < anexo.L / 2 + 0.3 && Math.abs(pz - anexo.cz) < anexo.D / 2 + 0.3)
  const espalhar = (n, longe, fazer) => {
    for (let i = 0, tentativas = 0; i < n && tentativas < n * 12; tentativas++) {
      const a = s.entre(-0.9, 2.5), d = 1 + s.r() ** 1.8 * longe
      const px = Math.cos(a) * (PL / 2 + 0.55) * Math.SQRT2 * 0.86 + Math.cos(a) * (d - 1), pz = Math.sin(a) * (PD / 2 + 0.55) * Math.SQRT2 * 0.86 + Math.sin(a) * (d - 1)
      if (!solto(px, pz)) continue
      fazer(px, pz)
      i++
    }
  }
  const queda = Math.round(8 + (receita.alta - receita.baixa) * 3)
  espalhar(queda, 2.4, (px, pz) => {
    const faces = pedra(s, s.entre(0.4, 0.85), s.entre(0.24, 0.38), s.entre(0.35, 0.52), { gasto: 0.12, lascas: 3, tamanhoLasca: 0.45, torto: 0.1 })
    por('bloco', s.entre(4, fim), [pousar(mover(faces, [px, 0, pz], [s.mais(0.3), s.entre(0, 6.28), s.mais(0.3)]), -0.03)], s.entre(0.94, 1.04))
  })
  espalhar(s.inteiro(9, 22), 3, (px, pz) => {
    const pedras = []
    for (let i = 0; i < s.inteiro(4, 9); i++) {
      const t = s.entre(0.05, 0.17)
      pedras.push(pousar(mover(pedra(s, t * s.entre(1, 1.6), t, t * s.entre(0.8, 1.3), { gasto: 0.15, lascas: 2, tamanhoLasca: 0.5, torto: 0.15 }), [px + s.mais(0.38), 0, pz + s.mais(0.38)], [s.mais(0.4), s.entre(0, 6.28), s.mais(0.4)]), -0.01))
    }
    por('entulho', s.entre(3, fim), pedras, s.entre(0.9, 1.02))
  })

  // Plants: taller ones behind, low ones in front so nothing hides the tower.
  const lugares = receita.semPlantas ? [] : [
    [-L / 2 - 2.6, -1.2, 3.6], [-L / 2 - 3.3, 1.4, 2.5], [-L / 2 - 1.6, -D / 2 - 1.6, 4.6, true], [-0.4, -D / 2 - 2.5, 3.8],
    [L / 2 + 2.2, -D / 2 - 2, 3.4], [L / 2 + 4.7, -D / 2 - 0.3, 4.2, true], [L / 2 + 5.1, 0.6, 2.7], [L / 2 + 3.6, 2.1, 1.7],
    [-L / 2 - 2.3, D / 2 + 1.7, 1.8], [porta.u - 1.2, fimEscada + 1.5, 1.3],
  ]
  for (const [bx, bz, alt, pinho] of lugares) {
    const px = bx + s.mais(0.35), pz = bz + s.mais(0.35)
    if (naAgua(px, pz, 0.35) || s.chance(0.08)) continue
    const h = alt * s.entre(0.88, 1.12)
    porPlanta(s.entre(0, 2.2), pinho ? pinheiro(s, px, pz, h * 1.15) : arvore(s, px, pz, h, { copa: s.entre(0.75, 1.15) }))
    for (let i = 0; i < s.inteiro(0, 2); i++) {
      const fx = px + s.mais(0.8), fz = pz + s.mais(0.8)
      if (solto(fx, fz)) porPlanta(s.entre(0.5, 2.6), samambaia(s, fx, fz, s.entre(0.35, 0.6)), 0.7)
    }
  }
  for (let i = 0, t = 0; i < 6 && t < (receita.semPlantas ? 0 : 60); t++) {
    const a = s.entre(-0.7, 2.6), d = s.entre(0.6, 1.6)
    const px = Math.cos(a) * (PL * 0.62 + d), pz = Math.sin(a) * (PD * 0.62 + d)
    if (!solto(px, pz, 0.15)) continue
    porPlanta(s.entre(1, 3), samambaia(s, px, pz, s.entre(0.35, 0.65)), 0.7)
    i++
  }
  if (lago) {
    for (let i = 0; i < 26; i++) {
      const a = s.entre(0, 6.28), r = lago.raio(a) + s.entre(-0.01, 0.05)
      const px = lago.c[0] + Math.cos(a) * lago.rx * r, pz = lago.c[1] + Math.sin(a) * lago.rz * r
      if (Math.abs(px) < PL / 2 + 0.4 && pz < PD / 2 + 0.4) continue
      if (i % 4 === 0) por('talhada', s.entre(1, 2), [pousar(mover(pedra(s, s.entre(0.35, 0.8), s.entre(0.2, 0.42), s.entre(0.35, 0.65), { gasto: 0.12, lascas: 4, tamanhoLasca: 0.5, torto: 0.15 }), [px, 0, pz], [s.mais(0.15), s.entre(0, 6.28), s.mais(0.15)]), -0.05)], 1)
      else porPlanta(s.entre(1, 3), capim(s, px, pz), 0.4)
    }
  }

  pecas.sort((a, b) => a.ordem - b.ordem)
  const total = Object.fromEntries(TIPOS.map((t) => [t, pecas.filter((p) => p.tipo === t).length]))
  return { receita, pecas, total, lago: lago && { centro: lago.c, contorno: Array.from({ length: 96 }, (_, i) => { const a = (i / 96) * Math.PI * 2, r = lago.raio(a > Math.PI ? a - Math.PI * 2 : a); return [lago.c[0] + Math.cos(a) * lago.rx * r, lago.c[1] + Math.sin(a) * lago.rz * r] }) } }
}

export const BARRIL = [[0, 0], [0.19, 0], [0.24, 0.12], [0.255, 0.13], [0.262, 0.17], [0.27, 0.29], [0.262, 0.41], [0.255, 0.45], [0.24, 0.46], [0.19, 0.58], [0.17, 0.58], [0.17, 0.54], [0, 0.54]]
export const VASO = (s) => {
  const g = s.entre(0.85, 1.15), h = s.entre(0.9, 1.35)
  return [[0, 0], [0.1, 0], [0.17 * g, 0.12 * h], [0.2 * g, 0.24 * h], [0.17 * g, 0.36 * h], [0.09, 0.45 * h], [0.085, 0.49 * h], [0.13, 0.55 * h], [0.11, 0.55 * h], [0.07, 0.48 * h], [0.05, 0.3 * h]]
}

// One sample of each kind for the parts list.
export function amostras() {
  const s = criarSorteio(5)
  const mesa = []
  for (let i = 0; i < 4; i++) mesa.push(tabua(s, 1.5, 0.07, 0.19).map((f) => f.map((p) => [p[0], p[1] + 0.62, p[2] - 0.3 + i * 0.2])))
  for (const px of [-0.55, 0.55]) for (const pz of [-0.24, 0.24]) mesa.push(viga(s, [px, 0, pz], [px, 0.6, pz], 0.09))
  const entulho = [[-0.35, 0.1], [0.05, 0.3], [0.3, -0.15], [0, -0.35], [0.45, 0.3]].map(([x, z]) => pousar(mover(pedra(s, 0.2, 0.15, 0.17, { gasto: 0.15, lascas: 2, tamanhoLasca: 0.5 }), [x, 0, z], [0.1, x * 9, 0])))
  return {
    planta: { planta: arvore(criarSorteio(8), 0, 0, 2.4, { copa: 0.4 }), tom: 0.6 },
    andaime: { solidos: mesa, tom: TOM.madeira },
    vaso: { solidos: [torneado(VASO(s), 24)], tom: TOM.barro, liso: true },
    viga: { solidos: [pousar(tabua(s, 0.26, 0.12, 1.3))], tom: TOM.madeira },
    talhada: { solidos: [pousar(pedra(s, 1, 0.5, 0.5, { gasto: 0.12, lascas: 3, tamanhoLasca: 0.55 }))], tom: 1 },
    bloco: { solidos: [pousar(pedra(s, 0.85, 0.42, 0.5, { gasto: 0.06, lascas: 0, torto: 0.02 }))], tom: 1 },
    entulho: { solidos: entulho, tom: 1 },
  }
}

export { limites }
