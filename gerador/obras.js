// Recipes for whole buildings. Each one works in its own space (front at +z) and `abrirObra` places it in the village.
import { pedra, tabua, placa, viga, torneado, mover, pousar, cortar, girar, soma, limites, bloco, chapa, seguir, tora } from './base.js'
import { planejarMuralha, assentar, BARRIL, VASO, TOM } from './torre.js'
import { tingir } from './materiais.js'
import { vasoDeBarro, cesto, bola, alpendre, tabuleta, floreira } from './oficios.js'

const MADEIRA = TOM.madeira, ESCURA = 0.3, REBOCO = 1.28, ARDOSIA = 0.52, PALHA = 0.86
const VIDRO = { mat: 'vidro', cor: 0x4d6472 }
const G_LADO = [0, Math.PI / 2, Math.PI, -Math.PI / 2]

// `paleta` gives the building its own stone, plaster, wood and roof: { pedra, reboco, madeira, telhado: material, corTelhado, tinta, musgo }.
export function abrirObra(s, pecas, { x, z, giro = 0, atraso = 0, id, paleta = {} }) {
  const mundo = (p) => soma(girar(p, [0, giro, 0]), [x, 0, z])
  const cores = { bloco: paleta.pedra, talhada: paleta.pedra, painel: paleta.reboco, viga: paleta.madeira, telha: paleta.corTelhado }
  return {
    s, paleta,
    por(tipo, ordem, solidos, tom, extra = {}) {
      const prontos = solidos.filter((f) => f.length > 3).map((f) => mover(f, [x, 0, z], [0, giro, 0]))
      if (prontos.length) pecas.push({ tipo, ordem: ordem + atraso, solidos: prontos, tom, obra: id, musgo: paleta.musgo ?? 0.4, cor: extra.mat ? undefined : cores[tipo], mat: tipo === 'telha' ? paleta.telhado : undefined, ...extra })
    },
    // A plant that belongs to this building: `p` = { sp, v, x, y, z, giro, k } in the building's own space.
    plantar(ordem, p) {
      const [a, , b] = mundo([p.x, 0, p.z])
      pecas.push({ tipo: 'planta', ordem: ordem + atraso, obra: id, flora: { ...p, x: a, y: p.y ?? 0, z: b, giro: (p.giro ?? 0) + giro, tom: s.mais(1), brilho: s.entre(0.92, 1.08) } })
    },
    eixo: (centro, direcao, vel) => ({ centro: mundo(centro), direcao: girar(direcao, [0, giro, 0]), vel }),
  }
}

// A flat part on one face of an L x D box: w along the wall, h up, e outwards.
function naFace(s, { L, D }, lado, u, y, w, h, e, fora = 0, giroZ = 0, opcoes) {
  // Crooked cuts would eat a sheet this thin away.
  const f = opcoes || e > 0.045 ? placa(s, w, h, e, opcoes) : chapa(s, w, h, e, 0.008)
  const d = (lado % 2 ? L : D) / 2 + fora
  const p = [[u, y, d], [d, y, -u], [-u, y, -d], [-d, y, u]][lado]
  return mover(f, p, [0, G_LADO[lado], giroZ])
}

function aparar(faces, planos) {
  for (const [n, d] of planos) faces = cortar(faces, n, d)
  return faces
}

const duasAguas = (yr, ang) => [[[0, Math.cos(ang), Math.sin(ang)], yr * Math.cos(ang)], [[0, Math.cos(ang), -Math.sin(ang)], yr * Math.cos(ang)]]

function muralha(o, r) {
  const pronta = { cx: 0, cz: 0, esp: 0.34, lados: [0, 1, 2, 3], aberturas: [], arcos: [], topo: () => 99, inteira: true, fiada: [0.27, 0.38], pedras: [0.55, 1.15], alinho: 0.45, ...o.paleta.muro, ...r }
  const fiadas = planejarMuralha(o.s, pronta)
  assentar(o.s, pronta, fiadas, (tipo, ordem, solidos, tom, extra) => {
    // Mortar: a plain box a little inside the faces of the stone, so it only shows in the joints.
    if (extra?.apoio) {
      const [x0, x1, z0, z1] = extra.apoio.planta, { min, max } = limites(solidos[0]), noX = Math.abs(z1 - z0 - pronta.esp) < 1e-6, k = 0.045, y0 = Math.max(extra.apoio.y, min[1]), y1 = Math.min(max[1] - 0.01, extra.apoio.y + 0.6)
      const massa = aparar(mover(bloco(x1 - x0 - (noX ? 0.01 : k * 2), y1 - y0, z1 - z0 - (noX ? k * 2 : 0.01)), [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]), (r.recorte ?? []).map(([n, d]) => [n, d - 0.02]))
      if (massa.length > 3) solidos = [...solidos, tingir(massa, 'argamassa', o.paleta.argamassa)]
    }
    o.por(tipo, ordem + (r.ordem ?? 0), solidos, tom, { ...extra, apoio: undefined, parte: 'parede' })
  })
  return 2 + fiadas.length + (r.ordem ?? 0)
}

