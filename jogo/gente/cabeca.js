// Head, face, hair, beard and hats. Everything here sits on the head bone, measured from the middle of the head.
import { sombrear, misturar, FINA } from './forma.js'
import { CABECA } from './corpo.js'

const PI = Math.PI, suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

// Values at heights from the chin (-1) to the crown (1), with a smooth line through them.
function linhaDe(pontos) {
  const n = pontos.length, m = pontos.map((_, i) => { const a = pontos[Math.max(0, i - 1)], b = pontos[Math.min(n - 1, i + 1)]; return (b[1] - a[1]) / (b[0] - a[0]) })
  return (v) => {
    let i = 0; while (i < n - 2 && v > pontos[i + 1][0]) i++
    const [a, x] = pontos[i], [b, y] = pontos[i + 1], h = b - a, t = Math.min(1, Math.max(0, (v - a) / h)), q = t * t, c = q * t
    return x * (2 * c - 3 * q + 1) + m[i] * h * (c - 2 * q + t) + y * (3 * q - 2 * c) + m[i + 1] * h * (c - q)
  }
}
const monte = (x, meio, raio) => Math.exp(-(((x - meio) / raio) ** 2))

export function cabeca(F, r, m, nivel) {
  const k = r.cabecaT * CABECA, R = 0.118 * k, hc = m.hc
  const homem = !r.fem && r.idade !== 'crianca', crianca = r.idade === 'crianca', velho = r.idade === 'idoso'
  // What sets one face apart from another, each from -1 to 1. The last two come from the decimals of the first ones, so nobody's dice change.
  const lado = (x) => Math.min(1, Math.max(-1, x)), resto = (x) => (x * 97.31 - Math.floor(x * 97.31)) * 2 - 1
  const largo = lado((r.rosto.largo - 1) / 0.12), alto = lado((r.rosto.alto - 1.01) / 0.09), queixo = lado((r.rosto.queixo - 0.92) / 0.2), maca = lado((r.rosto.bochecha - 1.03) / 0.11), testa = resto(r.rosto.largo), quadro = resto(r.rosto.queixo)
  const cheio = lado((r.gordo - 1) * 2.2), solto = crianca ? 0.4 : 1 // children still look alike
  const RX = R * (crianca ? 0.87 : r.fem ? 0.795 : 0.82) * (1 + 0.075 * largo * solto), RY = R * (crianca ? 1.0 : 1.09) * (1 + 0.085 * alto * solto), RZ = R * 0.95
  // Three outlines, as multiples of a plain oval: half the width, how far the face comes forward and how far the back of the head goes.
  const j = queixo * solto, q = quadro * solto
  const LARGURA = linhaDe([[-1, 1.35 + 0.35 * j + 0.3 * q], [-0.86, (homem ? 1.14 : 0.98) + 0.13 * j + 0.14 * q], [-0.62, (homem ? 1.05 : crianca ? 0.99 : 0.95) + 0.08 * j + 0.06 * q + 0.06 * cheio], [-0.36, 0.95 + 0.05 * cheio + 0.02 * j], [-0.1, 0.98 + 0.035 * maca], [0.18, 0.92 + 0.02 * testa], [0.45, 1.0 + 0.045 * testa], [0.7, 1.09], [0.9, 1.22], [1, 1.28]])
  const FRENTE = linhaDe([[-1, 2.1], [-0.9, (homem ? 1.88 : crianca ? 1.68 : 1.78) + 0.1 * j], [-0.7, 1.12], [-0.53, 1.03], [-0.36, 0.91], [-0.08, 0.85], [0.1, 0.85], [0.27, homem ? 0.98 : 0.945], [0.45, 1.03], [0.66, 1.1], [0.85, 1.15], [1, 1.2]])
  const NUCA = linhaDe([[-1, 0.5], [-0.85, 0.57], [-0.65, 0.74], [-0.45, 0.86], [-0.2, 0.93], [0.05, 1], [0.3, 1.05], [0.6, 1.11], [0.8, 1.13], [1, 1.25]])
  const CANTO = linhaDe([[-1, 2], [-0.85, 2.25], [-0.62, 2.2], [-0.36, 2.25], [-0.1, 2.65], [0.1, 2.5], [0.3, 2.25], [0.6, 2.1], [1, 2]]) // 2 is round from above, more is squarer
  const oval = (v) => Math.sqrt(Math.max(0, 1 - v * v)), sep = 0.0425 * k * (1 + (r.olho.sep - 1) * 0.7) * (1 + 0.05 * largo), oy = hc + (0.004 + r.olho.alto * 0.8) * k, vo = (oy - hc) / RY
  // The front of the face at side `x` and height `v`, with its hollows and mounds: eyes sunk under the brow, cheekbones, the round of the mouth, the chin.
  const face = (x, v) => {
    const a = Math.abs(x), W = RX * oval(v) * LARGURA(v), u = Math.min(1, a / (W || 1)), n = CANTO(v), borda = Math.min(1, (1 - u) * 4)
    const mundo = R * borda * (-(crianca ? 0.075 : 0.115) * monte(a, sep, 0.021 * k) * monte(v, vo, 0.15) + (0.05 + 0.03 * maca) * monte(u, 0.7, 0.2) * monte(v, -0.13, 0.13) - (velho ? 0.06 : 0.025) * monte(u, 0.72, 0.2) * monte(v, -0.45, 0.14) + 0.042 * monte(a, 0, 0.026 * k) * monte(v, -0.53, 0.13) + (homem ? 0.06 : 0.035) * monte(a, 0, 0.022 * k) * monte(v, -0.87, 0.1))
    return RZ * oval(v) * FRENTE(v) * Math.pow(1 - Math.pow(u, n), 1 / n) + mundo
  }
  // A point of the skull at angle `g` around (PI/2 is the face) and latitude `f`. The jaw climbs from the chin to the ear.
  const ponto = (g, f, e = 1) => {
    const c = Math.cos(g), s = Math.sin(g), v = lado(Math.sin(f)), n = CANTO(v), W = RX * oval(v) * LARGURA(v), x = Math.sign(c) * W * Math.pow(Math.abs(c), 2 / (s > 0 ? n : 2.2))
    const z = s > 0 ? face(x, v) : -RZ * oval(v) * NUCA(v) * Math.pow(-s, 2 / 2.2)
    const sobe = 0.3 * RY * suave(-0.4, -1, v) * Math.min(1.3, 1 - Math.min(1, z / (RZ * 0.62)))
    return [x * e, hc + (v * RY + sobe) * e, z * e]
  }
  const rosto = (x, y) => face(x, lado((y - hc) / RY)) // the surface of the face straight ahead of (x, y)
  const SEG = [20, 12, 7][nivel], FIL = [14, 8, 5][nivel]
  // A patch of the skull, pushed out by `e`, between two latitudes that vary around the head.
  function casco({ de, ate = () => PI / 2, e, cor, peso = 'cabeca', arco = null, seg = SEG, filas = Math.max(3, FIL >> 1), dz = 0, dy = 0, junta = 0, passo = null }) {
    const a0 = arco ? arco[0] : 0, a1 = arco ? arco[1] : PI * 2, n = arco ? seg + 1 : seg, base = F.n
    for (let j = 0; j <= filas; j++) for (let i = 0; i < n; i++) {
      // `junta` gathers the columns on the face.
      const u = a0 + ((a1 - a0) * i) / seg, g = junta ? u - junta * Math.sin(u - PI / 2) : u, t = j / filas, f = passo ? passo(t) : de(g) + (ate(g) - de(g)) * t, q = ponto(g, f, typeof e === 'function' ? e(g, t, f) : e)
      F.v(q[0], q[1] + dy, q[2] + dz, typeof cor === 'function' ? cor(u, t, f, g) : cor, typeof peso === 'function' ? peso(g, t, f) : peso)
    }
    for (let j = 0; j < filas; j++) for (let i = 0; i < seg; i++) {
      const a = base + j * n + i, b = base + j * n + ((i + 1) % n), c = a + n, d = b + n
      F.tri(a, c, b); F.tri(b, c, d)
    }
  }
  const pele = r.pele, rosa = misturar(pele, 0xc8504a, 0.22), barbaRala = misturar(pele, r.cabelo, 0.42)
  const corRosto = (_, t, f, g) => {
    const s = Math.sin(g), c = Math.abs(Math.cos(g))
    let cor = pele
    if (nivel < 2 && s > 0.45 && f < 0.02 && f > -0.55 && c > 0.3 && c < 0.72) cor = misturar(pele, rosa, 0.35)
    if (r.sardas && s > 0.75 && f > -0.2 && f < 0.1 && ((Math.floor(g * 9) + Math.floor(f * 13)) & 1)) cor = sombrear(pele, 0.82)
    if (r.barbaTipo === 'porFazer' && s > 0.05 && f < -0.42) cor = barbaRala
    return f < -1.2 ? sombrear(cor, 0.84) : cor
  }
  // The rows bunch up below the hairline: under hair and hats the skull is not seen.
  { const topo = [0.9, 0.8, 0][nivel], filas = [15, 8, 5][nivel], passo = (t) => { const p = (filas - 2) / filas; return topo && t > p ? topo + (PI / 2 - 0.01 - topo) * ((t - p) / (1 - p)) : topo ? -PI / 2 + 0.03 + (topo + PI / 2 - 0.03) * (t / p) : -PI / 2 + 0.03 + (PI - 0.04) * t }
    const calvo = r.penteado === 'calvo' || r.penteado === 'raspado'
    casco({ e: 1, cor: corRosto, filas, seg: [24, 12, 7][nivel], junta: 0.42, passo: calvo ? (t) => -PI / 2 + 0.03 + (PI - 0.04) * t : passo }) }
  const ot = (0.55 + 0.45 * r.olho.tam) * k * 1.06
  if (nivel === 0) {
    const caido = velho ? 0.0045 : 0.0016
    for (const d of [-1, 1]) {
      const x = d * sep, z0 = rosto(x, oy), rx = 0.0178 * ot, ry = 0.0106 * ot
      let canto = 0.001 * quadro - 0.0014
      const cima = (a) => 1 - 0.42 * a * a - 0.13 * a - caido / ry
      // The eye is a shallow dome lying in its hollow: `a` and `b` go from -1 to 1 across it and up it.
      const olho = (a, b, fora = 0) => { const px = x + d * a * rx, py = oy + b * ry + a * canto, oco = Math.max(z0, rosto(px, py)); return [px, py, oco + 0.0015 + 0.0045 * Math.max(0, 1 - a * a * 0.8 - b * b * 0.5) + fora] }
      // Seen from above, as the game shows people, the outer end of a level lid climbs into a frown: it is lowered by what the camera adds.
      const [de, ate] = [olho(-0.7, cima(-0.7)), olho(0.95, cima(0.95))]
      canto -= Math.max(0, (ate[1] - de[1]) - (ate[2] - de[2]) * 0.71 - 0.0002) / 1.65
      const leque = (aneis, seg, meio, corMeio, peso) => { const c = F.v(...meio, corMeio, peso); let antes = null; for (const [de, cor] of aneis) { const b = F.n; for (let i = 0; i < seg; i++) F.v(...de((i / seg) * PI * 2), cor, peso); for (let i = 0; i < seg; i++) { const n = (i + 1) % seg; if (antes === null) F.tri(c, b + i, b + n); else { F.tri(antes + i, b + i, b + n); F.tri(antes + i, b + n, antes + n) } } antes = b } }
      const branco = misturar(pele, 0xf3ece2, 0.76), iris = misturar(r.olho.cor, 0x140c08, 0.12)
      leque([[(g) => olho(Math.cos(g) * d, Math.sin(g) * (1 - 0.3 * Math.cos(g) ** 2)), branco]], 10, olho(0, 0), branco, 'cabeca')
      const ri = 0.0098 * ot, bola = (q, fora) => (g) => { const a = (Math.cos(g) * ri * q) / rx, b = (Math.sin(g) * ri * q) / ry; return olho(a * d, b, fora) }
      leque([[bola(0.4, 0.0032), 0x1a110d], [bola(0.5, 0.0032), iris], [bola(1, 0.0026), sombrear(iris, 0.72)]], 8, olho(0, 0, 0.0034), 0x1a110d, 'olhos')
      // Upper lid: a fold of skin from under the brow to the lashes. Its edge comes down over the eye when it blinks.
      const base = F.n
      for (const [t, w] of [[0, 'cabeca'], [0.6, ['palpebras', 'cabeca', 0.45]], [1, 'palpebras']]) for (let i = 0; i < 6; i++) { const a = (i / 5) * 2.1 - 1.05, b = cima(a) + (1 - t) * 0.75, p = olho(a, b); F.v(p[0], p[1], t === 1 ? p[2] + 0.004 : t ? (p[2] + rosto(p[0], p[1])) / 2 + 0.003 : rosto(p[0], p[1]) - 0.001, sombrear(pele, t ? 0.95 : 0.99), w) }
      for (let t = 0; t < 2; t++) for (let i = 0; i < 5; i++) { const a = base + t * 6 + i, b = a + 1, c = a + 6, e = b + 6; if (d > 0) { F.tri(a, c, b); F.tri(b, c, e) } else { F.tri(a, b, c); F.tri(b, e, c) } }
      F.parte('cilio', () => F.anel(Array.from({ length: 5 }, (_, i) => { const a = (i / 4) * 1.85 - 0.8, p = olho(a, cima(a)); return { p: [p[0], p[1], p[2] + 0.0045], rx: (r.fem ? 0.0021 : 0.0015) * ot * (1 - 0.5 * a * a), rz: 0.0016, u: [0, 1, 0], v: [0, 0, 1] } }), 4, { cor: r.fem ? 0x2a1a14 : misturar(pele, 0x2a1a14, 0.7), peso: 'palpebras', pontaA: true, pontaB: true }))
    }
  } else for (const d of [-1, 1]) F.bola([d * sep, oy, rosto(d * sep, oy) + 0.003], (nivel === 1 ? 0.0115 : 0.0145) * ot, (nivel === 1 ? 0.0115 : 0.0145) * ot, 0.006, 0x241812, 'cabeca', nivel === 1 ? 6 : 4, nivel === 1 ? 3 : 2)
  // Brows
  if (nivel < 2) {
    const by = oy + (0.031 + r.sobrancelha.alta * 0.8) * k, corB = sombrear(r.cabelo, r.idade === 'idoso' ? 0.95 : 0.82)
    // The game looks down on people, and seen from above the outer end of a brow, which lies further back on the face, rides up
    // into a frown: it drops by what the camera would add to it.
    const fundo = rosto(sep - 0.019 * k, by)
    for (const d of [-1, 1]) F.parte('sobrancelha', () => F.anel(Array.from({ length: nivel ? 3 : 5 }, (_, i) => { const u = i / (nivel ? 2 : 4) - 0.5, x = d * (sep + u * 0.038 * k), alto = by - u * u * 0.014 - u * r.sobrancelha.queda * 0.012, y = alto - Math.max(0, fundo - rosto(x, alto)) * 0.84; return { p: [x, y, rosto(x, y) + 0.003], rx: 0.0048 * r.sobrancelha.grossa * k * (1 - Math.abs(u) * 0.8), rz: 0.0045, u: [0, 1, 0], v: [0, 0, 1] } }), 5, { cor: corB, peso: 'sobrancelhas', pontaA: true, pontaB: true }))
  }
  // Nose: a bridge running down to the tip, each kind with its own profile.
  const n = r.nariz, nt = n.tam * k * 0.95
  const [ponta, sai, larg] = { bola: [-0.036, 0.021, 0.0165], reto: [-0.039, 0.022, 0.013], arrebitado: [-0.031, 0.0195, 0.0135], grande: [-0.042, 0.027, 0.017], largo: [-0.036, 0.0185, 0.02] }[n.tipo]
  if (nivel < 2) {
    const ty = hc + ponta * k, raiz = oy + 0.02 * k, corN = misturar(pele, rosa, 0.08)
    // Slices across the nose, from the brow it grows out of down to the lip: width, how far it stands out, and how deep it sits.
    const fatia = (y, rx, para, cor = pele) => { const z = rosto(0, y); return { p: [0, y, z - 0.006], rx, rz: 0.006 + para, cor } }
    F.anel([fatia(raiz, 0.0085 * k, -0.0012), fatia(oy + 0.002 * k, 0.0062 * k, 0.005 * nt), fatia((oy + ty) / 2, 0.0078 * nt, sai * 0.62 * nt), fatia(ty + 0.004 * nt, larg * 0.82 * nt, sai * nt, corN), fatia(ty - 0.004 * nt, larg * nt, sai * 0.86 * nt, corN), fatia(ty - 0.0105 * nt, larg * 0.72 * nt, 0.003, sombrear(pele, 0.85))].filter((_, i) => !nivel || i !== 1), nivel ? 6 : 9, { cor: pele, peso: 'cabeca', pontaB: true })
  }
  // Mouth: two lips following a smile or a frown, the lower one on the jaw.
  const my = hc - 0.53 * RY, ml = 0.053 * k * r.boca.larga, labio = misturar(pele, 0x9a2f34, r.fem ? 0.4 : 0.24)
  const curva = (u) => my + (0.1 + r.boca.sorriso * 0.6) * 0.016 * k * (u * u * 4 - 0.35)
  const fio = (dy, alto2, cor, peso, rz = 0.004, alt = alto2 * 1.3) => F.anel(Array.from({ length: [7, 4, 2][nivel] }, (_, i) => { const u = i / ([7, 4, 2][nivel] - 1) - 0.5, x = u * ml, y = curva(u) + dy; return { p: [x, y, rosto(x, y) + 0.0012], rx: alt * (1 - u * u * 3) + 0.0006, rz: rz * 0.8, u: [0, 1, 0], v: [0, 0, 1] } }), nivel ? 4 : 6, { cor, peso, pontaA: true, pontaB: true })
  if (nivel === 0) { fio(0.0028 * r.boca.cheia, 0.0026 * r.boca.cheia, labio, 'cabeca'); fio(-0.0042 * r.boca.cheia, 0.003 * r.boca.cheia, misturar(labio, pele, 0.25), 'maxila'); fio(-0.0004, 0.0016, 0x4a1c1c, 'cabeca', 0.0048) } else fio(0, 0.0042, sombrear(labio, 0.8), 'cabeca')
  // Ears, unless cloth covers them
  const pano = r.chapeu === 'lenco' || r.chapeu === 'capuz'
  if (nivel < 2 && !pano) for (const d of [-1, 1]) {
    const q = [d * RX * LARGURA(0) * 0.99, hc - 0.002 * k, -0.01 * k], o = k * r.orelha
    F.bola([q[0] + d * 0.004 * o, q[1], q[2]], 0.008 * o, 0.025 * o, 0.0155 * o, pele | FINA, 'cabeca', nivel ? 6 : 8, 4)
    if (nivel === 0) F.bola([q[0] + d * 0.0105 * o, q[1] + 0.001, q[2] + 0.003], 0.003 * o, 0.015 * o, 0.0085 * o, sombrear(rosa, 0.85) | FINA, 'cabeca', 6, 3)
  }

  // --- hair ---
  const hair = r.cabelo, fios = (g, t) => sombrear(hair, 0.9 + 0.22 * ((Math.floor((g / (PI * 2)) * [20, 12, 7][nivel] + 0.5) & 1) && t < 0.9 ? 1 : 0) * 0.6)
  const frente = (g) => suave(0.35, 0.95, Math.sin(g)), tras = (g) => suave(0.2, -0.8, Math.sin(g))
  // Where the hair stops: high on the forehead, at the ear on the sides, at the nape behind.
  const linha = (testa, lado, nuca) => (g) => lado + (testa - lado) * frente(g) + (nuca - lado) * tras(g)
  const sob = r.chapeu && r.chapeu !== 'faixa', cheia = sob ? 1.05 : 1.1
  // Hair and cloth lie on the skin at their edge and thicken away from it.
  const assenta = (corpo, borda = 1.02) => (g, t) => borda + (corpo - borda) * suave(0, 0.35, t), e = assenta(cheia)
  const p = r.penteado
  if (pano) { /* nothing of it shows under the cloth */ }
  else if (p === 'calvo') casco({ de: linha(0.9, -0.1, -0.55), ate: linha(0.2, 0.25, 0.28), arco: [PI * 0.82, PI * 2.18], e: (g, t) => 1.012 + 0.035 * Math.sin(t * PI), cor: fios })
  else if (p === 'raspado') casco({ de: linha(0.62, 0.02, -0.5), e: 1.036, cor: misturar(pele, hair, 0.72) })
  else if (p === 'crespo') casco({ de: linha(0.62, sob ? 0.05 : -0.1, -0.55), e: (g, t, f) => assenta(sob && f > 0.55 ? 1.05 : 1.2, 1.03)(g, t) + (nivel < 2 ? 0.045 * Math.sin(g * 7 + f * 9) * Math.cos(f * 6 - g * 4) : 0), cor: (g, t, f) => sombrear(hair, Math.sin(g * 7 + f * 9) > 0.3 ? 1.1 : 0.92), filas: FIL })
  else {
    const longo = p === 'longo' || p === 'medio'
    casco({ de: linha(r.fem ? 0.5 : 0.6, longo ? -0.75 : r.fem ? -0.3 : 0.0, longo ? -1.0 : -0.62), e: (g, t) => (p === 'topete' && !sob ? e(g, t) + frente(g) * Math.max(0, 1 - Math.abs(t - 0.4) * 2) * 0.2 : longo ? e(g, t) + 0.05 * (1 - t) * (1 - frente(g)) : e(g, t)), cor: fios, filas: FIL - 2 })
  }
  const atras = -RZ * 1.02, queda = (c) => ['cabeca', 'cabelo', c]
  if (p === 'longo') F.anel([{ p: [0, hc + 0.02 * k, atras + 0.045 * k], rx: RX * 1.08, rz: 0.045 * k, peso: 'cabeca' }, { p: [0, hc - 0.08 * k, atras + 0.025 * k], rx: RX * 1.02, rz: 0.04 * k, peso: queda(0.6) }, { p: [0, hc - 0.19 * k, atras + 0.02 * k], rx: RX * 0.8, rz: 0.028 * k, peso: queda(0.15), r: (g) => 1 + 0.08 * Math.cos(g * 6) }], [14, 8, 5][nivel], { cor: (c, s, g) => sombrear(hair, Math.cos(g * 6) > 0 ? 1.05 : 0.9), pontaB: true })
  // How far back hair has to hang at height `y` to clear the shawl, the cloak or the back under it.
  const costas = ['tranca', 'duasTrancas', 'rabo'].includes(p) ? F.pano(['tronco', 'gola', 'colete', 'manto', 'xale', 'toalha']) : null
  const livre = (y, raio) => Math.min(...[-0.05, 0, 0.05].map((x) => F.fundo(costas, x, y) - raio - 0.014 - r.curva * 0.06)), cestoAlto = r.cesto || r.mochila ? m.ombroY + 0.05 : 0
  if (p === 'coque') { F.bola([0, hc + 0.035 * k, atras - 0.012], 0.058 * k, 0.055 * k, 0.047 * k, hair, 'cabeca', [10, 7, 5][nivel], [6, 4, 3][nivel]); if (nivel === 0) F.bola([0, hc + 0.035 * k, atras - 0.052], 0.022, 0.022, 0.012, sombrear(hair, 0.75), 'cabeca', 6, 3) }
  // One plait: a single soft cord that swells and leans to a side with every turn, not a string of beads.
  const tranca = (x, y0, z0, comp, peso0, z1 = z0, chega = 1) => {
    const voltas = [6, 4, 2][nivel], n = voltas * 2 + 1
    // The roots follow the head, the ends rest on the chest or on the shawl at the back.
    // The tie moves with the last turn of the plait.
    const peso = (t) => {
      if (!x && r.xale == null) return queda(peso0 * (1 - t))
      const peito = x ? 0.85 * suave(0.15, 0.85, t) : 0.6 * suave(0.35, 1, t)
      const cabeca = peso0 * (1 - t) * (1 - peito)
      return ['cabeca', 'peito', 'cabelo', cabeca, peito]
    }
    F.parte('tranca', () => F.anel(Array.from({ length: n }, (_, i) => {
      const t = i / (n - 1), cheia = i & 1, lado = cheia ? ((i >> 1) & 1 ? 1 : -1) : 0, raio = 0.032 * k * (1 - t * 0.45) * (cheia ? 1 : i === 0 || i === n - 1 ? 0.55 : 0.86)
      return { p: [x * (1 + t * 0.15) + lado * 0.005 * k, y0 + 0.02 * k - (comp + 0.02 * k) * t, z0 + (z1 - z0) * Math.min(1, t / chega) - (z1 > z0 ? 0 : 0.018) * Math.sin(t * PI)], rx: raio, rz: raio * 0.84, cor: sombrear(hair, cheia ? ((i >> 1) & 1 ? 1.08 : 0.98) : 0.82), peso: peso(t) }
    }), [9, 6, 5][nivel], { pontaA: true, pontaB: true }))
    F.bola([x * 1.16, y0 - comp - 0.006, z1], 0.012, 0.016, 0.012, r.faixa, peso(1), [8, 6, 4][nivel], [4, 3, 2][nivel])
  }
  if (p === 'tranca') { const y0 = hc - 0.03 * k, comp = Math.min(0.2 * k, y0 - cestoAlto); tranca(0, y0, atras - 0.004, comp, 0.85, Math.min(atras - 0.004, livre(y0 - comp, 0.02 * k))) }
  // One at each side falls forward over the shoulder and lies on the chest.
  if (p === 'duasTrancas') for (const d of [-1, 1]) {
    const x = d * RX * 0.86, y0 = hc - 0.05 * k, comp = 0.17 * k, z = (t, r) => Math.max(...[-0.02, 0, 0.02].map((q) => F.frente(costas, x * (1 + t * 0.15) + q, y0 - comp * t))) + r * k + 0.017
    tranca(x, y0, -0.02, comp, 0.8, Math.max(z(1, 0.018), z(0.8, 0.022), z(0.6, 0.026)), 0.62)
  }
  if (p === 'rabo') {
    // Gathered in a band, it swells, bends down under its own weight and thins out to a soft round tip.
    F.bola([0, hc + 0.012, atras - 0.004], 0.022 * k, 0.021 * k, 0.018 * k, r.faixa, 'cabeca', [9, 6, 4][nivel], [4, 3, 2][nivel])
    const n = [11, 6, 3][nivel], A = [hc + 0.012, atras - 0.012 * k], C = [hc - 0.005 * k, Math.min(atras - 0.066 * k, livre(hc - 0.12 * k, 0.03 * k))], fim = Math.max(cestoAlto, hc - 0.145 * k), D = [fim, Math.min(atras - 0.034 * k, livre(fim, 0.012 * k))]
    F.parte('rabo', () => F.anel(Array.from({ length: n }, (_, i) => {
      const t = 1 - (1 - i / (n - 1)) ** 1.5, u = 1 - t, y = u * u * A[0] + 2 * u * t * C[0] + t * t * D[0], z = u * u * A[1] + 2 * u * t * C[1] + t * t * D[1], dy = 2 * (u * (C[0] - A[0]) + t * (D[0] - C[0])), dz = 2 * (u * (C[1] - A[1]) + t * (D[1] - C[1])), l = Math.hypot(dy, dz)
      const raio = 0.034 * k * Math.sqrt(Math.max(0.008, 1 - t ** 5)) * (0.6 + 0.4 * suave(0, 0.3, t)) * (1 - 0.42 * t)
      return { p: [0, y, z], rx: raio, rz: raio * 0.84, u: [1, 0, 0], v: [0, -dz / l, dy / l], peso: queda(0.95 * (1 - t)) }
    }), [11, 7, 4][nivel], { cor: (c, s, g) => sombrear(hair, 1 + 0.07 * Math.cos(g * 5)), pontaA: true, pontaB: true }))
  }
  // --- beard ---
  const b = r.barbaTipo
  if (b && b !== 'porFazer') {
    const corB = (g, t) => sombrear(hair, Math.floor(g * 11) & 1 ? 1.06 : 0.92), queixoY = hc - RY * 0.96
    if (b !== 'bigode') {
      // Beards lie on the skin all along their edge; a goatee ends under the chin.
      const so = b === 'cavanhaque', arco = so ? [PI * 0.3, PI * 0.7] : [PI * 0.03, PI * 0.97], topo = (g) => (so ? -0.8 : -0.76 + 0.62 * suave(0.45, 0.95, Math.abs(Math.cos(g))))
      casco({ arco, de: () => (so ? -1.36 : -PI / 2 + 0.06), ate: topo, e: (g, t) => 1.012 + (so ? 0.1 : b === 'curta' ? 0.045 : 0.1) * Math.sqrt(Math.sin(Math.min(1, t * (so ? 1 : 0.6) + (so ? 0 : 0.4)) * PI) + 1e-9) * (so ? Math.sqrt(Math.max(0, Math.sin(((g - arco[0]) / (arco[1] - arco[0])) * PI))) : 1), cor: corB, seg: [14, 9, 5][nivel], filas: [5, 3, 2][nivel] })
      if (b === 'cheia' || b === 'longa') { const L = (b === 'longa' ? 0.14 : 0.05) * k; F.anel([{ p: [0, queixoY + 0.02, RZ * 0.55], rx: RX * 0.62, rz: 0.04 * k, peso: 'maxila' }, { p: [0, queixoY - L * 0.4, RZ * 0.62], rx: RX * 0.45, rz: 0.035 * k, peso: 'maxila' }, { p: [0, queixoY - L, RZ * 0.55], rx: 0.008, rz: 0.008, peso: 'maxila' }], [12, 8, 4][nivel], { cor: (c, s, g) => corB(g * 2), pontaA: true }) }
    }
    const my2 = my + 0.014 * k, g2 = b === 'bigode' ? 1.35 : 1
    for (const d of [-1, 1]) F.anel(Array.from({ length: 4 }, (_, i) => { const u = i / 3, x = d * (0.003 + u * ml * 0.66 * g2), y = my2 - u * u * 0.018 * g2 + (b === 'bigode' && i === 3 ? 0.006 : 0); return { p: [x, y, rosto(x, y) + 0.006], rx: 0.0085 * k * g2 * (1 - u * 0.75), rz: 0.007, u: [0, 1, 0], v: [0, 0, 1] } }), [6, 4, 4][nivel], { cor: corB(d), peso: 'cabeca', pontaA: true, pontaB: true })
  }

  // --- what is worn on the head ---
  const ch = r.chapeu, cc = r.chapeucor, palha = 0xd9b968
  const aro = (y, rx, rz, cor, inclina = 0) => ({ p: [0, hc + (y + 0.008) * k, inclina * k], rx: (rx * 0.8 + Math.max(0, rx - 0.13) * 0.5) * k * (1 + 0.075 * largo), rz: rz * 0.94 * k, cor, dy: ergue })
  // Brims ride back on the head, so the face stays in sight from above.
  let ergue
  const copa = (aneis, seg = [40, 13, 7][nivel], o = {}) => F.anel(aneis, seg, { peso: 'cabeca', ...o })
  if (ch === 'palha' || ch === 'veu') {
    ergue = (g, c, s) => s * 0.032 * k
    const trama = (base) => (c, s, g) => sombrear(base, Math.floor(g * 7) & 1 && nivel < 2 ? 0.92 : 1.02)
    copa([aro(0.052, 0.182, 0.188, trama(palha)), aro(0.072, 0.175, 0.18, trama(palha)), aro(0.085, 0.128, 0.132, trama(palha)), aro(0.066, 0.182, 0.188, sombrear(palha, 0.72))].slice(0, 3), undefined, { cor: palha })
    copa([aro(0.04, 0.18, 0.186, sombrear(palha, 0.7)), aro(0.052, 0.182, 0.188, palha)])
    copa([aro(0.07, 0.128, 0.132, r.faixa), aro(0.102, 0.124, 0.128, r.faixa), aro(0.103, 0.123, 0.127, trama(palha)), aro(0.16, 0.108, 0.112, trama(palha)), aro(0.182, 0.06, 0.064, trama(palha))], undefined, { pontaB: true })
    ergue = undefined
    if (ch === 'veu') copa([aro(0.05, 0.165, 0.17, 0xf4efdd), { p: [0, hc - 0.09 * k, -0.012], rx: 0.135 * k, rz: 0.15 * k, cor: (c, s, g) => (Math.floor(g * 5) & 1 ? 0xf4efdd : 0xe6e0cc) }], [16, 10, 7][nivel], { arco: [PI * 0.95, PI * 2.05] })
  }
  if (ch === 'capacete') { casco({ de: () => 0.32, e: 1.2, cor: cc, filas: 4 }); copa([aro(0.038, 0.168, 0.182, sombrear(cc, 0.85), 0.012), aro(0.052, 0.14, 0.15, cc)]); copa([aro(0.13, 0.025, 0.12, cc), aro(0.165, 0.016, 0.07, cc)], 8, { pontaB: true }) }
  if (ch === 'boina') { copa([aro(0.062, 0.118, 0.122, sombrear(cc, 0.75)), aro(0.085, 0.138, 0.142, cc, -0.004), aro(0.118, 0.156, 0.165, cc, -0.008), aro(0.146, 0.12, 0.128, cc, -0.012), aro(0.158, 0.03, 0.033, sombrear(cc, 1.08), -0.015)], undefined, { pontaB: true }); copa([{ p: [0, hc + 0.07 * k, 0.094 * k], rx: 0.07 * k, rz: 0.034 * k }, { p: [0, hc + 0.082 * k, 0.088 * k], rx: 0.062 * k, rz: 0.03 * k }], 8, { cor: sombrear(cc, 0.85), pontaA: true, pontaB: true }) }
  if (ch === 'gorro') { const canela = (c, s, g) => sombrear(cc, Math.floor(g * 8) & 1 && nivel < 2 ? 0.86 : 1.02); copa([aro(0.045, 0.133, 0.137, canela), aro(0.092, 0.137, 0.141, canela), aro(0.093, 0.125, 0.129, cc), aro(0.155, 0.105, 0.108, cc, -0.012), aro(0.19, 0.055, 0.057, cc, -0.03), aro(0.2, 0.012, 0.012, cc, -0.045)], undefined, { pontaB: true }); if (nivel < 2) F.bola([0, hc + 0.208 * k, -0.052 * k], 0.028 * k, 0.026 * k, 0.028 * k, sombrear(cc, 1.15), 'cabeca', 7, 4) }
  if (ch === 'touca') copa([aro(0.055, 0.126, 0.13, 0xf1ede2), aro(0.098, 0.12, 0.124, 0xfbf8f0), aro(0.14, 0.158, 0.162, 0xfbf8f0), aro(0.19, 0.15, 0.152, 0xfbf8f0, -0.008), aro(0.215, 0.07, 0.072, 0xfbf8f0, -0.012)], undefined, { pontaB: true, cor: 0xfbf8f0, peso: 'cabeca' })
  if (ch === 'lenco') {
    F.parte('lenco', () => casco({ de: (g) => -0.5 + 0.98 * suave(-0.1, 0.98, Math.sin(g)), e: assenta(1.1, 1.045), cor: (g, t) => (t < 0.14 && nivel < 2 ? sombrear(cc, 0.8) : cc), filas: FIL >> 1 }))
    // Where a plait or a tail comes out from under it there is no room for the knot.
    if (!['tranca', 'rabo'].includes(p)) {
      // Fit the knot to the back of the actual cloth, including its coarser silhouettes.
      const y = hc - 0.04 * k, z = F.fundo(F.pano(['lenco']), 0, y) - 0.012
      F.parte('noLenco', () => F.bola([0, y, z], 0.028, 0.025, 0.022, sombrear(cc, 0.9), 'cabeca', 7, 4))
      for (const d of [-1, 1]) F.haste([d * 0.01, y - 0.005, z], [d * 0.045, hc - 0.15 * k, z - 0.005], 0.022 * k, 0.003, cc, ['cabeca', 'cabelo', 0.35], nivel ? 4 : 6)
    }
  }
  if (ch === 'faixa') casco({ de: linha(0.42, 0.18, -0.12), ate: linha(0.68, 0.44, 0.14), e: p === 'calvo' || p === 'raspado' ? 1.075 : 1.12, cor: cc, filas: 2 })
  if (ch === 'capuz') casco({ de: (g) => -1.1 + 1.68 * suave(0.3, 0.92, Math.sin(g)), e: (g, t, f) => assenta(1.17, 1.07)(g, t) + 0.05 * (1 - frente(g)) * Math.max(0, 1 - Math.abs(f)), cor: (g, t) => (t < 0.12 && nivel < 2 ? sombrear(cc, 0.75) : cc), filas: FIL - 2, dz: -0.006 })
}
