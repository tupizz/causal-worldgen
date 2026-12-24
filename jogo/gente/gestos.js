// What the body does, told as targets: how the trunk bends, where the hands go and how a tool meets what it works on. No Three.js here.
import { FERRAMENTA, BANCADA, NOS_BRACOS, NO_OMBRO } from './objetos.js'

// Channels of one pose; poses are blended channel by channel when somebody changes what they are doing.
export const PEL = 0, CIN = 6, PEI = 9, CAB = 12, BOCA = 15, CENHO = 16, MAO = [17, 30], N = 43
// Of each hand: position, grip axis, the tool's upper side, where the elbow goes and how open the fingers are.
export const POS = 0, EIXO = 3, CIMA = 6, POLO = 9, ABRE = 12

const s1 = Math.sin, c1 = Math.cos, PI = Math.PI, TAU = PI * 2, frac = (v) => v - Math.floor(v), limitar = (v, a, b) => Math.min(b, Math.max(a, v))
const suave = (t) => { t = limitar(t, 0, 1); return t * t * (3 - 2 * t) }
// A blow over one cycle: wind up, hold, strike hard, bounce and gather again. 1 is raised, 0 is touching the work.
export const CONTATO = 0.74
export const golpe = (u) => (u < 0.5 ? suave(u / 0.5) : u < 0.6 ? 1 + 0.04 * s1(((u - 0.5) / 0.1) * PI) : u < CONTATO ? 1 - ((u - 0.6) / (CONTATO - 0.6)) ** 2.2 : u < 0.86 ? 0.13 * s1(((u - CONTATO) / 0.12) * PI) : 0)
// A smooth random number that changes every `cada` seconds.
export const vago = (t, cada, k) => { const i = Math.floor(t / cada), f = suave((t / cada - i) * 2.2), h = (n) => frac(s1(n * 127.1 + k * 311.7) * 43758.5453) * 2 - 1; return h(i - 1) + (h(i) - h(i - 1)) * f }

export function por(C, i, x, y, z) { C[i] = x; C[i + 1] = y; C[i + 2] = z }
// A hand: where the grip is, which way its axis points and where the elbow goes.
export function mao(C, lado, x, y, z, ex = 0, ey = 0, ez = 1, abre = 0.25, cx = 0, cy = 1, cz = 0) {
  const o = MAO[lado], d = lado ? 1 : -1
  por(C, o + POS, x, y, z); por(C, o + EIXO, ex, ey, ez); por(C, o + CIMA, cx, cy, cz); por(C, o + POLO, d * 0.55, -0.1, -1); C[o + ABRE] = abre
}
export const polo = (C, lado, x, y, z) => por(C, MAO[lado] + POLO, x, y, z)
const antiga = new Float64Array(13)
// Part of the way from where the hand is to another hold, the elbow going out.
function levar(C, lado, w, ...alvo) {
  const o = MAO[lado], d = lado ? 1 : -1
  for (let i = 0; i < 13; i++) antiga[i] = C[o + i]
  mao(C, lado, ...alvo); polo(C, lado, d, -0.5, -0.6)
  for (let i = 0; i < 13; i++) C[o + i] = antiga[i] + (C[o + i] - antiga[i]) * w
}

// Puts the tool so that its working spot sits at `alvo`, handle raised by `eleva` and turned by `gira` around the upright.
export function ferrar(C, nome, alvo, eleva, gira = 0, lado = 1) {
  const p = FERRAMENTA[nome].ponta, ce = c1(eleva), se = s1(eleva), sg = s1(gira), cg = c1(gira), ex = sg * ce, ey = se, ez = cg * ce, ux = -sg * se, uy = ce, uz = -cg * se
  mao(C, lado, alvo[0] - ex * p[2] - ux * p[1], alvo[1] - ey * p[2] - uy * p[1], alvo[2] - ez * p[2] - uz * p[1], ex, ey, ez, 0, ux, uy, uz)
}
// The other hand on the same handle, `d` further along it (or back, when negative).
export function segunda(C, d, lado = 1) {
  const o = MAO[1 - lado], q = MAO[lado], l = lado ? -1 : 1
  for (let k = 0; k < 3; k++) { C[o + POS + k] = C[q + POS + k] + C[q + EIXO + k] * d; C[o + EIXO + k] = C[q + EIXO + k]; C[o + CIMA + k] = C[q + CIMA + k] }
  por(C, o + POLO, l * 0.7, -0.3, -0.7); C[o + ABRE] = 0
}

