// Clouds with volume: a layer high above the hills, walked through along the line of sight into a small picture that is laid over the world.
// Nothing of them near the ground; they gather as the camera rises. Their shape is the one in `ar.js`, so their shadows are theirs.
import * as THREE from 'three'
import { RUIDO } from '../cena/glsl.js'
import { LUZES } from '../cena/dia.js'
import { AR, NUVENS, ALTURA_NUVEM } from './ar.js'

const cheia = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); return g }
const VERTICE = 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }'

export function criarNuvens(renderer, uni, { pequeno }) {
  const passos = pequeno ? 11 : 14, divide = pequeno ? 5 : 4, LADO = pequeno ? 160 : 256
  const alvo = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }), deVolta = new THREE.Matrix4(), tam = new THREE.Vector2(), olho = new THREE.OrthographicCamera()
  // Where there is cloud, drawn once a frame on a small map of the ground in sight: walking through the volume only reads it.
  const mapa = new THREE.WebGLRenderTarget(LADO, LADO, { depthBuffer: false }), area = { value: new THREE.Vector4() }
  const cobrir = new THREE.ShaderMaterial({
    uniforms: { ...uni, uArea: area }, depthTest: false, depthWrite: false, vertexShader: VERTICE,
    fragmentShader: RUIDO + AR + 'uniform vec4 uArea; varying vec2 vUv; void main() { float n = fartura(uArea.xy + vUv / uArea.zw); gl_FragColor = vec4(smoothstep(0.54, 0.66, n), smoothstep(0.55, 0.76, n), 0.0, 1.0); }',
  })
  cobrir.customProgramCacheKey = () => 'mundo-nuvem-mapa'
  const volume = new THREE.ShaderMaterial({
    uniforms: { ...uni, ...LUZES, uCobre: { value: mapa.texture }, uArea: area, uDeVolta: { value: deVolta }, uDirecao: { value: new THREE.Vector3() }, uForca: { value: 0 } },
    depthTest: false, depthWrite: false, vertexShader: VERTICE,
    fragmentShader: RUIDO + AR + /* glsl */ `
      uniform mat4 uDeVolta; uniform vec3 uDirecao, uSol, uLuzNuvem; uniform float uForca; uniform sampler2D uCobre; uniform vec4 uArea; varying vec2 vUv;
      vec2 cobre(vec2 p) { return textureLod(uCobre, (p - uArea.xy) * uArea.zw, 0.0).rg; } // whether there is cloud, and how full
      // How thick the cloud is at a point of the layer. A flat base and a round top that stands higher the fuller the cloud, so a
      // small one stays low and broad; knobs swell it on every side and its last metres come apart in wisps.
      float densa(vec3 p, float fino) {
        float h = (p.y - ${NUVENS.base.toFixed(1)}) / ${(NUVENS.topo - NUVENS.base).toFixed(1)};
        if (h <= 0.0 || h >= 1.0) return 0.0;
        vec2 m = cobre(p.xz);
        if (m.r <= 0.0) return 0.0;
        float cume = h / (0.2 + 0.78 * m.g), corpo = min(m.r, 1.0 - cume * cume) - smoothstep(0.1, 0.0, h);
        vec3 q = p - vec3(0.94, 0.0, 0.34) * uAr.w * 2.4;
        if (fino < 0.5) return clamp(corpo * 1.5 - 0.3, 0.0, 1.0); // towards the sun the grain does not matter
        // Folded noise: round swellings parted by sharp creases.
        float gomo = abs(ru(q * 0.062 + vec3(0.0, uAr.w * 0.014, 0.0)) * 2.0 - 1.0) * 0.7 + abs(ru(q * 0.13 + 0.37) * 2.0 - 1.0) * 0.3;
        float x = corpo * 1.3 + gomo * 1.35 - 0.74;
        if (x < 0.45) x -= (ru(q * 0.34 + 0.61) - 0.35) * 0.45; // wisps, only out where it is thin
        return clamp(x * 2.2, 0.0, 1.0);
      }
      void main() {
        vec4 perto = uDeVolta * vec4(vUv * 2.0 - 1.0, -1.0, 1.0);
        vec3 o = perto.xyz / perto.w, d = uDirecao;
        float t = (${NUVENS.topo.toFixed(1)} - o.y) / d.y, passo = ${(NUVENS.topo - NUVENS.base).toFixed(1)} / -d.y / ${passos}.0;
        // Clear sky above this point of the picture: nothing to walk through.
        if (cobre(o.xz + d.xz * t).r + cobre(o.xz + d.xz * (t + passo * ${(passos / 3).toFixed(1)})).r + cobre(o.xz + d.xz * (t + passo * ${(passos * 2 / 3).toFixed(1)})).r + cobre(o.xz + d.xz * (t + passo * ${passos}.0)).r <= 0.0) { gl_FragColor = vec4(0.0); return; }
        vec3 soma = vec3(0.0); float resto = 1.0; bool achou = false;
        for (int i = 0; i <= ${passos}; i++) {
          vec3 p = o + d * t;
          float q = densa(p, 1.0);
          if (q <= 0.0) { t += passo; continue; }
          // The first touch: close in on the edge and walk on from there, or the steps would show as stripes on it.
          if (!achou) {
            float fora = t - passo;
            for (int j = 0; j < 3; j++) { float meio = (fora + t) * 0.5; if (densa(o + d * meio, 1.0) > 0.0) t = meio; else fora = meio; }
            t += passo * 0.35; achou = true; continue;
          }
          t += passo;
          // What lies between this puff and the sun darkens it; the side turned to it shines, the belly stays grey.
          float ao = densa(p + uSol * 3.0, 1.0), sombra = ao${pequeno ? ' * 2.0' : ' * 1.2 + densa(p + uSol * 11.0, 0.0) * 1.3'};
          float h = (p.y - ${NUVENS.base.toFixed(1)}) / ${(NUVENS.topo - NUVENS.base).toFixed(1)};
          vec3 cor = mix(vec3(0.34, 0.43, 0.60), vec3(0.93, 0.92, 0.89), exp(-sombra * 1.3) * (0.3 + 0.7 * h)) + vec3(0.20, 0.17, 0.11) * clamp(q - ao, 0.0, 1.0);
          float tapa = 1.0 - exp(-q * passo * 0.42); // by the length walked, so the number of steps does not change how thick it looks
          soma += resto * tapa * cor; resto *= 1.0 - tapa;
          if (resto < 0.03) break;
        }
        gl_FragColor = vec4(soma * uLuzNuvem, 1.0 - resto) * uForca;
      }`,
  })
  volume.customProgramCacheKey = () => 'mundo-nuvem-volume'
  const tela = new THREE.ShaderMaterial({
    uniforms: { uMapa: { value: alvo.texture } }, depthTest: false, depthWrite: false, transparent: true, vertexShader: VERTICE,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    fragmentShader: `uniform sampler2D uMapa; varying vec2 vUv; void main() { vec4 c = texture2D(uMapa, vUv); if (c.a < 0.004) discard; gl_FragColor = linearToOutputTexel(vec4(c.rgb / c.a, 1.0)) * c.a; }`,
  })
  tela.customProgramCacheKey = () => 'mundo-nuvem-tela'
  const geo = cheia(), marcha = new THREE.Mesh(geo, volume), manto = new THREE.Mesh(geo, tela)
  marcha.frustumCulled = manto.frustumCulled = false
  // The last thing of the world's own picture: laid over it without the card having to put the screen away and take it back.
  manto.renderOrder = 1e6; manto.visible = false; manto.raycast = () => {}
  const sobe = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
  // While the camera stands still a cloud moves less than half a point from one frame to the next: every other frame is enough.
  const pintada = new THREE.Matrix4(); let forcaPintada = -1, horaPintada = 0, pulou = false
  const nuvens = {
    altura: ALTURA_NUVEM, desligadas: false, semSombra: false, manto,
    // Before the picture of the world: the small picture of the clouds, which `manto` then lays over it.
    // The maps of height and climate are drawings, not places: no weather over them.
    preparar(camera, vista) {
      const forca = 0.96 * sobe(44, 66, vista.alt) * Math.max(0, 1 - uni.uRelevo.value - uni.uClima.value)
      manto.visible = forca > 0 && !nuvens.desligadas
      if (!manto.visible) return
      renderer.getDrawingBufferSize(tam).divideScalar(divide).ceil()
      const outroTamanho = alvo.width !== tam.x || alvo.height !== tam.y
      if (outroTamanho) alvo.setSize(tam.x, tam.y)
      camera.updateMatrixWorld()
      deVolta.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse)
      const hora = uni.uAr.value.w, quieta = !outroTamanho && forca === forcaPintada && Math.abs(hora - horaPintada) < 0.1 && pintada.equals(deVolta)
      if ((pulou = quieta && !pulou)) return
      pintada.copy(deVolta); forcaPintada = forca; horaPintada = hora
      volume.uniforms.uDirecao.value.set(0, 0, -1).applyQuaternion(camera.quaternion); volume.uniforms.uForca.value = forca
      // The map covers the ground in sight and the slant of the lines of sight through the layer, in whole texels so it does not crawl.
      const lado = vista.alt * 6 + 200, texel = lado / LADO
      area.value.set(Math.floor((vista.x - lado / 2) / texel) * texel, Math.floor((vista.z - lado / 2) / texel) * texel, 1 / lado, 1 / lado)
      marcha.material = cobrir; renderer.setRenderTarget(mapa); renderer.render(marcha, olho); marcha.material = volume
      renderer.setRenderTarget(alvo); renderer.render(marcha, olho); renderer.setRenderTarget(null)
    },
  }
  return nuvens
}