// Gable roof with the ridge along x: rafters, battens, overlapping rows from eave to ridge, ridge caps.
// Old roofs give in between the gables: `cede` is how far the middle of the ridge has sunk; the eaves stay straight.
function telhado(o, { L, D, yr, ang, ordem, ov = 0.32, be = 0.38, vaos = Math.max(2, Math.round(L / 0.95)), cede = o.s.entre(0.012, 0.034) * L, tipo = o.paleta.telhado ?? 'ardosia' }) {
  const { s } = o, palha = tipo === 'palha', canal = tipo === 'telha'
  const c = Math.cos(ang), sn = Math.sin(ang), rampa = (D / 2 + be) / c, ye = yr - rampa * sn, ze = D / 2 + be
  const passo = palha ? 0.46 : canal ? 0.36 : 0.32, tomBase = palha ? PALHA : ARDOSIA, n = Math.ceil(rampa / passo)
  const baixa = (x) => cede * Math.max(0, 1 - (x / (L / 2)) ** 2)
  // Point on the slope: f = 0 at the ridge, 1 at the eave, `h` above the rafters.
  const em = (lado, x, f, h = 0) => { const a = Math.atan2(yr - baixa(x) - ye, ze), q = (f * ze) / Math.cos(a); return [x, yr - baixa(x) - q * Math.sin(a) + h * Math.cos(a), lado * (q * Math.cos(a) + h * Math.sin(a))] }
  const angEm = (x) => Math.atan2(yr - baixa(x) - ye, ze), rola = (x, f) => Math.atan2(baixa(x - 0.1) - baixa(x + 0.1), 0.2) * (1 - f)
  const topo = palha ? 0.12 : 0.1
  for (const lado of [1, -1]) {
    const xs = Array.from({ length: vaos + 1 }, (_, i) => -L / 2 + 0.06 + (i / vaos) * (L - 0.12))
    xs.forEach((x, i) => { const de = em(lado, x, 0, -0.03), ate = em(lado, x, 1 - 0.06 / rampa, -0.03); de[2] = 0; o.por('viga', ordem + i * 0.04, [viga(s, de, ate, 0.11 * s.entre(0.9, 1.1), 0.1)], MADEIRA * s.entre(0.9, 1.1), { parte: 'caibro' }) })
    for (let i = 0; i < n; i++) {
      const f = 1 - (i + 0.5) / n, abaixo = f + 0.05 / rampa, pontas = [-L / 2 - ov + 0.03, ...xs.slice(1, -1), L / 2 + ov - 0.03]
      o.por('viga', ordem + 0.5 + i * 0.05, pontas.slice(1).map((x, k) => viga(s, em(lado, pontas[k], abaixo, 0.045), em(lado, x, abaixo, 0.045), 0.05, 0.08, chapa)), MADEIRA * 1.1, { parte: 'ripa' })
      for (let x = -L / 2 - ov - (i % 2 ? s.entre(0.1, 0.4) : 0); x < L / 2 + ov - 0.02;) {
        const a = Math.max(x, -L / 2 - ov), fim = x + s.entre(0.5, 0.95), b = L / 2 + ov - fim < 0.24 ? L / 2 + ov : fim, partes = []
        const larg = palha ? 0.17 : canal ? 0.235 : 0.3, m = Math.max(1, Math.round((b - a) / larg)), w = (b - a) / m
        for (let k = 0; k < m; k++) {
          const u = a + (k + 0.5) * w
          if (palha) {
            // Bundles of straw, fatter where they are tied, loose and uneven at the lower end.
            const f0 = f - 0.9 / n, f1 = Math.min(f + 1.15 / n, 1.09) + s.mais(0.018), h = topo + s.mais(0.022), r = w * s.entre(0.62, 0.76), t = s.mais(0.05)
            partes.push(seguir([em(lado, u, Math.max(0.01, f0), h - 0.03), em(lado, u + t * 0.4, f - 0.1 / n, h + 0.035), em(lado, u + t, f1, h - 0.005 - (i ? 0 : 0.03))], [[-r, -0.02], [-r * 0.6, -0.07], [r * 0.6, -0.07], [r, -0.02], [r * 0.55, 0.075], [-r * 0.55, 0.075]], (q) => 0.72 + 0.34 * Math.sin(Math.PI * (0.25 + q * 0.5))))
          } else if (canal) {
            const g = s.mais(0.006), h = 0.105 + s.mais(0.008), r = w * 0.54, f1 = f + 0.72 / n + s.mais(0.006)
            partes.push(seguir([em(lado, u + g, Math.max(0.005, f - 0.72 / n), h - 0.028), em(lado, u - g, f1, h + 0.012)], [[-r, -0.03], [r, -0.03], [r * 0.82, 0.02], [r * 0.36, 0.062], [-r * 0.36, 0.062], [-r * 0.82, 0.02]], (q) => 0.88 + q * 0.14))
          } else {
            if (s.chance(0.004) && i > 0 && i < n - 1) continue
            const torta = s.chance(0.06) ? s.mais(0.13) : s.mais(0.022), [px, py, pz] = em(lado, u, f + s.mais(0.012), 0.103 + s.mais(0.008))
            partes.push(mover(s.chance(0.25) ? placa(s, w - 0.008, 0.045, (rampa / n) * 1.5, { torto: 0.03, lascas: 1, tamanhoLasca: 1.2 }) : chapa(s, w - 0.012, 0.045, (rampa / n) * 1.5, 0.018), [px, py, pz], [lado * (angEm(u) - 0.055), torta, rola(u, f)]))
          }
        }
        if (partes.length) o.por('telha', ordem + 0.6 + i * 0.55 + ((x + L / 2) / L) * 0.4, partes, tomBase * s.entre(palha ? 0.86 : 0.78, 1.16), { parte: 'telha' })
        x = b
      }
    }
  }
  const fim = ordem + 1.2 + n * 0.55
  if (palha) {
    // A saddle of straw over the ridge, held down by two rods.
    for (let x = -L / 2 - ov; x < L / 2 + ov - 0.05;) {
      const w = Math.min(s.entre(0.5, 0.8), L / 2 + ov - x), m = Math.max(1, Math.round(w / 0.17)), partes = []
      for (let k = 0; k < m; k++) { const u = x + ((k + 0.5) * w) / m, r = (w / m) * 0.7, y = yr - baixa(u) + 0.235 + s.mais(0.015); for (const lado of [1, -1]) partes.push(seguir([[u, y, -lado * 0.03], em(lado, u, 0.08, 0.205), em(lado, u, 0.2 + s.mais(0.025), 0.165)], [[-r, 0], [-r * 0.6, -0.06], [r * 0.6, -0.06], [r, 0], [r * 0.5, 0.06], [-r * 0.5, 0.06]])) }
      o.por('telha', fim, partes, tomBase * s.entre(0.98, 1.16), { parte: 'telha' })
      x += w
    }
    for (const lado of [1, -1]) o.por('viga', fim + 0.2, [seguir(Array.from({ length: 7 }, (_, i) => em(lado, (i / 6 - 0.5) * (L + ov * 1.7), 0.14, 0.255 + s.mais(0.008))), [[-0.018, -0.018], [0.018, -0.018], [0.018, 0.018], [-0.018, 0.018]])], ESCURA, { parte: 'telha' })
  } else for (let x = -L / 2 - ov; x < L / 2 + ov - 0.05;) {
    const w = Math.min(canal ? s.entre(0.36, 0.44) : s.entre(0.5, 0.85), L / 2 + ov - x), u = x + w / 2, y = yr - baixa(u) + 0.075
    o.por('telha', fim, [canal ? seguir([[x - 0.02, yr - baixa(x) + 0.09, 0], [x + w + 0.02, yr - baixa(x + w) + 0.1, 0]], [[-0.17, -0.05], [0.17, -0.05], [0.13, 0.05], [0.05, 0.1], [-0.05, 0.1], [-0.13, 0.05]]) : mover(pedra(s, w + 0.02, 0.13, 0.3, { gasto: 0.3, lascas: 0, torto: 0.03 }), [u, y, 0], [0, 0, rola(u, 0)])], tomBase * s.entre(0.92, 1.12), { parte: 'telha' })
    x += w
  }
  return fim + 0.3
}

// Pointed roof with any number of sides: four for a church tower, fourteen for a windmill cap.
function telhadoPontudo(o, { cx = 0, cz = 0, lados, apotema, y, H, ordem, giro = 0 }) {
  const { s } = o, madeira = o.paleta.telhado === 'madeira'
  const ang = Math.atan2(H, apotema), rampa = Math.hypot(H, apotema), n = Math.round(rampa / 0.33), meio = Math.PI / lados
  for (let k = 0; k < lados; k++) {
    const A = giro + (k / lados) * Math.PI * 2, a1 = A + meio, a2 = A - meio
    const planos = [[[-Math.sin(a1), 0, Math.cos(a1)], 0.004], [[Math.sin(a2), 0, -Math.cos(a2)], 0.004]]
    const quina = (apotema - 0.1) / Math.cos(meio)
    o.por('viga', ordem - 0.2 + k * 0.01, [viga(s, [cx + Math.cos(a1) * quina, y - 0.12, cz + Math.sin(a1) * quina], [cx, y + H - 0.12, cz], 0.1, 0.1, (...m) => placa(...m, { torto: 0.004 }))], MADEIRA)
    for (let i = 0; i < n; i++) {
      const q = rampa - (i + 0.5) * (rampa / n), d = q * Math.cos(ang), meiaLargura = (d + 0.2) * Math.tan(meio)
      for (let u = -meiaLargura; u < meiaLargura - 0.02;) {
        const resto = meiaLargura - u, cheia = s.entre(0.24, 0.42), w = resto - cheia < 0.12 ? resto : cheia
        const faces = mover(mover(placa(s, w + 0.01, 0.055, (rampa / n) * 1.5, { torto: 0.02 }), [u + w / 2, 0, 0]), [Math.cos(A) * d, y + H - q * Math.sin(ang) + 0.05 + s.mais(0.006), Math.sin(A) * d], [ang - 0.05, Math.PI / 2 - A, 0])
        o.por('telha', ordem + i * 0.5 + k * 0.05, [mover(aparar(faces, planos), [cx, 0, cz])], (madeira ? MADEIRA : ARDOSIA) * s.entre(0.78, 1.16))
        u += w
      }
    }
  }
  o.por('telha', ordem + n * 0.5 + 0.3, [mover(pedra(s, 0.24, 0.34, 0.24, { gasto: 0.3, lascas: 0 }), [cx, y + H + 0.05, cz])], ARDOSIA)
  return ordem + n * 0.5 + 0.6
}

