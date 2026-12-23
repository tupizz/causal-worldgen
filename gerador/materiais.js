// What each piece is made of. The generator only names materials and colours; the grain, moss and wear are drawn by cena/materia.js.
export const MAT = { pedra: 0, laje: 1, ardosia: 2, telha: 3, palha: 4, madeira: 5, reboco: 6, tecido: 7, barro: 8, ferro: 9, argamassa: 10, liso: 11, brasa: 12, tijolo: 13, vidro: 14 }
export const CORES = {
  pedra: 0xaeb0aa, laje: 0xbfb6a6, ardosia: 0x77838d, telha: 0xc07a55, palha: 0xcfae6c, madeira: 0x96734f, reboco: 0xf0e7d5, tecido: 0xf0e8d8,
  barro: 0xb26f4b, ferro: 0x484e54, argamassa: 0xcbc2b0, liso: 0xffffff, brasa: 0xff8a3c, tijolo: 0xb87a5e, vidro: 0x4d6472,
}
// The tone each kind of piece has in the grey version: what a colour is measured against.
const NORMAL = { pedra: 1, laje: 0.97, ardosia: 0.52, telha: 0.52, palha: 0.86, madeira: 0.42, reboco: 1.28, tecido: 1.28, barro: 0.34, ferro: 0.3, argamassa: 1, liso: 1, brasa: 1, tijolo: 0.8, vidro: 1 }
const DO_TIPO = { bloco: 'pedra', talhada: 'pedra', entulho: 'pedra', laje: 'laje', viga: 'madeira', andaime: 'madeira', telha: 'ardosia', painel: 'reboco', vaso: 'barro', planta: 'palha' }

// Colour of one solid as [r, g, b, material] with 0-255 values. `tinta` on the solid wins over the piece.
export function pintar(peca, solido) {
  const t = solido?.tinta, mat = t?.mat ?? peca.mat ?? DO_TIPO[peca.tipo], base = t?.cor ?? (t?.mat ? null : peca.cor) ?? CORES[mat], tom = t?.tom ?? (t ? NORMAL[mat] : peca.tom)
  const k = Math.min(1.35, (tom / NORMAL[mat]) ** 0.72)
  return [(base >> 16) & 255, (base >> 8) & 255, base & 255].map((v) => Math.min(255, Math.round(v * k))).concat(MAT[mat])
}
// Marks a solid as made of something other than the rest of its piece.
export const tingir = (faces, mat, cor, tom) => { faces.tinta = { mat, cor, tom }; return faces }

// One stone quarry, plaster and wood per building, so no two neighbours look alike.
export const PEDRAS = { granito: 0xadb0ae, calcario: 0xd3c8b0, arenito: 0xc9ad87, xisto: 0x92959a, rosado: 0xc4aaa0 }
export const REBOCOS = { creme: 0xf2e9d6, ocre: 0xecd2a4, rosa: 0xe6c3ae, verdagua: 0xd3dfd3, azulado: 0xd3dfe8, branco: 0xf5f2ea }
export const MADEIRAS = { castanho: 0x96734f, cinza: 0x9a8f80, escuro: 0x7a5b43, mel: 0xad8455 }
export const TINTAS = { azul: 0x5f87a8, verde: 0x6c8f72, vinho: 0x9a5652, mostarda: 0xcf9d4a, natural: null }
