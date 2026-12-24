// What each pass of a frame has to draw. The picture, the shadow map and the reflection in the river each look at the village
// their own way, so each gets only what it can see of it, decided again as the camera moves. No Three.js here but the numbers of
// its cameras.

// The passes, in the order their lists are kept.
export const QUADRO = 0, SOMBRA = 1, REFLEXO = 2

// Everything is taken this much larger (in metres), so what each pass draws is only decided again once the camera has moved half
// as far.
const FOLGA = 1.2

// The screen of one orthographic camera: where a point falls on it, and which way it looks.
function criarVisao() {
  const antes = new Float64Array(11)
  const m = new Float64Array(6), olho = [0, 0, 0]
  let raioX = 0, raioY = 0
  return {
    olho,
    // Whether this view is far enough from the one last decided on; if so it becomes that one.
    andou() {
      const agora = [...m, this.x, this.y, ...olho]
      const igual = agora.every((v, i) => Math.abs(v - antes[i]) <= (i < 6 ? 0.002 * raioX : i < 8 ? 0.6 * (i === 6 ? raioX : raioY) : 0.004))
      if (!igual) antes.set(agora)
      return !igual
    },
    apontar(camera) {
      const p = camera.projectionMatrix.elements, v = camera.matrixWorldInverse.elements, w = camera.matrixWorld.elements
      // The two rows of projection times view that give the screen position; the others do not matter to an orthographic camera.
      for (let c = 0; c < 4; c++) {
        const x = p[0] * v[c * 4] + p[4] * v[c * 4 + 1] + p[8] * v[c * 4 + 2] + p[12] * v[c * 4 + 3], y = p[1] * v[c * 4] + p[5] * v[c * 4 + 1] + p[9] * v[c * 4 + 2] + p[13] * v[c * 4 + 3]
        if (c < 3) { m[c] = x; m[c + 3] = y } else { this.x = x; this.y = y }
      }
      raioX = Math.hypot(m[0], m[1], m[2]); raioY = Math.hypot(m[3], m[4], m[5])
      olho[0] = w[8]; olho[1] = w[9]; olho[2] = w[10]
    },
    // Whether a ball of radius `r`, swept from one point to another, can touch the screen.
    ve(ax, ay, az, bx, by, bz, r) {
      const u = m[0] * ax + m[1] * ay + m[2] * az + this.x, s = m[0] * bx + m[1] * by + m[2] * bz + this.x
      r += FOLGA
      if (Math.min(u, s) - r * raioX > 1 || Math.max(u, s) + r * raioX < -1) return false
      const t = m[3] * ax + m[4] * ay + m[5] * az + this.y, q = m[3] * bx + m[4] * by + m[5] * bz + this.y
      return !(Math.min(t, q) - r * raioY > 1 || Math.max(t, q) + r * raioY < -1)
    },
  }
}

export function criarRecorte(sol) {
  const quadro = criarVisao(), espelho = criarVisao()
  let haEspelho = false, rio = null
  const r = {
    sol,
    // Whether what each pass sees has to be decided again.
    mudou: true,
    // `margem` is the river as [x, z, half width] points; without one nothing is reflected.
    rio(margem) { rio = margem ?? null },
    apontar(camera, mirada) {
      quadro.apontar(camera)
      haEspelho = !!mirada
      if (mirada) espelho.apontar(mirada)
      const a = quadro.andou(), b = haEspelho && espelho.andou()
      r.mudou = a || b
    },
    // The way towards the viewer of one pass: faces turned away from it can be left out of that pass.
    olho: (passe) => (passe === SOMBRA ? [sol.x, sol.y, sol.z] : passe === REFLEXO ? espelho.olho : quadro.olho),
    // Something standing within `raio` of (x, y, z), its top `alto` above the ground: which passes can show it, one bit each.
    passes(x, y, z, raio, alto, molha) {
      let bits = quadro.ve(x, y, z, x, y, z, raio) ? 1 : 0
      // Its shadow falls from it towards the ground, away from the sun.
      const k = Math.max(0, alto) / sol.y
      if (bits || quadro.ve(x, y, z, x - sol.x * k, 0, z - sol.z * k, raio)) bits |= 2
      if (haEspelho && molha && espelho.ve(x, y, z, x, y, z, raio)) bits |= 4
      return bits
    },
    // Whether the river can mirror something this high and this wide at (x, z): seen from above at this angle, a reflection
    // reaches about one and a half times the height away.
    molha(x, z, alto, largo) {
      return !!rio?.some(([a, b, meia]) => Math.hypot(x - a, z - b) - meia <= alto * 1.5 + largo)
    },
  }
  return r
}
