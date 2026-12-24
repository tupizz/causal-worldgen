// Where the feet are. A planted foot stays put in the world; the other swings to where the body will need it. No Three.js here.
const TAU = Math.PI * 2, suave = (t) => t * t * (3 - 2 * t), limitar = (v, a, b) => Math.min(b, Math.max(a, v)), frac = (v) => v - Math.floor(v)
export const volta = (a) => a - TAU * Math.round(a / TAU)
export const CALCANHAR = -0.042, PLANTA = 0.066 // where the sole rocks, ahead of the ankle, in model units

export function novoPasso() {
  return { x: 0, y: 0, z: 0, t: -1, giro: 0, v: 0, acc: 0, hx: 0, hz: 1, fase: 0, andava: false, arranque: 1, curva: 0, pes: [0, 1].map(() => ({ x: 0, y: 0, z: 0, giro: 0, arfa: 0, s: -1, dx: 0, dy: 0, dz: 0, dg: 0, alto: 0, apoio: true })) }
}

// `b`: root position and facing; `c`: the person's measures of walking, in world metres.
export function passar(e, b, t, c, chao) {
  const dt = t - e.t, lado = (i) => (i ? 1 : -1)
  const repouso = (i, giro, s) => {
    const l = lado(i) * c.abertura, f = c.meio[i]
    s.x = b.x + Math.cos(giro) * l + Math.sin(giro) * f; s.z = b.z - Math.sin(giro) * l + Math.cos(giro) * f; s.giro = giro + lado(i) * c.ponta
    return s
  }
  const pular = e.t < 0 || dt > 0.6 || dt < 0 || Math.hypot(b.x - e.x, b.z - e.z) > 0.9 || Math.abs(b.y - e.y) > 1
  if (pular) {
    e.t = t; e.x = b.x; e.y = b.y; e.z = b.z; e.giro = b.ang; e.v = 0; e.acc = 0; e.andava = false; e.hx = Math.sin(b.ang); e.hz = Math.cos(b.ang)
    e.pes.forEach((p, i) => { repouso(i, b.ang, p); p.y = chao(p.x, p.z); p.arfa = 0; p.s = -1; p.apoio = true })
    return { e, dt: 1 / 60, anda: false, novo: true }
  }
  const h = Math.max(1e-4, dt), dx = b.x - e.x, dz = b.z - e.z, dist = Math.hypot(dx, dz), inst = dist / h
  const anda = dist > 1e-5 && inst > 0.12 && b.andando !== false
  const antes = e.v
  e.v += ((anda ? inst : 0) - e.v) * Math.min(1, h * 7)
  e.acc += ((e.v - antes) / h - e.acc) * Math.min(1, h * 5)
  if (anda) { const k = Math.min(1, h * 10); e.hx += (dx / dist - e.hx) * k; e.hz += (dz / dist - e.hz) * k; const l = Math.hypot(e.hx, e.hz) || 1; e.hx /= l; e.hz /= l }
  // The body turns at a human rate instead of snapping round a corner.
  const quer = anda ? Math.atan2(e.hx, e.hz) : b.ang, d = volta(quer - e.giro), passo = limitar(d * Math.min(1, h * 9), -6.5 * h, 6.5 * h)
  e.giro = volta(e.giro + passo); e.curva += (passo / h - e.curva) * Math.min(1, h * 8)
  e.x = b.x; e.y = b.y; e.z = b.z; e.t = t
  if (anda) {
    // (the stride answers to the faster of the two speeds, so a sudden dash does not whirl the legs)
    const v = Math.max(0.35, e.v, Math.min(inst, 4)), C = c.perna * (1.22 + 0.44 * v) * c.passada, D = limitar(0.66 - (v / c.perna - 2.2) * 0.11, 0.32, 0.66)
    e.ciclo = C; e.apoioD = D
    if (!e.andava) {
      // Set off with the foot that is further behind.
      const tras = (p) => (p.x - b.x) * e.hx + (p.z - b.z) * e.hz, i = tras(e.pes[0]) <= tras(e.pes[1]) ? 0 : 1
      e.fase = frac(D - (i ? 0.5 : 0)); e.arranque = 1.55
    }
    e.fase += (dist / C) * e.arranque
    // A planted foot left too far behind, or ahead after turning back, is lifted out of turn: the legs only reach so far.
    const longe = (i) => { const r = repouso(i, Math.atan2(e.hx, e.hz), {}); return Math.hypot(r.x - e.pes[i].x, r.z - e.pes[i].z) }
    for (const i of [0, 1]) { const p = e.pes[i], o = e.pes[1 - i]; if (p.s < 0 && !p.solta && ((o.apoio && !o.solta) || p.curto > 0.005) && frac(e.fase + (i ? 0.5 : 0)) < D && (p.curto > 0.007 || (longe(i) > Math.max(D * C * 0.78, c.perna * 0.6) && longe(i) >= longe(1 - i)))) { p.solta = true; p.q = 0; p.dx = p.x; p.dy = p.y; p.dz = p.z; p.dg = p.giro; p.da = p.arfa; p.apoio = false } }
    e.pes.forEach((p, i) => {
      const u = frac(e.fase + (i ? 0.5 : 0))
      if (p.solta) {
        const q = Math.min(1, p.q + h / 0.24), k = suave(q), ag = Math.atan2(e.hx, e.hz), r = repouso(i, ag, {}), ax = r.x + e.hx * c.perna * 0.3, az = r.z + e.hz * c.perna * 0.3
        const mx = p.dx + (ax - p.dx) * k - p.x, mz = p.dz + (az - p.dz) * k - p.z, m = Math.min(1, (5.8 * h) / (Math.hypot(mx, mz) || 1))
        p.x += mx * m; p.z += mz * m; p.giro = p.dg + volta(r.giro - p.dg) * k; p.arfa = p.da * (1 - k)
        p.y = p.dy + (chao(ax, az) - p.dy) * k + Math.sin(Math.PI * q) * 0.05; p.q = q; p.s = q < 1 ? q : -1
        if (q >= 1) { p.solta = false; p.y = chao(p.x, p.z); p.apoio = true }
        return
      }
      // A foot already in the air finishes its step even if the pace changes under it.
      if (u >= D || (p.s >= 0 && !p.parado && (u > 0.3 || p.s < 0.9))) {
        const s = u >= D ? (u - D) / (1 - D) : 1
        if (p.s < 0 || p.parado) { p.parado = false; p.dx = p.x; p.dy = p.y; p.dz = p.z; p.dg = p.giro; p.da = p.arfa; p.s = p.s0 = Math.min(0.25, s) }
        // A step takes at least a quarter of a second, and is evener than a smooth step so the foot never whips.
        p.s = Math.max(p.s, Math.min(s, p.s + h / 0.26))
        const q = limitar((p.s - p.s0) / (1 - p.s0), 0, 1), k = (q + suave(q)) / 2, falta = (1 - p.s) * (1 - D) * C / e.arranque, frente = falta + D * C * 0.5 + c.meio[i] * 0.4, l = lado(i) * c.abertura * (e.v > 2.4 ? 0.6 : 0.9)
        const ax = b.x + e.hx * frente + e.hz * l, az = b.z + e.hz * frente - e.hx * l, ag = Math.atan2(e.hx, e.hz) + lado(i) * c.ponta
        const mx = p.dx + (ax - p.dx) * k - p.x, mz = p.dz + (az - p.dz) * k - p.z, m = Math.min(1, (5.8 * h) / (Math.hypot(mx, mz) || 1))
        p.x += mx * m; p.z += mz * m; p.giro = p.dg + volta(ag - p.dg) * k
        const alto = c.erguer * (0.055 + Math.min(0.16, e.v * 0.035))
        p.y = p.dy + (chao(ax, az) - p.dy) * k + Math.sin(Math.PI * q) * alto
        p.arfa = q < 0.45 ? p.da + (0.12 - p.da) * suave(q / 0.45) : 0.12 + (-0.3 - 0.12) * suave((q - 0.45) / 0.55)
        p.apoio = false
      } else {
        const a = u / D
        if (p.s >= 0) { p.s = -1; p.y = chao(p.x, p.z); e.arranque = 1 }
        p.apoio = true
        // Heel first, flat, then up on the ball of the foot.
        p.arfa = a < 0.16 ? -0.3 * (1 - suave(a / 0.16)) : a > 0.62 ? 0.62 * suave((a - 0.62) / 0.38) * Math.min(1, e.v / 0.8) : 0
      }
    })
  } else {
    e.pes.forEach((p) => { if (p.solta) { p.solta = false; p.parado = false } })
    let pior = -1, quanto = 0, ocupado = false
    e.pes.forEach((p, i) => {
      if (p.s >= 0) {
        // Finish the step that was under way, or a small one to settle, from wherever the foot is and never all at once.
        if (!p.parado) { p.parado = true; p.q = 0; p.dx = p.x; p.dy = p.y; p.dz = p.z; p.dg = p.giro; p.da = p.arfa }
        const q = Math.min(1, p.q + h / 0.26), k = suave(q), r = repouso(i, b.ang, {}), y = chao(r.x, r.z)
        p.x = p.dx + (r.x - p.dx) * k; p.z = p.dz + (r.z - p.dz) * k; p.giro = p.dg + volta(r.giro - p.dg) * k; p.arfa = p.da * (1 - k)
        p.y = p.dy + (y - p.dy) * k + Math.sin(Math.PI * q) * 0.014
        p.q = q; p.s = q; ocupado = true
        if (q >= 1) { p.s = -1; p.parado = false; p.y = y; p.arfa = 0; p.apoio = true }
        return
      }
      p.apoio = true; p.arfa *= Math.max(0, 1 - h * 10)
      const r = repouso(i, b.ang, {}), longe = Math.hypot(r.x - p.x, r.z - p.z), g = Math.abs(volta(r.giro - p.giro)), n = longe / 0.085 + g / 0.55
      if (n > 1 && n > quanto) { quanto = n; pior = i }
    })
    if (!ocupado && pior >= 0) { const p = e.pes[pior]; p.s = 0; p.parado = false; p.apoio = false }
  }
  e.andava = anda
  return { e, dt: h, anda }
}
