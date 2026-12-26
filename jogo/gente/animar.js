// One person's body this frame: what they are doing, where the feet go, how the arms reach, where they look. No Three.js here.
import { O, NB, ESCALA, CABECA } from './corpo.js'
import { M, em, filho, dobrar, apontar, orientar, encolher, achatar, alargar, encurtar, gravar, norm } from './pose.js'
import { novoPasso, passar, volta, CALCANHAR, PLANTA } from './passo.js'
import { GESTO, BANCADA, N, PEL, CIN, PEI, CAB, BOCA, CENHO, MAO, POS, EIXO, CIMA, POLO, ABRE, andar, parado, carregar, qualGesto, mao, braco } from './gestos.js'
import { panoDe } from './roupa.js'
import { FERRAMENTA, NOS_BRACOS, NO_OMBRO, PEGA } from './objetos.js'

const limitar = (v, a, b) => Math.min(b, Math.max(a, v)), suave = (t) => { t = limitar(t, 0, 1); return t * t * (3 - 2 * t) }, frac = (v) => v - Math.floor(v)
const SOLTA = new Set(['martelo', 'machado', 'colher', 'balde', 'vara', 'enxada', 'pa', 'vassoura'])
const MISTURA = 0.55 // seconds to pass from one thing to another

// Short cloth over the lap: how far it comes down to lie on the thighs, how much it bunches up to the knee, and where it hangs from there.
const LARGO = 1.15, RASO = 0.62 // how much wider and how much flatter the cloth lies on a lap than it hangs
const FUNDILHO = 0.03 // how far back the seat of short cloth goes with both thighs bent, so it stays behind them
function colo(r, m) {
  const q = panoDe(r, m); if (!q.curto) return null
  // As far as the nearest spot of the thigh allows, from its top to its outer side.
  const R = (q.yb > m.H - 0.08 ? 0.058 * m.gr : 0.05 * Math.pow(m.gr, 0.6)) + 0.007, frente = Math.max(0.1, q.wZ + 0.02)
  let desce = 1
  for (const u of [0, 0.3, 0.6, 0.85]) desce = Math.min(desce, q.hZ * RASO * Math.sqrt(Math.max(0, 1 - ((m.lq + u * R) / (q.hX * LARGO)) ** 2)) - R * Math.sqrt(1 - u * u))
  return { desce, frente, junta: (m.coxa + 0.012 - frente) / (m.H - q.dobra), sobe: 0.035 - (q.dobra - q.joelho), hX: q.hX, hZ: q.hZ, canela: r.botas === 'altas' ? 0.062 : 0.046 }
}

export function novoEstado(r, m) {
  return {
    r, m, pano: colo(r, m), W: M(), C: new Float64Array(N), antes: new Float64Array(N), novo: new Float64Array(N), mix: 1, modo: '', desde: 0, passo: novoPasso(), desce: 0, cabeca: [0, 0], solto: [0, 0, 0, 0], pisca: 1 + frac(r.jeito.fase * 0.37) * 4, t: 0,
    b: null, k: 1, y: 0, gesto: null, obj: null, banca: null, ancora: null, info: {},
    gravar(dados, base, escala, origem) { this.k = escala; gravar(this.W, this.m.P, this.passo.giro, escala, this.b.x - origem[0], this.y + (this.pulo ?? 0), this.b.z - origem[1], dados, base) },
  }
}

const s = [0, 0, 0], S = [0, 0, 0], T = [0, 0, 0], E = [0, 0, 0], POL = [0, 0, 0], F = [0, 0, 0], X = [0, 0, 0], Y = [0, 0, 0], G = [0, 0, 0]

