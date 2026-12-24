// What people hold, carry and work on. Tools are drawn around the grip with the handle along +z and the working side towards -y. No Three.js here.
import { sombrear } from './forma.js'

const MADEIRA = 0x9a744c, FERRO = 0x5f666d, PALHA = 0xd9b968, BARRO = 0x9c6a48, VIME = 0xb48a4e, LINHO = 0xe9e0cb

// `ponta`: the spot that touches the work. `outra`: where along the handle the second hand goes.
export const FERRAMENTA = {
  martelo: { ponta: [0, -0.058, 0.19], outra: null }, marreta: { ponta: [0, -0.075, 0.32], outra: 0.11 }, machado: { ponta: [0, -0.125, 0.33], outra: 0.11 },
  serra: { ponta: [0, -0.07, 0.24], outra: null }, pa: { ponta: [0, -0.012, 0.6], outra: 0.24 }, enxada: { ponta: [0, -0.11, 0.54], outra: 0.22 }, colher: { ponta: [0, -0.028, 0.165], outra: null },
  vassoura: { ponta: [0, 0, 0.66], outra: 0.2 }, vara: { ponta: [0, 0, 1.15], outra: -0.11 }, balde: { ponta: [0, -0.15, 0], outra: null }, pincel: { ponta: [0, 0, 0.15], outra: null },
  concha: { ponta: [0, -0.03, 0.14], outra: null }, agulha: { ponta: [0, 0, 0.07], outra: null }, estaca: { ponta: [0, 0, 0.2], outra: 0.09 }, bengala: { ponta: [0, 0, 0.5], outra: null },
}
// Half the width where the fists take hold of what is carried in the arms, and how high above its middle.
export const PEGA = { pao: [0.134, 0.02], cesto: [0.134, 0.02], peixe: [0.134, 0.02], pedra: [0.146, -0.02], telhas: [0.122, -0.05], lenha: [0.15, -0.035], pote: [0.108, -0.02], barro: [0.13, -0.02], la: [0.135, 0], pano: [0.128, -0.03] }
export const NOS_BRACOS = new Set(['pao', 'pedra', 'telhas', 'lenha', 'cesto', 'pote', 'barro', 'la', 'pano', 'peixe']), NO_OMBRO = new Set(['saco', 'tora', 'tabuas'])