// --- standing and walking ---
export function braco(C, m, lado, angulo, dobra, fora = 0.06, abre = 0.45) {
  // Relative to the shoulder; the elbow bend shortens the reach.
  const d = lado ? 1 : -1, l = (m.braco + m.ante) * (1 - dobra * 0.14), x = d * (m.lo + 0.014 + fora * l * 0.6 + Math.max(0, m.g - 1) * 0.12)
  mao(C, lado, x, m.ombroY - c1(angulo) * l - 0.038, s1(angulo) * l + dobra * 0.045 + 0.008, 0, s1(angulo + dobra * 0.9) * 0.9, c1(angulo + dobra * 0.9), abre)
  polo(C, lado, d * 0.16, -0.15, -1)
}

export function parado(C, k) {
  const { m, t, r, j } = k, respira = s1(t * 1.9 * j.ritmo), troca = vago(t, 4.2, 3), idoso = r.idade === 'idoso'
  C[PEL] = troca * 0.022 * j.gingado; C[PEL + 5] = -troca * 0.035; C[PEI + 5] = troca * 0.025
  C[PEI] += respira * 0.014; C[PEL + 1] = -0.004 - Math.abs(troca) * 0.008 + respira * 0.0015
  braco(C, m, 0, 0.02 + respira * 0.012, 0.05, 0.08); braco(C, m, 1, 0.02 + respira * 0.012, 0.05, 0.08)
  C[CAB] = vago(t, 3.1, 1) * 0.5; C[CAB + 1] = vago(t, 3.7, 2) * 0.12; C[CAB + 2] = j.cabeca
  // Now and then: a scratch of the head, hands behind the back or on the hips.
  const q = Math.floor(t / 9), u = t - q * 9, qual = Math.floor(frac(s1(q * 91.7 + j.fase) * 4375.85) * 6), w = u < 3.6 ? Math.min(suave(u / 0.55), suave((3.6 - u) / 0.55)) : 0
  if (!w) return
  const ir = (lado, x, y, z, abre = 0.3) => { const o = MAO[lado]; for (const [i, v] of [x, y, z].entries()) C[o + i] += (v - C[o + i]) * w; C[o + ABRE] = abre }
  if (qual === 0 && !idoso) { ir(1, (m.hc - m.cabeca) * 0.9, m.hc + (m.hc - m.cabeca) * 1.15 + s1(t * 17) * 0.008, 0.02 + c1(t * 17) * 0.012, 0.15); polo(C, 1, 1, 0.3, 0.2); C[CAB + 1] += 0.14 * w; C[CAB + 2] += 0.09 * w }
  else if (qual === 1) for (const d of [0, 1]) { ir(d, (d ? 1 : -1) * (m.lo * 0.72), m.cintura - 0.01, 0.015, 0.2); polo(C, d, d ? 1 : -1, 0, -0.35) }
  else if (qual === 2) for (const d of [0, 1]) { ir(d, (d ? 1 : -1) * 0.035, m.H + 0.02, -0.12 * m.gr, 0); polo(C, d, d ? 1 : -1, 0.1, -0.5) }
}

