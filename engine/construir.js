// Turns a lot of the plan into the pieces somebody would lay there, in the space of the lot itself (centre at 0, front at +z).
// `perto` false gives a sketch: the same volumes, colours and roof with a hundredth of the pieces, for seeing from afar.
import { criarSorteio, pedra, placa, viga, mover, bloco, limites, tora, torneado } from '../gerador/base.js'
import { gerarTorre } from '../gerador/torre.js'
import * as obras from '../gerador/obras.js'
import { OFICIOS } from '../gerador/oficios.js'
import { PEDRAS, REBOCOS, MADEIRAS } from '../gerador/materiais.js'
import { paraFora, portaDoCampo } from './povo.js'

const TELHADO = { palha: 0xcfae6c, telha: 0xc07a55, ardosia: 0x77838d }
const variar = (s, hex, k = 0.05) => { const l = 1 + s.mais(k), q = s.mais(k * 0.5); return [16, 8, 0].reduce((v, d, i) => v | (Math.min(255, Math.round(((hex >> d) & 255) * (l + (i ? -q : q)))) << d), 0) }
const LISO = { gasto: 0.12, lascas: 1, tamanhoLasca: 0.3, torto: 0.03 }

// --- what each kind of lot looks like close by ---
const PERTO = {
  casa(o, t, s, { mundo }) {
    const { L: LT, D: DT, casa: c } = t, beiral = c.andar ? 1.15 : 0.78, L = LT - beiral, D = DT - beiral, oficio = t.oficio ? OFICIOS[t.oficio] : null, palha = t.telhado === 'palha', W = 1.5, anexoEm = oficio && L > 4.45 ? (s.chance(0.5) ? 1 : -1) : 0, corpo = L - (anexoEm ? W : 0), dentro = obras.abrirDentro(o, (-anexoEm * W) / 2, 0)
    obras.casa(dentro, { L: corpo, D, terreo: c.porte === 'baixa' ? 1.95 : 2.15, andar: c.andar, inclina: palha ? 1.2 : s.entre(0.95, 1.2), empenaPedra: s.chance(0.5), chamineEm: anexoEm ? -anexoEm : s.um([-1, 1]), portaEm: s.entre(0.2, 0.8), oficio, anexoEm, sacada: c.porte === 'alta' })
    if (s.chance(0.4)) dentro.plantar(16, { sp: 'hera', v: s.inteiro(0, 3), x: anexoEm ? 0.3 : corpo / 2 - 0.6, y: 0, z: -D / 2 - 0.03, giro: Math.PI, k: 0.85 })
    for (const k of [-1, 1]) if (s.chance(0.6)) obras.pote(o, k * (L / 2 - 0.35), D / 2 + 0.42, 15 + s.r() * 3, s.entre(0.7, 0.95))
  },
  igreja: (o) => obras.igreja(o),
  'moinho d’água': (o) => obras.moinhoDagua(o),
  'moinho de vento': (o) => obras.moinhoDeVento(o),
  poço: (o) => obras.poco(o),
  barraca: (o) => obras.barraca(o),
  feno: (o, t, s) => obras.feno(o, s.entre(0.75, 0.95)),
  // A ruined tower keeps the stones that fell around it.
  ruína(o, t, s) {
    const torre = gerarTorre({ semente: t.semente % 100000, L: 3.6, D: 3.6, base: 0.8, alta: s.entre(5, 7.4), baixa: s.entre(1.2, 3), andares: 2, anexo: false, andaime: false, lago: false, semPlantas: true })
    for (const p of torre.pecas) if (!p.planta && !['andaime', 'vaso', 'entulho'].includes(p.tipo)) { const b = limites(p.solidos.flat()); if (Math.max(Math.abs(b.min[0] + b.max[0]), Math.abs(b.min[2] + b.max[2])) / 2 < 3.4) o.por(p.tipo, p.ordem, p.solidos, p.tom, { ...p, musgo: 1 }) }
    for (let k = 0; k < 4; k++) if (s.chance(0.75)) { const e = k % 2, u = s.mais(1), f = 2.02; o.plantar(16, { sp: 'hera', v: s.inteiro(0, 3), x: e ? f : u, y: 0, z: e ? u : f, giro: e ? Math.PI / 2 : 0, k: s.entre(1, 1.35) }) }
  },
  // Boards on posts driven into the bed, and a boat tied to the end.
  cais(o, t, s, { chao }) {
    const n = Math.round(t.D / 0.24)
    for (let i = 0; i < n; i++) o.por('viga', 3 + i * 0.2, [mover(placa(s, t.L * s.entre(0.94, 1.04), 0.055, 0.215), [s.mais(0.02), 0.02, -t.D / 2 + (i + 0.5) * (t.D / n)], [0, s.mais(0.02), 0])], 0.42 * s.entre(0.85, 1.15))
    for (const k of [-1, 1]) {
      o.por('viga', 2.5, [viga(s, [k * t.L * 0.36, -0.09, -t.D / 2], [k * t.L * 0.36, -0.09, t.D / 2], 0.13)], 0.32)
      for (let i = 0; i < 4; i++) { const z = -t.D / 2 + 0.3 + (i * (t.D - 0.6)) / 3, y = chao(k * (t.L / 2 + 0.03), z); o.por('viga', 1 + i * 0.3, [tora(s, [k * (t.L / 2 + 0.03), Math.min(-0.3, y - 0.3), z], [k * (t.L / 2 + 0.03), i > 1 ? 0.5 : 0.12, z], 0.14, 0.14, 0.01)], 0.34) }
    }
    obras.barco(obras.abrirDentro({ ...o, por: (a, b, f, ...r) => o.por(a, b, f.map((g) => mover(g, [t.L / 2 + 0.85, -0.42, t.D * 0.26], [0, Math.PI / 2 + 0.12, 0])), ...r) }, 0, 0))
  },
  placa(o, t, s) {
    o.por('viga', 1, [tora(s, [0, -0.2, 0], [0, 1.75, 0], 0.1, 0.1, 0.01)], 0.38)
    const w = 0.85, f = placa(s, w, 0.2, 0.045, { gasto: 0.03, lascas: 0 })
    o.por('viga', 2, [mover(f, [w / 2 - 0.12, 1.5, 0.07], [0, 0, s.mais(0.05)])], 0.5)
    o.por('viga', 2.3, [mover(placa(s, 0.62, 0.17, 0.04, { gasto: 0.03, lascas: 0 }), [-0.24, 1.25, 0.07], [0, 0.12, s.mais(0.06)])], 0.44)
  },
  ponte: (o, t) => obras.ponte(o, { vao: t.vao }),
  // Two trunks across the stream, split logs on top, one handrail.
  pinguela(o, t, s) {
    const L = t.meia * 2, D = 1.5
    for (const k of [-1, 1]) o.por('viga', 1, [tora(s, [-L / 2, -0.06, k * 0.5], [L / 2, -0.06, k * 0.5], 0.24, 0.24, 0.03)], 0.34)
    const n = Math.round(L / 0.27)
    for (let i = 0; i < n; i++) o.por('viga', 2 + i * 0.2, [mover(placa(s, 0.24, 0.08, D * s.entre(0.94, 1.06)), [-L / 2 + (i + 0.5) * (L / n), 0.1, s.mais(0.03)], [0, s.mais(0.03), 0])], 0.42 * s.entre(0.85, 1.15))
    const m = Math.max(2, Math.round(L / 1.3))
    for (let i = 0; i <= m; i++) { const x = -L / 2 + 0.12 + (i * (L - 0.24)) / m; o.por('viga', 4 + i * 0.2, [tora(s, [x, -0.1, D / 2 - 0.05], [x, 0.98, D / 2 - 0.03], 0.09, 0.09, 0.01)], 0.36) }
    o.por('viga', 6, [tora(s, [-L / 2 - 0.05, 0.94, D / 2 - 0.04], [L / 2 + 0.05, 0.96, D / 2 - 0.04], 0.08, 0.08, 0.02)], 0.4)
  },
  // Around a field: loose stones where the ground gives them, wood where the forest is near. Both follow the slope.
  campo(o, t, s, { chao }) {
    const u = t.L / 2, v = t.D / 2, lados = [[-u, v, u, v], [u, v, u, -v], [u, -v, -u, -v], [-u, -v, -u, v]], porta = (s.r(), portaDoCampo(t) > 0 ? 0 : 2)
    lados.forEach(([a, b, c, d], l) => {
      const comp = Math.hypot(c - a, d - b), giro = Math.atan2(-(d - b), c - a), em = (q) => { const x = a + ((c - a) * q) / comp, z = b + ((d - b) * q) / comp; return [x, chao(x, z), z] }, vao = [comp * 0.5 - 0.7, comp * 0.5 + 0.7]
      if (t.muro) {
        for (let f = 0; f < 3; f++) for (let q = s.entre(0, 0.3); q < comp - 0.1;) {
          const w = s.entre(0.28, 0.62), m = q + w / 2
          q += w
          if ((l === porta && m > vao[0] && m < vao[1]) || (f === 2 && s.chance(0.12))) continue
          const [x, y, z] = em(Math.min(comp, m)), h = f === 2 ? s.entre(0.14, 0.24) : s.entre(0.21, 0.26)
          o.por('bloco', 1 + f + m * 0.1, [mover(pedra(s, w - 0.015, h, 0.4 - f * 0.05, { gasto: 0.18, lascas: 3, tamanhoLasca: 0.45, torto: 0.08 }), [x + s.mais(0.02), y + 0.05 + f * 0.21, z + s.mais(0.02)], [0, giro + s.mais(0.1), s.mais(0.05)])], s.entre(0.84, 1.08))
        }
        return
      }
      const n = Math.max(2, Math.round(comp / 1.5))
      for (let k = 0; k <= n; k++) {
        const p = em((k / n) * comp), q = k < n ? em(((k + 1) / n) * comp) : null, m = ((k + 0.5) / n) * comp
        if (k < n) o.por('viga', 1 + k * 0.1, [tora(s, [p[0], p[1] - 0.15, p[2]], [p[0] + s.mais(0.03), p[1] + 0.86, p[2] + s.mais(0.03)], 0.1, 0.1, 0.01)], 0.38 * s.entre(0.9, 1.15))
        if (!q || (l === porta && m > vao[0] - 0.4 && m < vao[1] + 0.4)) continue
        for (const y of [0.36, 0.68]) o.por('viga', 1.5 + k * 0.1, [tora(s, [p[0], p[1] + y + s.mais(0.03), p[2]], [q[0], q[1] + y + s.mais(0.03), q[2]], 0.06, 0.06, 0.02)], 0.42 * s.entre(0.9, 1.2))
      }
    })
  },
}

