// Shader pieces shared by the stones, the ground and the water.
// Things outside the building work (people, stakes, stock) follow the grey switch too.
export function acinzar(mat, uni) {
  mat.customProgramCacheKey = () => 'acinza'
  mat.onBeforeCompile = (s) => {
    s.uniforms.uCinza = uni.uCinza
    s.fragmentShader = 'uniform float uCinza;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)) * 0.7 + 0.16), uCinza);')
  }
  return mat
}

export const RUIDO = /* glsl */ `
  float sorte(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  uniform highp sampler3D uRuido;
  float ru(vec3 x) { vec3 i = floor(x), f = fract(x); return textureLod(uRuido, (i + f * f * (3.0 - 2.0 * f) + 0.5) / 64.0, 0.0).r; }
`
// How closed in a point is: looks up a coarse 3D map of what is already built around it.
export const OCUPA = /* glsl */ `
  uniform highp sampler3D uOcupa; uniform vec3 uOrigem, uTamanho;
  float cheio(vec3 p, float nivel) { vec3 q = (p - uOrigem) / uTamanho; return q.x < 0.0 || q.y < 0.0 || q.z < 0.0 || q.x > 1.0 || q.y > 1.0 || q.z > 1.0 ? 0.0 : textureLod(uOcupa, q, nivel).r; }
  float aberto(vec3 p, vec3 n) {
    vec3 a = normalize(abs(n.y) > 0.7 ? vec3(1.0, 0.0, 0.3) : vec3(0.0, 1.0, 0.0)), t = normalize(cross(n, a)), b = cross(n, t);
    float s = 0.0;
    for (int i = 0; i < 4; i++) {
      vec3 d = normalize(n + (i == 0 ? t : i == 1 ? -t : i == 2 ? b : -b) * 0.9);
      s += cheio(p + n * 0.1 + d * 0.38, 0.0) * 0.55 + cheio(p + n * 0.1 + d * 0.95, 1.3) * 0.5;
    }
    return 1.0 / (1.0 + s * 0.62);
  }
`
