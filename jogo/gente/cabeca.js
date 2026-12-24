// Head, face, hair, beard and hats. Everything here sits on the head bone, measured from the middle of the head.
import { sombrear, misturar } from './forma.js'

const PI = Math.PI, suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

export function cabeca(F, r, m, nivel) {
  const k = r.cabecaT, R = 0.118 * k, hc = m.hc, { largo, alto, queixo, bochecha } = r.rosto
  const RX = R * largo * 0.97, RY = R * alto * 1.04, RZ = R * 0.98
  // A point of the skull at angle `g` around (PI/2 is the face) and latitude `f`.
  const ponto = (g, f, e = 1) => {
    const c = Math.cos(g), s = Math.sin(g), baixo = suave(0.1, -1.1, f), frente = Math.max(0, s)
    // The jaw narrows towards the chin, the chin comes a little forward and the cheeks fill out.
    const w = 1 - baixo * (1 - queixo * 0.78) + Math.exp(-(((f + 0.3) / 0.35) ** 2)) * (bochecha - 1) * frente * 1.4
    const cf = Math.cos(f)
    return [c * RX * cf * w * e, hc + Math.sin(f) * RY * e, (s * RZ * cf * (1 - baixo * 0.12 * (1 - frente)) + baixo * frente * 0.014 * k) * e]
  }
  const SEG = [20, 12, 7][nivel], FIL = [14, 8, 5][nivel]
  // A patch of the skull, pushed out by `e`, between two latitudes that vary around the head.
  function casco({ de, ate = () => PI / 2, e, cor, peso = 'cabeca', arco = null, seg = SEG, filas = Math.max(3, FIL >> 1), dz = 0, dy = 0 }) {
    const a0 = arco ? arco[0] : 0, a1 = arco ? arco[1] : PI * 2, n = arco ? seg + 1 : seg, base = F.n
    for (let j = 0; j <= filas; j++) for (let i = 0; i < n; i++) {
      const g = a0 + ((a1 - a0) * i) / seg, t = j / filas, f = de(g) + (ate(g) - de(g)) * t, q = ponto(g, f, typeof e === 'function' ? e(g, t, f) : e)
      F.v(q[0], q[1] + dy, q[2] + dz, typeof cor === 'function' ? cor(g, t, f) : cor, typeof peso === 'function' ? peso(g, t, f) : peso)
    }
    for (let j = 0; j < filas; j++) for (let i = 0; i < seg; i++) {
      const a = base + j * n + i, b = base + j * n + ((i + 1) % n), c = a + n, d = b + n
      F.tri(a, c, b); F.tri(b, c, d)
    }
  }
  const pele = r.pele, rosa = misturar(pele, 0xc8504a, 0.3), barbaRala = misturar(pele, r.cabelo, 0.42)
  const corRosto = (g, t, f) => {
    const s = Math.sin(g), c = Math.cos(g)
    let cor = pele
    if (nivel < 2 && s > 0.45 && f < 0.02 && f > -0.55 && Math.abs(c) > 0.3 && Math.abs(c) < 0.72) cor = misturar(pele, rosa, 0.45)
    if (r.barbaTipo === 'porFazer' && s > 0.05 && f < -0.32) cor = barbaRala
    if (r.sardas && s > 0.75 && f > -0.2 && f < 0.1 && ((Math.floor(g * 9) + Math.floor(f * 13)) & 1)) cor = sombrear(pele, 0.82)
    return f < -1 ? sombrear(cor, 0.84) : cor
  }
  casco({ de: () => -PI / 2 + 0.02, ate: () => PI / 2 - 0.01, e: 1, cor: corRosto, filas: FIL })
  const rosto = (x, y) => { // the surface of the face straight ahead of (x, y)
    const f = Math.asin(Math.max(-0.95, Math.min(0.95, (y - hc) / RY))), cf = Math.cos(f), c = Math.max(-0.95, Math.min(0.95, x / (RX * cf))), g = Math.acos(c)
    return ponto(g, f)[2]
  }
  const sep = 0.042 * k * r.olho.sep, oy = hc + (0.014 + r.olho.alto) * k, ot = r.olho.tam * k
  if (nivel === 0) {
    for (const d of [-1, 1]) {
      const x = d * sep, z = rosto(x, oy) - 0.002
      F.bola([x, oy, z], 0.0185 * ot, 0.0135 * ot, 0.006, 0xf3eee6, 'cabeca', 8, 4)
      F.bola([x - d * 0.001, oy - 0.0005, z + 0.0052], 0.0092 * ot, 0.0108 * ot, 0.004, r.olho.cor, 'olhos', 8, 4)
      F.bola([x - d * 0.001 + 0.003, oy + 0.0035, z + 0.0095], 0.0024 * ot, 0.0024 * ot, 0.0015, 0xfffaf0, 'olhos', 5, 3)
      // Upper lid with a darker edge for lashes; it drops when the eyes blink.
      const lid = (dy, rz, cor, alt) => F.anel(Array.from({ length: 5 }, (_, i) => { const u = i / 4 - 0.5, px = x + u * 0.042 * ot, alto = oy + dy * ot - u * u * 0.022 * ot, py = alto - Math.max(0, rosto(x - d * 0.021 * ot, alto) - rosto(px, alto)) * 0.8; return { p: [px, py, rosto(px, py) + rz], rx: alt, rz: 0.0035, u: [0, 1, 0], v: [0, 0, 1] } }), 5, { cor, peso: 'palpebras', pontaA: true, pontaB: true })
      lid(0.019, 0.006, sombrear(pele, 0.93), 0.0048)
      F.parte('cilio', () => lid(0.0146, 0.0085, r.fem ? 0x2a1a14 : misturar(pele, 0x2a1a14, 0.55), r.fem ? 0.0024 : 0.0017))
    }
  } else for (const d of [-1, 1]) F.bola([d * sep, oy, rosto(d * sep, oy) + 0.001], (nivel === 1 ? 0.013 : 0.018) * ot, (nivel === 1 ? 0.015 : 0.02) * ot, 0.006, 0x241812, 'cabeca', nivel === 1 ? 6 : 4, nivel === 1 ? 3 : 2)
  // Brows
  if (nivel < 2) {
    const by = oy + (0.034 + r.sobrancelha.alta) * k * Math.max(1, r.olho.tam * 0.95), corB = sombrear(r.cabelo, r.idade === 'idoso' ? 0.95 : 0.82)
    // The game looks down on people, and seen from above the outer end of a brow, which lies further back on the face, rides up
    // into a frown: it drops by what the camera would add to it.
    const fundo = rosto(sep - 0.021 * k, by)
    for (const d of [-1, 1]) F.parte('sobrancelha', () => F.anel(Array.from({ length: nivel ? 3 : 5 }, (_, i) => { const u = i / (nivel ? 2 : 4) - 0.5, x = d * (sep + u * 0.042 * k), alto = by - u * u * 0.024 - u * r.sobrancelha.queda * 0.012, y = alto - Math.max(0, fundo - rosto(x, alto)) * 0.8; return { p: [x, y, rosto(x, y) + 0.003], rx: 0.0048 * r.sobrancelha.grossa * k * (1 - Math.abs(u) * 0.8), rz: 0.0045, u: [0, 1, 0], v: [0, 0, 1] } }), 5, { cor: corB, peso: 'sobrancelhas', pontaA: true, pontaB: true }))
  }
  // Nose: a bridge running down to the tip, each kind with its own profile.
  const n = r.nariz, nt = n.tam * k
  const [ponta, sai, larg] = { bola: [-0.028, 0.02, 0.019], reto: [-0.03, 0.021, 0.0135], arrebitado: [-0.021, 0.019, 0.0145], grande: [-0.036, 0.028, 0.019], largo: [-0.028, 0.017, 0.024] }[n.tipo]
  if (nivel < 2) {
    const ty = hc + ponta * k, zt = rosto(0, ty), corN = misturar(pele, rosa, 0.25)
    F.anel([
      { p: [0, oy + 0.004, rosto(0, oy) - 0.006], rx: 0.006 * nt, rz: 0.006 * nt },
      { p: [0, (oy + ty) / 2, rosto(0, (oy + ty) / 2) + sai * 0.3 * nt - 0.004], rx: 0.0085 * nt, rz: 0.009 * nt },
      { p: [0, ty + 0.002, zt + sai * nt * 0.55], rx: larg * nt, rz: sai * nt * 0.55, cor: corN },
      { p: [0, ty - 0.008 * nt, zt + sai * nt * 0.35], rx: larg * nt * 0.8, rz: sai * nt * 0.4, cor: corN },
      { p: [0, ty - 0.012 * nt, zt - 0.004], rx: larg * nt * 0.4, rz: 0.006, cor: sombrear(pele, 0.85) },
    ], nivel ? 6 : 10, { cor: pele, peso: 'cabeca', pontaA: true, pontaB: true })
  }
  // Mouth: two lips following a smile or a frown, the lower one on the jaw.
  const my = hc - 0.056 * k * (0.5 + alto / 2), ml = 0.052 * k * r.boca.larga, labio = misturar(pele, 0x9a2f34, r.fem ? 0.55 : 0.36)
  const curva = (u) => my + r.boca.sorriso * 0.016 * k * (u * u * 4 - 0.35)
  const fio = (dy, alto2, cor, peso, rz = 0.004, alt = alto2 * 1.3) => F.anel(Array.from({ length: [7, 4, 2][nivel] }, (_, i) => { const u = i / ([7, 4, 2][nivel] - 1) - 0.5, x = u * ml, y = curva(u) + dy; return { p: [x, y, rosto(x, y) + 0.0012], rx: alt * (1 - u * u * 3) + 0.0006, rz, u: [0, 1, 0], v: [0, 0, 1] } }), nivel ? 4 : 6, { cor, peso, pontaA: true, pontaB: true })
  if (nivel === 0) { fio(0.0028 * r.boca.cheia, 0.0033 * r.boca.cheia, labio, 'cabeca'); fio(-0.0042 * r.boca.cheia, 0.0038 * r.boca.cheia, misturar(labio, pele, 0.25), 'maxila'); fio(-0.0004, 0.0016, 0x4a1c1c, 'cabeca', 0.0048) } else fio(0, 0.0042, sombrear(labio, 0.8), 'cabeca')
  // Ears
  if (nivel < 2) for (const d of [-1, 1]) {
    const q = [d * (RX * 0.99), hc + 0.004 * k, -0.004]
    F.bola([q[0] + d * 0.006 * r.orelha, q[1], q[2]], 0.013 * k * r.orelha, 0.029 * k * r.orelha, 0.02 * k * r.orelha, pele, 'cabeca', nivel ? 6 : 8, 4)
    if (nivel === 0) F.bola([q[0] + d * 0.017 * r.orelha, q[1] - 0.002, q[2] + 0.004], 0.004, 0.015 * k * r.orelha, 0.01 * k, sombrear(rosa, 0.85), 'cabeca', 6, 3)
  }

  // --- hair ---
  const hair = r.cabelo, fios = (g, t) => sombrear(hair, 0.9 + 0.22 * ((Math.floor((g / (PI * 2)) * [20, 12, 7][nivel] + 0.5) & 1) && t < 0.9 ? 1 : 0) * 0.6)
  const frente = (g) => suave(0.35, 0.95, Math.sin(g)), tras = (g) => suave(0.2, -0.8, Math.sin(g))
  // Where the hair stops: high on the forehead, at the ear on the sides, at the nape behind.
  const linha = (testa, lado, nuca) => (g) => lado + (testa - lado) * frente(g) + (nuca - lado) * tras(g)
  const sob = r.chapeu && r.chapeu !== 'faixa', e = sob ? 1.055 : 1.085
  const p = r.penteado
  if (p === 'calvo') casco({ de: linha(0.9, -0.1, -0.55), ate: linha(0.2, 0.25, 0.28), arco: [PI * 0.82, PI * 2.18], e: 1.045, cor: fios })
  else if (p === 'raspado') casco({ de: linha(0.62, 0.02, -0.5), e: 1.022, cor: misturar(pele, hair, 0.72) })
  else if (p === 'crespo') casco({ de: linha(0.62, sob ? 0.05 : -0.1, -0.55), e: (g, t, f) => (sob && f > 0.55 ? 1.06 : 1.2) + (nivel < 2 ? 0.045 * Math.sin(g * 7 + f * 9) * Math.cos(f * 6 - g * 4) : 0), cor: (g, t, f) => sombrear(hair, Math.sin(g * 7 + f * 9) > 0.3 ? 1.1 : 0.92), filas: FIL })
  else {
    const longo = p === 'longo' || p === 'medio'
    casco({ de: linha(r.fem ? 0.5 : 0.6, longo ? -0.75 : r.fem ? -0.3 : 0.0, longo ? -1.0 : -0.62), e: (g, t) => (p === 'topete' && !sob ? e + frente(g) * Math.max(0, 1 - Math.abs(t - 0.4) * 2) * 0.22 : longo ? e + 0.04 * (1 - t) * (1 - frente(g)) : e), cor: fios, filas: FIL - 2 })
  }
  const atras = -RZ * 1.02, queda = (c) => ['cabeca', 'cabelo', c]
  if (p === 'longo') F.anel([{ p: [0, hc + 0.02 * k, atras + 0.045 * k], rx: RX * 1.08, rz: 0.045 * k, peso: 'cabeca' }, { p: [0, hc - 0.08 * k, atras + 0.025 * k], rx: RX * 1.02, rz: 0.04 * k, peso: queda(0.6) }, { p: [0, hc - 0.19 * k, atras + 0.02 * k], rx: RX * 0.8, rz: 0.028 * k, peso: queda(0.15), r: (g) => 1 + 0.08 * Math.cos(g * 6) }], [14, 8, 5][nivel], { cor: (c, s, g) => sombrear(hair, Math.cos(g * 6) > 0 ? 1.05 : 0.9), pontaB: true })
  if (p === 'coque') { F.bola([0, hc + 0.035 * k, atras - 0.012], 0.058 * k, 0.055 * k, 0.047 * k, hair, 'cabeca', [10, 7, 5][nivel], [6, 4, 3][nivel]); if (nivel === 0) F.bola([0, hc + 0.035 * k, atras - 0.052], 0.022, 0.022, 0.012, sombrear(hair, 0.75), 'cabeca', 6, 3) }
  const tranca = (x, y0, z0, comp, peso0) => {
    const q = [6, 4, 2][nivel]
    for (let i = 0; i < q; i++) { const t = i / q, w = peso0 * (1 - t); F.bola([x * (1 + t * 0.15) + (i % 2 ? 0.007 : -0.007), y0 - comp * t, z0 - 0.018 * Math.sin(t * PI)], 0.034 * k * (1 - t * 0.5), (comp / q) * 0.75, 0.028 * k * (1 - t * 0.4), sombrear(hair, i % 2 ? 1.1 : 0.9), queda(w), [8, 6, 5][nivel], 4) }
    F.bola([x * 1.17, y0 - comp - 0.012, z0], 0.012, 0.016, 0.012, r.faixa, queda(0), 6, 3)
  }
  if (p === 'tranca') tranca(0, hc - 0.03 * k, atras - 0.004, 0.2 * k, 0.85)
  if (p === 'duasTrancas') for (const d of [-1, 1]) tranca(d * RX * 0.86, hc - 0.05 * k, -0.02, 0.17 * k, 0.8)
  if (p === 'rabo') { F.bola([0, hc + 0.01, atras - 0.005], 0.022, 0.022, 0.022, r.faixa, 'cabeca', 6, 3); F.anel([{ p: [0, hc + 0.015, atras - 0.01], rx: 0.026 * k, rz: 0.022 * k, peso: 'cabeca' }, { p: [0, hc - 0.05, atras - 0.05 * k], rx: 0.036 * k, rz: 0.03 * k, peso: queda(0.55) }, { p: [0, hc - 0.14 * k, atras - 0.035 * k], rx: 0.006, rz: 0.006, peso: queda(0) }], [10, 7, 4][nivel], { cor: hair, pontaA: true }) }
  // --- beard ---
  const b = r.barbaTipo
  if (b && b !== 'porFazer') {
    const corB = (g, t) => sombrear(hair, Math.floor(g * 11) & 1 ? 1.06 : 0.92), queixoY = hc - RY * 0.96
    if (b !== 'bigode') {
      const arco = b === 'cavanhaque' ? [PI * 0.34, PI * 0.66] : [PI * 0.03, PI * 0.97], topo = (g) => (b === 'cavanhaque' ? -0.72 : -0.62 + 0.5 * suave(0.45, 0.95, Math.abs(Math.cos(g))))
      casco({ arco, de: () => -PI / 2 + 0.06, ate: topo, e: (g, t) => (b === 'curta' ? 1.04 : 1.1) - 0.05 * t * t, cor: corB, seg: [14, 9, 5][nivel], filas: [5, 3, 2][nivel] })
      if (b === 'cheia' || b === 'longa') { const L = (b === 'longa' ? 0.14 : 0.05) * k; F.anel([{ p: [0, queixoY + 0.02, RZ * 0.55], rx: RX * 0.62, rz: 0.04 * k, peso: 'maxila' }, { p: [0, queixoY - L * 0.4, RZ * 0.62], rx: RX * 0.45, rz: 0.035 * k, peso: 'maxila' }, { p: [0, queixoY - L, RZ * 0.55], rx: 0.008, rz: 0.008, peso: 'maxila' }], [12, 8, 4][nivel], { cor: (c, s, g) => corB(g * 2), pontaA: true }) }
    }
    const my2 = my + 0.014 * k, g2 = b === 'bigode' ? 1.35 : 1
    for (const d of [-1, 1]) F.anel(Array.from({ length: 4 }, (_, i) => { const u = i / 3, x = d * (0.003 + u * ml * 0.66 * g2), y = my2 - u * u * 0.018 * g2 + (b === 'bigode' && i === 3 ? 0.006 : 0); return { p: [x, y, rosto(x, y) + 0.006], rx: 0.0085 * k * g2 * (1 - u * 0.75), rz: 0.007, u: [0, 1, 0], v: [0, 0, 1] } }), [6, 4, 4][nivel], { cor: corB(d), peso: 'cabeca', pontaA: true, pontaB: true })
  }

  // --- what is worn on the head ---
  const ch = r.chapeu, cc = r.chapeucor, palha = 0xd9b968
  const aro = (y, rx, rz, cor, inclina = 0) => ({ p: [0, hc + y * k, inclina * k], rx: rx * k * largo, rz: rz * k, cor, dy: ergue })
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
    if (ch === 'veu') copa([aro(0.05, 0.165, 0.17, 0xf4efdd), { p: [0, hc - 0.09 * k, -0.012], rx: 0.15 * k, rz: 0.155 * k, cor: (c, s, g) => (Math.floor(g * 5) & 1 ? 0xf4efdd : 0xe6e0cc) }], [16, 10, 7][nivel], { arco: [PI * 0.95, PI * 2.05] })
  }
  if (ch === 'capacete') { casco({ de: () => 0.32, e: 1.24, cor: cc, filas: 4 }); copa([aro(0.038, 0.168, 0.182, sombrear(cc, 0.85), 0.012), aro(0.052, 0.14, 0.15, cc)]); copa([aro(0.13, 0.025, 0.12, cc), aro(0.165, 0.016, 0.07, cc)], 8, { pontaB: true }) }
  if (ch === 'boina') { copa([aro(0.062, 0.118, 0.122, sombrear(cc, 0.75)), aro(0.085, 0.138, 0.142, cc, -0.004), aro(0.118, 0.156, 0.165, cc, -0.008), aro(0.146, 0.12, 0.128, cc, -0.012), aro(0.158, 0.03, 0.033, sombrear(cc, 1.08), -0.015)], undefined, { pontaB: true }); copa([{ p: [0, hc + 0.066 * k, 0.108 * k], rx: 0.085 * k, rz: 0.045 * k }, { p: [0, hc + 0.078 * k, 0.102 * k], rx: 0.075 * k, rz: 0.04 * k }], 8, { cor: sombrear(cc, 0.85), pontaA: true, pontaB: true }) }
  if (ch === 'gorro') { const canela = (c, s, g) => sombrear(cc, Math.floor(g * 8) & 1 && nivel < 2 ? 0.86 : 1.02); copa([aro(0.045, 0.133, 0.137, canela), aro(0.092, 0.137, 0.141, canela), aro(0.093, 0.125, 0.129, cc), aro(0.155, 0.105, 0.108, cc, -0.012), aro(0.19, 0.055, 0.057, cc, -0.03), aro(0.2, 0.012, 0.012, cc, -0.045)], undefined, { pontaB: true }); if (nivel < 2) F.bola([0, hc + 0.208 * k, -0.052 * k], 0.028 * k, 0.026 * k, 0.028 * k, sombrear(cc, 1.15), 'cabeca', 7, 4) }
  if (ch === 'touca') copa([aro(0.055, 0.126, 0.13, 0xf1ede2), aro(0.098, 0.12, 0.124, 0xfbf8f0), aro(0.14, 0.158, 0.162, 0xfbf8f0), aro(0.19, 0.15, 0.152, 0xfbf8f0, -0.008), aro(0.215, 0.07, 0.072, 0xfbf8f0, -0.012)], undefined, { pontaB: true, cor: 0xfbf8f0, peso: 'cabeca' })
  if (ch === 'lenco') {
    casco({ de: linha(0.45, -0.25, -0.55), e: (g, t) => 1.13 - 0.02 * t, cor: (g, t) => (t < 0.14 && nivel < 2 ? sombrear(cc, 0.8) : cc), filas: FIL >> 1 })
    F.bola([0, hc - 0.05 * k, -RZ * 1.14], 0.028, 0.025, 0.022, sombrear(cc, 0.9), 'cabeca', 7, 4)
    for (const d of [-1, 1]) F.haste([d * 0.01, hc - 0.055 * k, -RZ * 1.15], [d * 0.045, hc - 0.15 * k, -RZ * 1.18], 0.022 * k, 0.003, cc, ['cabeca', 'cabelo', 0.35], nivel ? 4 : 6)
  }
  if (ch === 'faixa') casco({ de: linha(0.42, 0.18, -0.12), ate: linha(0.68, 0.44, 0.14), e: 1.115, cor: cc, filas: 2 })
  if (ch === 'capuz') {
    casco({ de: (g) => linha(0.62, -0.9, -1.2)(g), arco: [PI * 0.72, PI * 2.28], e: (g, t, f) => 1.22 + 0.07 * (1 - frente(g)) * Math.max(0, 1 - Math.abs(f)), cor: (g, t) => (t < 0.12 && nivel < 2 ? sombrear(cc, 0.75) : cc), filas: FIL - 3, dz: -0.008 })
    casco({ de: () => 0.62, ate: () => PI / 2, arco: [PI * 0.28, PI * 0.72], e: 1.22, cor: cc, seg: 6, filas: 2, dz: -0.008 })
  }
}