// --- the same things from afar ---
const caixa = (w, h, d, x, y, z, ry = 0) => mover(bloco(w, h, d), [x, y + h / 2, z], [0, ry, 0])
// Two slopes and two gables as one closed solid.
const duasAguas = (L, D, y, h, esp = 0.16) => { const u = L / 2, v = D / 2, f = [[-u, y, v], [u, y, v], [u, y + h, 0], [-u, y + h, 0]], t = [[u, y, -v], [-u, y, -v], [-u, y + h, 0], [u, y + h, 0]], sobe = (q) => q.map((p) => [p[0], p[1] + esp, p[2]]); return [sobe(f), sobe(t), [[-u, y, -v], [-u, y, v], [-u, y + esp, v], [-u, y + h + esp, 0], [-u, y + esp, -v]], [[u, y, v], [u, y, -v], [u, y + esp, -v], [u, y + h + esp, 0], [u, y + esp, v]], [[-u, y, v], [u, y, v], [u, y + esp, v], [-u, y + esp, v]], [[u, y, -v], [-u, y, -v], [-u, y + esp, -v], [u, y + esp, -v]]] }
const LONGE = {
  casa(o, t) {
    const { casa: c } = t, b = c.andar ? 1.15 : 0.78, L = t.L - b, D = t.D - b, y = 0.18 + (c.porte === 'baixa' ? 1.95 : 2.15), topo = y + (c.andar ? c.andar + 0.28 : 0), h = (D / 2 + 0.3) * 1.1
    o.por('bloco', 1, [caixa(L, y, D, 0, 0, 0)], 1)
    if (c.andar) o.por('painel', 2, [caixa(L + 0.4, c.andar + 0.28, D + 0.4, 0, y, 0)], 1.28)
    o.por(c.andar ? 'painel' : 'bloco', 2, [duasAguas(L + (c.andar ? 0.4 : 0), D + 0.3, topo - 0.02, h - 0.14, 0.02)], 1)
    o.por('telha', 3, [duasAguas(L + 0.8, D + 0.95, topo - 0.2, h + 0.1)], 1)
    o.por('viga', 3, [caixa(0.9, 1.7, 0.06, L * 0.12, 0.18, D / 2 + 0.01), ...[-0.32, 0.34].map((u) => caixa(0.5, 0.65, 0.05, L * u, 1.12, D / 2 + 0.01))], 0.3)
    o.por('bloco', 4, [caixa(0.55, h + 1, 0.55, L / 2 - 0.75, topo, -D * 0.16)], 0.95)
  },
  igreja(o) {
    o.por('bloco', 1, [caixa(8.2, 3.5, 4.6, -1.6, 0, 0), caixa(3, 8.4, 3, 4.1, 0, 0)], 1)
    o.por('bloco', 2, [duasAguas(8.2, 4.6, 3.5, 3, 0.02).map((f) => f.map((p) => [p[0] - 1.6, p[1], p[2]]))], 1)
    o.por('telha', 3, [duasAguas(8.6, 5.3, 3.3, 3.45).map((f) => f.map((p) => [p[0] - 1.6, p[1], p[2]])), [[[2.4, 8.4, 1.7], [5.8, 8.4, 1.7], [4.1, 12, 0]], [[5.8, 8.4, 1.7], [5.8, 8.4, -1.7], [4.1, 12, 0]], [[5.8, 8.4, -1.7], [2.4, 8.4, -1.7], [4.1, 12, 0]], [[2.4, 8.4, -1.7], [2.4, 8.4, 1.7], [4.1, 12, 0]]]], 1)
  },
  'moinho d’água'(o) {
    LONGE.casa(o, { L: 5.2, D: 5, casa: { porte: 'media', andar: 0 } })
    const g = o.eixo([2.98, 1.32, 0.1], [1, 0, 0], 0.55), n = 12, aros = []
    for (let k = 0; k < n; k++) { const a = (k / n) * 6.283, b = ((k + 1) / n) * 6.283, p = (r, w, x) => [x, 1.32 + Math.cos(w) * r, 0.1 + Math.sin(w) * r]; for (const [x0, x1] of [[2.6, 3.36]]) aros.push([p(1.75, a, x0), p(1.75, b, x0), p(1.75, b, x1), p(1.75, a, x1)], [p(1.75, a, x0), p(1.4, a, x0), p(1.4, b, x0), p(1.75, b, x0)], [p(1.75, a, x1), p(1.75, b, x1), p(1.4, b, x1), p(1.4, a, x1)]) }
    o.por('viga', 4, [aros, ...[0, 1, 2].map((k) => mover(bloco(0.1, 3.3, 0.14), [2.98, 1.32, 0.1], [(k * Math.PI) / 3, 0, 0]))], 0.4, { gira: g })
  },
  'moinho de vento'(o) {
    o.por('bloco', 1, [torneado([[0, 0], [2.25, 0], [1.65, 6.6], [0, 6.6]], 12)], 1)
    o.por('telha', 2, [torneado([[0, 6.5], [1.95, 6.5], [0.05, 8.7], [0, 8.7]], 12)], 1)
    const g = o.eixo([0, 6.5, 2.45], [0, 0, 1], 0.5), pas = []
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4, p = (r, w) => [Math.cos(a) * r - Math.sin(a) * w, 6.5 + Math.sin(a) * r + Math.cos(a) * w, 2.5]; pas.push([p(1, 0), p(4.1, 0), p(4.1, 0.95), p(1, 0.95)], [p(1, 0.95), p(4.1, 0.95), p(4.1, 0), p(1, 0)]); o.por('viga', 3, [viga(o.s, p(-0.2, 0), p(4.2, 0), 0.13)], 0.34, { gira: g }) }
    for (let k = 0; k < pas.length; k += 2) o.por('painel', 4, [[pas[k], pas[k + 1], pas[k], pas[k + 1]]], 1.28, { mat: 'tecido', cor: 0xf0e8d8, gira: g })
  },
  poço: (o) => { o.por('bloco', 1, [torneado([[0, 0], [0.88, 0], [0.88, 0.88], [0, 0.8]], 9)], 1); o.por('telha', 2, [duasAguas(2, 1.7, 2.05, 0.7, 0.08)], 1); for (const k of [-1, 1]) o.por('viga', 2, [caixa(0.13, 2.6, 0.13, k * 0.78, 0, 0)], 0.42) },
  barraca: (o, t, s) => { const f = s.um([0xb5544f, 0x5f87a8, 0xcf9d4a, 0x6c8f72]); o.por('painel', 2, [mover(bloco(2.6, 0.05, 2.05), [0, 2.22, 0.02], [0.28, 0, 0])], 1.28, { mat: 'tecido', cor: f }); o.por('viga', 1, [caixa(2.1, 0.88, 0.6, 0, 0, 0.55), ...[[-1.1, 0.75], [1.1, 0.75], [-1.1, -0.75], [1.1, -0.75]].map(([x, z]) => caixa(0.09, 2.2, 0.09, x, 0, z))], 0.42) },
  feno: (o) => o.por('planta', 1, [torneado([[0, 0], [0.9, 0], [0.82, 0.7], [0.5, 1.4], [0, 1.8]], 9)], 0.86),
  ruína: (o, t, s) => { const h = s.entre(4.5, 6.5), b = s.entre(1.2, 2.6); o.por('bloco', 1, [caixa(3.6, b, 0.6, 0, 0, 1.5), caixa(0.6, h * 0.7, 3.6, -1.5, 0, 0), caixa(3.6, h, 0.6, 0, 0, -1.5), caixa(0.6, (h + b) / 2.4, 3.6, 1.5, 0, 0)], 0.95, { musgo: 1 }) },
  cais: (o, t) => o.por('viga', 1, [caixa(t.L, 0.12, t.D, 0, -0.06, 0), ...[-1, 1].flatMap((k) => [0.1, 0.45].map((q) => caixa(0.15, 1.6, 0.15, (k * t.L) / 2, -1.1, t.D * q)))], 0.42),
  placa: (o) => o.por('viga', 1, [caixa(0.12, 1.75, 0.12, 0, 0, 0), caixa(0.85, 0.2, 0.05, 0.3, 1.4, 0.07)], 0.42),
  ponte(o, t) {
    const R = t.vao / 4 - 0.12, topo = R + 0.6, plano = t.vao / 2 + 0.2, X = plano + 3.4, p = [[-X, -0.1], [X, -0.1], [X, 0.1], [plano, topo], [-plano, topo], [-X, 0.1]], lado = (z, i) => { const f = p.map(([x, y]) => [x, y, z]); return i ? f.reverse() : f }, faces = [lado(1.35, 0), lado(-1.35, 1)]
    for (let k = 1; k < 6; k++) { const a = p[k], b = p[(k + 1) % 6]; faces.push([[a[0], a[1], 1.35], [a[0], a[1], -1.35], [b[0], b[1], -1.35], [b[0], b[1], 1.35]].reverse()) }
    o.por('bloco', 1, [faces], 1)
    for (const z of [-1.24, 1.24]) o.por('bloco', 2, [caixa(plano * 2, 0.5, 0.28, 0, topo, z)], 0.95)
    // The two arches, as dark mouths on both faces.
    for (const u of [-1, 1]) o.por('bloco', 2, [caixa(R * 1.7, R + 0.1, 2.74, (u * t.vao) / 4, -0.1, 0)], 0.32)
  },
  pinguela: (o, t) => o.por('viga', 1, [caixa(t.meia * 2, 0.16, 1.5, 0, -0.04, 0), caixa(t.meia * 2, 0.08, 0.07, 0, 0.92, 0.72)], 0.42),
  campo(o, t, s, { chao }) {
    const u = t.L / 2, v = t.D / 2, c = [[-u, v], [u, v], [u, -v], [-u, -v]], h = t.muro ? 0.6 : 0.5, e = t.muro ? 0.18 : 0.04
    c.forEach((a, k) => { const b = c[(k + 1) % 4], n = 5, comp = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (-(b[1] - a[1]) / comp) * e, nz = ((b[0] - a[0]) / comp) * e; for (let q = 0; q < n; q++) { const p = [q / n, (q + 1) / n].map((f) => { const x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f; return [x, chao(x, z), z] }), w = (r, d, y) => [r[0] + nx * d, r[1] + y, r[2] + nz * d], [i, j] = p; o.por(t.muro ? 'bloco' : 'viga', 1, [[[w(i, 1, -0.1), w(j, 1, -0.1), w(j, 1, h), w(i, 1, h)], [w(j, -1, -0.1), w(i, -1, -0.1), w(i, -1, h), w(j, -1, h)], [w(i, 1, h), w(j, 1, h), w(j, -1, h), w(i, -1, h)], [w(i, 1, -0.1), w(i, 1, h), w(i, -1, h), w(i, -1, -0.1)]]], t.muro ? 0.95 : 0.4) } })
  },
}

