// Chimney smoke: soft puffs that always face the camera, moved entirely by the graphics card.
import * as THREE from 'three'
import { LUZES, LUZ_DA_HORA } from './dia.js'
import { RUIDO } from './glsl.js'

const TUFOS = 14
export function criarFumaca(uni) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ...LUZES, uTempo: uni.uTempo, uRuido: uni.uRuido, uCinza: uni.uCinza },
    vertexShader: /* glsl */ `
      attribute vec4 boca; attribute vec2 jeito; // chimney mouth and the time it was lit; order of the puff and darkness of the smoke
      uniform float uTempo; varying vec2 vUv; varying float vForca, vSemente, vTom;
      void main() {
        float f = fract(uTempo * 0.085 + jeito.x + boca.x * 0.37), idade = f / 0.085;
        vec3 c = boca.xyz + vec3(f * f * 1.7 + sin(f * 9.0 + boca.z + jeito.x * 6.28) * 0.10 * f, f * 2.6 - f * f * 0.5, -f * 0.55);
        float r = 0.10 + 0.62 * pow(f, 0.8);
        vUv = position.xy * 2.0; vSemente = jeito.x * 17.0 + boca.x; vTom = jeito.y;
        // The first puff has to leave the pot before the last one exists.
        vForca = smoothstep(0.0, 0.06, f) * pow(1.0 - f, 1.5) * step(idade, uTempo - boca.w);
        vec4 v = viewMatrix * vec4(c, 1.0); v.xy += position.xy * 2.0 * r * step(0.001, vForca); v.z += r * 0.5;
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: LUZ_DA_HORA + RUIDO + /* glsl */ `
      uniform float uTempo, uCinza; varying vec2 vUv; varying float vForca, vSemente, vTom;
      void main() {
        float d = length(vUv), n = ru(vec3(vUv * 1.7 + vSemente, uTempo * 0.35)) * 0.65 + ru(vec3(vUv * 4.1 - vSemente, uTempo * 0.5)) * 0.35;
        float a = smoothstep(1.0, 0.1, d + (n - 0.5) * 0.9) * vForca * mix(0.42, 0.55, vTom);
        if (a < 0.004) discard;
        gl_FragColor = vec4(uLuz * mix(vec3(0.80, 0.81, 0.82), vec3(0.42, 0.42, 0.44), vTom) * (0.86 + 0.28 * vUv.y * 0.5 + 0.14 * n), a);
        #include <colorspace_fragment>
      }`,
  })
  const malha = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, 1)
  malha.frustumCulled = false
  malha.renderOrder = 5
  let bocas = [], attr = null
  return {
    malha,
    // bocas: [{ obra, x, y, z, escura }]
    moldar(lista) {
      bocas = lista.map((b) => ({ ...b, desde: null }))
      const g = new THREE.InstancedBufferGeometry()
      g.setAttribute('position', malha.geometry.attributes.position); g.setIndex(malha.geometry.index)
      attr = new THREE.InstancedBufferAttribute(new Float32Array(bocas.length * TUFOS * 4), 4)
      const jeito = new Float32Array(bocas.length * TUFOS * 2)
      bocas.forEach((b, i) => { for (let k = 0; k < TUFOS; k++) { attr.setXYZW(i * TUFOS + k, b.x, b.y, b.z, 1e9); jeito.set([k / TUFOS, b.escura ? 1 : 0], (i * TUFOS + k) * 2) } })
      g.setAttribute('boca', attr)
      g.setAttribute('jeito', new THREE.InstancedBufferAttribute(jeito, 2))
      malha.geometry.dispose()
      malha.geometry = g
      malha.count = bocas.length * TUFOS
      malha.visible = bocas.length > 0
    },
    atualizar(pronta, agora, ja) {
      bocas.forEach((b, i) => {
        const sim = pronta(b.obra)
        if (sim === (b.desde !== null)) return
        b.desde = sim ? agora - (ja ? 60 : 0) : null
        for (let k = 0; k < TUFOS; k++) attr.setW(i * TUFOS + k, b.desde ?? 1e9)
        attr.needsUpdate = true
      })
    },
  }
}
