// Who lives in each house: colours, a workshop at the side, a sign and the things that trade leaves around.
import { pedra, placa, viga, torneado, mover, bloco, chapa, seguir, tora } from './base.js'
import { tingir, PEDRAS, REBOCOS, MADEIRAS, TINTAS } from './materiais.js'

const TAU = Math.PI * 2
const liso = (f, cor, tom) => tingir(f, 'liso', cor, tom), ferro = (f, tom) => tingir(f, 'ferro', undefined, tom), pano = (f, cor) => tingir(f, 'tecido', cor), pau = (f, cor, tom) => tingir(f, 'madeira', cor, tom)
const em = (f, x, y, z, g = [0, 0, 0]) => mover(f, [x, y, z], g)
const bola = (rx, ry = rx, rz = rx, n = 9) => torneado([[0.001, -1], [0.62, -0.78], [0.97, -0.25], [0.97, 0.25], [0.62, 0.78], [0.001, 1]], n).map((f) => f.map((p) => [p[0] * rx, p[1] * ry, p[2] * rz]))

export const barril = (k = 1, cor = 0x9a7450) => {
  const perfil = [[0, 0], [0.2, 0], [0.25, 0.22], [0.25, 0.4], [0.2, 0.62], [0.17, 0.62], [0.17, 0.57], [0, 0.57]].map(([a, b]) => [a * k, b * k])
  const aro = (y, r) => ferro(torneado([[r * k, y * k], [(r + 0.012) * k, y * k], [(r + 0.012) * k, (y + 0.045) * k], [r * k, (y + 0.045) * k]], 14))
  return [pau(torneado(perfil, 14), cor), aro(0.09, 0.218), aro(0.48, 0.23)]
}
const balde = (cor = 0x8d6b4a, dentro = 0x8fb7c9) => [pau(torneado([[0, 0], [0.12, 0], [0.16, 0.26], [0.14, 0.26], [0.125, 0.2]], 10), cor), liso(torneado([[0, 0.19], [0.135, 0.19], [0, 0.2]], 10), dentro)]
const saco = (s, k = 1) => {
  const r = s.entre(0.19, 0.23) * k, f = torneado([[0, 0], [r * 0.9, 0], [r * 1.08, 0.12 * k], [r, 0.3 * k], [r * 0.55, 0.42 * k], [r * 0.24, 0.46 * k], [r * 0.42, 0.55 * k], [0, 0.53 * k]], 10)
  return pano(em(f, 0, 0, 0, [s.mais(0.08), s.entre(0, 6), s.mais(0.08)]), 0xdccdab)
}
const pao = (s, k = 1) => liso(em(bola(0.1 * k, 0.055 * k, 0.065 * k, 8), 0, 0.05 * k, 0, [0, s.mais(1.2), 0]), s.um([0xc98f4e, 0xb97a3d, 0xd8a765]))
const cesto = (s, itens, cor = 0xc29a5e) => [tingir(torneado([[0, 0], [0.15, 0], [0.21, 0.17], [0.19, 0.18], [0.14, 0.05]], 12), 'palha', cor), ...Array.from({ length: 9 }, (_, i) => { const a = i * 2.4, r = i ? 0.055 * Math.sqrt(i) : 0; return itens(Math.cos(a) * r, 0.16 + (i < 4 ? 0.035 : 0), Math.sin(a) * r) })]
const mesa = (s, L, D, h = 0.72) => [pau(em(placa(s, L, 0.06, D), 0, h, 0)), ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => pau(viga(s, [a * (L / 2 - 0.07), 0, b * (D / 2 - 0.06)], [a * (L / 2 - 0.09), h, b * (D / 2 - 0.08)], 0.06)))]
const banco = (s, L) => [pau(em(placa(s, L, 0.05, 0.22), 0, 0.4, 0)), ...[-1, 1].map((k) => pau(em(placa(s, 0.06, 0.38, 0.18), k * (L / 2 - 0.1), 0.19, 0)))]
const caneca = () => liso(torneado([[0, 0], [0.035, 0], [0.038, 0.085], [0.028, 0.085], [0, 0.075]], 8), 0xb98a57)
const garrafa = (cor) => liso(torneado([[0, 0], [0.035, 0], [0.036, 0.1], [0.012, 0.14], [0.012, 0.19], [0, 0.19]], 8), cor)
const peixe = (s, cor = s.um([0xa9bcc4, 0x8fa9b4, 0xc4b9a8])) => [liso(em(bola(0.03, 0.12, 0.045, 8), 0, 0, 0), cor), liso(em(placa(s, 0.012, 0.07, 0.09, { torto: 0.02 }), 0, -0.14, 0), cor, 0.8)]
const vaso = (s, k, cor) => tingir(torneado(s.um([[[0, 0], [0.12, 0], [0.2, 0.18], [0.13, 0.36], [0.15, 0.4], [0.11, 0.4], [0.1, 0.34]], [[0, 0], [0.14, 0], [0.18, 0.14], [0.17, 0.26], [0.19, 0.3], [0.15, 0.3]], [[0, 0], [0.09, 0], [0.16, 0.12], [0.07, 0.34], [0.09, 0.44], [0.06, 0.44]]]).map(([a, b]) => [a * k, b * k]), 12), 'barro', cor)
const junto = (partes, x, y, z, g = [0, 0, 0]) => partes.map((f) => mover(f, [x, y, z], g))

