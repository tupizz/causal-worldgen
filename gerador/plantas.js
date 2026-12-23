// Trees, ferns and grass as loose triangles. Each vertex carries how much the wind moves it.
import { soma, vezes, menos, cruz, unitario } from './base.js'

function novaPlanta() {
  return { pos: [], vento: [], tronco: new Set() }
}

function triangulo(planta, a, b, c, va, vb, vc, fase) {
  planta.pos.push(...a, ...b, ...c)
  planta.vento.push(va, fase, vb, fase, vc, fase)
}

function base(direcao) {
  const x = unitario(cruz(direcao, Math.abs(direcao[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]))
  return [x, cruz(direcao, x)]
}

function galho(planta, de, ate, r0, r1, v0, v1, fase, lados = 5) {
  const [x, z] = base(unitario(menos(ate, de)))
  const anel = (c, r) => Array.from({ length: lados }, (_, i) => {
    const a = (i / lados) * Math.PI * 2
    return soma(c, soma(vezes(x, Math.cos(a) * r), vezes(z, Math.sin(a) * r)))
  })
  const A = anel(de, r0), B = anel(ate, r1)
  for (let i = 0; i < lados; i++) {
    const j = (i + 1) % lados
    triangulo(planta, A[i], B[j], B[i], v0, v1, v1, fase)
    triangulo(planta, A[i], A[j], B[j], v0, v0, v1, fase)
    for (let k = 0; k < 2; k++) planta.tronco.add(planta.pos.length / 9 - 1 - k)
  }
}

function folha(s, planta, c, tamanho, estreita, peso) {
  const d = unitario([s.mais(1), s.mais(0.8), s.mais(1)])
  const [x] = base(d)
  const lado = vezes(x, tamanho * estreita), meio = vezes(d, tamanho * 0.5)
  const fase = s.entre(0, 6.28)
  const p0 = menos(c, meio), p1 = soma(c, meio)
  triangulo(planta, p0, soma(c, lado), p1, peso, peso * 1.4, peso * 1.8, fase)
  triangulo(planta, p0, p1, menos(c, lado), peso, peso * 1.8, peso * 1.4, fase)
}

export function arvore(s, x, z, altura, { copa = 1, folhas = 1 } = {}) {
  const planta = novaPlanta()
  const fase = s.entre(0, 6.28)
  const tufo = (c, raio, n, peso) => {
    for (let i = 0; i < n; i++) {
      const d = unitario([s.mais(1), s.mais(1), s.mais(1)])
      const r = raio * Math.cbrt(s.r())
      folha(s, planta, soma(c, [d[0] * r, d[1] * r * 0.8, d[2] * r]), s.entre(0.055, 0.115) * folhas, 0.26, peso)
    }
  }
  const crescer = (de, dir, comp, raio, nivel) => {
    const peso = (alturaDe) => Math.max(0, alturaDe / altura) ** 2 * 0.6
    let p = de, d = dir
    const partes = nivel === 0 ? 3 : 2
    for (let i = 0; i < partes; i++) {
      d = unitario(soma(d, [s.mais(0.16), s.mais(0.06) + 0.04, s.mais(0.16)]))
      const q = soma(p, vezes(d, comp / partes))
      const r0 = raio * (1 - (i / partes) * 0.35), r1 = raio * (1 - ((i + 1) / partes) * 0.35)
      galho(planta, p, q, r0, r1, peso(p[1]), peso(q[1]), fase, nivel < 2 ? 6 : 4)
      if (nivel >= 2) tufo(q, 0.21 * altura / 3, Math.round(17 * copa), peso(q[1]) + 0.25)
      p = q
    }
    if (nivel >= 4) return tufo(p, 0.25 * altura / 3, Math.round(30 * copa), peso(p[1]) + 0.35)
    const filhos = nivel === 0 ? s.inteiro(3, 4) : s.inteiro(2, 3)
    const giro = s.entre(0, 6.28)
    const [bx, bz] = base(d)
    for (let i = 0; i < filhos; i++) {
      const a = giro + (i / filhos) * 6.28 + s.mais(0.4)
      const abre = s.entre(0.45, 0.95)
      const nova = unitario(soma(vezes(d, 1), soma(vezes(bx, Math.cos(a) * abre), vezes(bz, Math.sin(a) * abre))))
      crescer(p, unitario(soma(nova, [0, 0.12, 0])), comp * s.entre(0.6, 0.78), raio * 0.62, nivel + 1)
    }
  }
  crescer([x, 0, z], unitario([s.mais(0.16), 1, s.mais(0.16)]), altura * 0.31, altura * 0.017 + 0.02, 0)
  return planta
}

export function pinheiro(s, x, z, altura, { copa = 1, folhas = 1 } = {}) {
  const planta = novaPlanta()
  const fase = s.entre(0, 6.28)
  const curva = [s.mais(0.1), s.mais(0.1)]
  const eixo = (t) => [x + curva[0] * t * t * altura * 0.4, t * altura, z + curva[1] * t * t * altura * 0.4]
  const raio = (t) => (altura * 0.016 + 0.02) * (1 - t * 0.8)
  for (let i = 0; i < 7; i++) galho(planta, eixo(i / 7), eixo((i + 1) / 7), raio(i / 7), raio((i + 1) / 7), (i / 7) ** 2 * 0.4, ((i + 1) / 7) ** 2 * 0.4, fase, 6)
  const andares = s.inteiro(9, 12)
  for (let i = 0; i < andares; i++) {
    const t = 0.42 + (i / (andares - 1)) * 0.56
    const alcance = altura * 0.27 * (1 - ((t - 0.42) / 0.58) ** 1.6 * 0.75) * s.entre(0.6, 1.1)
    const a = i * 2.4 + s.mais(0.5)
    const de = eixo(t)
    const ate = soma(de, [Math.cos(a) * alcance, alcance * s.entre(0.02, 0.35), Math.sin(a) * alcance])
    galho(planta, de, ate, raio(t) * 0.45, 0.008, t * t * 0.4, t * t * 0.7, fase, 4)
    for (let k = 0; k < 4; k++) {
      const c = soma(de, vezes(menos(ate, de), 0.45 + k * 0.19))
      const r = altura * 0.075 * s.entre(0.7, 1.15)
      for (let n = 0; n < 95 * copa; n++) {
        const b = s.entre(0, 6.28), d = r * Math.sqrt(s.r())
        folha(s, planta, soma(c, [Math.cos(b) * d, s.entre(-0.02, 0.09), Math.sin(b) * d]), s.entre(0.07, 0.13) * folhas, 0.13, t * t * 0.7 + 0.15)
      }
    }
  }
  return planta
}

export function samambaia(s, x, z, tamanho, y = 0) {
  const planta = novaPlanta()
  const fase = s.entre(0, 6.28)
  const laminas = s.inteiro(11, 16)
  for (let i = 0; i < laminas; i++) {
    const a = (i / laminas) * 6.28 + s.mais(0.25)
    const comp = tamanho * s.entre(0.7, 1.1), sobe = s.entre(0.35, 0.95)
    const dir = [Math.cos(a), 0, Math.sin(a)], lado = [-dir[2], 0, dir[0]]
    const em = (t) => soma([x, y, z], soma(vezes(dir, comp * t), [0, comp * (sobe * t - (sobe + 0.1) * 0.8 * t * t), 0]))
    const larg = (t) => tamanho * 0.085 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.14))
    for (let k = 0; k < 4; k++) {
      const t0 = k / 4, t1 = (k + 1) / 4
      for (const sinal of [-1, 1]) {
        const cai = [0, -larg(t0) * 0.5, 0]
        const a0 = em(t0), b0 = em(t1)
        const a1 = soma(soma(a0, vezes(lado, larg(t0) * sinal)), cai), b1 = soma(soma(b0, vezes(lado, larg(t1) * sinal)), cai)
        triangulo(planta, a0, a1, b0, t0 * 0.2, t0 * 0.2, t1 * 0.2, fase)
        triangulo(planta, a1, b1, b0, t0 * 0.2, t1 * 0.2, t1 * 0.2, fase)
      }
    }
  }
  return planta
}

export function capim(s, x, z) {
  const planta = novaPlanta()
  const fase = s.entre(0, 6.28)
  for (let i = 0; i < s.inteiro(7, 13); i++) {
    const c = [x + s.mais(0.14), 0, z + s.mais(0.14)]
    const a = s.entre(0, 6.28), h = s.entre(0.08, 0.24)
    const lado = [Math.cos(a) * 0.016, 0, Math.sin(a) * 0.016]
    triangulo(planta, menos(c, lado), soma(c, lado), soma(c, [s.mais(0.07), h, s.mais(0.07)]), 0, 0, 0.25, fase)
  }
  return planta
}