const DO_LUGAR = {
  igreja: { telhado: 'ardosia', madeira: MADEIRAS.escuro, tinta: 0x7b3f38, musgo: 0.35 }, 'moinho d’água': { telhado: 'telha', madeira: MADEIRAS.castanho, tinta: 0x6c8f72, musgo: 0.8, muro: { gasto: 0.15, fiada: [0.22, 0.36] } },
  'moinho de vento': { pedra: 0xe9e4d8, telhado: 'madeira', madeira: MADEIRAS.cinza, corTelhado: 0x8c8274, reboco: 0xf3ecdc, tinta: 0x5f87a8, musgo: 0.2, argamassa: 0xe2dccf }, ponte: { musgo: 0.75, argamassa: 0xbfb49c }, poço: { telhado: 'telha', musgo: 0.7 }, campo: { musgo: 0.8, madeira: MADEIRAS.cinza },
}
export const ALTURA = { casa: 4.6, igreja: 9, 'moinho d’água': 5, 'moinho de vento': 8.5, poço: 2.8, barraca: 2.5, feno: 1.9, ruína: 5.5, cais: 0.6, placa: 1.8, ponte: 1.6, pinguela: 1, campo: 0.7 }

// The parts are chosen by the seed of the lot, never by what was built before it.
export function construir(t, mundo, { perto = true } = {}) {
  const s = criarSorteio(t.semente ?? 1), pecas = [], rocha = PEDRAS[t.rocha ?? mundo.terra.rocha(t.x, t.z)], oficio = t.oficio ? OFICIOS[t.oficio].paleta : {}
  const p = { madeira: MADEIRAS.castanho, reboco: s.um(Object.values(REBOCOS)), ...oficio, telhado: t.telhado, corTelhado: variar(s, TELHADO[t.telhado] ?? TELHADO.ardosia, 0.07), musgo: s.entre(0.25, 0.7), muro: { gasto: s.entre(0.08, 0.17), fiada: s.um([[0.27, 0.38], [0.2, 0.32], [0.3, 0.42]]), pedras: s.um([[0.55, 1.15], [0.4, 0.8]]) } }
  // People build with the stone they stand on.
  p.pedra = variar(s, rocha)
  Object.assign(p, DO_LUGAR[t.tipo])
  if (t.tipo === 'igreja') p.corTelhado = TELHADO.ardosia
  if (t.tipo === 'moinho d’água' || t.tipo === 'poço') p.corTelhado = variar(s, TELHADO.telha)
  if (t.tipo === 'ruína') p.cores = null
  const o = obras.abrirObra(s, pecas, { x: 0, z: 0, id: 1, paleta: p }), fazer = (perto ? PERTO : LONGE)[t.tipo]
  // Height of the ground at a point of the lot, measured from the floor of the building.
  const chao = (u, v) => { const [x, z] = paraFora(t, u, v); return mundo.solo(x, z) - t.y }
  fazer?.(o, t, s, { chao, mundo })
  return pecas
}
