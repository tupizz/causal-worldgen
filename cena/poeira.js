// Dust in the air: soft puffs raised by feet and tools, that rise, lean with the wind, thin out and settle; and, while the sun is low,
// a few specks hanging near the camera that show only where it reaches them. What raises dust is in `engine/poeira.js`.
// The card moves everything from the moment each puff was raised, so a puff costs the page one line of numbers and nothing afterwards.
import * as THREE from 'three'
import { LUZES, LUZ_DA_HORA } from './dia.js'
import { RUIDO } from './glsl.js'
import { GOLPES, passouPor } from '../engine/poeira.js'

const VIDA = 2.6 // seconds a puff lasts
export function criarPoeira(uni, { pequeno = false, calmo = false } = {}) {
  const TUFOS = pequeno ? 96 : 224, GRAOS = calmo ? 0 : pequeno ? 40 : 90, MAX = GRAOS + TUFOS
  const proprios = { uCentroPo: { value: new THREE.Vector4() }, uGraos: { value: 0 } }
  const mat = new THREE.ShadowMaterial({ transparent: true, depthWrite: false })
  mat.customProgramCacheKey = () => 'poeira'
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, LUZES, proprios, { uTempo: uni.uTempo, uRuido: uni.uRuido, uPixel: uni.uPixel })
    s.vertexShader = `attribute vec4 onde, jeito; // where it was raised and when; its size, its strength, what it is made of and a number of its own
      uniform float uTempo, uPixel, uGraos; uniform vec4 uCentroPo; varying vec2 vUvP; varying vec4 vPo;\n` + s.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', `
        vUvP = position.xy; vec3 transformed; float raio, forca; const vec2 VENTO = vec2(0.94, 0.34);
        if (jeito.z < 0.0) {
          // Specks: a box of them follows the view, and each comes back in on the other side.
          vec3 lado = vec3(uCentroPo.w, 2.6, uCentroPo.w), c = vec3(uCentroPo.x, 0.0, uCentroPo.z), q = onde.xyz * lado + vec3(VENTO.x, 0.0, VENTO.y) * uTempo * (0.10 + 0.08 * jeito.w) + vec3(sin(uTempo * 0.5 + jeito.w * 40.0), 0.0, cos(uTempo * 0.4 + jeito.w * 31.0)) * 0.12;
          q.y += 0.18 * sin(uTempo * 0.35 + jeito.w * 57.0);
          transformed = c + mod(q - c + lado * 0.5, lado) - lado * 0.5; transformed.y = uCentroPo.y + 0.25 + mod(q.y, 2.6);
          vec3 borda = abs(transformed - c) / lado * 2.0;
          raio = max(uPixel * 1.9, 0.008 + 0.006 * jeito.w); forca = uGraos * (0.35 + 0.65 * abs(sin(uTempo * (0.5 + jeito.w) + jeito.w * 90.0))) * (1.0 - smoothstep(0.8, 1.0, max(borda.x, borda.z)));
        } else {
          float idade = uTempo - onde.w, f = clamp(idade / ${VIDA.toFixed(1)}, 0.0, 1.0), solta = 1.0 - exp(-idade * 2.4), giro = jeito.w * 6.2832;
          // Up at once, then along with the wind, and down again as it thins.
          transformed = onde.xyz + vec3(cos(giro), 0.0, sin(giro)) * 0.10 * solta + vec3(VENTO.x, 0.0, VENTO.y) * 0.34 * idade * f + vec3(0.0, jeito.x * (0.35 + 1.1 * solta - 0.75 * f * f), 0.0);
          raio = jeito.x * (0.45 + 1.0 * sqrt(f)); forca = idade < 0.0 || f >= 1.0 ? 0.0 : jeito.y * smoothstep(0.0, 0.07, f) * pow(1.0 - f, 1.6);
        }
        vPo = vec4(jeito.z, forca, jeito.w * 17.0, uTempo - onde.w);`)
      .replace('#include <project_vertex>', 'vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0); mvPosition.xy += position.xy * raio * step(0.004, forca); mvPosition.z += raio * 0.6; gl_Position = projectionMatrix * mvPosition;')
    s.fragmentShader = 'varying vec2 vUvP; varying vec4 vPo;\n' + LUZ_DA_HORA + RUIDO + s.fragmentShader.replace(/gl_FragColor = [^;]+;/, `
      float d = dot(vUvP, vUvP); if (d >= 1.0 || vPo.y < 0.004) discard;
      float sol = getShadowMask(), a; vec3 c;
      if (vPo.x < 0.0) { a = (1.0 - d) * vPo.y * sol; c = vec3(1.0, 0.93, 0.80); }
      else {
        float n = ru(vec3(vUvP * 1.5 + vPo.z, vPo.w * 0.5)) * 0.65 + ru(vec3(vUvP * 3.7 - vPo.z, vPo.w * 0.7)) * 0.35;
        a = smoothstep(1.0, 0.15, sqrt(d) + (n - 0.5) * 0.9) * min(1.0, (1.0 - d) * 2.0) * vPo.y;
        c = vPo.x < 0.5 ? vec3(1.0, 0.89, 0.71) : vPo.x < 1.5 ? vec3(0.92, 0.78, 0.55) : vec3(0.90, 0.88, 0.84);
      }
      if (a < 0.004) discard;
      gl_FragColor = vec4(c * uLuz * mix(uNaSombra, vec3(1.0), sol), a);`)
  }
  const g = new THREE.InstancedBufferGeometry(), onde = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), jeito = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4)
  onde.setUsage(THREE.DynamicDrawUsage); jeito.setUsage(THREE.DynamicDrawUsage)
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('onde', onde); g.setAttribute('jeito', jeito)
  // Always the same numbers, so a picture can be taken twice.
  const acaso = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v) }
  for (let i = 0; i < GRAOS; i++) { onde.setXYZW(i, acaso(i, 1), acaso(i, 2), acaso(i, 3), 0); jeito.setXYZW(i, 1, 1, -1, acaso(i, 4)) }
  for (let i = GRAOS; i < MAX; i++) onde.setW(i, -1e6)
  const malha = new THREE.Mesh(g, mat)
  malha.frustumCulled = false; malha.receiveShadow = true; malha.renderOrder = 4; malha.visible = false; malha.raycast = () => {}
  let proximo = 0, conta = 0, ultimo = -1e6
  const quem = new WeakMap() // what each person's feet and stroke were doing in the last frame
  const po = {
    malha, proprios, get levantados() { return conta },
    levantar(x, y, z, tamanho, forca, de) {
      if (calmo || forca < 0.03) return
      const i = GRAOS + proximo, agora = uni.uTempo.value
      proximo = (proximo + 1) % TUFOS; conta++; ultimo = agora
      onde.setXYZW(i, x, y, z, agora); jeito.setXYZW(i, tamanho, forca, de, acaso(conta, 5))
      for (const a of [onde, jeito]) { a.addUpdateRange(i * 4, 4); a.needsUpdate = true }
    },
    // Looks at everybody in sight once a frame. `seca(x, z)`: how dry and bare the ground is there.
    seguir(gente, seca) {
      if (calmo) return
      for (const b of gente) {
        const e = b.boneco
        if (!e || e.passo.pes[0].x === undefined) continue
        const antes = quem.get(b) ?? { apoio: [true, true], u: 0, g: null }, k = e.k ?? 1
        e.passo.pes.forEach((p, i) => {
          if (p.apoio && !antes.apoio[i] && !b.alto && e.passo.v > 0.35) { const s = seca(p.x, p.z); if (s > 0.1) po.levantar(p.x, p.y + 0.02, p.z, (0.20 + 0.07 * Math.min(2, e.passo.v)) * k, Math.min(0.8, 0.36 + 0.16 * e.passo.v) * s, 0) }
          antes.apoio[i] = p.apoio
        })
        const golpe = b.andando ? null : GOLPES[e.gesto], a = e.info?.alvo
        if (golpe && a && antes.g === e.gesto && passouPor(antes.u, e.info.u, golpe.u)) {
          const c = Math.cos(e.passo.giro), s = Math.sin(e.passo.giro), x = b.x + (c * a[0] + s * a[2]) * k, z = b.z + (c * a[2] - s * a[0]) * k, forca = golpe.forca * (golpe.chao ? 0.35 + 0.65 * seca(x, z) : 1)
          for (let n = 0; n < 2; n++) po.levantar(x + (acaso(conta, 6) - 0.5) * 0.12, e.y + a[1] * k, z + (acaso(conta, 7) - 0.5) * 0.12, 0.19 + 0.12 * forca, 0.7 * forca, golpe.de)
        }
        antes.u = e.info?.u ?? 0; antes.g = e.gesto; quem.set(b, antes)
      }
    },
    // Before the picture. Specks show from near, more the lower the sun; with nothing in the air nothing is drawn.
    preparar(x, y, z, alt) {
      const h = uni.uSol.value.y, baixo = Math.max(0, Math.min(1, (0.62 - h) / 0.25)) * LUZES.uFirme.value * Math.max(0, Math.min(1, LUZES.uLuz.value.x * 2 - 0.6)), perto = Math.max(0, Math.min(1, (17 - alt) / 7))
      proprios.uGraos.value = GRAOS ? 0.85 * baixo * perto : 0
      proprios.uCentroPo.value.set(x, y, z, Math.max(8, alt * 3.2))
      malha.visible = proprios.uGraos.value > 0.01 || uni.uTempo.value - ultimo < VIDA
      g.instanceCount = uni.uTempo.value - ultimo < VIDA ? MAX : GRAOS
    },
  }
  return po
}