// `b.por(order, solids, u, v, turn, y)`: u goes from the wall outwards, v from the back to the front of the workshop.
export const OFICIOS = {
  padeiro: {
    nome: 'Padaria', en: 'Bakery', paleta: { reboco: REBOCOS.ocre, tinta: 0x9b6a3f, madeira: MADEIRAS.mel }, telhado: 'telha',
    placa: (s) => [liso(em(seguir(Array.from({ length: 9 }, (_, i) => { const a = i * 0.78; return [0.02, Math.sin(a) * 0.1, Math.cos(a) * 0.13] }), [[-0.026, -0.026], [0.026, -0.026], [0.026, 0.026], [-0.026, 0.026]]), 0.02, 0, 0), 0xc98f4e)],
    oficina(b, { D }) {
      const { s } = b, v = -D / 2 + 0.75
      // Brick oven with its mouth to the front.
      b.por(0, [tingir(em(bloco(1.05, 0.62, 1.15), 0, 0.31, 0), 'tijolo'), tingir(em(torneado([[0.55, 0], [0.54, 0.18], [0.44, 0.38], [0.24, 0.52], [0.001, 0.57]], 14), 0, 0.6, 0), 'tijolo', 0xc58a6b), liso(em(bloco(0.4, 0.3, 0.1), 0, 0.76, 0.54), 0x2a201c), tingir(em(bloco(0.28, 0.07, 0.1), 0, 0.66, 0.56), 'brasa'), tingir(em(placa(s, 0.72, 0.07, 0.34), 0, 0.6, 0.66), 'pedra')], 0.66, v)
      b.por(0.6, [tingir(em(bloco(0.26, 1.5, 0.26), 0, 0.75, 0), 'tijolo'), tingir(em(bloco(0.34, 0.09, 0.34), 0, 1.52, 0), 'tijolo', 0xa96a50)], 0.4, v - 0.18, 0, 1.02)
      b.por(0.8, [...mesa(s, 0.6, 1, 0.7), ...Array.from({ length: 9 }, (_, i) => junto([pao(s, 1.15)], -0.18 + (i % 3) * 0.18, 0.73, -0.36 + Math.floor(i / 3) * 0.32)[0])], 0.55, D / 2 - 0.75)
      b.por(1, [saco(s), em(saco(s, 0.9), 0.05, 0, 0.42), em(saco(s, 0.8), 0.36, 0, 0.16)], 0.95, D / 2 - 1.65)
      b.por(1.2, [pau(tora(s, [0, 0, 0], [0.12, 1.6, 0], 0.03)), pau(em(placa(s, 0.03, 0.34, 0.22), 0.13, 1.66, 0))], 0.14, 0)
    },
  },
  ferreiro: {
    nome: 'Ferraria', en: 'Smithy', paleta: { pedra: PEDRAS.xisto, reboco: REBOCOS.branco, madeira: MADEIRAS.escuro, tinta: 0x5b4a40 }, telhado: 'ardosia', fumaca: true,
    placa: (s) => [ferro(em(bloco(0.03, 0.05, 0.24), 0, 0.05, 0)), ferro(em(bloco(0.03, 0.09, 0.09), 0, -0.02, 0)), ferro(em(bloco(0.03, 0.04, 0.16), 0, -0.08, 0))],
    oficina(b, { D }) {
      const { s } = b, v = -D / 2 + 0.7
      b.por(0, [tingir(em(bloco(0.95, 0.72, 0.95), 0, 0.36, 0), 'pedra', PEDRAS.xisto), ...[[0, 0.9], [0, -0.9], [0.9, 0], [-0.9, 0]].map(([a, c]) => tingir(em(bloco(a ? 0.12 : 0.95, 0.14, c ? 0.12 : 0.95), a * 0.46, 0.79, c * 0.46), 'pedra')), tingir(em(bloco(0.72, 0.1, 0.72), 0, 0.75, 0), 'brasa'), ...Array.from({ length: 6 }, (_, i) => liso(em(pedra(s, 0.16, 0.12, 0.16), s.mais(0.24), 0.82, s.mais(0.24), [0, i, 0]), 0x33302e))], 0.62, v)
      b.por(0.7, [ferro(em(torneado([[0.56, 0.4], [0.55, 0.44], [0.17, 0.85], [0.15, 1.75], [0.001, 1.75]], 4), 0, 0, 0, [0, Math.PI / 4, 0])), ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, c]) => ferro(em(bloco(0.04, 0.46, 0.04), a * 0.37, 0.21, c * 0.37)))], 0.62, v, 0, 0.72)
      b.por(0.5, [pau(torneado([[0, 0], [0.2, 0], [0.18, 0.42], [0, 0.42]], 10), 0x8a6b4c), ferro(em(bloco(0.17, 0.09, 0.3), 0, 0.47, 0)), ferro(em(bloco(0.11, 0.1, 0.16), 0, 0.55, 0)), ferro(em(bloco(0.17, 0.09, 0.44), 0, 0.63, 0), 0.42), ferro(em(torneado([[0.07, 0], [0.001, 0.22]], 6), 0, 0.63, 0.21, [Math.PI / 2, 0, 0]), 0.42)], 0.85, 0.42)
      b.por(0.9, balde(), 0.3, D / 2 - 0.55)
      b.por(1, [pau(em(placa(s, 0.05, 0.1, 1.1), 0, 1.35, 0)), ...Array.from({ length: 5 }, (_, i) => ferro(em(bloco(0.025, 0.42 - (i % 2) * 0.12, 0.05), 0.04, 1.14 + (i % 2) * 0.06, -0.42 + i * 0.2)))], 0, 0.55, 0, 0)
      b.por(1.1, [ferro(em(seguir(Array.from({ length: 9 }, (_, i) => [0.24 * Math.cos(i * 0.79), 0.26 + 0.24 * Math.sin(i * 0.79), 0]), [[-0.03, -0.02], [0.03, -0.02], [0.03, 0.02], [-0.03, 0.02]]), 0, 0, 0, [0.3, 0, 0]))], 1.1, D / 2 - 0.4)
    },
  },
  pescador: {
    nome: 'Casa do pescador', en: 'Fisher’s house', paleta: { pedra: PEDRAS.granito, reboco: REBOCOS.azulado, madeira: MADEIRAS.cinza, tinta: TINTAS.azul }, telhado: 'palha',
    placa: () => [liso(em(bola(0.03, 0.06, 0.15, 8), 0, 0, 0.02), 0x8fa9b4), liso(em(torneado([[0.09, 0], [0.001, 0.09]], 4).map((f) => f.map((p) => [p[0] * 0.2, p[1], p[2]])), 0, 0, -0.12, [Math.PI / 2, 0, 0]), 0x7894a0)],
    oficina(b, { D }) {
      const { s } = b, partes = [pau(viga(s, [0, 0, -0.95], [0, 1.45, -0.95], 0.07)), pau(viga(s, [0, 0, 0.95], [0, 1.45, 0.95], 0.07)), pau(viga(s, [0, 1.4, -1.05], [0, 1.4, 1.05], 0.05))]
      for (let i = 0; i < 8; i++) partes.push(liso(viga(s, [0, 1.4, -0.8 + i * 0.23], [0, 1.28, -0.8 + i * 0.23], 0.012), 0x9a8a70), ...junto(peixe(s), 0, 1.16, -0.8 + i * 0.23, [0, s.mais(0.4), 0]))
      b.por(0, partes, 0.95, 0.1)
      // A net over a rail on two posts: strands both ways.
      const rede = []
      for (let i = 0; i < 9; i++) rede.push(liso(seguir([[0.02, 1.35, -0.6 + i * 0.15], [0.1 + s.mais(0.02), 0.8, -0.56 + i * 0.14], [0.16, 0.28 + s.mais(0.06), -0.52 + i * 0.13]], [[-0.008, -0.008], [0.008, -0.008], [0, 0.01]]), 0xb9ab8c))
      for (let i = 0; i < 7; i++) { const t = i / 7, z = 0.6 - t * 0.1; rede.push(liso(seguir([[0.03 + t * 0.13, 1.33 - t, -z], [0.05 + t * 0.13, 1.28 - t, 0], [0.03 + t * 0.13, 1.33 - t, z]], [[-0.008, -0.008], [0.008, -0.008], [0, 0.01]]), 0xb9ab8c)) }
      b.por(0.4, [...rede, pau(em(placa(s, 0.05, 0.07, 1.4), 0.02, 1.37, 0)), ...[-0.66, 0.66].map((k) => pau(viga(s, [0.02, 0, k], [0.02, 1.36, k], 0.06)))], 0.05, -0.35)
      b.por(0.6, [...barril(0.95), ...junto(cesto(s, (x, y, z) => liso(em(bola(0.03, 0.028, 0.1, 7), x, y, z, [0, x * 40, 0]), 0xa9bcc4)), 0.1, 0, 0.55)], 0.4, D / 2 - 1)
      b.por(0.8, [-0.08, 0.08].map((k) => pau(tora(s, [0, 0, k], [-0.1, 1.75, k * 1.4], 0.045))).concat([-0.08, 0.08].map((k) => pau(em(placa(s, 0.035, 0.42, 0.12), -0.1, 1.68, k * 1.4)))), 0.2, -D / 2 + 0.35)
    },
  },
  carpinteiro: {
    nome: 'Carpintaria', en: 'Carpenter’s workshop', paleta: { pedra: PEDRAS.arenito, reboco: REBOCOS.creme, madeira: MADEIRAS.mel, tinta: TINTAS.verde }, telhado: 'ardosia',
    placa: (s) => [ferro(em(bloco(0.015, 0.09, 0.3), 0, 0.01, 0.02), 0.6), pau(em(bloco(0.035, 0.11, 0.08), 0, 0.02, -0.15), 0xb58a58)],
    oficina(b, { D }) {
      const { s } = b, cav = (z) => [[-1, 1], [1, 1]].map(([k]) => pau(viga(s, [k * 0.24, 0, z], [-k * 0.05, 0.68, z], 0.055))).concat([pau(viga(s, [-0.16, 0.36, z], [0.16, 0.36, z], 0.04))])
      b.por(0, [...cav(-0.55), ...cav(0.55), pau(tora(s, [0, 0.72, -1.05], [0, 0.72, 1.05], 0.16, 0.2, 0.004), 0xc49a68), ferro(em(bloco(0.01, 0.12, 0.42), 0.12, 0.8, 0.3, [0, 0, 0.5]), 0.6)], 0.85, 0.35)
      b.por(0.4, Array.from({ length: 11 }, (_, i) => pau(em(placa(s, 0.2, 0.045, 1.3 + s.mais(0.12)), (i % 2) * 0.22 + s.mais(0.015), 0.05 + Math.floor(i / 2) * 0.055, s.mais(0.05), [0, s.mais(0.03), 0]), s.um([0xc49a68, 0xb58a58, 0xd0ab7a]))), 0.24, -D / 2 + 0.85)
      const roda = Array.from({ length: 12 }, (_, i) => { const p = (a) => [0, 0.42 + Math.sin(a) * 0.36, Math.cos(a) * 0.36], a = (i / 12) * TAU; return [pau(viga(s, p(a), p(a + 0.5236), 0.07, 0.06)), ...(i % 2 ? [] : [pau(viga(s, [0, 0.42, 0], p(a), 0.04))])] }).flat()
      b.por(0.7, junto(roda, 0, -0.05, 0, [0, 0, 0.18]), 0.26, D / 2 - 0.5)
      b.por(0.9, Array.from({ length: 14 }, () => pau(em(placa(s, 0.09, 0.012, 0.03), s.mais(0.4), 0.012, s.mais(0.6), [0, s.entre(0, 3), 0]), 0xdcbb8c)), 0.95, 0.4)
    },
  },
  oleiro: {
    nome: 'Olaria', en: 'Pottery', paleta: { pedra: PEDRAS.rosado, reboco: REBOCOS.rosa, madeira: MADEIRAS.castanho, tinta: 0xa5603f }, telhado: 'telha',
    placa: (s) => [junto([vaso(s, 0.55)], 0, -0.11, 0)[0]],
    oficina(b, { D }) {
      const { s } = b, partes = [pau(em(placa(s, 0.3, 1.5, 0.05), 0, 0.75, -0.8)), pau(em(placa(s, 0.3, 1.5, 0.05), 0, 0.75, 0.8))]
      for (const y of [0.12, 0.62, 1.12]) { partes.push(pau(em(placa(s, 0.3, 0.045, 1.6), 0, y, 0))); for (let i = 0; i < 5; i++) if (s.chance(0.85)) partes.push(em(vaso(s, s.entre(0.62, 0.86), s.um([0xb26f4b, 0xc98a5e, 0x8e5840, 0x7f9aa0, 0xd9c6a2])), s.mais(0.02), y + 0.02, -0.62 + i * 0.31)) }
      b.por(0, partes, 0.2, 0.35)
      b.por(0.4, [pau(torneado([[0, 0], [0.26, 0], [0.26, 0.06], [0.06, 0.1], [0.06, 0.52], [0.22, 0.55], [0.22, 0.6], [0, 0.6]], 14)), em(vaso(s, 0.8, 0xa8958a), 0, 0.6, 0), ...junto(banco(s, 0.42), 0.02, 0, 0.5)], 0.98, 0.45)
      b.por(0.7, [tingir(torneado([[0, 0], [0.42, 0], [0.42, 0.5], [0.33, 0.78], [0.13, 0.98], [0.13, 1.18], [0.09, 1.18], [0.001, 1.05]], 14), 'tijolo'), liso(em(bloco(0.24, 0.26, 0.1), 0, 0.17, 0.4), 0x2a201c), tingir(em(bloco(0.17, 0.05, 0.08), 0, 0.08, 0.43), 'brasa')], 0.78, -D / 2 + 0.6)
      b.por(0.9, [em(vaso(s, 1.35), 0, 0, 0), em(vaso(s, 1.1, 0xc98a5e), 0.38, 0, 0.12)], 0.75, D / 2 - 0.5)
    },
  },
  tecela: {
    nome: 'Tecelagem', en: 'Weaver’s house', paleta: { pedra: PEDRAS.calcario, reboco: REBOCOS.verdagua, madeira: MADEIRAS.castanho, tinta: TINTAS.vinho }, telhado: 'ardosia',
    placa: () => [liso(em(torneado([[0.07, -0.1], [0.035, -0.08], [0.05, 0], [0.035, 0.08], [0.07, 0.1], [0, 0.1]], 10), 0, 0, 0), 0xb5544f)],
    oficina(b, { D }) {
      const { s } = b, cores = [0xb5544f, 0xd7a24c, 0x5f87a8, 0x7d9a6a, 0x8d6b96], partes = []
      for (const z of [-1.15, 1.15]) partes.push(pau(viga(s, [0, 0, z], [0, 1.5, z], 0.07)))
      partes.push(liso(seguir(Array.from({ length: 7 }, (_, i) => [0, 1.46 - 0.05 * Math.sin((i / 6) * Math.PI), -1.15 + (i / 6) * 2.3]), [[-0.01, -0.01], [0.01, -0.01], [0, 0.012]]), 0xd8cdb4))
      const g = s.inteiro(0, 4)
      for (let k = 0; k < 4; k++) {
        const z0 = -1.03 + k * 0.52, h = s.entre(0.7, 1), w = 0.46
        partes.push(pano(seguir(Array.from({ length: 9 }, (_, i) => [Math.sin(i * 1.5 + k) * 0.028, 1.42 - h / 2, z0 + (i / 8) * w]), [[-0.008, -h / 2], [0.008, -h / 2], [0.008, h / 2], [-0.008, h / 2]]), cores[(g + k) % 5]))
      }
      b.por(0, partes, 0.98, 0.05)
      for (const [i, v] of [-D / 2 + 0.5, -D / 2 + 1.1].entries()) b.por(0.4 + i * 0.1, [pau(torneado([[0, 0], [0.24, 0], [0.27, 0.42], [0.24, 0.42], [0.23, 0.34]], 12)), liso(torneado([[0, 0.33], [0.235, 0.33], [0, 0.34]], 12), cores[(g + i * 2) % 5])], 0.38, v)
      b.por(0.8, [...cesto(s, (x, y, z) => liso(em(bola(0.055), x, y + 0.01, z), s.um(cores))), ...junto(cesto(s, (x, y, z) => liso(em(bola(0.06), x, y + 0.01, z), 0xf0e9da)), 0.06, 0, 0.5)], 0.38, D / 2 - 1.1)
    },
  },
  taberneiro: {
    nome: 'Taberna', en: 'Tavern', paleta: { pedra: PEDRAS.granito, reboco: REBOCOS.creme, madeira: MADEIRAS.escuro, tinta: TINTAS.vinho }, telhado: 'telha',
    placa: () => [liso(em(torneado([[0, -0.1], [0.08, -0.1], [0.085, 0.08], [0.06, 0.08], [0, 0.06]], 10), 0, 0, 0), 0xb98a57), liso(em(bola(0.09, 0.035, 0.09), 0, 0.09, 0), 0xf6f0e2), liso(em(bloco(0.025, 0.11, 0.05), 0, 0, 0.11), 0xb98a57)],
    oficina(b, { D }) {
      const { s } = b, deita = (z, y) => barril(0.95).map((f) => mover(mover(f, [0, -0.3, 0]), [0, y + 0.245, z], [0, 0, Math.PI / 2]))
      b.por(0, [pau(em(bloco(0.08, 0.1, 1.5), -0.18, 0.05, 0)), pau(em(bloco(0.08, 0.1, 1.5), 0.18, 0.05, 0)), ...deita(-0.5, 0.08), ...deita(0, 0.08), ...deita(0.5, 0.08), ...deita(-0.25, 0.5), ...deita(0.25, 0.5)], 0.42, -D / 2 + 0.95)
      b.por(0.5, [...mesa(s, 0.62, 1.15, 0.68), ...[[-0.1, -0.3], [0.14, 0.1], [-0.08, 0.36]].map(([x, z]) => em(caneca(), x, 0.71, z)), em(garrafa(0x5d7a56), 0.05, 0.71, -0.12), em(pao(s), -0.12, 0.71, 0.08)], 0.72, D / 2 - 0.95)
      for (const k of [-1, 1]) b.por(0.7, junto(banco(s, 1.05), 0, 0, 0, [0, Math.PI / 2, 0]), 0.72 + k * 0.5, D / 2 - 0.95)
    },
  },
  apicultora: {
    nome: 'Casa das abelhas', en: 'Beekeeper’s house', paleta: { pedra: PEDRAS.calcario, reboco: REBOCOS.ocre, madeira: MADEIRAS.mel, tinta: TINTAS.mostarda }, telhado: 'palha', flores: 'lavanda',
    placa: () => [liso(em(bola(0.055, 0.06, 0.1, 8), 0, 0, 0), 0xe0b23e), liso(em(torneado([[0.058, -0.012], [0.062, 0], [0.058, 0.012]], 9), 0, 0, 0.03, [Math.PI / 2, 0, 0]), 0x4a3a2c), liso(em(placa(b0, 0.012, 0.09, 0.08), 0, 0.09, 0), 0xf3f0e6)],
    oficina(b, { D }) {
      const { s } = b, colmeia = () => [tingir(torneado([[0, 0], [0.23, 0], [0.25, 0.06], [0.235, 0.1], [0.245, 0.15], [0.22, 0.19], [0.225, 0.24], [0.185, 0.28], [0.18, 0.32], [0.11, 0.37], [0.001, 0.41]], 14), 'palha', 0xd4b06a), liso(em(bloco(0.08, 0.05, 0.05), 0.225, 0.06, 0), 0x3a2c20)]
      b.por(0, [pau(em(placa(s, 0.55, 0.06, 1.75), 0, 0.5, 0)), ...[-0.7, 0.7].map((z) => pau(em(placa(s, 0.4, 0.5, 0.08), 0, 0.25, z))), ...[-0.57, 0, 0.57].flatMap((z) => junto(colmeia(), 0, 0.53, z))], 0.5, -0.1)
      b.por(0.5, [...mesa(s, 0.5, 0.75, 0.66), ...Array.from({ length: 7 }, (_, i) => liso(em(torneado([[0, 0], [0.045, 0], [0.048, 0.09], [0.03, 0.11], [0.03, 0.13], [0, 0.13]], 9), -0.13 + (i % 3) * 0.13, 0.69, -0.22 + Math.floor(i / 3) * 0.2), 0xe0a02e))], 0.62, D / 2 - 0.6)
      for (let i = 0; i < 3; i++) b.planta(1 + i * 0.1, { sp: 'lavanda', v: i, u: 1.2, v0: -D / 2 + 0.55 + i * 0.6, k: 1.05 })
      b.por(0.9, balde(0x9a7450, 0xe0a02e), 0.3, -D / 2 + 0.4)
    },
  },
  lavrador: {
    nome: 'Casa do lavrador', en: 'Farmhouse', paleta: { pedra: PEDRAS.arenito, reboco: REBOCOS.branco, madeira: MADEIRAS.cinza, tinta: TINTAS.verde }, telhado: 'palha',
    placa: () => [liso(em(bola(0.08, 0.1, 0.08), 0, -0.02, 0), 0xd97f3a), liso(em(bloco(0.02, 0.06, 0.02), 0, 0.09, 0), 0x6f8c50)],
    oficina(b, { D }) {
      const { s } = b, abobora = (r) => [liso(torneado([[0.001, 0], [r * 0.7, 0.01], [r, r * 0.45], [r * 0.75, r * 0.95], [r * 0.15, r * 0.92], [0.001, r * 0.85]], 12), s.um([0xd97f3a, 0xe0953f, 0xc7682f])), liso(em(bloco(0.03, 0.08, 0.03), 0, r * 0.95, 0), 0x6f8c50)]
      b.por(0, [0, 1, 2, 3, 4].flatMap((i) => junto(abobora(s.entre(0.13, 0.2)), (i % 2) * 0.36, i === 4 ? 0.22 : 0, -0.4 + (i % 4) * 0.27 + (i === 4 ? 0.35 : 0))), 0.55, D / 2 - 0.95)
      b.por(0.3, Array.from({ length: 5 }, (_, i) => tingir(em(pedra(s, 0.62, 0.34, 0.44, { gasto: 0.3, lascas: 1 }), s.mais(0.03), 0.17 + Math.floor(i / 2) * 0.33, i === 4 ? 0 : (i % 2 ? 0.25 : -0.25), [0, s.mais(0.08), 0]), 'palha')), 0.45, -D / 2 + 0.75)
      for (const [i, z] of [-0.2, 0.12, 0.42].entries()) b.por(0.6 + i * 0.1, [pau(tora(s, [0.18, 0, 0], [0, 1.55, 0], 0.035)), ferro(em(i === 1 ? bloco(0.03, 0.26, 0.2) : bloco(0.03, 0.06, 0.3), 0, i === 1 ? 1.6 : 1.55, 0)), ...(i === 1 ? [] : [-0.12, -0.04, 0.04, 0.12].map((k) => ferro(em(bloco(0.02, 0.14, 0.018), 0, 1.63, k))))], 0.06, z)
      b.por(0.8, [saco(s), ...junto(cesto(s, (x, y, z) => liso(em(bola(0.045), x, y, z), s.um([0xc2473a, 0xd9a441, 0x8fae5e]))), 0.42, 0, 0.1)], 0.5, 0.05)
    },
  },
}
// `placa` needs a sorteio even for parts that must not vary.
const b0 = { r: () => 0.5, entre: (a, b) => (a + b) / 2, mais: () => 0, inteiro: (a) => a, chance: () => false, um: (l) => l[0] }