export function animar(e, b, tempo, altura, festa) {
  const { r, m, W } = e, j = r.jeito, P = m.P
  e.b = b
  const chao = b.y === undefined ? altura : (x, z) => b.y + (b.rampa ?? 0) * ((x - b.x) * Math.sin(e.passo.giro) + (z - b.z) * Math.cos(e.passo.giro))
  const y = b.y === undefined ? altura(b.x, b.z) : b.y
  e.y = y
  const k = ESCALA * r.alto
  const c = (e.medida ??= { perna: (m.coxa + m.canela) * k, abertura: m.lq * k * j.abertura, meio: [0, 0], ponta: j.pe, erguer: j.erguer, passada: j.passada })
  const { dt, anda, novo } = passar(e.passo, { x: b.x, y, z: b.z, ang: b.ang, andando: b.andando }, tempo, c, chao)
  const leva0 = b.carga !== undefined ? (b.carga === 'ferramenta' ? 'martelo' : b.carga) : r.leva
  const gesto = festa ? 'festa' : qualGesto(b, r), g = gesto ? GESTO[gesto] : null
  const modo = gesto ?? (anda ? 'andar' : 'parado')
  if (modo !== e.modo) {
    if (e.modo && !novo) { e.antes.set(e.C); e.mix = 0 } else e.mix = 1
    e.modo = modo; e.desde = tempo; e.ancora = null
  }
  e.fresco = novo
  if (novo) { e.mix = 1; e.cabeca[0] = e.cabeca[1] = 0; e.solto.fill(0) }

  const leva = g ? null : leva0
  const bengala = r.bengala && !g && !leva
  const obj = g ? g.obj ?? null : leva && SOLTA.has(leva) ? leva : bengala ? 'bengala' : null
  const carga = !g && leva && !SOLTA.has(leva) ? leva : null
  // Workbenches belong to work at home; on a building site the work is the house itself.
  // Whoever builds in the game has no piece within reach, so they hammer on a block of their own.
  const banca = g?.banca && !b.andando && (g.sempre || (b.gesto && !b.alvo)) ? g.banca : gesto === 'martelar' && !b.gesto && !b.alvo && !b.andando ? 'cepo' : null

  // --- the pose asked for, then eased from the one before ---
  const C = e.novo
  C.fill(0)
  for (const l of [0, 1]) mao(C, l, l ? 0.2 : -0.2, m.cintura, 0)
  const ctx = e.ctx ?? (e.ctx = {})
  Object.assign(ctx, { m, r, j, e: e.passo, t: tempo * j.ritmo + j.fase, desde: tempo - e.desde, alvo: null, livre: !!banca, olha: null, contato: false, u: 0, outro: null, toca: null })
  if (b.outro) ctx.outro = paraDentro(e, b.outro, k, [])
  if (g) {
    ctx.alvo = b.alvo ? aoAlcance(paraDentro(e, b.alvo, k, [])) : BANCADA[banca ?? g.banca]?.alvo ?? [0, 0.45, 0.35]
    if (g.senta) { C[PEL + 1] = 0.262 - m.H; C[PEL + 2] = -0.15 }
    g.fn(C, ctx)
    if (!b.alvo && !g.senta && b.andando) parado(C, ctx)
  } else {
    if (anda) andar(C, ctx)
    else parado(C, ctx)
    if (b.andando && b.gesto === 'brincar') GESTO.brincar.fn(C, ctx)
    if (leva) carregar(C, ctx, leva, anda)
    if (bengala) { const q = anda ? Math.sin((e.passo.fase ?? 0) * Math.PI * 2) * 0.07 : 0; mao(C, 1, m.lo + 0.075, m.H + 0.035, 0.1 + q, 0.02, -1, 0.12 + q, 0, 0, 0.12, 1) }
  }
  C[PEI] += r.curva * 0.7; C[CIN] += r.curva * 0.3
  // A long skirt opens over a deeply bent knee: whoever wears one works more from the back than from the legs.
  const longa = b.roupa.saia && (b.roupa.roupaTopo === 'vestido' || b.roupa.comprimento > 0.3)
  if (longa && g && !g.senta && C[PEL + 1] < 0) { C[PEI] -= C[PEL + 1] * 1.6; C[PEL + 1] *= 0.3; C[PEL + 2] *= 0.5 }
  if (e.mix < 1) {
    e.mix = Math.min(1, e.mix + dt / MISTURA)
    const q = suave(e.mix)
    for (let i = 0; i < N; i++) e.C[i] = e.antes[i] + (C[i] - e.antes[i]) * q
  } else e.C.set(C)

  solver(e, ctx, g, obj, dt, anda, k, chao, tempo)
  e.pulo = festa ? Math.abs(Math.sin(ctx.t * 5)) * 0.4 : 0
  e.gesto = gesto; e.obj = obj; e.banca = banca; e.info.contato = !!g && ctx.contato && e.mix >= 1; e.info.alvo = g ? ctx.alvo : null; e.info.u = ctx.u; e.info.toca = g ? ctx.toca : null
  // The workbench stays where the work began.
  if (banca) {
    e.ancora ??= { x: b.x, y, z: b.z, ang: b.ang }
    const a = e.ancora, giro = e.passo.giro, dx = (a.x - b.x) / k, dz = (a.z - b.z) / k, co = Math.cos(giro), se = Math.sin(giro), d = volta(a.ang - giro), q = Math.max(0.01, suave((tempo - e.desde) / 0.35))
    orientar(W, O.bancada, [dx * co - dz * se, (a.y - y) / k, dx * se + dz * co], [Math.sin(d), 0, Math.cos(d)], [0, 1, 0], q)
  }
  return { obj, leva: carga, banca, chave: `${obj}|${carga}|${banca}` }
}

// A piece the arms cannot get to is worked towards as far as they go.
const aoAlcance = (p) => { p[0] = limitar(p[0], -0.3, 0.3); p[1] = limitar(p[1], 0.02, 1.15); p[2] = limitar(p[2], 0.2, 0.62); return p }
// A point of the world seen from the person, in model units.
function paraDentro(e, p, k, sai) {
  const b = e.b, co = Math.cos(e.passo.giro), se = Math.sin(e.passo.giro), dx = (p[0] - b.x) / k, dz = (p[2] - b.z) / k
  sai[0] = dx * co - dz * se; sai[1] = (p[1] - e.y) / k; sai[2] = dx * se + dz * co
  return sai
}

