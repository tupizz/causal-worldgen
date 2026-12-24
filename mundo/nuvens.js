// Clouds with volume: a layer high above the hills, walked through along the line of sight into a small picture that is laid over the world.
// Nothing of them near the ground; they gather as the camera rises. Their shape is the one in `ar.js`, so their shadows are theirs.
import * as THREE from 'three'
import { RUIDO } from '../cena/glsl.js'
import { AR, NUVENS, ALTURA_NUVEM } from './ar.js'

const cheia = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); return g }
const VERTICE = 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }'

export function criarNuvens(renderer, uni, { pequeno }) {
  const passos = pequeno ? 8 : 10, divide = pequeno ? 8 : 6, LADO = pequeno ? 160 : 256
  const alvo = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }), deVolta = new THREE.Matrix4(), tam = new THREE.Vector2(), olho = new THREE.OrthographicCamera()
  // Where there is cloud, drawn once a frame on a small map of the ground in sight: walking through the volume only reads it.
  const mapa = new THREE.WebGLRenderTarget(LADO, LADO, { depthBuffer: false }), area = { value: new THREE.Vector4() }
  const cobrir = new THREE.ShaderMaterial({
    uniforms: { ...uni, uArea: area }, depthTest: false, depthWrite: false, vertexShader: VERTICE,
    fragmentShader: RUIDO + AR + 'uniform vec4 uArea; varying vec2 vUv; void main() { gl_FragColor = vec4(nuvemEm(uArea.xy + vUv / uArea.zw), 0.0, 0.0, 1.0); }',
  })
  cobrir.customProgramCacheKey = () => 'mundo-nuvem-mapa'
  const volume = new THREE.ShaderMaterial({
    uniforms: { ...uni, uCobre: { value: mapa.texture }, uArea: area, uDeVolta: { value: deVolta }, uDirecao: { value: new THREE.Vector3() }, uForca: { value: 0 } },
    depthTest: false, depthWrite: false, vertexShader: VERTICE,
    fragmentShader: RUIDO + AR + /* glsl */ `
      uniform mat4 uDeVolta; uniform vec3 uDirecao, uSol; uniform float uForca; uniform sampler2D uCobre; uniform vec4 uArea; varying vec2 vUv;
      float cobre(vec2 p) { return textureLod(uCobre, (p - uArea.xy) * uArea.zw, 0.0).r; }
      // How thick the cloud is at a point of the layer: flat below, heaped above, its rim eaten by smaller noise.
      float densa(vec3 p, float fino) {
        float h = (p.y - ${NUVENS.base.toFixed(1)}) / ${(NUVENS.topo - NUVENS.base).toFixed(1)}, c = cobre(p.xz);
        if (c <= 0.0 || h <= 0.0 || h >= 1.0) return 0.0;
        float monte = c * 1.5 - smoothstep(0.0, 1.0, h) * 1.05 - smoothstep(0.14, 0.0, h) * 0.5;
        vec3 q = p - vec3(0.94, 0.0, 0.34) * uAr.w * 2.4;
        float roi = fino > 0.5 ? ru(q * 0.075 + vec3(0.0, uAr.w * 0.02, 0.0)) * 0.65 + ru(q * 0.19) * 0.35 : 0.5; // towards the sun the grain does not matter
        return clamp((monte - (1.0 - roi) * 0.85) * 2.4, 0.0, 1.0);
      }
      void main() {
        vec4 perto = uDeVolta * vec4(vUv * 2.0 - 1.0, -1.0, 1.0);
        vec3 o = perto.xyz / perto.w, d = uDirecao;
        float t = (${NUVENS.topo.toFixed(1)} - o.y) / d.y, passo = ${(NUVENS.topo - NUVENS.base).toFixed(1)} / -d.y / ${passos}.0;
        t += passo * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584))));
        // Clear sky above this point of the picture: nothing to walk through.
        if (cobre(o.xz + d.xz * t) + cobre(o.xz + d.xz * (t + passo * ${(passos / 3).toFixed(1)})) + cobre(o.xz + d.xz * (t + passo * ${(passos * 2 / 3).toFixed(1)})) + cobre(o.xz + d.xz * (t + passo * ${passos}.0)) <= 0.0) { gl_FragColor = vec4(0.0); return; }
        vec3 soma = vec3(0.0); float resto = 1.0;
        for (int i = 0; i < ${passos}; i++) {
          vec3 p = o + d * (t + passo * float(i));
          float q = densa(p, 1.0);
          if (q <= 0.0) continue;
          // What lies between this puff and the sun darkens it; deep inside and underneath stay grey.
          float sombra = densa(p + uSol * 5.0, 0.0)${pequeno ? ' * 2.2' : ' * 1.4 + densa(p + uSol * 16.0, 0.0) * 1.4'};
          float h = (p.y - ${NUVENS.base.toFixed(1)}) / ${(NUVENS.topo - NUVENS.base).toFixed(1)};
          vec3 cor = mix(vec3(0.42, 0.50, 0.66), vec3(1.0, 0.975, 0.93), exp(-sombra * 1.5) * (0.35 + 0.65 * h)) + vec3(0.04, 0.06, 0.09) * h;
          float tapa = 1.0 - exp(-q * passo * 0.16); // by the length walked, so the number of steps does not change how thick it looks
          soma += resto * tapa * cor; resto *= 1.0 - tapa;
          if (resto < 0.03) break;
        }
        gl_FragColor = vec4(soma, 1.0 - resto) * uForca;
      }`,
  })
  volume.customProgramCacheKey = () => 'mundo-nuvem-volume'
  const tela = new THREE.ShaderMaterial({
    uniforms: { uMapa: { value: alvo.texture }, uClaro: { value: new THREE.Vector2(1, 0) } }, depthTest: false, depthWrite: false, transparent: true, vertexShader: VERTICE,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    fragmentShader: `uniform sampler2D uMapa; uniform vec2 uClaro; varying vec2 vUv; void main() { vec4 c = texture2D(uMapa, vUv); if (c.a < 0.004) discard;
      // Where the eye rests the clouds part, more the closer it is: what is being looked at stays in sight.
      vec2 d = (vUv - 0.5) * vec2(uClaro.x, 1.0) * 2.0; float a = c.a * mix(1.0 - uClaro.y, 1.0, smoothstep(0.35, 1.15, length(d * vec2(0.75, 1.0)))); gl_FragColor = linearToOutputTexel(vec4(c.rgb / c.a, 1.0)) * a; }`,
  })
  tela.customProgramCacheKey = () => 'mundo-nuvem-tela'
  const geo = cheia(), marcha = new THREE.Mesh(geo, volume), manto = new THREE.Mesh(geo, tela)
  marcha.frustumCulled = manto.frustumCulled = false
  const sobe = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
  const nuvens = {
    altura: ALTURA_NUVEM, desligadas: false, semSombra: false,
    // Over what is already on the screen. The maps of height and climate are drawings, not places: no weather over them.
    desenhar(camera, vista) {
      const forca = 0.88 * sobe(44, 100, vista.alt) * Math.max(0, 1 - uni.uRelevo.value - uni.uClima.value)
      if (forca <= 0 || nuvens.desligadas) return
      renderer.getDrawingBufferSize(tam).divideScalar(divide).ceil()
      if (alvo.width !== tam.x || alvo.height !== tam.y) alvo.setSize(tam.x, tam.y)
      deVolta.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); volume.uniforms.uDirecao.value.set(0, 0, -1).applyQuaternion(camera.quaternion); volume.uniforms.uForca.value = forca
      tela.uniforms.uClaro.value.set(camera.aspecto ?? tam.x / tam.y, 0.92 - 0.37 * sobe(60, 150, vista.alt))
      // The map covers the ground in sight and the slant of the lines of sight through the layer, in whole texels so it does not crawl.
      const lado = vista.alt * 6 + 200, texel = lado / LADO
      area.value.set(Math.floor((vista.x - lado / 2) / texel) * texel, Math.floor((vista.z - lado / 2) / texel) * texel, 1 / lado, 1 / lado)
      marcha.material = cobrir; renderer.setRenderTarget(mapa); renderer.render(marcha, olho); marcha.material = volume
      const auto = renderer.autoClear
      renderer.setRenderTarget(alvo); renderer.render(marcha, olho); renderer.setRenderTarget(null)
      renderer.autoClear = false; renderer.render(manto, olho); renderer.autoClear = auto
    },
  }
  return nuvens
}