export function ferramenta(F, nome, nivel, comprimento = 0.5) {
  const O = 'objeto', S = [8, 6, 4][nivel], cabo = (a, b, r = 0.015) => F.haste([0, 0, a], [0, 0, b], r, r * 0.92, MADEIRA, O, S)
  switch (nome) {
    case 'martelo': cabo(-0.05, 0.19); F.caixa([0, -0.005, 0.19], 0.046, 0.11, 0.05, FERRO, O); F.caixa([0, -0.056, 0.19], 0.052, 0.012, 0.056, sombrear(FERRO, 1.25), O); break
    case 'marreta': cabo(-0.05, 0.33, 0.017); F.caixa([0, 0, 0.32], 0.085, 0.15, 0.085, FERRO, O); break
    case 'machado': cabo(-0.05, 0.36, 0.017); F.caixa([0, -0.012, 0.33], 0.042, 0.055, 0.06, FERRO, O); F.anel([{ p: [0, -0.035, 0.33], rx: 0.016, rz: 0.03 }, { p: [0, -0.125, 0.335], rx: 0.004, rz: 0.062 }], 6, { cor: sombrear(FERRO, 1.3), peso: O, pontaA: true, pontaB: true }); break
    case 'serra': F.caixa([0, 0, 0], 0.028, 0.06, 0.055, MADEIRA, O); F.caixa([0, -0.035, 0.22], 0.006, 0.055, 0.38, 0x9aa4ac, O); for (let i = 0; i < (nivel ? 0 : 12); i++) F.caixa([0, -0.065, 0.055 + i * 0.03], 0.006, 0.009, 0.012, 0x7c868e, O); break
    case 'pa': cabo(-0.12, 0.5, 0.016); F.caixa([0, 0, 0.57], 0.12, 0.018, 0.14, FERRO, O); F.caixa([0, 0, -0.13], 0.07, 0.022, 0.025, MADEIRA, O); break
    case 'enxada': cabo(-0.1, 0.55, 0.016); F.caixa([0, -0.012, 0.54], 0.11, 0.035, 0.035, FERRO, O); F.caixa([0, -0.068, 0.545], 0.11, 0.085, 0.016, FERRO, O); break
    case 'colher': cabo(-0.04, 0.07, 0.014); F.anel([{ p: [0, -0.022, 0.075], rx: 0.048, rz: 0.006, u: [1, 0, 0], v: [0, 1, 0] }, { p: [0, -0.028, 0.2], rx: 0.004, rz: 0.004, u: [1, 0, 0], v: [0, 1, 0] }], 6, { cor: 0xa8b0b4, peso: O, pontaA: true, pontaB: true }); F.haste([0, 0, 0.06], [0, -0.022, 0.085], 0.006, 0.006, FERRO, O, 4); break
    case 'vassoura': cabo(-0.12, 0.5, 0.014); F.anel([{ p: [0, 0, 0.49], rx: 0.022, rz: 0.022, u: [1, 0, 0], v: [0, 1, 0] }, { p: [0, 0, 0.56], rx: 0.04, rz: 0.03, u: [1, 0, 0], v: [0, 1, 0] }, { p: [0, 0, 0.67], rx: 0.085, rz: 0.045, u: [1, 0, 0], v: [0, 1, 0] }], [14, 9, 6][nivel], { cor: (c, s, g) => (Math.floor(g * 6) & 1 ? PALHA : sombrear(PALHA, 0.82)), peso: O, pontaB: true }); break
    case 'vara': F.haste([0, 0, -0.14], [0, 0, 1.15], 0.016, 0.005, MADEIRA, O, S); if (nivel < 2) F.haste([0, 0, 1.15], [0, -0.55, 1.22], 0.0022, 0.0022, 0xd8d4cc, O, 3, false); break
    case 'balde': F.anel([{ p: [0, -0.17, 0], rx: 0.062, rz: 0.062 }, { p: [0, -0.052, 0], rx: 0.08, rz: 0.08 }, { p: [0, -0.052, 0], rx: 0.07, rz: 0.07, cor: 0x4a3424 }, { p: [0, -0.07, 0], rx: 0.068, rz: 0.068, cor: 0x3d6a86 }], [12, 8, 5][nivel], { cor: 0x8d6b4a, peso: O, pontaA: true, pontaB: true }); for (let i = 0; i < 4; i++) { const a = -0.072 + i * 0.036, b = a + 0.036, y = (x) => -0.052 + Math.sqrt(Math.max(0, 1 - (x / 0.072) ** 2)) * 0.052; F.haste([a, y(a), 0], [b, y(b), 0], 0.006, 0.006, FERRO, O, 4) } break
    case 'pincel': cabo(-0.04, 0.11, 0.011); F.caixa([0, 0, 0.13], 0.03, 0.016, 0.045, 0xe6dcc0, O); break
    case 'concha': cabo(-0.03, 0.12, 0.009); F.bola([0, -0.012, 0.14], 0.032, 0.022, 0.032, MADEIRA, O, 8, 4); break
    case 'agulha': F.haste([0, 0, -0.01], [0, 0, 0.07], 0.005, 0.002, 0xc9b48a, O, 4); break
    case 'estaca': F.haste([0, 0, -0.08], [0, 0, 0.2], 0.022, 0.012, MADEIRA, O, S); break
    case 'bengala': F.haste([0, 0, -0.01], [0, 0, comprimento], 0.015, 0.012, MADEIRA, O, S); F.haste([0, 0.028, -0.02], [0, -0.032, -0.012], 0.017, 0.017, MADEIRA, O, S); break
  }
}