function chamine(o, x, z, base, topo) {
  const { s } = o
  let y = base, i = 0
  while (y < topo) {
    const h = s.entre(0.26, 0.34)
    o.por('bloco', 2 + i, [mover(pedra(s, 0.66 + s.mais(0.04), h + 0.015, 0.6 + s.mais(0.04), { gasto: 0.09, lascas: 1, tamanhoLasca: 0.25 }), [x, y + h / 2, z], [0, s.mais(0.05), 0])], s.entre(0.86, 1.04), { parte: 'chamine' })
    y += h
    i++
  }
  o.por('talhada', 2.5 + i, [mover(pedra(s, 0.86, 0.13, 0.8, { gasto: 0.2, lascas: 0 }), [x, y + 0.06, z])], 1, { parte: 'chamine' })
  o.por('vaso', 3 + i, [torneado([[0, 0], [0.15, 0], [0.13, 0.3], [0.16, 0.34], [0.1, 0.34], [0.09, 0.1]]).map((f) => f.map((p) => [p[0] + x, p[1] + y + 0.12, p[2] + z]))], 0.42, { liso: true, parte: 'chamine' })
}

function soleira(o, L, D, base) {
  const { s } = o
  for (let x = -L / 2 - 0.12; x < L / 2 + 0.1;) {
    const w = Math.min(s.entre(1, 1.8), L / 2 + 0.12 - x)
    o.por('talhada', 0.6 + (x / L) * 0.3, [mover(pedra(s, w + 0.02, base, D + 0.24, { gasto: 0.12, lascas: 1, tamanhoLasca: 0.3, torto: 0.02 }), [x + w / 2, base / 2, 0])], s.entre(0.92, 1.02), { parte: 'fundacao' })
    x += w
  }
}

function porta(o, caixa, lado, u, base, larg, alto, ordem, recuo = -0.2) {
  const { s } = o
  const n = Math.round(larg / 0.27), partes = []
  for (let i = 0; i < n; i++) partes.push(naFace(s, caixa, lado, u - larg / 2 + (i + 0.5) * (larg / n), base + alto / 2, larg / n - 0.015, alto, 0.06, recuo))
  for (const y of [0.25, 0.75]) partes.push(naFace(s, caixa, lado, u, base + alto * y, larg - 0.05, 0.09, 0.05, recuo + 0.05))
  partes.push(tingir(naFace(s, caixa, lado, u + larg * 0.34, base + alto * 0.48, 0.05, 0.12, 0.05, recuo + 0.06), 'ferro'))
  o.por('viga', ordem, partes, MADEIRA * 0.9, { parte: 'esquadria', ...(o.paleta.tinta ? { cor: o.paleta.tinta } : {}) })
  o.por('talhada', 0.95, [naFace(s, caixa, lado, u, base / 2, larg + 0.35, base, 0.42, 0.3, 0, { torto: 0.03, lascas: 1 })], 1, { parte: 'fundacao' })
}

const venezianas = (o, caixa, lado, u, y, w, h, ordem) => {
  for (const k of [-1, 1]) o.por('viga', ordem, [naFace(o.s, caixa, lado, u + k * (w / 2 + w * 0.27), y, w * 0.48, h, 0.07, 0.008), ...[-0.3, 0.3].map((q) => naFace(o.s, caixa, lado, u + k * (w / 2 + w * 0.27), y + h * q, w * 0.44, 0.05, 0.03, 0.05))], MADEIRA * o.s.entre(0.9, 1.15), o.paleta.tinta ? { cor: o.paleta.tinta } : {})
}

// Timber frame with plaster panels, with an optional gable on the two short sides.
function enxaimel(o, { L, D, y0, h, ordem, yr, ang, sacada = null }) {
  const { s } = o
  const caixa = { L, D }, planos = duasAguas(yr - 0.02, ang)
  for (const lado of [0, 1, 2, 3]) {
    const comp = lado % 2 ? D : L, n = Math.max(3, Math.round(comp / 1.05)), vao = comp / n
    o.por('viga', ordem, [naFace(s, caixa, lado, 0, y0 + 0.07, comp + 0.08, 0.15, 0.17, -0.06)], ESCURA, { parte: 'esqueleto' })
    for (let i = 0; i <= n; i++) o.por('viga', ordem + 0.4 + i * 0.03, [naFace(s, caixa, lado, -comp / 2 + i * vao + (i === 0 ? 0.06 : i === n ? -0.06 : 0), y0 + h / 2, 0.13 * s.entre(0.88, 1.18), h, 0.16, -0.06, i && i < n ? s.mais(0.014) : 0, { torto: 0.02 })], ESCURA * s.entre(0.9, 1.15), { parte: 'esqueleto' })
    for (let i = 0; i < n; i++) {
      const u = -comp / 2 + (i + 0.5) * vao
      o.por('painel', ordem + 1 + i * 0.05, [naFace(s, caixa, lado, u, y0 + h / 2, vao - 0.08, h - 0.1, 0.12, -0.08)], REBOCO * s.entre(0.95, 1.04), { parte: 'enchimento' })
      if (i % 2 === (lado % 2 ? 1 : 0) && lado !== 2) {
        // The bay behind the balcony gets a tall glazed door.
        const alta = lado === 0 && i === sacada, w = Math.min(alta ? 0.66 : 0.5, vao * 0.62), a = alta ? h - 0.46 : 0.62, y = alta ? y0 + 0.17 + a / 2 : y0 + h * 0.56
        o.por('viga', ordem + 1.6, [naFace(s, caixa, lado, u, y, w, a, 0.04, 0.0)], 1, { ...VIDRO, parte: 'esquadria' })
        o.por('viga', ordem + 1.7, [
          ...[-1, 1].map((k) => naFace(s, caixa, lado, u, y + k * (a / 2 + 0.03), w + 0.16, 0.07, 0.1, 0.02)),
          ...[-1, 1].map((k) => naFace(s, caixa, lado, u + k * (w / 2 + 0.03), y, 0.07, a, 0.1, 0.02)),
          naFace(s, caixa, lado, u, y, 0.035, a, 0.05, 0.02), naFace(s, caixa, lado, u, y + 0.08, w, 0.03, 0.05, 0.02),
        ], ESCURA, { parte: 'esquadria' })
      } else if (i === 0 || i === n - 1 || s.chance(0.35)) {
        const k = i < n / 2 ? 1 : -1, al = h - 0.25, comprido = Math.hypot(vao - 0.1, al)
        o.por('viga', ordem + 1.5, [naFace(s, caixa, lado, u, y0 + h / 2, comprido, 0.1 * s.entre(0.85, 1.2), 0.05, 0.0, s.mais(0.03) + k * Math.atan2(al, vao - 0.1))], ESCURA, { parte: 'esqueleto' })
      }
    }
    o.por('viga', ordem + 1.9, [naFace(s, caixa, lado, 0, y0 + h - 0.07, comp + 0.08, 0.15, 0.17, -0.05)], ESCURA, { parte: 'esqueleto' })
    if (lado % 2) empena(o, { L, D, y0: y0 + h, ordem: ordem + 2.2, yr, planos, lados: [lado] })
  }
  return ordem + 3
}