const abrirOficina = (o, { x, k, base }) => ({
  s: o.s,
  por: (ordem, solidos, u, v, giro = 0, y = 0) => o.por('vaso', ordem + base, solidos.map((f) => mover(f, [x + k * u, y, v], [0, (k < 0 ? Math.PI : 0) + giro, 0])), 1, { mat: 'liso' }),
  planta: (ordem, { u, v0, ...p }) => o.plantar(ordem + base, { ...p, x: x + k * u, z: v0 }),
})

// Lean-to on the side wall at x = k * L/2: two posts, a beam, sloping rafters and a boarded or tiled roof, with the trade underneath.
export function alpendre(o, oficio, { L, D, k, W = 1.5, alto = 2.2, ordem }) {
  const { s } = o, x0 = k * (L / 2 - 0.04), Dz = D - 0.3, yFora = 1.72, x1 = k * (L / 2 + W - 0.08), px = (t) => x0 + (x1 - x0) * t, py = (t) => alto + (yFora - alto) * t
  for (const z of [-Dz / 2 + 0.06, Dz / 2 - 0.06]) {
    o.por('talhada', ordem, [mover(pedra(s, 0.24, 0.16, 0.24, { gasto: 0.15, lascas: 1 }), [px(0.95), 0.07, z])], 1)
    o.por('viga', ordem + 0.1, [tora(s, [px(0.95), 0.12, z], [px(0.95), yFora + 0.02, z], 0.13, 0.13, 0.02)], 0.42)
    o.por('viga', ordem + 0.5, [viga(s, [px(0.95), yFora - 0.42, z], [px(0.72), py(0.72) - 0.02, z], 0.07)], 0.42)
  }
  o.por('viga', ordem + 0.3, [tora(s, [px(0.95), yFora + 0.06, -Dz / 2 - 0.05], [px(0.95), yFora + 0.06, Dz / 2 + 0.05], 0.13, 0.12, 0.012)], 0.42)
  o.por('viga', ordem + 0.3, [mover(placa(s, 0.1, 0.12, Dz), [x0 + k * 0.05, alto - 0.02, 0])], 0.42)
  const n = Math.round(Dz / 0.6)
  for (let i = 0; i <= n; i++) o.por('viga', ordem + 0.6 + i * 0.02, [viga(s, [px(0.02), py(0) + 0.07, (i / n - 0.5) * (Dz - 0.08)], [px(1.06), py(1.06) + 0.12, (i / n - 0.5) * (Dz - 0.08)], 0.08, 0.07)], 0.42 * s.entre(0.9, 1.1))
  const b = abrirOficina(o, { x: k * (L / 2 + 0.03), k, base: ordem + 0.7 })
  oficio.oficina(b, { W, D: Dz })
  // Roof boards run down the slope, uneven at the lower end and with a batten over every joint.
  const m = Math.round((Dz + 0.2) / 0.24), w = (Dz + 0.2) / m, a = Math.atan2(alto - yFora, Math.abs(x1 - x0))
  for (let i = 0; i < m; i++) {
    const comp = Math.hypot(x1 - x0, alto - yFora) * 1.13 + s.mais(0.04), z = (i + 0.5) * w - (Dz + 0.2) / 2, meio = 0.53
    o.por('viga', ordem + 2.2 + i * 0.05, [mover(chapa(s, comp, 0.035, w - 0.014, 0.012), [px(meio), py(meio) + 0.145 + s.mais(0.006), z], [0, 0, -k * a]), ...(i ? [mover(chapa(s, comp * 0.97, 0.022, 0.05), [px(meio), py(meio) + 0.178, z - w / 2], [0, 0, -k * a])] : [])], 0.42 * s.entre(0.82, 1.2))
  }
  return ordem + 3
}

