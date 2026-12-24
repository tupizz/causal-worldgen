// Bones from targets: a spine that bends, two-bone limbs that reach, and matrices ready for the graphics card. No Three.js here.
import { O, NB } from './corpo.js'

export const M = () => new Float64Array(NB * 12) // per bone: three rows of rotation and position
export const v3 = (x = 0, y = 0, z = 0) => [x, y, z]
export const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; a[0] /= l; a[1] /= l; a[2] /= l; return a }

// Joint of bone `i` at (x, y, z) with the rotation given by three columns.
function por(W, i, x, y, z, ax, ay, az, bx, by, bz, cx, cy, cz) {
  const o = i * 12
  W[o] = ax; W[o + 1] = bx; W[o + 2] = cx; W[o + 3] = x; W[o + 4] = ay; W[o + 5] = by; W[o + 6] = cy; W[o + 7] = y; W[o + 8] = az; W[o + 9] = bz; W[o + 10] = cz; W[o + 11] = z
}
// Where a point given in the frame of bone `i` (from its joint) ends up.
export function em(W, i, x, y, z, s) {
  const o = i * 12
  s[0] = W[o] * x + W[o + 1] * y + W[o + 2] * z + W[o + 3]; s[1] = W[o + 4] * x + W[o + 5] * y + W[o + 6] * z + W[o + 7]; s[2] = W[o + 8] * x + W[o + 9] * y + W[o + 10] * z + W[o + 11]
  return s
}
const junta = [0, 0, 0]
// A child turned by rx, then ry, then rz against its parent; `P` holds the joints of the body at rest.
export function filho(W, P, i, pai, rx = 0, ry = 0, rz = 0, dx = 0, dy = 0, dz = 0) {
  if (pai < 0) { junta[0] = P[i * 3] + dx; junta[1] = P[i * 3 + 1] + dy; junta[2] = P[i * 3 + 2] + dz } else em(W, pai, P[i * 3] - P[pai * 3] + dx, P[i * 3 + 1] - P[pai * 3 + 1] + dy, P[i * 3 + 2] - P[pai * 3 + 2] + dz, junta)
  const sx = Math.sin(rx), cx = Math.cos(rx), sy = Math.sin(ry), cy = Math.cos(ry), sz = Math.sin(rz), cz = Math.cos(rz)
  // Ry * Rx * Rz: turning first, then bending, then leaning to a side.
  const a = cy * cz + sy * sx * sz, b = -cy * sz + sy * sx * cz, c = sy * cx, d = cx * sz, e = cx * cz, f = -sx, g = -sy * cz + cy * sx * sz, h = sy * sz + cy * sx * cz, k = cy * cx
  if (pai < 0) return por(W, i, junta[0], junta[1], junta[2], a, d, g, b, e, h, c, f, k)
  const o = pai * 12, p0 = W[o], p1 = W[o + 1], p2 = W[o + 2], p4 = W[o + 4], p5 = W[o + 5], p6 = W[o + 6], p8 = W[o + 8], p9 = W[o + 9], p10 = W[o + 10]
  por(W, i, junta[0], junta[1], junta[2], p0 * a + p1 * d + p2 * g, p4 * a + p5 * d + p6 * g, p8 * a + p9 * d + p10 * g, p0 * b + p1 * e + p2 * h, p4 * b + p5 * e + p6 * h, p8 * b + p9 * e + p10 * h, p0 * c + p1 * f + p2 * k, p4 * c + p5 * f + p6 * k, p8 * c + p9 * f + p10 * k)
}

// Elbow or knee: the middle joint between `s` and the target `t`, bent towards `polo`. `t` comes back as the reachable end.
export function dobrar(s, t, a, b, polo, meio, suavidade = 0.07) {
  let dx = t[0] - s[0], dy = t[1] - s[1], dz = t[2] - s[2]
  let d = Math.hypot(dx, dy, dz) || 1e-6
  dx /= d; dy /= d; dz /= d
  const max = a + b, min = Math.abs(a - b) + 0.012
  // Close to straight the last bit is eased in, so the joint never snaps.
  const folga = max * suavidade
  if (d > max - folga) d = max - folga + folga * (1 - Math.exp(-(d - max + folga) / folga))
  if (d < min) d = min
  const x = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x))
  const q = polo[0] * dx + polo[1] * dy + polo[2] * dz
  let px = polo[0] - dx * q, py = polo[1] - dy * q, pz = polo[2] - dz * q
  const l = Math.hypot(px, py, pz) || 1; px /= l; py /= l; pz /= l
  meio[0] = s[0] + dx * x + px * h; meio[1] = s[1] + dy * x + py * h; meio[2] = s[2] + dz * x + pz * h
  t[0] = s[0] + dx * d; t[1] = s[1] + dy * d; t[2] = s[2] + dz * d
}