export function carga(F, nome, m, nivel) {
  const C = 'carga', [x, y, z] = [m.P[26 * 3], m.P[26 * 3 + 1], m.P[26 * 3 + 2]], S = [12, 8, 5][nivel]
  const b = (dx, dy, dz, rx, ry, rz, cor) => F.bola([x + dx, y + dy, z + dz], rx, ry, rz, cor, C, [9, 7, 5][nivel], [6, 4, 3][nivel])
  const cesto = (cor = VIME) => F.anel([{ p: [x, y - 0.065, z], rx: 0.095, rz: 0.075 }, { p: [x, y - 0.02, z], rx: 0.125, rz: 0.095 }, { p: [x, y + 0.035, z], rx: 0.14, rz: 0.105 }, { p: [x, y + 0.05, z], rx: 0.132, rz: 0.098, cor: sombrear(cor, 1.2) }, { p: [x, y + 0.02, z], rx: 0.11, rz: 0.08, cor: sombrear(cor, 0.6) }], [18, 11, 7][nivel], { cor: (c, s, g) => sombrear(cor, Math.floor(g * 6) & 1 && nivel < 2 ? 0.84 : 1.04), peso: C, pontaA: true, pontaB: true })
  const pau = (dx, dy, dz, comp, r, cor, deitado = true) => F.haste(deitado ? [x + dx - comp / 2, y + dy, z + dz] : [x + dx, y + dy, z + dz - comp / 2], deitado ? [x + dx + comp / 2, y + dy, z + dz] : [x + dx, y + dy, z + dz + comp / 2], r, r, cor, C, [9, 7, 5][nivel])
  switch (nome) {
    case 'pao': cesto(); for (const [dx, dz] of [[-0.07, -0.01], [0.005, 0.025], [0.075, -0.015]]) b(dx, 0.05, dz, 0.045, 0.036, 0.062, 0xd29a52); break
    case 'cesto': cesto(); for (let i = 0; i < 6; i++) b(-0.07 + i * 0.028, 0.035 + (i % 2) * 0.016, (i % 3) * 0.028 - 0.028, 0.032, 0.028, 0.032, [0xc75d3f, 0xd9b968, 0x8a9a52][i % 3]); break
    case 'pedra': F.anel([{ p: [x, y - 0.075, z], rx: 0.09, rz: 0.06 }, { p: [x - 0.008, y - 0.02, z], rx: 0.155, rz: 0.105 }, { p: [x + 0.012, y + 0.05, z], rx: 0.13, rz: 0.09 }, { p: [x, y + 0.085, z], rx: 0.05, rz: 0.04 }], 7, { cor: (c, s, g) => sombrear(0x9b968b, 1 + 0.14 * Math.sin(g * 5)), peso: C, pontaA: true, pontaB: true }); break
    case 'telhas': for (let i = 0; i < 4; i++) F.caixa([x + (i % 2) * 0.012 - 0.006, y - 0.05 + i * 0.038, z], 0.24, 0.03, 0.17, sombrear(0xb5603f, 0.92 + (i % 2) * 0.14), C); break
    case 'lenha': for (const [dy, dz, t] of [[-0.035, -0.02, 1], [-0.035, 0.055, 0.92], [0.03, 0.015, 1.06], [0.085, -0.005, 0.9]]) { pau(0, dy, dz, 0.34 * t, 0.034, 0x8a6440); if (nivel < 2) for (const d of [-1, 1]) b(d * 0.17 * t, dy, dz, 0.008, 0.028, 0.028, 0xd0a873) } break
    case 'pote': F.anel([[-0.11, 0.05], [-0.08, 0.095], [-0.02, 0.112], [0.04, 0.085], [0.075, 0.048], [0.105, 0.068], [0.11, 0.045]].map(([dy, r]) => ({ p: [x, y + dy, z], rx: r, rz: r, cor: dy === -0.02 ? sombrear(BARRO, 1.18) : BARRO })), S, { peso: C, pontaA: true, pontaB: true }); break
    case 'barro': F.anel([{ p: [x, y - 0.07, z], rx: 0.09, rz: 0.07 }, { p: [x, y - 0.02, z], rx: 0.14, rz: 0.1 }, { p: [x + 0.015, y + 0.045, z], rx: 0.085, rz: 0.065 }, { p: [x + 0.02, y + 0.07, z], rx: 0.02, rz: 0.02 }], 9, { cor: (c, s, g) => sombrear(0x8a6a4a, 1 + 0.12 * Math.sin(g * 3)), peso: C, pontaA: true, pontaB: true }); break
    case 'la': b(-0.065, 0, 0, 0.082, 0.072, 0.075, 0xf0ead8); b(0.062, 0.005, 0.012, 0.078, 0.07, 0.072, 0xe8e0ca); b(0, 0.062, -0.008, 0.072, 0.062, 0.068, 0xf6f1e2); break
    case 'pano': for (let i = 0; i < 3; i++) F.caixa([x, y - 0.045 + i * 0.045, z], 0.26 - i * 0.015, 0.042, 0.17, [0x6b8fb3, 0xc08a86, 0xd8c7a4][i], C); break
    case 'peixe': cesto(0x9a7a4c); for (let i = 0; i < 3; i++) { b(-0.05 + i * 0.05, 0.052, 0, 0.022, 0.024, 0.082, i % 2 ? 0x8fa6b0 : 0xa8bcc4); b(-0.05 + i * 0.05, 0.055, -0.088, 0.024, 0.03, 0.016, 0x6f8690) } break
    case 'saco': F.anel([[-0.19, 0.04, 0.035], [-0.14, 0.11, 0.09], [0, 0.135, 0.115], [0.12, 0.11, 0.095], [0.17, 0.035, 0.035], [0.2, 0.052, 0.045]].map(([dz, rx, ry]) => ({ p: [x, y + ry - 0.03, z + dz], rx, rz: ry, u: [1, 0, 0], v: [0, 1, 0], cor: dz === 0.17 ? 0x8a6440 : 0xcdb98e })), S, { peso: C, pontaA: true, pontaB: true }); break
    case 'tora': pau(0, 0.04, 0, 0.92, 0.07, 0x7a5636, false); if (nivel < 2) for (const d of [-1, 1]) b(0, 0.04, d * 0.46, 0.056, 0.056, 0.01, 0xd0a873); break
    case 'tabuas': for (let i = 0; i < 3; i++) F.caixa([x + (i % 2) * 0.012, y - 0.01 + i * 0.033, z + i * 0.025], 0.15, 0.027, 1.0, sombrear(0xb8905e, 0.94 + i * 0.06), C); break
  }
}