function tronco(e, desce) {
  const { m, W, C } = e, P = m.P
  filho(W, P, O.quadril, -1, C[PEL + 3], C[PEL + 4], C[PEL + 5], C[PEL], C[PEL + 1] - desce, C[PEL + 2])
  filho(W, P, O.cintura, O.quadril, C[CIN], C[CIN + 1], C[CIN + 2])
  filho(W, P, O.peito, O.cintura, C[PEI], C[PEI + 1], C[PEI + 2])
}
const ombro = (e, l, sai) => { const P = e.m.P, i = l ? O.bracoD : O.bracoE; return em(e.W, O.peito, P[i * 3] - P[O.peito * 3], P[i * 3 + 1] - P[O.peito * 3 + 1], P[i * 3 + 2] - P[O.peito * 3 + 2], sai) }

// One arm to one grip: the wrist sits wherever puts the hollow of the fist on it.
function braçoAte(e, l, grip, eixo, polo, abre) {
  const { m, W } = e, P = m.P, d = l ? 1 : -1, br = l ? O.bracoD : O.bracoE, an = br + 1, mão = br + 2, dedos = br + 3
  ombro(e, l, S)
  norm(eixo)
  // The hand is rolled by the forearm, the forearm depends on the wrist: two rounds settle both.
  X[0] = grip[0] - S[0]; X[1] = grip[1] - S[1]; X[2] = grip[2] - S[2]; norm(X)
  for (let volta = 0; volta < 3; volta++) {
    const q = -(X[0] * eixo[0] + X[1] * eixo[1] + X[2] * eixo[2])
    Y[0] = -X[0] - eixo[0] * q; Y[1] = -X[1] - eixo[1] * q; Y[2] = -X[2] - eixo[2] * q
    if (Math.hypot(Y[0], Y[1], Y[2]) < 0.05) { Y[0] = 0; Y[1] = 1; Y[2] = -0.01 }
    norm(Y)
    // grip offset in the hand: a little inwards and below the wrist
    const ox = -d * 0.008, oy = -0.045, ax = Y[1] * eixo[2] - Y[2] * eixo[1], ay = Y[2] * eixo[0] - Y[0] * eixo[2], az = Y[0] * eixo[1] - Y[1] * eixo[0]
    T[0] = grip[0] - ax * ox - Y[0] * oy; T[1] = grip[1] - ay * ox - Y[1] * oy; T[2] = grip[2] - az * ox - Y[2] * oy
    dobrar(S, T, m.braco, m.ante, polo, E)
    X[0] = T[0] - E[0]; X[1] = T[1] - E[1]; X[2] = T[2] - E[2]; norm(X)
  }
  POL[0] = polo[0]; POL[1] = polo[1]; POL[2] = polo[2]
  apontar(W, P, br, an, S, E, [0, 0, -1], POL)
  apontar(W, P, an, mão, E, T, [0, 0, -1], POL)
  orientar(W, mão, T, eixo, Y)
  filho(W, P, dedos, mão, 0, 0, d * abre * 1.6)
}

// Measure from the shoulder along the chest axes. Leaning over a bench with the arms down
// relative to the body should not, by itself, pull the shawl up.
function dobrarXale(W, m) {
  const P = m.P, p = O.peito * 12, recolhe = m.alcasDeCarga ? 0.06 : 0.04
  let ergue = 0
  for (const lado of [-1, 1]) {
    const i = (lado < 0 ? O.bracoE : O.bracoD) * 12, ombro = lado < 0 ? O.xaleE : O.xaleD, prega = lado < 0 ? O.dobraE : O.dobraD
    const local = (j, c) => W[p + c] * (W[j + 3] - W[i + 3]) + W[p + c + 4] * (W[j + 7] - W[i + 7]) + W[p + c + 8] * (W[j + 11] - W[i + 11])
    // An elbow lifts the side hem without twisting it around the sleeve.
    const cotovelo = i + 12, frente = local(cotovelo, 2) / m.braco
    const sobe = suave((1 + local(cotovelo, 1) / m.braco) * 1.25), abre = suave((Math.abs(local(cotovelo, 0) / m.braco) - 0.68) * 4)
    const dobra = Math.max(0, frente) * sobe
    filho(W, P, ombro, O.peito, -0.36 * frente * sobe, 0, 0, 0, 0.044 * sobe + 0.012 + 0.004 * abre, -0.024 * dobra)
    encurtar(W, ombro, 1 - 0.7 * sobe)
    achatar(W, ombro, 1 - 0.34 * dobra)

    // A forearm across the chest pushes up the front. As the wrist approaches the collar,
    // the cloth on that side gathers towards the neck and the shoulder follows the fold.
    const punho = i + 24, x = -lado * local(punho, 0), y = local(punho, 1), z = local(punho, 2)
    const cruza = suave((x - 0.008) / 0.08) * suave((y + 0.27) / 0.07) * suave((0.31 - z) / 0.06)
    const perto = suave((x + 0.01) / 0.03) * suave((y + 0.15) / 0.07) * suave((0.19 - z) / 0.055)
    ergue = Math.max(ergue, cruza, perto)
    filho(W, P, prega, O.peito, 0, 0, -0.145 * lado * perto, -recolhe * lado * perto, (0.073 - 0.145 * m.lo) * perto)
    encurtar(W, prega, 1 - 0.92 * perto - 0.55 * cruza * (1 - perto))
    achatar(W, prega, 1 - 0.6 * perto * perto)
    if (perto) for (let k = 0; k < 12; k++) W[ombro * 12 + k] += (W[prega * 12 + k] - W[ombro * 12 + k]) * perto
  }
  filho(W, P, O.xaleF, O.peito)
  encurtar(W, O.xaleF, 1 - 0.55 * ergue)
}