function empena(o, { L, D, y0, ordem, yr, planos, lados = [1, 3], tabuas = false }) {
  const { s } = o
  const caixa = { L, D }, H = yr - y0
  for (const lado of lados) {
    const n = tabuas ? Math.round(D / 0.3) : Math.max(4, 2 * Math.round(D / 2.1)), vao = D / n
    for (let i = 0; i < n; i++) {
      const u = -D / 2 + (i + 0.5) * vao
      o.por(tabuas ? 'viga' : 'painel', ordem + i * 0.05, [aparar(naFace(s, caixa, lado, u, y0 + H / 2, vao - (tabuas ? 0.02 : 0.06), H, tabuas ? 0.07 : 0.12, -0.08), planos)], (tabuas ? MADEIRA * 1.15 : REBOCO) * s.entre(0.92, 1.05), { parte: tabuas ? 'esqueleto' : 'enchimento' })
    }
    if (tabuas) continue
    for (let i = 1; i < n; i++) o.por('viga', ordem + 0.4, [aparar(naFace(s, caixa, lado, -D / 2 + i * vao, y0 + H / 2, 0.12, H, 0.16, -0.06), planos)], ESCURA, { parte: 'esqueleto' })
    o.por('viga', ordem + 0.6, [aparar(naFace(s, caixa, lado, 0, y0 + H * 0.45, D, 0.12, 0.17, -0.05), planos)], ESCURA, { parte: 'esqueleto' })
  }
}

export function casa(o, { L, D, terreo = 2.2, andar = 0, inclina = 1.1, empenaPedra = true, chamineEm = 1, portaEm = 0.5, oficio = null, anexoEm = 0, sacada = false, semFlor = -1 }) {
  const { s } = o
  const base = 0.18, j = andar ? 0.2 : 0, ang = Math.atan(inclina)
  const LL = L + j * 2, DD = D + j * 2
  const yBeiral = base + terreo + (andar ? andar + 0.28 : 0), yr = yBeiral + (DD / 2) * inclina
  const planos = duasAguas(yr - 0.02, ang)
  soleira(o, L, D, base)
  const nTab = Math.round((D - 0.7) / 0.5)
  for (let i = 0; i < nTab; i++) o.por('viga', 1.4 + i * 0.05, [mover(placa(s, L - 0.7, 0.05, 0.48), [0, base + 0.03, -D / 2 + 0.35 + (i + 0.5) * ((D - 0.7) / nTab)])], MADEIRA * s.entre(0.9, 1.15), { parte: 'piso' })

  // One bay for the door, windows in the others; the workshop side has none.
  const nb = Math.max(L < 3.5 ? 2 : 3, Math.round(L / 1.35)), vao = L / nb, daPorta = Math.min(nb - 1, Math.floor(portaEm * nb))
  const aberturas = [], janelas = [], larg = Math.min(0.52, vao - 0.62)
  for (let i = 0; i < nb; i++) {
    const u = -L / 2 + (i + 0.5) * vao
    if (i === daPorta) aberturas.push({ lado: 0, u0: u - 0.45, u1: u + 0.45, y0: base, y1: base + 1.75 })
    else if (s.chance(0.9)) janelas.push([0, u])
    if (i % 2 === 0 && s.chance(0.8)) janelas.push([2, u])
  }
  for (const lado of [1, 3]) if (s.chance(0.85) && (lado === 1 ? 1 : -1) !== anexoEm) janelas.push([lado, s.mais(0.4)])
  for (const [lado, u] of janelas) aberturas.push({ lado, u0: u - larg / 2, u1: u + larg / 2, y0: base + 0.95, y1: base + 1.6 })

  const comEmpena = !andar && empenaPedra
  let ordem = muralha(o, { L, D, y0: base, aberturas, maximo: comEmpena ? yr : base + terreo, topo: comEmpena ? (x, z) => yr - Math.abs(z) * inclina + 0.75 : () => 99, recorte: comEmpena ? planos : null })
  const caixa = { L, D }, uPorta = -L / 2 + (daPorta + 0.5) * vao, dePe = ordem
  porta(o, caixa, 0, uPorta, base, 0.88, 1.72, ordem + 0.2)
  for (const [lado, u] of janelas) {
    o.por('viga', ordem + 0.3, [tingir(naFace(s, caixa, lado, u, base + 1.28, larg + 0.02, 0.68, 0.03, -0.22), VIDRO.mat, VIDRO.cor), naFace(s, caixa, lado, u, base + 1.28, 0.04, 0.68, 0.05, -0.2), naFace(s, caixa, lado, u, base + 1.3, larg, 0.035, 0.05, -0.2)], MADEIRA, { parte: 'esquadria' })
    venezianas(o, caixa, lado, u, base + 1.28, larg, 0.68, ordem + 0.4)
  }
  // Flowers under some of the front windows, a sign by the door and the workshop at the side.
  const flores = oficio?.flores ?? s.um(['margarida', 'papoula', 'lavanda'])
  const embaixo = (lado, u, y, W, prof, fora) => { const d = (lado % 2 ? caixa.L : caixa.D) / 2 + fora, [x, z] = [[u, d], [d, -u], [-u, -d], [-d, u]][lado]; floreira(o, { x, y, z, giro: G_LADO[lado], w: W, sp: flores, ordem: prof }) }
  for (const [lado, u] of janelas) if (s.chance(lado === 0 ? 0.6 : 0.45) && lado !== semFlor) embaixo(lado, u, base + 0.87, larg + 0.16, ordem + 0.5, 0.09)
  if (oficio) tabuleta(o, oficio, { x: uPorta + (uPorta > 0.3 ? -0.72 : 0.72), y: base + 1.72, z: D / 2, ordem: ordem + 0.6 })
  if (oficio && anexoEm) alpendre(o, oficio, { L, D, k: anexoEm, alto: Math.min(2.25, base + terreo - 0.08), ordem: ordem + 0.8 })

  // Wall plates: the roof timbers and the gable stand on these, not on single stones.
  if (!andar) {
    for (const k of [-1, 1]) o.por('viga', ordem - 0.1, [mover(placa(s, L, 0.12, 0.2), [0, yBeiral - 0.05, k * (D / 2 - 0.17)])], ESCURA, { parte: 'frechal' })
    if (!empenaPedra) for (const k of [-1, 1]) o.por('viga', ordem - 0.1, [mover(placa(s, 0.2, 0.12, D), [k * (L / 2 - 0.17), yBeiral - 0.05, 0])], ESCURA, { parte: 'frechal' })
  }

  if (andar) {
    const y = base + terreo
    for (const k of [-1, 1]) o.por('viga', ordem, [mover(placa(s, LL, 0.14, 0.18), [0, y + 0.06, k * (D / 2 - 0.17)])], ESCURA, { parte: 'vigamento' })
    // The balcony hangs from a window bay, away from the front door and clear of the corners.
    const n = Math.round(LL / 0.7), nv = Math.max(3, Math.round(LL / 1.05)), livres = Array.from({ length: nv }, (_, i) => i).filter((i) => i % 2 === 0 && i > 0 && i < nv - 1), longe = (i) => Math.abs(-LL / 2 + (i + 0.5) * (LL / nv) - uPorta)
    const vaoDaSacada = sacada ? (livres.length ? livres : [0]).sort((a, b) => longe(b) - longe(a))[0] : null
    for (let i = 0; i <= n; i++) o.por('viga', ordem + 0.2 + i * 0.03, [mover(placa(s, 0.13, 0.15, DD), [-LL / 2 + 0.07 + (i / n) * (LL - 0.14), y + 0.2, 0])], ESCURA * s.entre(0.9, 1.2), { parte: 'vigamento' })
    ordem = enxaimel(o, { L: LL, D: DD, y0: y + 0.27, h: andar, ordem: ordem + 0.8, yr, ang, sacada: vaoDaSacada })
    if (sacada) varanda(o, { x: -LL / 2 + (vaoDaSacada + 0.5) * (LL / nv), y: y + 0.27, z: DD / 2, larg: 1.45, ordem: ordem + 0.2, flores })
  } else if (!empenaPedra) {
    empena(o, { L, D, y0: yBeiral, ordem: ordem + 0.8, yr, planos })
    ordem += 1.8
  } else ordem = 2 + (yBeiral - base) / 0.32 + 1.5
  if (chamineEm) chamine(o, chamineEm * (L / 2 - 0.75), -D * 0.16, base, yr + 0.75)
  return telhado(o, { L: LL, D: DD, yr, ang, ordem: Math.max(ordem, dePe, comEmpena ? 2 + (yr - base) / 0.3 : 0) })
}