// What stands in front of somebody at work, measured from their feet, +z ahead. `alvo` is where the tool lands.
export const BANCADA = {
  bigorna: { alvo: [0.04, 0.43, 0.36] }, mesa: { alvo: [0, 0.47, 0.31] }, cavalete: { alvo: [0.05, 0.4, 0.34] }, cepo: { alvo: [0, 0.34, 0.45] }, rocha: { alvo: [0.02, 0.26, 0.47] },
  cova: { alvo: [0, 0.02, 0.55] }, leira: { alvo: [0, 0.02, 0.62] }, roda: { alvo: [0, 0.345, 0.2] }, roca: { alvo: [-0.09, 0.52, 0.22] }, rede: { alvo: [0, 0.34, 0.2] }, moita: { alvo: [0.03, 0.3, 0.42] },
  barril: { alvo: [0.02, 0.47, 0.36] }, banco: { alvo: [0, 0.27, 0.3] }, poeira: { alvo: [0.06, 0.012, 0.56] }, masseira: { alvo: [0, 0.07, 0.56] },
}
export function bancada(F, nome, nivel) {
  const B = 'bancada', S = [12, 9, 6][nivel]
  const toco = (x, z, r, h, cor = 0x7a5636) => F.anel([{ p: [x, 0, z], rx: r * 1.18, rz: r * 1.18 }, { p: [x, h * 0.2, z], rx: r, rz: r }, { p: [x, h, z], rx: r * 0.94, rz: r * 0.94 }, { p: [x, h, z], rx: r * 0.9, rz: r * 0.9, cor: 0xd0a873 }], S, { cor: (c, s, g) => sombrear(cor, Math.floor(g * 5) & 1 ? 0.86 : 1.04), peso: B, pontaB: true })
  const pe = (x, z, h, r = 0.022) => F.haste([x * 1.12, 0, z * 1.05], [x, h, z], r, r, MADEIRA, B, 6)
  const monte = (x, z, rx, rz, h, cor) => F.anel([{ p: [x, 0.002, z], rx, rz }, { p: [x, h * 0.6, z], rx: rx * 0.7, rz: rz * 0.7 }, { p: [x, h, z], rx: rx * 0.2, rz: rz * 0.2 }], S, { cor: (c, s, g) => sombrear(cor, 1 + 0.15 * Math.sin(g * 4)), peso: B, pontaB: true })
  switch (nome) {
    case 'bigorna': toco(0.02, 0.37, 0.1, 0.3); F.caixa([0.02, 0.325, 0.37], 0.1, 0.05, 0.11, 0x3b4046, B); F.caixa([0.02, 0.365, 0.37], 0.07, 0.035, 0.07, 0x3b4046, B); F.caixa([0.02, 0.405, 0.37], 0.15, 0.05, 0.12, FERRO, B); F.haste([0.095, 0.405, 0.37], [0.19, 0.415, 0.37], 0.026, 0.004, FERRO, B, 6); F.caixa([0.04, 0.432, 0.36], 0.09, 0.008, 0.035, 0xc2572f, B); break
    case 'mesa': F.caixa([0, 0.395, 0.34], 0.48, 0.035, 0.26, MADEIRA, B); for (const x of [-0.2, 0.2]) for (const z of [0.25, 0.44]) pe(x, z, 0.385); F.bola([0, 0.432, 0.315], 0.085, 0.034, 0.072, 0xead9b4, B, [12, 8, 6][nivel], 5); for (const [dx, dz] of [[-0.16, 0.38], [0.17, 0.36]]) F.bola([dx, 0.43, dz], 0.045, 0.028, 0.04, 0xc99452, B, 8, 4); break
    case 'cavalete': for (const x of [-0.24, 0.3]) { F.caixa([x, 0.33, 0.34], 0.055, 0.035, 0.2, MADEIRA, B); for (const [dx, dz] of [[-0.03, 0.26], [0.03, 0.42]]) F.haste([x + dx * 2.2, 0, dz], [x, 0.32, dz], 0.019, 0.019, MADEIRA, B, 5) } F.caixa([0.03, 0.372, 0.34], 0.72, 0.045, 0.13, 0xc49a66, B); break
    case 'cepo': toco(0, 0.45, 0.11, 0.22); F.haste([0, 0.27, 0.36], [0, 0.27, 0.55], 0.065, 0.062, 0x8a6440, B, S); for (const [x, z] of [[0.22, 0.4], [0.2, 0.55], [0.26, 0.47]]) F.haste([x - 0.04, 0.03, z - 0.05], [x + 0.04, 0.03, z + 0.07], 0.032, 0.03, 0xa47c50, B, 6); break
    case 'rocha': F.anel([{ p: [0.02, 0, 0.49], rx: 0.17, rz: 0.15 }, { p: [0.01, 0.13, 0.48], rx: 0.16, rz: 0.13 }, { p: [0.02, 0.23, 0.47], rx: 0.1, rz: 0.085 }, { p: [0.02, 0.26, 0.47], rx: 0.02, rz: 0.02 }], 8, { cor: (c, s, g) => sombrear(0x9b968b, 1 + 0.17 * Math.sin(g * 5 + 1)), peso: B, pontaB: true }); for (const [x, z, r] of [[-0.2, 0.42, 0.045], [0.22, 0.52, 0.035], [0.17, 0.33, 0.028]]) F.bola([x, r * 0.6, z], r, r * 0.75, r, 0x8d887e, B, 6, 3); break
    case 'cova': monte(0, 0.56, 0.17, 0.15, 0.016, 0x4f3a2a); monte(-0.3, 0.55, 0.15, 0.14, 0.11, 0x7d5f44); break
    case 'leira': for (const x of [-0.2, 0.02, 0.24]) F.anel([{ p: [x, 0.012, 0.3], rx: 0.01, rz: 0.008, u: [1, 0, 0], v: [0, 1, 0] }, { p: [x, 0.018, 0.55], rx: 0.07, rz: 0.028, u: [1, 0, 0], v: [0, 1, 0] }, { p: [x, 0.012, 0.95], rx: 0.015, rz: 0.01, u: [1, 0, 0], v: [0, 1, 0] }], 8, { cor: 0x6b4c34, peso: B, pontaA: true, pontaB: true }); for (let i = 0; i < (nivel < 2 ? 7 : 3); i++) F.bola([(i % 2 ? 0.24 : -0.2) + 0.01 * (i % 3), 0.055, 0.42 + i * 0.07], 0.022, 0.035, 0.022, i % 3 ? 0x7a9a48 : 0x5f8038, B, 6, 3); break
    case 'roda': toco(0, 0.21, 0.06, 0.23, MADEIRA); F.anel([{ p: [0, 0.23, 0.21], rx: 0.11, rz: 0.11 }, { p: [0, 0.265, 0.21], rx: 0.11, rz: 0.11 }], [16, 10, 7][nivel], { cor: sombrear(MADEIRA, 0.85), peso: B, pontaA: true, pontaB: true }); F.anel([[0.265, 0.05], [0.31, 0.078], [0.37, 0.068], [0.41, 0.042], [0.44, 0.056], [0.443, 0.042], [0.4, 0.03]].map(([y, r]) => ({ p: [0, y, 0.21], rx: r, rz: r })), S, { cor: BARRO, peso: B }); toco(0, -0.15, 0.08, 0.2, MADEIRA); F.bola([0.2, 0.05, 0.24], 0.07, 0.05, 0.06, 0x8a6a4a, B, 8, 4); break
    case 'roca': toco(0, -0.15, 0.08, 0.2, MADEIRA); F.haste([-0.16, 0, 0.22], [-0.14, 0.56, 0.22], 0.014, 0.01, MADEIRA, B, 6); F.bola([-0.14, 0.58, 0.22], 0.048, 0.062, 0.048, 0xf0ead8, B, [10, 7, 5][nivel], 5); F.anel([{ p: [0.22, 0, 0.14], rx: 0.07, rz: 0.07 }, { p: [0.22, 0.09, 0.14], rx: 0.095, rz: 0.095 }], S, { cor: VIME, peso: B, pontaA: true }); for (const [x, z] of [[0.19, 0.12], [0.25, 0.16]]) F.bola([x, 0.09, z], 0.045, 0.04, 0.045, x > 0.22 ? 0xb5443c : 0xf0ead8, B, 7, 4); break
    case 'rede': toco(0, -0.15, 0.08, 0.2, MADEIRA); for (let i = 0; i < 6; i++) { const x = -0.2 + i * 0.08; F.haste([x, 0.02, 0.4], [x * 0.55, 0.33, 0.2], 0.004, 0.004, 0xb8a98a, B, 4, false); const y = 0.04 + i * 0.055; F.haste([-0.21 + i * 0.017, y, 0.4 - i * 0.033], [0.21 - i * 0.017, y, 0.4 - i * 0.033], 0.004, 0.004, 0xb8a98a, B, 4, false) } monte(0.02, 0.42, 0.2, 0.09, 0.05, 0x9a8c70); break
    case 'moita': for (const [x, y, z, r] of [[0.02, 0.14, 0.47, 0.13], [-0.12, 0.1, 0.52, 0.095], [0.15, 0.11, 0.53, 0.1], [0.03, 0.22, 0.5, 0.085]]) F.bola([x, y, z], r, r, r * 0.9, sombrear(0x6f8c46, 0.9 + r), B, [10, 7, 5][nivel], 5); if (nivel < 2) for (let i = 0; i < 9; i++) F.bola([0.02 + Math.cos(i * 2.4) * 0.11, 0.15 + (i % 4) * 0.045, 0.37 + Math.sin(i * 2.4) * 0.03 + (i % 3) * 0.012], 0.014, 0.014, 0.014, 0xc75d3f, B, 5, 3); break
    case 'barril': F.anel([[0, 0.1], [0.12, 0.128], [0.28, 0.128], [0.4, 0.1]].map(([y, r]) => ({ p: [0, y, 0.4], rx: r, rz: r })), [16, 10, 7][nivel], { cor: (c, s, g) => sombrear(0x8a6038, Math.floor(g * 5) & 1 ? 0.85 : 1.03), peso: B, pontaA: true }); F.anel([{ p: [0, 0.4, 0.4], rx: 0.135, rz: 0.135 }, { p: [0, 0.425, 0.4], rx: 0.135, rz: 0.135 }], 10, { cor: MADEIRA, peso: B, pontaA: true, pontaB: true }); for (const [x, z] of [[0.02, 0.36], [-0.07, 0.44]]) F.anel([{ p: [x, 0.425, z], rx: 0.026, rz: 0.026 }, { p: [x, 0.49, z], rx: 0.03, rz: 0.03 }, { p: [x, 0.475, z], rx: 0.022, rz: 0.022, cor: 0x6a3018 }], 9, { cor: 0xc9b48a, peso: B, pontaB: true }); break
    case 'banco': F.caixa([0, 0.19, -0.16], 0.26, 0.035, 0.16, MADEIRA, B); for (const x of [-0.1, 0.1]) for (const z of [-0.22, -0.1]) pe(x, z, 0.18, 0.018); break
    case 'poeira': monte(0.06, 0.64, 0.09, 0.07, 0.022, 0xb8a37c); for (let i = 0; i < (nivel < 2 ? 5 : 2); i++) F.bola([Math.cos(i * 2.2) * 0.12 + 0.06, 0.008, 0.62 + Math.sin(i * 2.2) * 0.09], 0.012, 0.007, 0.012, 0x9a8a64, B, 5, 3); break
    case 'masseira': F.caixa([0, 0.025, 0.57], 0.36, 0.04, 0.24, sombrear(MADEIRA, 0.8), B); for (const x of [-0.18, 0.18]) F.caixa([x, 0.065, 0.57], 0.022, 0.07, 0.25, MADEIRA, B); for (const z of [0.45, 0.69]) F.caixa([0, 0.065, z], 0.36, 0.07, 0.022, MADEIRA, B); monte(0.02, 0.57, 0.14, 0.095, 0.055, 0x8a6a4a); break
  }
}