export function andar(C, k) {
  const { m, r, j, e, t } = k, f = e.fase * TAU, v = e.v, corre = suave((v - 2) / 1.4), q = Math.min(1, v / 1.1), cf = c1(f), sf = s1(f)
  // Hips and shoulders turn against each other; the weight goes over the standing leg.
  C[PEL] = -sf * 0.016 * j.gingado * q * (1 - corre * 0.6); C[PEL + 4] = cf * 0.11 * q; C[PEL + 5] = -sf * 0.04 * j.gingado * q
  C[PEL + 1] = -c1(f * 2) * 0.011 * j.salto * q * (1 - corre) + corre * (s1(f * 2 - 1.1) * 0.03 - 0.02) - 0.008
  C[CIN + 1] = -cf * 0.09 * q; C[PEI + 1] = -cf * 0.11 * q; C[PEI + 5] = sf * 0.03 * j.gingado
  C[CIN] += limitar(v * 0.045 + e.acc * 0.03 + corre * 0.1, -0.12, 0.32)
  const A = Math.min(0.55, (0.34 + corre * 0.2) * j.bracos) * q * (1 - corre * 0.35)
  braco(C, m, 1, cf * A + corre * 0.1, 0.08 + corre * 0.9 + Math.max(0, cf) * 0.28 * q, 0.09); braco(C, m, 0, -cf * A + corre * 0.1, 0.08 + corre * 0.9 + Math.max(0, -cf) * 0.28 * q, 0.09)
  // The head stays on the road, with the odd look to a side.
  C[CAB] = vago(t, 2.7, 5) * 0.24; C[CAB + 1] = 0.05 + c1(f * 2) * 0.015; C[CAB + 2] = j.cabeca
  if (r.idade === 'crianca') { C[PEL + 1] += Math.abs(sf) * 0.012; C[CAB + 2] += sf * 0.05 }
}

// --- what is being carried ---
export function carregar(C, k, leva, andando) {
  const { m, e, r, j, t } = k, f = (e.fase ?? 0) * TAU, pula = andando ? c1(f * 2) * 0.006 : s1(t * 1.9) * 0.002
  if (NOS_BRACOS.has(leva)) {
    const z = 0.2 + Math.max(0, m.g - 1) * 0.09
    for (const lado of [0, 1]) { const d = lado ? 1 : -1; mao(C, lado, d * 0.125, m.peito - 0.04 + pula, z - 0.015, 0, -0.1, 1, 0.3); polo(C, lado, d * 0.8, -0.2, -0.8) }
    C[CIN] -= 0.09; C[PEI] -= 0.05; C[PEI + 1] *= 0.4
    return
  }
  if (NO_OMBRO.has(leva)) {
    const longo = leva !== 'saco', y = m.ombroY + 0.075 + pula
    mao(C, 1, m.lo * 0.9, y - (longo ? 0.005 : 0.0), longo ? 0.19 : 0.12, 0, 0, 1, longo ? 0.15 : 0.5); polo(C, 1, 0.8, -0.8, 0.1)
    C[CIN + 2] += 0.07; C[PEI + 2] += 0.05; C[CIN] += 0.07; C[CAB + 2] -= 0.12
    return
  }
  if (leva === 'balde') {
    const balanca = andando ? s1(f) * 0.05 : 0
    mao(C, 1, m.lo + 0.085, m.ombroY - m.braco - m.ante - 0.005 - pula, 0.02 + balanca, 0, 0, 1, 0); C[CIN + 2] -= 0.07; C[PEI + 2] -= 0.05
    if (andando) braco(C, m, 0, -c1(f) * 0.3, 0.2, 0.26)
    return
  }
  if (leva === 'vara') { mao(C, 1, m.lo * 0.82, m.ombroY - 0.035 + pula, 0.13, -0.02, 0.45, -0.9, 0, 0, 0.9, 0.45); polo(C, 1, 0.8, -0.9, -0.2); return }
  if (leva === 'enxada' || leva === 'pa' || leva === 'vassoura') { mao(C, 1, m.lo * 0.9, m.ombroY - 0.075 + pula, 0.16, 0.06, 0.55, -0.83, 0, 0, 0.83, 0.55); polo(C, 1, 0.8, -0.9, -0.2); return }
  if (leva) { // a tool hanging from the hand
    const o = MAO[1], a = leva === 'colher' ? -0.5 : -0.35
    por(C, o + EIXO, 0.05, a, 1); por(C, o + CIMA, 0, 1, -a); C[o + ABRE] = 0
  }
}