// Balcony on the upper floor, `parede` in front of the stone wall below that carries its brackets: brackets, boards, turned balusters and flowers on the rail.
function varanda(o, { x, y, z, larg, ordem, flores, parede = 0.2 }) {
  const { s } = o, fundo = 0.56
  for (const k of [-1, 1]) o.por('viga', ordem, [viga(s, [x + k * (larg / 2 - 0.12), y - 0.46, z - parede - 0.03], [x + k * (larg / 2 - 0.12), y - 0.04, z + fundo - 0.1], 0.08), viga(s, [x + k * (larg / 2 - 0.12), y - 0.06, z - parede - 0.12], [x + k * (larg / 2 - 0.12), y - 0.06, z + fundo], 0.09)], ESCURA)
  o.por('viga', ordem + 0.1, Array.from({ length: 3 }, (_, i) => mover(placa(s, larg, 0.045, fundo / 3 - 0.01), [x, y + 0.01, z + (i + 0.5) * (fundo / 3)])), MADEIRA)
  const grade = [viga(s, [x - larg / 2, y + 0.62, z + fundo - 0.04], [x + larg / 2, y + 0.62, z + fundo - 0.04], 0.06, 0.08)]
  for (const k of [-1, 1]) grade.push(viga(s, [x + k * (larg / 2 - 0.03), y + 0.62, z], [x + k * (larg / 2 - 0.03), y + 0.62, z + fundo], 0.05, 0.06))
  const n = 9
  for (let i = 0; i <= n; i++) grade.push(mover(torneado([[0.02, 0], [0.03, 0.12], [0.018, 0.3], [0.03, 0.48], [0.02, 0.6]], 6), [x - larg / 2 + 0.04 + (i / n) * (larg - 0.08), y + 0.02, z + fundo - 0.04]))
  o.por('viga', ordem + 0.3, grade, MADEIRA, o.paleta.tinta ? { cor: o.paleta.tinta } : {})
  floreira(o, { x, y: y + 0.52, z: z + fundo + 0.05, w: larg * 0.8, sp: flores, ordem: ordem + 0.4 })
}

export function igreja(o) {
  const { s } = o
  const L = 8.2, D = 4.6, base = 0.25, parede = 3.3, inclina = 1.35, ang = Math.atan(inclina), yr = base + parede + (D / 2) * inclina
  const nave = abrirDentro(o, -1.6, 0), torre = abrirDentro(o, 4.1, 0)
  soleira(nave, L, D, base)
  const planos = duasAguas(yr - 0.02, ang)
  const janelas = [-2.75, -0.55, 1.65]
  const aberturas = janelas.flatMap((u) => [0, 2].map((lado) => ({ lado, u0: (lado ? -u : u) - 0.32, u1: (lado ? -u : u) + 0.32, y0: 1.2, y1: 2.35, arco: true })))
  const fim = muralha(nave, { L, D, esp: 0.42, y0: base, aberturas, maximo: yr, topo: (x, z) => yr - Math.abs(z) * inclina + 0.8, recorte: planos })
  for (const u of [-3.85, -1.65, 0.55, 2.75]) for (const k of [-1, 1]) {
    nave.por('talhada', 1.5, [mover(pedra(s, 0.56, 1.35, 0.62, { gasto: 0.08, lascas: 1, tamanhoLasca: 0.15, torto: 0.015 }), [u, 0.675, k * (D / 2 + 0.26)])], 1)
    nave.por('talhada', 5.5, [mover(pedra(s, 0.48, 1.15, 0.42, { gasto: 0.08, lascas: 2, tamanhoLasca: 0.4, torto: 0.015 }), [u, 1.9, k * (D / 2 + 0.17)])], 1)
  }
  telhado(nave, { L, D, yr, ang, ordem: fim, be: 0.42 })

  const T = 3.3, H = 8.4
  soleira(torre, T, T, base)
  const sinos = [0, 1, 2, 3].map((lado) => ({ lado, u0: -0.5, u1: 0.5, y0: H - 1.95, y1: H - 1.15, arco: true }))
  const fimTorre = muralha(torre, { L: T, D: T, esp: 0.46, y0: base, maximo: H, pedras: [0.55, 1.05], aberturas: [{ lado: 0, u0: -0.6, u1: 0.6, y0: base, y1: base + 1.5, arco: true }, { lado: 0, u0: -0.2, u1: 0.2, y0: 3.7, y1: 4.7 }, { lado: 1, u0: -0.2, u1: 0.2, y0: 3.7, y1: 4.7 }, ...sinos] })
  const vitral = (alvo, caixa, lado, u, y0, y1, w, ordem) => {
    const n = 5, h = (y1 - y0) / n
    alvo.por('painel', ordem, Array.from({ length: n * 2 }, (_, i) => tingir(naFace(s, caixa, lado, u + (i % 2 ? 1 : -1) * w * 0.25, y0 + (Math.floor(i / 2) + 0.5) * h, w / 2 - 0.02, h - 0.02, 0.03, -0.24), 'liso', s.um([0x6f95b5, 0xb8574f, 0xd9ab53, 0x6d9a7c, 0x7f8fc0]), 0.9)).concat([tingir(naFace(s, caixa, lado, u, (y0 + y1) / 2, w + 0.02, y1 - y0, 0.02, -0.26), 'ferro')]), 1)
  }
  for (const u of janelas) for (const lado of [0, 2]) vitral(nave, { L, D }, lado, lado ? -u : u, 1.18, 2.62, 0.64, fim - 0.5)
  porta(torre, { L: T, D: T }, 0, 0, base, 1.15, 1.95, 12, -0.3)
  const cornija = { L: T + 0.24, D: T + 0.24 }
  for (const lado of [0, 1, 2, 3]) for (let i = 0; i < 4; i++) torre.por('talhada', fimTorre + 0.2 + i * 0.05, [naFace(s, cornija, lado, (i - 1.5) * (cornija.L / 4), H + 0.07, cornija.L / 4, 0.16, 0.5, -0.25, 0, { torto: 0.02 })], 1.03)
  torre.por('viga', fimTorre - 0.4, [viga(s, [-T / 2 + 0.2, H - 0.62, 0], [T / 2 - 0.2, H - 0.62, 0], 0.16)], ESCURA)
  torre.por('vaso', fimTorre - 0.3, [torneado([[0.02, 0.62], [0.12, 0.6], [0.2, 0.5], [0.23, 0.25], [0.34, 0.02], [0.3, 0], [0.18, 0.25]].reverse(), 18).map((f) => f.map((p) => [p[0], p[1] + H - 1.32, p[2]]))], 1, { liso: true, pende: true, mat: 'liso', cor: 0xa98548 })
  const fimTelha = telhadoPontudo(torre, { lados: 4, apotema: T / 2 + 0.32, y: H + 0.13, H: 4.1, ordem: fimTorre + 0.6 })
  const c = H + 4.45
  torre.por('viga', fimTelha, [viga(s, [0, c - 0.15, 0], [0, c + 0.85, 0], 0.09), viga(s, [-0.27, c + 0.5, 0], [0.27, c + 0.5, 0], 0.08)], ESCURA)
  return fimTelha
}

