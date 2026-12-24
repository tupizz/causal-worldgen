// Where somebody stands to work a tree or a boulder, and the spot of it the tool is after (village coordinates).
// From the side asked for, or from the next one round the trunk when that side is in the water.
const VOLTA = [[1, 0], [Math.SQRT1_2, Math.SQRT1_2], [Math.SQRT1_2, -Math.SQRT1_2], [0, 1], [0, -1], [-Math.SQRT1_2, Math.SQRT1_2], [-Math.SQRT1_2, -Math.SQRT1_2], [-1, 0]]
export function noTronco(chao, v, q, rocha, lado) {
  const em = ([u, w], d) => [q.x + lado * u * d, q.z + w * d]
  const de = chao.molhado(...em(VOLTA[0], q.r + 0.55)) ? VOLTA.find((p) => chao.pesar(...em(p, q.r + 0.55))) ?? VOLTA[0] : VOLTA[0]
  const [x, z] = em(de, q.r * 0.85)
  return { ali: em(de, q.r + 0.55), olha: [q.x, q.z], toca: [x - v.x, chao.altura(x, z) + (rocha ? 0.4 : 0.75), z - v.z] }
}