// --- the trades: each says what it needs and then moves through its cycle ---
const bate = (k, periodo, deslocar = 0) => { const u = frac(k.t / periodo + deslocar); k.u = u; k.contato = Math.abs(u - CONTATO) * periodo < 0.5 / 60; return golpe(u) }
const olhar = (k, p) => (k.olha = p)
export const GESTO = {
  martelar: { obj: 'martelo', banca: 'bigorna', fn(C, k) {
    const q = bate(k, 1.05), a = k.alvo
    ferrar(C, 'martelo', [a[0], a[1] + q * 0.17, a[2] - q * 0.09], -0.18 + q * 1.25); polo(C, 1, 0.9, -0.2 + q * 0.4, -0.7)
    if (k.livre) mao(C, 0, a[0] - 0.12, a[1] + 0.005, a[2] - 0.03, 1, 0, 0.3, 0.1); else braco(C, k.m, 0, 0.5, 0.6, 0.2)
    C[CIN] += 0.14 - q * 0.08; C[PEI] += 0.08 - q * 0.05; C[PEI + 1] += q * 0.22; olhar(k, a)
  } },
  assentar: { obj: 'colher', fn(C, k) {
    const q = bate(k, 1.7), a = k.alvo, lado = s1(k.t * 2.1) * 0.06 * q
    ferrar(C, 'colher', [a[0] + lado, a[1] + q * 0.09, a[2] - q * 0.05], -0.45 + q * 0.4, q * 0.5)
    mao(C, 0, a[0] - 0.17, a[1] + 0.04, a[2] - 0.04, 0.3, 0, 1, 0.55); polo(C, 0, -1, -0.3, -0.4); C[CIN] += 0.1; C[PEI + 1] += s1(k.t * 0.9) * 0.1; olhar(k, a)
  } },
  amassar: { banca: 'mesa', fn(C, k) {
    const a = k.alvo, q = bate(k, 1.15), q2 = golpe(frac(k.u + 0.5))
    for (const [lado, h] of [[1, q], [0, q2]]) { const d = lado ? 1 : -1; mao(C, lado, a[0] + d * (0.028 + h * 0.042), a[1] + h * 0.1, a[2] - h * 0.075, -d * 0.6, -0.3, 0.75, 0.15); polo(C, lado, d, -0.1, -0.5) }
    C[CIN] += 0.26 - Math.min(q, q2) * 0.02 - (q + q2) * 0.05; C[PEI + 1] += (q - q2) * 0.13; C[PEL + 2] += (q + q2) * -0.015; k.toca = 1; olhar(k, a)
  } },
  cavar: { obj: 'pa', banca: 'cova', duas: 0.2, fn(C, k) {
    const u = frac(k.t / 2.5), a = k.alvo
    k.u = u; k.contato = Math.abs(u - 0.3) * 2.5 < 0.5 / 60
    // Push the blade in, lever it, lift the earth and throw it aside.
    const desce = u < 0.3 ? 1 - suave(u / 0.3) : u > 0.84 ? suave((u - 0.84) / 0.16) : 0, ergue = u < 0.42 ? 0 : u < 0.62 ? suave((u - 0.42) / 0.2) : u < 0.84 ? 1 : 1 - suave((u - 0.84) / 0.16), joga = u < 0.6 ? 0 : u < 0.72 ? suave((u - 0.6) / 0.12) : u < 0.84 ? 1 : 1 - suave((u - 0.84) / 0.16)
    ferrar(C, 'pa', [a[0] - joga * 0.22, a[1] + desce * 0.15 + ergue * 0.2 - 0.008, a[2] - desce * 0.03 + ergue * 0.1], -0.72 + desce * 0.1 + ergue * 0.55, -0.2 - joga * 0.38); segunda(C, 0.2)
    C[CIN] += 0.34 - ergue * 0.2; C[PEI] += 0.16 - ergue * 0.1; C[PEL + 1] -= 0.06 - ergue * 0.03; C[PEI + 1] += -joga * 0.22; C[CIN + 1] -= joga * 0.1; olhar(k, [a[0] - joga * 0.4, a[1] + joga * 0.2, a[2]])
  } },
  misturar: { obj: 'pa', banca: 'masseira', sempre: true, duas: 0.2, fn(C, k) {
    const f = k.t * 3.1, a = k.alvo
    ferrar(C, 'pa', [a[0] + c1(f) * 0.018, a[1] - 0.008, a[2] + s1(f) * 0.015], -0.72, -0.28 + s1(f) * 0.1); segunda(C, 0.2)
    k.u = frac(f / TAU); k.contato = true
    C[CIN] += 0.3 + s1(f) * 0.05; C[PEI] += 0.12; C[PEL + 1] -= 0.05; C[PEL + 2] += s1(f) * 0.025; C[PEI + 1] += c1(f) * 0.14; olhar(k, a)
  } },
  capinar: { obj: 'enxada', banca: 'leira', duas: 0.2, fn(C, k) {
    const q = bate(k, 1.4), a = k.alvo, puxa = k.u > CONTATO ? suave((k.u - CONTATO) / 0.2) * (1 - suave((k.u - 0.94) / 0.06)) : 0
    ferrar(C, 'enxada', [a[0] + vago(k.t, 1.4, 7) * 0.035, a[1] + q * 0.3 - 0.006, a[2] + q * 0.04 - puxa * 0.05], -0.68 + q * 0.85, -0.28); segunda(C, 0.2)
    C[CIN] += 0.34 - q * 0.22; C[PEI] += 0.12 - q * 0.08; C[PEL + 1] -= 0.05; olhar(k, a)
  } },
  rachar: { obj: 'machado', banca: 'cepo', duas: 0.1, fn(C, k) { talhar(C, k, 'machado', 2.1) } },
  quebrar: { obj: 'marreta', banca: 'rocha', duas: 0.1, fn(C, k) { talhar(C, k, 'marreta', 2.3) } },
  serrar: { obj: 'serra', banca: 'cavalete', fn(C, k) {
    const f = k.t * 6.2, a = k.alvo, vai = s1(f)
    ferrar(C, 'serra', [a[0], a[1] - 0.004, a[2] + 0.015 + vai * 0.135], -0.42, -0.3); polo(C, 1, 0.9, -0.1, -0.7)
    k.u = frac(f / TAU); k.contato = Math.abs(vai) < 0.2 // the blade is on the mark in the middle of the stroke
    mao(C, 0, a[0] - 0.19, a[1] + 0.025, a[2] - 0.02, 0.9, 0, 0.4, 0.1); polo(C, 0, -1, -0.2, -0.3)
    C[CIN] += 0.24 + vai * 0.07; C[PEI] += 0.08; C[PEI + 1] += vai * 0.24; C[CIN + 1] += vai * 0.09; olhar(k, a)
  } },
  tirar: { fn(C, k) {
    const m = k.m, f = k.t * 2.4
    for (const lado of [0, 1]) { const u = frac(f / TAU + lado * 0.5), sobe = u < 0.6 ? 1 - suave(u / 0.6) : suave((u - 0.6) / 0.4); mao(C, lado, (lado ? 0.035 : -0.035), m.cintura + 0.02 + sobe * 0.26, 0.24 + (u > 0.6 ? s1(((u - 0.6) / 0.4) * PI) * 0.05 : 0), 0, 1, 0.1, u < 0.6 ? 0 : 0.7, 0, 0, -1); polo(C, lado, lado ? 1 : -1, -0.6, -0.15) } // elbows out: straight back they would flip
    k.u = frac(f / TAU); C[CIN] += 0.14 + s1(f * 2) * 0.07; C[PEL + 2] -= 0.02 + s1(f * 2) * 0.015; olhar(k, [0, 0.35, 0.42])
  } },
  pescar: { obj: 'vara', duas: -0.11, fn(C, k) {
    const m = k.m, puxao = Math.max(0, vago(k.t, 5.5, 9) - 0.55) * 2
    mao(C, 1, 0.07, m.cintura + 0.07 + s1(k.t * 0.8) * 0.012 + puxao * 0.07, 0.2, 0.05, 0.36 + s1(k.t * 0.8) * 0.02 + puxao * 0.45, 1, 0, 0, 1, -0.4); segunda(C, -0.11)
    C[CAB] = vago(k.t, 6, 4) * 0.25; C[CIN] += 0.04; olhar(k, puxao || vago(k.t, 4, 8) > -0.3 ? [0.2, 0.05, 1.7] : null)
  } },
  fiar: { banca: 'roca', senta: true, fn(C, k) {
    const a = k.alvo, u = frac(k.t / 1.9), puxa = u < 0.62 ? suave(u / 0.62) : 1 - suave((u - 0.62) / 0.38)
    k.u = u; k.contato = Math.abs(u) * 1.9 < 0.5 / 60
    mao(C, 0, a[0] + 0.02, a[1] - 0.05, a[2] - 0.02, 0.4, 1, 0, 0.1, 0, 0, -1)
    mao(C, 1, a[0] + 0.05 + puxa * 0.14, a[1] - 0.06 - puxa * 0.13 + s1(k.t * 23) * 0.004, a[2] - 0.04 - puxa * 0.04, -0.6, -0.4, 0.7, 0.1)
    C[CIN] += 0.1; C[PEI] += 0.08; olhar(k, [a[0] + 0.08, a[1] - 0.1, a[2]])
  } },
  remendar: { obj: 'agulha', banca: 'rede', senta: true, fn(C, k) {
    const a = k.alvo, q = bate(k, 1.3)
    ferrar(C, 'agulha', [a[0] + vago(k.t, 1.3, 6) * 0.05, a[1] + q * 0.11, a[2] - q * 0.03], -0.75 + q * 0.7, -0.3)
    mao(C, 0, a[0] - 0.09, a[1] + 0.01, a[2] - 0.01, 1, 0.2, 0.2, 0.2); C[CIN] += 0.2; C[PEI] += 0.14; olhar(k, a)
  } },
  moldar: { banca: 'roda', senta: true, fn(C, k) {
    const a = k.alvo, f = k.t * 1.7, sobe = s1(f) * 0.028
    for (const lado of [0, 1]) { const d = lado ? 1 : -1; mao(C, lado, a[0] + d * (0.066 - s1(f) * 0.008), a[1] + sobe + d * s1(k.t * 9) * 0.0025, a[2] + 0.005, -d * 0.25, 0, 1, 0.45, 0, 1, 0); polo(C, lado, d, -0.25, -0.35) }
    k.u = frac(f / TAU); k.contato = true; k.toca = 2; C[CIN] += 0.2; C[PEI] += 0.12 - sobe * 0.5; olhar(k, [a[0], a[1] + 0.05, a[2]])
  } },
  colher: { banca: 'moita', fn(C, k) {
    const q = bate(k, 1.8), a = k.alvo, guarda = q * (1 - suave((k.u - 0.4) / 0.2))
    mao(C, 1, a[0] + vago(k.t, 1.8, 2) * 0.07 + guarda * 0.1, a[1] + q * 0.12 + guarda * 0.08, a[2] - q * 0.11, -0.3, -0.3, 0.9, k.u > 0.68 && k.u < 0.8 ? 0 : 0.6)
    mao(C, 0, -0.14, k.m.cintura - 0.08, 0.2, 0.5, 0, 0.8, 0.25); polo(C, 0, -1, -0.5, -0.2); C[CIN] += 0.42 - guarda * 0.18; C[PEI] += 0.2; C[PEL + 1] -= 0.1; olhar(k, a)
  } },
  abaixar: { fn(C, k) {
    const q = suave(k.desde / 0.55)
    for (const lado of [0, 1]) { const d = lado ? 1 : -1; mao(C, lado, d * 0.1, k.m.cintura - 0.02 - q * 0.3, 0.14 + q * 0.14, 0, -0.5, 0.85, 0.4 - q * 0.3) }
    C[CIN] += q * 0.55; C[PEI] += q * 0.25; C[PEL + 1] -= q * 0.14; C[PEL + 2] -= q * 0.08; olhar(k, [0, 0.1, 0.4])
  } },
  servir: { obj: 'concha', banca: 'barril', fn(C, k) {
    const a = k.alvo, u = frac(k.t / 3), sobe = u < 0.45 ? suave(u / 0.3) * (1 - suave((u - 0.32) / 0.13)) : 0, x = a[0] - (u > 0.5 ? suave((u - 0.5) / 0.15) * (1 - suave((u - 0.85) / 0.15)) * 0.09 : 0)
    k.u = u; ferrar(C, 'concha', [x, a[1] + 0.05 + sobe * 0.1, a[2] + 0.01], -0.1, -0.2)
    mao(C, 0, -0.15, k.m.cintura - 0.01, 0.05, 0.2, 0, 1, 0.2); polo(C, 0, -1, 0, -0.3); C[CIN] += 0.14; olhar(k, vago(k.t, 4, 3) > 0.35 ? [0.6, 0.9, 1.2] : a)
  } },
  varrer: { obj: 'vassoura', banca: 'poeira', duas: 0.2, fn(C, k) {
    const f = k.t * 3.0, a = k.alvo, vai = s1(f), volta = c1(f)
    k.u = frac(f / TAU); k.contato = volta > 0 && Math.abs(vai) < 0.14 // the broom passing over the dust
    ferrar(C, 'vassoura', [a[0] - vai * 0.13, a[1] + Math.max(0, -volta) * 0.05, a[2] + Math.abs(vai) * 0.02], -0.95, -0.2 - vai * 0.14); segunda(C, 0.2)
    C[CIN] += 0.24; C[PEI] += 0.06; C[PEI + 1] += -vai * 0.22; C[CIN + 1] += -vai * 0.1; C[PEL] += -vai * 0.015; olhar(k, [a[0] - vai * 0.16, a[1], a[2]])
  } },
  medir: { fn(C, k) {
    const m = k.m, f = k.t * 0.9, abre = 0.13 + s1(f) * 0.04
    for (const lado of [0, 1]) { const d = lado ? 1 : -1; mao(C, lado, d * abre, m.peito - 0.03 + s1(f * 2) * 0.012 * d, 0.25, d, 0, 0.2, 0); polo(C, lado, d * 0.7, -0.6, -0.6) }
    C[CIN] += 0.12; C[PEI + 1] += s1(f * 0.7) * 0.15; k.u = frac(f / TAU); olhar(k, [s1(f) * 0.25, 0.4, 0.55])
  } },
  pintar: { obj: 'pincel', fn(C, k) {
    const a = k.alvo, f = k.t * 3.4, traco = s1(f)
    k.u = frac(f / TAU); k.contato = Math.abs(traco) < 0.35
    ferrar(C, 'pincel', [a[0] + vago(k.t, 2.2, 4) * 0.03, a[1] + traco * 0.085, a[2]], 0.1 + traco * 0.28); polo(C, 1, 1, -0.6, -0.4)
    mao(C, 0, -0.17, k.m.cintura, 0.1, 0.2, 0, 1, 0.2); C[PEI + 1] += 0.05; olhar(k, a)
  } },
  conversar: { fn(C, k) {
    const m = k.m, t = k.t, fala = vago(t, 2.4, 11) > -0.1, a = Math.max(0, vago(t, 1.3, 12)), b = Math.max(0, vago(t, 1.7, 13) - 0.2)
    parado(C, k)
    const fala1 = suave((vago(t, 2.4, 11) + 0.1) / 0.5)
    if (fala1) {
      levar(C, 1, fala1, m.lo * 0.85, m.cintura + a * 0.17, 0.12 + a * 0.12, -0.3, 0.3, 0.9, 0.85, -0.6, 0.8, 0)
      if (b) levar(C, 0, fala1 * suave(b / 0.3), -m.lo * 0.85, m.cintura + b * 0.14, 0.1 + b * 0.1, 0.3, 0.3, 0.9, 0.85, 0.6, 0.8, 0)
      C[BOCA] = Math.max(0, s1(t * 11)) * (0.5 + 0.5 * s1(t * 4.3)) * fala1; C[CENHO] = a * 0.6 * fala1
    }
    C[CAB] *= 0.25; C[CAB + 1] = fala ? s1(t * 3.1) * 0.04 : Math.max(0, s1(t * 4.7)) * 0.11 * (vago(t, 1.9, 14) > 0 ? 1 : 0); C[CAB + 2] = k.j.cabeca + vago(t, 3, 15) * 0.07
    olhar(k, k.outro)
  } },
  olhar: { fn(C, k) {
    const m = k.m
    parado(C, k)
    mao(C, 1, 0.035, m.pescoco - 0.035, 0.125, -0.2, 1, 0, 0.35, 0, 0, -1); polo(C, 1, 0.5, -1, 0.1); mao(C, 0, 0.06, m.cintura + 0.02, 0.12, 1, 0, 0.2, 0.2); polo(C, 0, -1, -0.3, -0.2)
    C[CAB] = vago(k.t, 3.5, 6) * 0.35; C[CAB + 1] = 0.02 + vago(k.t, 2.9, 7) * 0.12; olhar(k, null)
  } },
  sentar: { banca: 'banco', senta: true, sempre: true, fn(C, k) {
    const m = k.m, respira = s1(k.t * 1.6)
    for (const lado of [0, 1]) { const d = lado ? 1 : -1; mao(C, lado, d * m.lq * 1.25, 0.33 + respira * 0.003, 0.015, -d * 0.2, -0.3, 1, 0.5); polo(C, lado, d * 0.8, -0.3, -0.8) }
    C[PEI] += 0.05 + respira * 0.012; C[CAB] = vago(k.t, 4.5, 8) * 0.6; C[CAB + 1] = vago(k.t, 6, 9) * 0.12; C[CAB + 2] = k.j.cabeca
    olhar(k, k.outro)
  } },
  brincar: { fn(C, k) {
    const m = k.m, f = k.t * 4.3
    for (const lado of [0, 1]) { const d = lado ? 1 : -1, u = f + lado * 2.1; mao(C, lado, d * (m.lo + 0.22 + s1(u * 0.7) * 0.03), m.ombroY + 0.02 + s1(u) * 0.1, 0.1 + c1(u * 0.8) * 0.05, d * 0.3, 0.6, 0.6, 0.9); polo(C, lado, d * 0.2, -1, -0.3) }
    C[CAB + 2] += s1(f * 0.5) * 0.1; C[BOCA] = 0.4
  } },
  festa: { fn(C, k) {
    const m = k.m, f = k.t * 9
    for (const lado of [0, 1]) { const d = lado ? 1 : -1; mao(C, lado, d * (m.lo + 0.08), m.ombroY + 0.22 + s1(f + lado) * 0.03, 0.02, d * 0.2, 1, 0, 0.9, 0, 0, -1); polo(C, lado, d, -0.2, -0.3) }
    C[CAB + 1] = -0.15; C[BOCA] = 0.6
  } },
}
function talhar(C, k, nome, periodo) {
  const q = bate(k, periodo), a = k.alvo
  // Both hands take the tool back over the head and bring it down with the whole back.
  ferrar(C, nome, [a[0] + q * 0.05, a[1] + q * (0.74 + 0.31 * q) - 0.006, a[2] - q * q * 0.34 + s1(q * PI) * 0.1], -0.62 + q * (2.45 + 0.2 * q), -0.18 * (1 - q)); segunda(C, 0.1)
  for (const lado of [0, 1]) polo(C, lado, (lado ? 1 : -1) * 0.9, -0.3 + q * 0.1, -0.4 + q * 0.6)
  C[CIN] += 0.26 - q * 0.4; C[PEI] += 0.14 - q * 0.26; C[PEL + 1] -= 0.045 * (1 - q); C[PEL + 2] += 0.02 - q * 0.04; C[CAB + 1] = 0; olhar(k, a)
}
// The gesture for what the world says somebody is doing.
export function qualGesto(b, r, leva) {
  const g = b.andando ? (b.gesto === 'brincar' ? 'brincar' : null) : b.gesto ?? (b.trabalhando ? 'martelar' : null)
  if (!g) return null
  if (g === 'fiar' && b.oficio === 'pescador') return 'remendar'
  return GESTO[g] ? g : null
}
export { BANCADA }