export function abrirDentro(o, dx, dz, dy = 0) {
  return { ...o, por: (tipo, ordem, solidos, ...r) => o.por(tipo, ordem, solidos.map((f) => mover(f, [dx, dy, dz])), ...r), plantar: (ordem, p) => o.plantar(ordem, { ...p, x: p.x + dx, z: p.z + dz }), eixo: (c, ...r) => o.eixo([c[0] + dx, c[1], c[2] + dz], ...r) }
}

const MOLEIRO = { placa: () => [tingir(torneado([[0.001, -0.02], [0.12, -0.02], [0.12, 0.02], [0.001, 0.02]], 12).map((f) => f.map((p) => [p[1], p[0], p[2]])), 'pedra')], flores: 'papoula' }

// Stone house with a wheel on its +x wall, which must stand over the water.
export function moinhoDagua(o) {
  const { s } = o
  const L = 4.4, D = 4.2, R = 1.75, y = 1.32, z = 0.1
  const fim = casa(o, { L, D, terreo: 2.5, inclina: 1.15, chamineEm: -1, portaEm: 0.2, oficio: MOLEIRO, semFlor: 1 })
  const cx = L / 2 + 0.78, meia = 0.4
  const gira = o.eixo([cx, y, z], [1, 0, 0], 0.55)
  o.por('viga', 9.1, [viga(s, [L / 2 - 0.3, y, z], [cx + 0.75, y, z], 0.2)], ESCURA)
  o.por('viga', 8.9, [viga(s, [cx + 0.68, -0.85, z], [cx + 0.68, y + 0.25, z], 0.2)], ESCURA)
  const no = (a, r, x) => [cx + x, y + Math.sin(a) * r, z + Math.cos(a) * r], n = 14
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2
    for (const x of [-meia, meia]) {
      o.por('viga', 9.4 + i * 0.12, [viga(s, no(a, R, x), no(b, R, x), 0.09, 0.2)], MADEIRA, { gira })
      if (i % 2 === 0) o.por('viga', 9.2 + i * 0.05, [viga(s, no(a, 0.05, x), no(a, R, x), 0.09)], MADEIRA * 0.9, { gira })
    }
    const meio = no(a, R - 0.05, 0)
    o.por('viga', 11.2 + i * 0.05, [mover(placa(s, meia * 2, 0.05, 0.5), meio, [-a, 0, 0])], MADEIRA * 1.1, { gira })
  }
  return fim
}

// Round tapering tower: courses of a ring, then a pointed cap and four sails.
export function moinhoDeVento(o) {
  const { s } = o
  const H = 6.6, raio = (y) => 2.25 - (y / H) * 0.6, esp = 0.46
  let y = 0, i = 0, verga = false
  for (; y < H - 0.05; i++) {
    const h = Math.min(s.entre(0.29, 0.38), H - y), R = raio(y + h / 2) - esp / 2, n = Math.round((Math.PI * 2 * R) / s.entre(0.8, 0.95))
    const giro = (i % 2) * (Math.PI / n) + s.mais(0.1), sobrePorta = !verga && y + h / 2 >= 1.85
    if (sobrePorta) {
      verga = true
      o.por('talhada', 1 + i, [mover(pedra(s, 2.5, h + 0.014, esp + 0.1, { gasto: 0.08, lascas: 1, tamanhoLasca: 0.3, torto: 0.02 }), [0, y + h / 2, R - 0.02])], 1)
    }
    for (let k = 0; k < n; k++) {
      const A = giro + (k / n) * Math.PI * 2, meio = Math.PI / n
      const longe = (B) => Math.abs(Math.atan2(Math.sin(A - B), Math.cos(A - B)))
      const vaos = [[Math.PI / 2, 0.42, 0, 1.85], [Math.PI / 2 - 0.75, 0.17, 3.3, 4], [Math.PI / 2 + 0.75, 0.17, 3.3, 4], [0.1, 0.17, 1.6, 2.3]]
      if (vaos.some(([B, w, a, b]) => y + h / 2 > a && y + h / 2 < b && longe(B) < w)) continue
      if (sobrePorta && longe(Math.PI / 2) < 0.5) continue
      const comp = 2 * R * Math.tan(meio) + 0.1
      o.por('bloco', 1 + i + k / n, [mover(pedra(s, comp, h + 0.014, esp + s.mais(0.04), { gasto: 0.08, lascas: s.inteiro(0, 1), tamanhoLasca: 0.3, torto: 0.05 }), [Math.cos(A) * R, y + h / 2, Math.sin(A) * R], [0, Math.PI / 2 - A + s.mais(0.02), 0])], s.entre(0.88, 1.05))
    }
    y += h
  }
  porta(o, { L: 0, D: raio(0.9) * 2 }, 0, 0, 0.04, 0.95, 1.8, 8, -0.24)
  for (let k = 0; k < 14; k++) {
    const A = (k / 14) * Math.PI * 2, R = raio(H) + 0.1
    o.por('viga', i + 1.4 + k * 0.02, [mover(placa(s, 0.95, 0.16, 0.45), [Math.cos(A) * (R - 0.2), H + 0.07, Math.sin(A) * (R - 0.2)], [0, Math.PI / 2 - A, 0])], MADEIRA)
  }
  const fim = telhadoPontudo(o, { lados: 14, apotema: raio(H) + 0.28, y: H + 0.13, H: 2.3, ordem: i + 2 })
  const hy = H + 0.55, hz = raio(H) + 0.75, braco = 4.1
  const gira = o.eixo([0, hy, hz], [0, 0, 1], -0.5)
  o.por('viga', fim, [viga(s, [0, hy, 0.4], [0, hy, hz + 0.15], 0.24)], ESCURA)
  for (let k = 0; k < 4; k++) {
    const a = 0.35 + (k * Math.PI) / 2, d = [Math.cos(a), Math.sin(a)], lado = [-d[1], d[0]]
    const em = (r, w, z = hz) => [d[0] * r + lado[0] * w, hy + d[1] * r + lado[1] * w, z]
    o.por('viga', fim + 0.4 + k * 0.4, [viga(s, em(0, 0), em(braco, 0), 0.13)], ESCURA, { gira })
    const grade = [viga(s, em(0.85, 0.82), em(braco - 0.05, 0.82), 0.05)]
    for (let r = 0.85; r < braco; r += 0.36) grade.push(viga(s, em(r, -0.05), em(r, 0.85), 0.045))
    o.por('viga', fim + 0.6 + k * 0.4, grade, MADEIRA, { gira })
    for (let n = 0; n < 4; n++) {
      const r0 = 0.9 + n * 0.79
      o.por('painel', fim + 0.7 + k * 0.4, [mover(placa(s, 0.77, 0.74, 0.025), em(r0 + 0.38, 0.42, hz - 0.045), [0, 0, a])], REBOCO * s.entre(0.95, 1.05), { gira })
    }
  }
  return fim + 2.4
}