function solver(e, ctx, g, obj, dt, anda, k, chao, tempo) {
  const { m, W, C, r } = e, P = m.P, b = e.b, st = e.passo
  // --- feet: from the world into the body ---
  const pes = [0, 1].map((l) => {
    const p = st.pes[l], d = volta(p.giro - st.giro), pz = p.arfa < 0 ? CALCANHAR : p.arfa > 0 ? PLANTA : 0, ca = Math.cos(p.arfa), sa = Math.sin(p.arfa)
    const sola = paraDentro(e, [p.x, p.y, p.z], k, [])
    // Rock about the heel or the ball: that spot stays on the ground.
    const alto = m.tornozelo * ca + pz * sa, frente = pz - pz * ca + m.tornozelo * sa
    return { p, d, tornozelo: [sola[0] + Math.sin(d) * frente, sola[1] + alto, sola[2] + Math.cos(d) * frente] }
  })
  // --- trunk, lowered as much as the legs ask for ---
  tronco(e, 0)
  let desce = 0
  const L = (m.coxa + m.canela) * 0.992
  for (let l = 0; l < 2; l++) {
    const i = l ? O.coxaD : O.coxaE, { p, tornozelo } = pes[l]
    em(W, O.quadril, P[i * 3] - P[0], P[i * 3 + 1] - P[1], P[i * 3 + 2] - P[2], s)
    const h = Math.hypot(tornozelo[0] - s[0], tornozelo[2] - s[2]), alto = tornozelo[1] + Math.sqrt(Math.max(0.0004, L * L - h * h)), falta = s[1] - alto
    const peso = p.s < 0 ? 1 : Math.max(0, 1 - p.s * 3, (p.s - 0.55) / 0.45)
    if (falta * peso > desce) desce = falta * peso
  }
  // The hips sink and rise at a body's pace, whatever a foot asks for in one instant.
  // Walking, they never drop into a crouch to keep a foot down: the walk lifts that foot instead.
  desce = Math.min(desce, anda ? 0.07 : 0.22)
  desce = e.desce = dt && !e.fresco ? e.desce + limitar(desce - e.desce, -dt * 0.9, dt * 2.6) : desce
  if (desce > 0) tronco(e, desce)

  // --- work out of reach: bend and crouch until the hands get there ---
  let mais = 0
  if (g) {
    const alcance = (m.braco + m.ante) * 0.99 + 0.006, parti = [C[CIN], C[PEL + 1], C[PEL + 2]]
    for (let volta = 0; volta < 3; volta++) {
      let sobra = 0
      // The second hand only asks for what it needs at the nearest spot of the handle it may slide to.
      for (let l = 0; l < 2; l++) { const o = MAO[g.duas && !l ? 1 : l], desliza = g.duas && !l ? Math.min(0.03, Math.abs(g.duas)) * Math.sign(g.duas) : 0; ombro(e, l, S); const d = Math.hypot(C[o] + C[o + EIXO] * desliza - S[0], C[o + 1] + C[o + EIXO + 1] * desliza - S[1], C[o + 2] + C[o + EIXO + 2] * desliza - S[2]) - alcance; if (d > sobra) sobra = d }
      if (sobra < 0.004) break
      const antes = [C[CIN], C[PEL + 1], C[PEL + 2]], baixo = (C[MAO[1] + 1] + C[MAO[0] + 1]) / 2 < m.peito
      C[CIN] = Math.min(1.0, C[CIN] + sobra * 2.4); const longa = e.b.roupa.saia && (e.b.roupa.roupaTopo === 'vestido' || e.b.roupa.comprimento > 0.3)
      if (!g.senta) { C[PEL + 1] = Math.max(longa ? -0.06 : -0.17, C[PEL + 1] - (baixo ? sobra * 0.85 : 0)); C[PEL + 2] -= sobra * (longa ? 0.1 : 0.25); if (longa) C[PEI] = Math.min(0.75, C[PEI] + sobra * 1.6) }
      tronco(e, desce)
      mais += C[CIN] - antes[0]
    }
    // Coming into a gesture the hands are still on their way: the back bends for them only as they get there.
    if (e.mix < 1) { const q = suave(e.mix) ** 2; [CIN, PEL + 1, PEL + 2].forEach((c, i) => (C[c] = parti[i] + (C[c] - parti[i]) * q)); mais *= q; tronco(e, desce) }
  }

  // --- legs ---
  for (let l = 0; l < 2; l++) {
    const i = l ? O.coxaD : O.coxaE, { d, tornozelo, p } = pes[l], lado = l ? 1 : -1
    em(W, O.quadril, P[i * 3] - P[0], P[i * 3 + 1] - P[1], P[i * 3 + 2] - P[2], S)
    T[0] = tornozelo[0]; T[1] = tornozelo[1]; T[2] = tornozelo[2]
    POL[0] = Math.sin(d) + lado * 0.04; POL[1] = 0; POL[2] = Math.cos(d)
    // How far short the leg falls of where its planted foot is: the walk lifts a foot it cannot reach.
    p.curto = p.s < 0 ? Math.hypot(T[0] - S[0], T[1] - S[1], T[2] - S[2]) - (m.coxa + m.canela) * 0.985 : 0
    dobrar(S, T, m.coxa, m.canela, POL, E, p.s < 0 ? 0.006 : 0.05)
    apontar(W, P, i, i + 1, S, E, [0, 0, 1], POL)
    apontar(W, P, i + 1, i + 2, E, T, [0, 0, 1], POL)
    const ca = Math.cos(p.arfa), sa = Math.sin(p.arfa)
    orientar(W, i + 2, T, [Math.sin(d) * ca, -sa, Math.cos(d) * ca], [Math.sin(d) * sa, ca, Math.cos(d) * sa])
    e.info['perna' + l] = Math.atan2(E[2] - S[2], S[1] - E[1])
    e.info['pe' + l] = Math.atan2(T[2] - S[2], S[1] - T[1])
    e.info['canela' + l] = Math.atan2(T[2] - E[2], E[1] - T[1])
    ;(e.info.joelhos ??= [[0, 0, 0], [0, 0, 0]])[l].splice(0, 3, E[0], E[1], E[2])
  }

  // --- what is carried, placed before the arms so that the fists can take hold of it ---
  if (obj !== 'bengala' && e.b) {
    const passo = (st.fase ?? 0) * Math.PI * 2, pula = anda ? Math.cos(passo * 2) * 0.007 : 0
    const ombroCarga = NO_OMBRO.has(e.b.carga)
    if (ombroCarga) filho(W, P, O.carga, O.peito, -C[CIN] * 0.7, -C[CIN + 1] * 0.5, 0, m.lo * 0.9, m.ombroY + 0.045 - m.peito - 0.02 + pula, -0.2)
    else filho(W, P, O.carga, O.peito, -(C[CIN] + C[PEI]) * 0.7, 0, 0, 0, pula, Math.max(0, m.g - 1) * 0.09)
  }
  // --- arms ---
  const eixo = [0, 0, 0], polo = [0, 0, 0], maos = (e.info.maos ??= [[0, 0, 0], [0, 0, 0]]), quer = (e.info.quer ??= [[0, 0, 0], [0, 0, 0]])
  for (const l of [1, 0]) {
    const o = MAO[l]
    G[0] = C[o + POS]; G[1] = C[o + POS + 1]; G[2] = C[o + POS + 2]
    eixo[0] = C[o + EIXO]; eixo[1] = C[o + EIXO + 1]; eixo[2] = C[o + EIXO + 2]
    polo[0] = C[o + POLO]; polo[1] = C[o + POLO + 1]; polo[2] = C[o + POLO + 2]
    // A wider body holds its elbows further out.
    if (g) polo[0] += (l ? 1 : -1) * Math.max(0, m.g - 0.95) * 1.6
    // The second hand follows the handle where the first one really holds it, sliding along it when it cannot reach.
    if (l === 0 && g?.duas && e.mix > 0.35) {
      const a = norm([C[MAO[1] + EIXO], C[MAO[1] + EIXO + 1], C[MAO[1] + EIXO + 2]]), h = maos[1], alcance = (m.braco + m.ante) * 0.98 + 0.03
      ombro(e, 0, S)
      let d = g.duas
      for (let q = 0; q < 14 && Math.hypot(h[0] + a[0] * d - S[0], h[1] + a[1] * d - S[1], h[2] + a[2] * d - S[2]) > alcance; q++) { const perto = limitar((S[0] - h[0]) * a[0] + (S[1] - h[1]) * a[1] + (S[2] - h[2]) * a[2], Math.min(0.03, g.duas), Math.max(-0.03, g.duas)); d += (perto - d) * 0.35 }
      const q = suave((e.mix - 0.35) / 0.65)
      for (let v = 0; v < 3; v++) { G[v] += (h[v] + a[v] * d - G[v]) * q }
      // Kept as the pose's own, so the next gesture starts from where this hand really was.
      for (let v = 0; v < 3; v++) C[o + v] = G[v]
      e.info.pega = d
    } else if (l === 0) e.info.pega = null
        // Arms full: each fist on its own edge of what they carry, wherever the chest has taken it.
    const pega = !g && PEGA[e.b.carga]
    if (pega) em(W, O.carga, (l ? 1 : -1) * pega[0], pega[1], -0.012, G)
    // Hands stay outside the trunk.
    const raio = (m.g > 1 ? m.g : 1) * 0.105
    if (G[1] > m.H - 0.05 && G[1] < m.peito + 0.05) { const q = Math.hypot(G[0] / (raio * 1.25), G[2] / raio); if (q < 1 && !g && !pega) { G[0] /= Math.max(0.5, q); G[2] /= Math.max(0.5, q) } }
    quer[l][0] = G[0]; quer[l][1] = G[1]; quer[l][2] = G[2]
    braçoAte(e, l, G, eixo, polo, pega ? 0 : C[o + ABRE])
    const d = l ? 1 : -1
    em(W, l ? O.maoD : O.maoE, -d * 0.008, -0.045, 0, maos[l])
  }
  // --- the tool, in the right fist ---
  if (obj) {
    const o = MAO[1], a = norm([C[o + EIXO], C[o + EIXO + 1], C[o + EIXO + 2]]), u = [C[o + CIMA], C[o + CIMA + 1], C[o + CIMA + 2]]
    orientar(W, O.objeto, maos[1], a, u)
    em(W, O.objeto, ...(obj === 'bengala' ? [0, 0, m.P[O.maoE * 3 + 1] - 0.04] : FERRAMENTA[obj].ponta), (e.info.ponta ??= [0, 0, 0]))
  }

  // --- head and eyes ---
  filho(W, P, O.pescoco, O.peito, -(mais + C[CIN]) * 0.25, 0, 0)
  let yaw = C[CAB], arfa = C[CAB + 1]
  const olha = ctx.olha
  if (olha) {
    em(W, O.pescoco, 0, m.hc - m.pescoco, 0.05, s)
    const dx = olha[0] - s[0], dy = olha[1] - s[1], dz = olha[2] - s[2]
    yaw = limitar(Math.atan2(dx, dz) - C[PEI + 1] - C[CIN + 1] - C[PEL + 4], -1.15, 1.15) + C[CAB] * 0.15
    arfa = limitar(Math.atan2(-dy, Math.hypot(dx, dz)), -0.5, 0.75) + C[CAB + 1] * 0.3
  } else arfa -= (C[CIN] + C[PEI]) * 0.6 + 0.05
  if (olha) arfa -= (C[CIN] + C[PEI]) * 0.75
  const q = Math.min(1, dt * 6.5), h = e.cabeca
  const hy = limitar((yaw - h[0]) * q, -3.2 * dt, 3.2 * dt), hp = limitar((arfa - h[1]) * q, -2.6 * dt, 2.6 * dt)
  h[0] += hy; h[1] += hp
  filho(W, P, O.cabeca, O.pescoco, h[1], h[0], C[CAB + 2])
  filho(W, P, O.maxila, O.cabeca, C[BOCA] * 0.28)
  // Blinks, and the eyes get there before the head does.
  e.pisca -= dt
  if (e.pisca < -0.13) e.pisca = 1.8 + frac(tempo * 7.31 + r.jeito.fase) * 4
  filho(W, P, O.palpebras, O.cabeca, 0, 0, 0, 0, e.pisca < 0 ? -0.0215 * r.cabecaT * CABECA * Math.sin((-e.pisca / 0.13) * Math.PI) : 0, 0)
  filho(W, P, O.sobrancelhas, O.cabeca, 0, 0, 0, 0, C[CENHO] * 0.007, 0)
  filho(W, P, O.olhos, O.cabeca, 0, 0, 0, limitar((yaw - h[0]) * 0.012, -0.005, 0.005), limitar((h[1] - arfa) * 0.008, -0.003, 0.003), 0)

  // --- what trails behind: skirt, hair and load follow late and swing to rest ---
  const v = st.v, mola = (i, alvo, k2, amort) => { const x = e.solto[i], vx = e.solto[i + 1], h2 = Math.min(0.033, dt), a = (alvo - x) * k2 - vx * amort; e.solto[i + 1] = vx + a * h2; e.solto[i] = limitar(x + e.solto[i + 1] * h2, -0.6, 0.6) }
  mola(0, limitar(v * 0.07 + st.acc * 0.035, -0.25, 0.45), 70, 7); mola(2, limitar(-st.curva * v * 0.05, -0.25, 0.25), 55, 6)
  const a0 = e.info.perna0, a1 = e.info.perna1, solto = e.solto[0]
  // A bent thigh takes the cloth with it only as far as the knee: from there it falls, as cloth does over a seat.
  const dobrada = Math.max(0, a0 - C[PEL + 3], a1 - C[PEL + 3]), cai = suave((dobrada - 0.45) / 0.7), vai = dobrada
  // Seated, the back of the skirt goes forward under the thighs with the rest instead of standing out behind.
  const menos = Math.max(0, Math.min(a0, a1) - C[PEL + 3]), ambas = suave((menos - 0.35) / 0.55), atras = -Math.min(0, a0, a1) + solto * 0.45, tras = atras * (1 - ambas) - menos * 0.72 * ambas
  // A skirt gives before a trailing calf and a leading foot, so the row at the knee is never left to make up the whole stride.
  const vaiAte = (a) => (a - C[PEL + 3]) * 1.25 + Math.sign(a) * Math.min(0.16, Math.abs(a)), anda2 = b.roupa.saia ? 1 - ambas : 0
  const atrasP = Math.max(0, -Math.min(vaiAte(e.info.pe0), vaiAte(e.info.pe1)) - atras) * 0.75 * anda2, frenteP = Math.max(0, Math.max(vaiAte(e.info.pe0), vaiAte(e.info.pe1)) - vai) * 0.2 * anda2
  // A man's long apron only half follows a stride, or it flies up like a board; seated it lies on the lap like the rest.
  // The lap moves forward off the hips as it folds: a tunic as soon as one thigh lifts, a long skirt only when both do, or a stride would pull it apart.
  const senta = b.roupa.saia ? ambas : cai, curto = e.pano
  filho(W, P, O.saiaF, O.quadril, -(vai + frenteP) * (b.roupa.saia || b.roupa.avental == null ? 1 : 0.55 + 0.45 * cai) + solto * 0.12, 0, e.solto[2] * 0.3, 0, curto ? -curto.desce * cai : 0, curto ? curto.frente * cai : 0.12 * senta)
  filho(W, P, O.saiaT, O.quadril, tras + atrasP, 0, e.solto[2] * 0.5, 0, 0, curto ? -FUNDILHO * ambas : 0)
  if (curto) {
    // A tunic or a short apron lies on both thighs as far as the knee, and what is left of it hangs from there with the shins.
    encurtar(W, O.saiaF, 1 + (curto.junta - 1) * cai); alargar(W, O.saiaF, 1 + (LARGO - 1) * cai); achatar(W, O.saiaF, 1 + (RASO - 1) * cai); achatar(W, O.saiaT, 1 - 0.4 * ambas); alargar(W, O.saiaT, 1 + (LARGO - 1) * cai)
    const J = e.info.joelhos, i0 = O.joelho * 12, f0 = O.saiaF * 12, f = Math.max(0, Math.min(e.info.canela0, e.info.canela1)) * 0.5, cf = Math.cos(f), sf = Math.sin(f)
    em(W, O.saiaF, 0, P[O.joelho * 3 + 1] - P[O.saiaF * 3 + 1], 0, s)
    // Its middle and the spots over both knees clear the shins. Standing it is one with the cloth above; the more the thigh bends, the more it hangs.
    const longe = Math.min(0.92, (Math.max(Math.abs(J[0][0]), Math.abs(J[1][0])) + 0.02) / curto.hX), fora = Math.max(0.05 - curto.hZ, curto.canela - curto.hZ * Math.sqrt(1 - longe * longe))
    const preso = [1, 0, 0, (J[0][0] + J[1][0]) / 2, 0, cf, -sf, Math.max(J[0][1], J[1][1]) + curto.sobe, 0, sf, cf, Math.max(J[0][2], J[1][2]) + fora]
    for (let k = 0; k < 12; k++) { const solta = k % 4 === 3 ? s[k >> 2] : W[f0 + k]; W[i0 + k] = solta + (preso[k] - solta) * cai }
  } else {
    // Below the knee the hem goes as far as the feet push it, so no heel or toe comes through; once the knee bends it hangs from it.
    const pe0 = vaiAte(e.info.pe0), pe1 = vaiAte(e.info.pe1), J = e.info.joelhos, i0 = O.joelho * 3, comp = P[O.quadril * 3 + 1] - P[i0 + 1]
    for (const [i, ang, c] of [[O.joelho, Math.max(vai, pe0, pe1), cai], [O.joelhoT, Math.min(tras * -1, pe0, pe1) * (1 - ambas) + menos * 0.7 * ambas, ambas]]) {
      // Hanging from the knee, it leans with the shins: the front no nearer than the foremost, the back with the rearmost.
      const f = ang * (1 - c) + (i === O.joelho ? Math.max(0, e.info.canela0 - 0.25, e.info.canela1 - 0.25) : Math.max(-0.2, Math.min(0, e.info.canela0, e.info.canela1))) * c
      em(W, O.quadril, 0, -comp * Math.cos(ang), comp * Math.sin(ang), s)
      s[0] += ((J[0][0] + J[1][0]) / 2 - s[0]) * c; s[1] += (Math.max(J[0][1], J[1][1]) - (i === O.joelho ? 0.005 : 0.04) - s[1]) * c; s[2] += (Math.max(J[0][2], J[1][2]) - (i === O.joelho ? 0.015 : 0.04) - s[2]) * c
      orientar(W, i, s, [0, Math.sin(f), Math.cos(f)], [0, Math.cos(f), -Math.sin(f)])
    }
    // Over a bent thigh the cloth lies down on it instead of keeping the fullness it has standing.
    for (const [i, q] of [[O.saiaF, 0.45 * cai + 0.15 * ambas], [O.saiaT, 0.45 * ambas], [O.joelho, 0.45 * cai], [O.joelhoT, 0.3 * ambas]]) achatar(W, i, 1 - q)
    // Folded into a lap the cloth bunches, so the front shortens as it moves forward and the hem still ends at the knee.
    encurtar(W, O.saiaF, 1 - 0.5 * senta)
  }
  if (r.xale != null) dobrarXale(W, m)
  // Hair falls straight down as the head moves, but no further than what it lies on: the back, or the chest for a plait at each side.
  const frente = b.roupa.penteado === 'duasTrancas', queda = Math.max(0, h[1] + C[CIN] + C[PEI]) * 0.5
  filho(W, P, O.cabelo, O.cabeca, solto * 0.9 - Math.min(0, h[1]) * (frente ? 1 : 1.6) - Math.min(queda, Math.max(0, h[1]) * (frente ? 0.8 : 0.2)), 0, e.solto[2] - C[CAB + 2])
}