// Orthonormal frame: `a` along the first axis, `h` as near the second as it can be.
const quadro = (ax, ay, az, hx, hy, hz, f) => {
  const l = Math.hypot(ax, ay, az) || 1; ax /= l; ay /= l; az /= l
  const q = ax * hx + ay * hy + az * hz; hx -= ax * q; hy -= ay * q; hz -= az * q
  const m = Math.hypot(hx, hy, hz) || 1; hx /= m; hy /= m; hz /= m
  f[0] = ax; f[1] = ay; f[2] = az; f[3] = hx; f[4] = hy; f[5] = hz; f[6] = ay * hz - az * hy; f[7] = az * hx - ax * hz; f[8] = ax * hy - ay * hx
}
const FA = new Float64Array(9), FB = new Float64Array(9)
// Bone `i` pointing from `de` to `para`, rolled so that the direction it had facing `pr` at rest now faces `p`.
export function apontar(W, P, i, fim, de, para, pr, p) {
  quadro(P[fim * 3] - P[i * 3], P[fim * 3 + 1] - P[i * 3 + 1], P[fim * 3 + 2] - P[i * 3 + 2], pr[0], pr[1], pr[2], FA)
  quadro(para[0] - de[0], para[1] - de[1], para[2] - de[2], p[0], p[1], p[2], FB)
  // R = Fnow * Frest^T
  const r = (l, c) => FB[l] * FA[c] + FB[3 + l] * FA[3 + c] + FB[6 + l] * FA[6 + c]
  por(W, i, de[0], de[1], de[2], r(0, 0), r(1, 0), r(2, 0), r(0, 1), r(1, 1), r(2, 1), r(0, 2), r(1, 2), r(2, 2))
}
// Bone `i` at `pos`, its rest +z along `eixo` and its rest +y near `cima`.
export function orientar(W, i, pos, eixo, cima, escala = 1) {
  quadro(eixo[0], eixo[1], eixo[2], cima[0], cima[1], cima[2], FB)
  const k = escala
  // columns: x = y × z, y = up, z = axis
  por(W, i, pos[0], pos[1], pos[2], -FB[6] * k, -FB[7] * k, -FB[8] * k, FB[3] * k, FB[4] * k, FB[5] * k, FB[0] * k, FB[1] * k, FB[2] * k)
}
// Thinner from front to back, leaving width and height.
export function achatar(W, i, k) { for (let l = 0; l < 3; l++) W[i * 12 + l * 4 + 2] *= k }
// Shorter along its length, leaving width and depth.
export function encurtar(W, i, k) { for (let l = 0; l < 3; l++) W[i * 12 + l * 4 + 1] *= k }
export function alargar(W, i, k) { for (let l = 0; l < 3; l++) W[i * 12 + l * 4] *= k }
export function encolher(W, i, k) { const o = i * 12; for (let l = 0; l < 3; l++) for (let c = 0; c < 3; c++) W[o + l * 4 + c] *= k }

// Into the texture: each bone against its rest, then turned, scaled and placed in the world (from `origem`).
export function gravar(W, P, giro, k, x, y, z, T, base) {
  const c = Math.cos(giro), s = Math.sin(giro)
  for (let i = 0; i < NB; i++) {
    const o = i * 12, px = P[i * 3], py = P[i * 3 + 1], pz = P[i * 3 + 2], q = base + o
    const t0 = W[o + 3] - (W[o] * px + W[o + 1] * py + W[o + 2] * pz), t1 = W[o + 7] - (W[o + 4] * px + W[o + 5] * py + W[o + 6] * pz), t2 = W[o + 11] - (W[o + 8] * px + W[o + 9] * py + W[o + 10] * pz)
    T[q] = (c * W[o] + s * W[o + 8]) * k; T[q + 1] = (c * W[o + 1] + s * W[o + 9]) * k; T[q + 2] = (c * W[o + 2] + s * W[o + 10]) * k; T[q + 3] = x + (c * t0 + s * t2) * k
    T[q + 4] = W[o + 4] * k; T[q + 5] = W[o + 5] * k; T[q + 6] = W[o + 6] * k; T[q + 7] = y + t1 * k
    T[q + 8] = (-s * W[o] + c * W[o + 8]) * k; T[q + 9] = (-s * W[o + 1] + c * W[o + 9]) * k; T[q + 10] = (-s * W[o + 2] + c * W[o + 10]) * k; T[q + 11] = z + (-s * t0 + c * t2) * k
  }
}
export { O, NB }