// Two arches over the river; the road runs along x.
export function ponte(o, { vao = 4.6 }) {
  const { s } = o
  const R = vao / 4 - 0.12, topo = 0.12 + R + 0.3 + 0.16, plano = vao / 2 + 0.2, rampa = 3.4, L = (plano + rampa) * 2, D = 2.7
  const a = Math.atan2(topo, rampa), n1 = [Math.sin(a), Math.cos(a), 0], n2 = [-Math.sin(a), Math.cos(a), 0]
  const d = n1[0] * plano + n1[1] * topo
  const recorte = [[n1, d], [n2, d]]
  const alto = (x) => Math.min(topo, topo - (Math.abs(x) - plano) * (topo / rampa))
  const c = vao / 4
  const fim = muralha(o, { L, D, esp: 0.45, y0: 0, maximo: topo, lados: [0, 2], livre: true, recorte, topo: (x) => alto(x) + 0.5, aberturas: [0, 2].flatMap((lado) => [-c, c].map((u) => ({ lado, u0: u - R, u1: u + R, y0: -1, y1: 0.12, arco: true }))) })
  // Footings down to the river bed; the middle one ends in a wedge that parts the current.
  for (const x of [-c * 2, 0, c * 2]) for (let k = 0; k < 3; k++) o.por('bloco', 0.3 + k * 0.2, [mover(pedra(s, x ? 0.75 : 0.62, 0.95, D / 3 + 0.03, { gasto: 0.1, lascas: 2, torto: 0.02 }), [x, -0.42, (k - 1) * (D / 3)])], s.entre(0.86, 1))
  for (const k of [-1, 1]) o.por('talhada', 0.9, [mover(pedra(s, 0.5, 1.15, 0.5, { gasto: 0.12, lascas: 2, torto: 0.03 }), [0, -0.36, k * (D / 2 + 0.02)], [0, Math.PI / 4, 0])], 0.95)
  for (let x = -L / 2 + 0.25; x < L / 2 - 0.1; x += 0.5) {
    const y = Math.max(0.05, alto(x)), g = Math.abs(x) <= plano ? 0 : -Math.sign(x) * a, corte = s.entre(-0.4, 0.4)
    for (const [p, q] of [[-D / 2 + 0.08, corte], [corte, D / 2 - 0.08]]) o.por('laje', fim + 0.3 + (x + L / 2) * 0.12, [mover(pedra(s, 0.5 / Math.cos(g), 0.14, q - p, { gasto: 0.16, lascas: 1, tamanhoLasca: 0.3, torto: 0.02 }), [x, y + 0.05, (p + q) / 2], [0, 0, g])], s.entre(0.92, 1.05))
  }
  for (const k of [-1, 1]) for (let x = -L / 2 + 0.7; x < L / 2 - 0.5;) {
    const w = s.entre(0.55, 0.9), m = x + w / 2, g = Math.abs(m) <= plano ? 0 : -Math.sign(m) * a
    o.por('bloco', fim + 1.8 + (x + L / 2) * 0.12, [mover(pedra(s, w + 0.02, 0.5, 0.3, { gasto: 0.12, lascas: 2, tamanhoLasca: 0.4, torto: 0.04 }), [m, Math.max(0, alto(m)) + 0.32, k * (D / 2 - 0.12)], [0, 0, g])], s.entre(0.9, 1.05))
    x += w
  }
  return { fim: fim + 3.2, meia: L / 2, alto: (x) => Math.max(0, alto(x)) + 0.12 }
}

export function poco(o) {
  const { s } = o
  for (let i = 0; i < 3; i++) for (let k = 0; k < 9; k++) {
    const A = ((k + (i % 2) / 2) / 9) * Math.PI * 2
    o.por('bloco', 2 + i + k * 0.05, [mover(pedra(s, 0.62, 0.3, 0.3, { gasto: 0.12, lascas: 1, tamanhoLasca: 0.35 }), [Math.cos(A) * 0.72, 0.15 + i * 0.29, Math.sin(A) * 0.72], [0, Math.PI / 2 - A, 0])], s.entre(0.9, 1.05))
  }
  for (const k of [-1, 1]) o.por('viga', 5, [viga(s, [k * 0.78, 0, 0], [k * 0.78, 2.7, 0], 0.13)], MADEIRA)
  o.por('viga', 5.4, [viga(s, [-0.95, 1.75, 0], [0.95, 1.75, 0], 0.11)], ESCURA)
  o.por('viga', 5.6, [viga(s, [-0.95, 2.66, 0], [0.95, 2.66, 0], 0.1)], MADEIRA)
  telhado(o, { L: 1.7, D: 1.3, yr: 2.75, ang: Math.atan(0.85), ordem: 6, ov: 0.15, be: 0.12, vaos: 1 })
}

export function barraca(o) {
  const { s } = o
  const L = s.entre(2, 2.5), D = 1.5, f = 1.95, t = 2.45, listra = s.um([0xb5544f, 0x5f87a8, 0xcf9d4a, 0x6c8f72])
  for (const x of [-L / 2, L / 2]) { o.por('viga', 2, [viga(s, [x, 0, D / 2], [x, f, D / 2], 0.09)], MADEIRA); o.por('viga', 2.1, [viga(s, [x, 0, -D / 2], [x, t, -D / 2], 0.09)], MADEIRA) }
  o.por('viga', 2.5, [viga(s, [-L / 2 - 0.1, f, D / 2], [L / 2 + 0.1, f, D / 2], 0.08)], MADEIRA)
  o.por('viga', 2.5, [viga(s, [-L / 2 - 0.1, t, -D / 2], [L / 2 + 0.1, t, -D / 2], 0.08)], MADEIRA)
  const n = 8, w = (L + 0.4) / n, a = Math.atan2(t - f, D)
  for (let i = 0; i < n; i++) o.por('painel', 3 + i * 0.1, [mover(placa(s, w, 0.03, Math.hypot(D, t - f) + 0.45), [-L / 2 - 0.2 + (i + 0.5) * w, (f + t) / 2 + 0.055, 0.05], [a, 0, 0])], 1.28, { mat: 'tecido', cor: i % 2 ? listra : 0xf3ecdc })
  o.por('viga', 3.5, [mover(placa(s, L - 0.1, 0.07, 0.65), [0, 0.86, D / 2 - 0.2]), ...[-1, 1].map((k) => mover(placa(s, 0.08, 0.84, 0.55), [k * (L / 2 - 0.2), 0.42, D / 2 - 0.2]))], MADEIRA)
  const frutas = [[0xc2473a, 0.05], [0xd9a441, 0.05], [0x9bbd74, 0.075], [0xd97f3a, 0.06], [0x8d6b96, 0.04], [0xd9b98a, 0.055]], g = s.inteiro(0, 5)
  for (let i = 0; i < 4; i++) {
    const [cor, r] = frutas[(g + i) % 6], x = -L / 2 + 0.36 + (i * (L - 0.72)) / 3
    o.por('vaso', 4 + i * 0.1, (i === 3 ? [vasoDeBarro(s, 0.7), mover(vasoDeBarro(s, 0.55), [0.02, 0, 0.27])] : cesto(s, (a, b, c) => tingir(mover(bola(r), [a, b, c]), 'liso', cor, s.entre(0.8, 1.15)))).map((q) => mover(q, [x, 0.89, D / 2 - 0.24])), 1, { mat: 'liso' })
  }
  caixote(o, -L / 2 + 0.5, -D / 2 + 0.3, 3)
}