// Where everything is in the world, for the checks.
export function sondar(e) {
  const b = e.b, co = Math.cos(e.passo.giro), se = Math.sin(e.passo.giro), k = e.k, m = e.m
  const mundo = (p) => [b.x + (co * p[0] + se * p[2]) * k, e.y + (e.pulo ?? 0) + p[1] * k, b.z + (-se * p[0] + co * p[2]) * k]
  const junta = (n) => { const o = O[n] * 12; return mundo([e.W[o + 3], e.W[o + 7], e.W[o + 11]]) }, ponto = (n, x, y, z) => mundo(em(e.W, O[n], x, y, z, []))
  const pes = [0, 1].map((l) => {
    const p = e.passo.pes[l], n = l ? 'peD' : 'peE', pz = p.arfa < -0.001 ? CALCANHAR : p.arfa > 0.001 ? PLANTA : 0
    return { apoio: p.apoio && p.s < 0, onde: p.arfa < -0.001 ? 'calcanhar' : p.arfa > 0.001 ? 'ponta' : 'sola', calcanhar: ponto(n, 0, -m.tornozelo, CALCANHAR), ponta: ponto(n, 0, -m.tornozelo, PLANTA), meio: ponto(n, 0, -m.tornozelo, 0), pivo: ponto(n, 0, -m.tornozelo, pz), arfa: p.arfa }
  })
  const maos = [0, 1].map((l) => mundo(e.info.maos[l]))
  // With bare hands the palm is the tool: the one that presses, or the middle of the two that hold.
  const palma = e.obj || e.info.toca == null || !e.info.alvo ? null : e.info.toca === 2 ? maos[0].map((v, k) => (v + maos[1][k]) / 2) : maos[e.info.toca]
  return {
    k, medidas: m, gordo: m.g, juntas: Object.fromEntries(['quadril', 'cintura', 'peito', 'cabeca', 'bracoE', 'anteE', 'maoE', 'bracoD', 'anteD', 'maoD', 'coxaE', 'canelaE', 'peE', 'coxaD', 'canelaD', 'peD'].map((n) => [n, junta(n)])), raiz: [b.x, e.y, b.z], giro: e.passo.giro, pes, maos,
    modo: e.modo, mistura: e.mix, obj: e.obj, gesto: e.gesto, pega: e.info.pega,
    ferramenta: e.obj || palma ? { ponta: palma ?? mundo(e.info.ponta), alvo: e.info.alvo && e.gesto ? mundo(e.info.alvo) : null, contato: e.info.contato } : null,
    // Both fists against what they are meant to hold.
    pegaErro: [0, 1].map((l) => Math.hypot(e.info.maos[l][0] - e.info.quer[l][0], e.info.maos[l][1] - e.info.quer[l][1], e.info.maos[l][2] - e.info.quer[l][2]) * k),
    pegaE: e.info.pega == null || !e.obj ? null : (() => { const a = [], h = mundo(em(e.W, O.objeto, 0, 0, e.info.pega, a)); return Math.hypot(h[0] - maos[0][0], h[1] - maos[0][1], h[2] - maos[0][2]) })(),
  }
}
