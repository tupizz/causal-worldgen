// Where somebody stands to work a tree or a boulder, and the spot of it the tool is after (village coordinates).
export function noTronco(chao, v, q, rocha, lado) {
  const x = q.x + lado * q.r * 0.85
  return { ali: [q.x + lado * (q.r + 0.55), q.z], olha: [q.x, q.z], toca: [x - v.x, chao.altura(x, q.z) + (rocha ? 0.4 : 0.75), q.z - v.z] }
}
