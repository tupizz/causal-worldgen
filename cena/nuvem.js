// The shadows of drifting clouds over a village seen from near: a veil laid over the picture that darkens whatever stands there,
// ground, roofs, trees and people alike. The clouds themselves pass high above the camera.
import * as THREE from 'three'
import { RUIDO } from './glsl.js'

export function criarSombraDeNuvem(uni) {
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
  const mat = new THREE.ShaderMaterial({
    uniforms: { uRuido: uni.uRuido, uTempo: uni.uTempo }, transparent: true, depthTest: false, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: /* glsl */ `
      varying vec3 vPerto, vLonge;
      void main() {
        mat4 volta = inverse(projectionMatrix * viewMatrix);
        vec4 a = volta * vec4(position.xy, -1.0, 1.0), b = volta * vec4(position.xy, 1.0, 1.0);
        vPerto = a.xyz / a.w; vLonge = b.xyz / b.w;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }`,
    fragmentShader: RUIDO + /* glsl */ `
      uniform float uTempo; varying vec3 vPerto, vLonge;
      void main() {
        // The point of the village under this pixel, a little above the ground: the shadows are so wide that height barely matters.
        vec2 p = mix(vPerto, vLonge, (1.0 - vPerto.y) / (vLonge.y - vPerto.y)).xz, q = p - vec2(0.94, 0.34) * uTempo * 1.4;
        float n = ru(vec3(q * 0.045, uTempo * 0.008)) * 0.68 + ru(vec3(q * 0.12 + 7.0, uTempo * 0.015 + 3.0)) * 0.32;
        float s = smoothstep(0.54, 0.72, n) * (1.0 - smoothstep(0.84, 1.02, length(p / vec2(24.0, 22.2))));
        gl_FragColor = vec4(mix(vec3(1.0), vec3(0.84, 0.87, 0.92), s), 1.0);
      }`,
  })
  const malha = new THREE.Mesh(geo, mat)
  malha.frustumCulled = false; malha.renderOrder = 1e6; malha.raycast = () => {}
  return malha
}