// Iron arm with a hanging board; the emblem shows on both sides.
export function tabuleta(o, oficio, { x, y, z, ordem }) {
  const { s } = o
  o.por('viga', ordem, [viga(s, [x, y + 0.3, z - 0.06], [x, y + 0.3, z + 0.52], 0.035), viga(s, [x, y + 0.06, z - 0.02], [x, y + 0.28, z + 0.3], 0.025)], 1, { mat: 'ferro' })
  const quadro = [mover(placa(s, 0.05, 0.36, 0.42), [x, y, z + 0.29])]
  for (const k of [-0.15, 0.15]) quadro.push(ferro(viga(s, [x, y + 0.17, z + 0.29 + k], [x, y + 0.29, z + 0.29 + k], 0.015)))
  const emblema = oficio.placa(s)
  for (const k of [-1, 1]) quadro.push(...emblema.map((f) => mover(f, [x + k * 0.045, y, z + 0.29], [0, k > 0 ? 0 : Math.PI, 0])))
  o.por('viga', ordem + 0.1, quadro, 0.5)
}

// Window box with real flowers in it.
export function floreira(o, { x, y, z, giro = 0, w = 0.6, sp = 'margarida', ordem }) {
  const { s } = o, c = Math.cos(giro), k = Math.sin(giro)
  o.por('viga', ordem, [mover(placa(s, w, 0.15, 0.16), [x, y, z], [0, giro, 0]), tingir(mover(bloco(w - 0.05, 0.02, 0.11), [x, y + 0.075, z], [0, giro, 0]), 'liso', 0x5a4636)], 0.42)
  for (const u of [-w * 0.22, w * 0.22]) o.plantar(ordem + 0.3 + s.r() * 0.2, { sp, v: s.inteiro(0, 2), x: x + u * c, y: y + 0.07, z: z - u * k, giro: s.entre(0, 6), k: 0.42 })
}
export { vaso as vasoDeBarro, cesto, bola }