export function pote(o, x, z, ordem, k = 1, y = 0) {
  const barril = k > 0.7 && o.s.chance(0.5)
  o.por('vaso', ordem, [torneado(barril ? BARRIL : VASO(o.s), k < 0.7 ? 10 : 14).map((f) => f.map((p) => [p[0] * k + x, p[1] * k + y, p[2] * k + z]))], barril ? MADEIRA * 0.95 : 0.34 * o.s.entre(0.8, 1.35), { liso: true, ...(barril ? { mat: 'madeira' } : {}) })
}

export function caixote(o, x, z, ordem) {
  const { s } = o, t = s.entre(0.42, 0.6)
  o.por('viga', ordem, [mover(placa(s, t, t, t), [x, t / 2, z], [0, s.mais(0.4), 0])], MADEIRA * s.entre(0.95, 1.25))
}

// Hay cart.
export function carroca(fora) {
  const o = abrirDentro(fora, -0.62, 0), { s } = o
  const partes = [mover(placa(s, 1.9, 0.08, 1), [0, 0.68, 0]), viga(s, [0.2, 0.45, -0.68], [0.2, 0.45, 0.68], 0.09)]
  for (const k of [-1, 1]) {
    partes.push(mover(placa(s, 1.9, 0.32, 0.05), [0, 0.87, k * 0.48]), viga(s, [0.9, 0.66, k * 0.38], [2.2, 0.08, k * 0.32], 0.07))
    for (let i = 0; i < 12; i++) {
      const p = (a, r) => [0.2 + Math.cos(a) * r, 0.45 + Math.sin(a) * r, k * 0.6], a = (i / 12) * 6.283
      partes.push(viga(s, p(a, 0.42), p(a + 0.5236, 0.42), 0.07, 0.06))
      if (i % 2 === 0) partes.push(viga(s, p(a, 0.02), p(a, 0.42), 0.04))
    }
  }
  o.por('viga', 14, partes, MADEIRA)
  for (let i = 0; i < 3; i++) o.por('planta', 15 + i * 0.2, [mover(pedra(s, 0.62, 0.42, 0.75, { gasto: 0.3, lascas: 2, tamanhoLasca: 0.4 }), [-0.6 + i * 0.6, 0.92, 0], [0, s.mais(0.2), 0])], PALHA)
}

// Layers of straw, each one a skirt over the layer below.
export function feno(o, r = 0.9) {
  const { s } = o, n = 6, h = r * 2.05
  const raio = (t) => r * (1 - 0.12 * t) * Math.sqrt(1 - t ** 2.2)
  for (let i = 0; i < n; i++) {
    const y = (i / n) * h, alto = h / n, giro = s.entre(0, 1)
    const camada = torneado([[0, y], [raio(i / n) * 1.05, y], [Math.max(0.05, raio((i + 1) / n) * 0.97), y + alto + 0.01], [0, y + alto + 0.01]], 15)
    o.por('planta', 13 + i * 0.3, [mover(camada, [s.mais(0.02), 0, s.mais(0.02)], [0, giro, 0])], PALHA * s.entre(0.92, 1.12))
  }
  o.por('viga', 13, [viga(s, [0, 0, 0], [0, h + 0.4, 0], 0.07)], ESCURA)
}

export function lenha(o) {
  const { s } = o, toras = []
  for (let i = 0; i < 4; i++) for (let k = 0; k < 6 - i; k++) {
    const r = s.entre(0.1, 0.13), tora = torneado([[0, 0], [r, 0], [r, 0.8 + s.mais(0.05)], [0, 0.8]], 8)
    toras.push(mover(tora, [(k - (5 - i) / 2) * 0.245, 0.12 + i * 0.205, -0.4], [Math.PI / 2, 0, 0]))
  }
  o.por('viga', 14, toras, MADEIRA * 1.2)
}

export function barco(o) {
  const { s } = o, faces = [], n = 9
  const secao = (t) => { const w = 0.52 * (1 - Math.abs(t) ** 2.4) + 0.02, b = 0.34 + 0.16 * t * t, x = t * 1.45, q = -0.1 + 0.16 * t ** 4; return [[x, b, -w], [x, q, -w * 0.55], [x, q, w * 0.55], [x, b, w]] }
  for (let i = 0; i < n; i++) {
    const a = secao((i / n) * 2 - 1), b = secao(((i + 1) / n) * 2 - 1)
    for (let k = 0; k < 3; k++) faces.push([a[k], b[k], b[k + 1], a[k + 1]])
  }
  faces.eixo = [1, 0, 0]
  const fundo = Array.from({ length: 4 }, (_, i) => mover(chapa(s, 2.1 - Math.abs(i - 1.5) * 0.35, 0.03, 0.17), [0, 0.075, (i - 1.5) * 0.18]))
  o.por('viga', 13, [faces, ...fundo, ...[-0.55, 0.25].map((x) => mover(placa(s, 0.24, 0.04, 0.95), [x, 0.24, 0])), viga(s, [-0.9, 0.42, -0.5], [0.9, 0.38, 0.35], 0.045)], MADEIRA * 1.1)
}

export function cerca(o, cantos, ordem) {
  const { s } = o
  cantos.forEach((a, i) => {
    const b = cantos[(i + 1) % cantos.length], comp = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(comp / 1.15))
    const em = (t, y) => [a[0] + (b[0] - a[0]) * t, y, a[1] + (b[1] - a[1]) * t]
    for (let k = 0; k < n; k++) {
      o.por('viga', ordem + i * 0.4 + k * 0.05, [viga(s, em(k / n, 0), soma(em(k / n, 0.88 + s.mais(0.06)), [s.mais(0.03), 0, s.mais(0.03)]), 0.09)], MADEIRA * s.entre(0.9, 1.15))
      if (i === 0 && k === 1) continue // gate
      for (const y of [0.38, 0.7]) o.por('viga', ordem + 0.2 + i * 0.4 + k * 0.05, [viga(s, em(k / n - 0.02, y + s.mais(0.03)), em((k + 1) / n + 0.02, y + s.mais(0.03)), 0.05, 0.05)], MADEIRA * s.entre(0.95, 1.2))
    }
  })
}
