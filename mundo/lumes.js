// Points of light that must be seen from afar: lit windows, and the lanterns of whoever is out in the dark. A window is smaller than a
// point of the screen from high up, so each gets a soft glow that never shrinks below a few points. Drawn in one go, over the picture.
import * as THREE from 'three'
import { LUZES, LUZ_DA_HORA } from '../cena/dia.js'

const MAX = 1200
export function criarLumes(uni) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { ...LUZES, uPixel: uni.uPixel, uCasas: uni.uCasas },
    vertexShader: LUZ_DA_HORA + /* glsl */ `
      attribute vec4 onde, jeito; // place and size in metres; the hours it is out and the way it faces, which is nowhere for a lantern
      uniform float uPixel, uCasas; varying vec2 vUv; varying float vForca;
      void main() {
        vec4 v = modelViewMatrix * vec4(onde.xyz, 1.0); bool livre = dot(jeito.zw, jeito.zw) < 0.1;
        // Near, the pane itself is seen and the glow is only a breath around it; from afar the glow stands for the pane.
        float longe = smoothstep(0.02, 0.09, uPixel), r = max(onde.w, uPixel * mix(3.0, 5.0, longe)), frente = livre ? 1.0 : smoothstep(0.0, 0.25, dot(normalize((viewMatrix * vec4(jeito.z, 0.0, jeito.w, 0.0)).xyz), vec3(0.0, 0.0, 1.0)));
        vForca = (livre ? uLume.x : aceso(jeito.xy)) * frente * uCasas * (livre ? 0.75 : mix(0.10, 0.85, longe));
        vUv = position.xy; v.xy += position.xy * r * step(0.004, vForca); v.z += 0.35;
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; varying float vForca;
      void main() {
        float d = length(vUv); if (d >= 1.0) discard;
        float k = pow(1.0 - d, 2.4);
        gl_FragColor = vec4(mix(vec3(1.0, 0.45, 0.12), vec3(1.0, 0.80, 0.45), k) * k * vForca, 1.0);
      }`,
  })
  mat.customProgramCacheKey = () => 'mundo-lumes'
  const g = new THREE.InstancedBufferGeometry(), atributos = ['onde', 'jeito'].map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a })
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0
  const malha = new THREE.Mesh(g, mat)
  malha.frustumCulled = false; malha.visible = false; malha.renderOrder = 6; malha.raycast = () => {}
  let chave = '', fixas = 0
  const enviar = (de, ate) => { for (const a of atributos) { a.clearUpdateRanges(); a.addUpdateRange(de * 4, (ate - de) * 4); a.needsUpdate = true } }
  return {
    malha,
    // `casas`: [{ id, x, y, z, giro, janelas, lampada }], those in sight. `lanternas`: [x, y, z] of each. Nothing is sent while nothing changes.
    por(casas, lanternas, centro) {
      malha.visible = LUZES.uLume.value.x > 0
      if (!malha.visible) return
      const c = casas.map((o) => o.id).join()
      const novo = c !== chave || Math.abs(centro.x - malha.position.x) + Math.abs(centro.z - malha.position.z) > 400
      if (novo) {
        chave = c; fixas = 0; malha.position.set(Math.round(centro.x), 0, Math.round(centro.z))
        const { x: cx, z: cz } = malha.position
        for (const o of casas) { const s = Math.cos(o.giro), k = Math.sin(o.giro); for (const [x, y, z, nx, nz] of o.janelas) { if (fixas >= MAX - 64) break; atributos[0].setXYZW(fixas, o.x - cx + x * s + z * k, o.y + y, o.z - cz + z * s - x * k, 0.42); atributos[1].setXYZW(fixas++, ...o.lampada, nx * s + nz * k, nz * s - nx * k) } }
      }
      lanternas.slice(0, 64).forEach(([x, y, z], i) => { atributos[0].setXYZW(fixas + i, x - malha.position.x, y, z - malha.position.z, 0.9); atributos[1].setXYZW(fixas + i, 0, 0, 0, 0) })
      const n = fixas + Math.min(64, lanternas.length)
      if (novo || lanternas.length) enviar(novo ? 0 : fixas, n)
      g.instanceCount = n
    },
  }
}
