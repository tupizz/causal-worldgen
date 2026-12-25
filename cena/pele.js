// The skin of what is built: a normal map for each kind of material, drawn by the program itself when the page opens. Each layer is
// seamless and keeps, per point, the slant of its surface (two numbers), a tone and a height, like the ground in `solo.js`.
// The slant is worked out here, from the drawing itself, so it is the same from any distance and at any zoom; the card blurs it as it
// gets smaller than a point of the screen, so far relief lies down flat and does not sparkle.
import { emCamadas } from './texturas.js'
import { pintarPele, PELE, N, METROS } from './pintar-pele.js'

export { PELE } from './pintar-pele.js'
// `dados` is null when a worker is still painting them.
export const texturaDaPele = (dados = pintarPele()) => emCamadas(dados, N, Object.keys(PELE).length)

// Turns the normal by the climb of the relief from one point of the screen to the next, across and up. A triangle is flat and the
// camera has no perspective, so how a place changes between two points is exact, and the relief leans the same way at any zoom and
// whichever way the light comes from. Differences of the height itself come in blocks of four points, and change with the zoom.
export const RELEVAR = /* glsl */ `
  vec3 relevar(vec3 normal, float hx, float hy) {
    vec3 px = dFdx(vViewPosition), py = dFdy(vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1);
    return normalize(abs(det) * normal + sign(det) * (hx * r1 + hy * r2));
  }
`
// For shaders. `fio` is a place on a solid measured along its grain, `fx` and `fy` how it changes from one point of the screen to the
// next and `face` the way the surface looks, all along the grain. Answers [tone, height], both around 0.5, and adds the climb of the
// surface to `sobe`. Every solid starts at a place of its own (cena/gravar.js), so no two show the same piece of the drawing.
export const PELES = /* glsl */ `
  // The same for a solid, whose place \`p\` in metres changes by \`px\` from one point of the screen to the next. Without perspective that
  // step and the normal say how wide a point is, and the rest follows, so nothing more has to be carried across its many triangles.
  vec3 relevarReta(vec3 n, vec3 px, float hx, float hy) {
    vec2 h = vec2(hx, hy) / max(1e-6, length(px) * abs(n.z) / max(1e-4, length(n.xz)));
    return normalize(n * (1.0 + dot(h, n.xy)) - vec3(h, 0.0));
  }
  uniform highp sampler2DArray uPele;
  vec2 pele(int c, vec3 fio, vec3 fx, vec3 fy, vec3 face, float forca, inout vec3 sobe) {
    if (uPixel > 0.07) return vec2(0.5);
    vec3 q = abs(face); int lado = q.x > max(q.y, q.z) ? 0 : q.y > q.z ? 1 : 2; const float s = ${(1 / METROS).toFixed(5)};
    vec2 p = lado == 0 ? fio.zy : lado == 1 ? fio.xz : fio.xy, px = lado == 0 ? fx.zy : lado == 1 ? fx.xz : fx.xy, py = lado == 0 ? fy.zy : lado == 1 ? fy.xz : fy.xy;
    vec4 t = textureGrad(uPele, vec3(p * s, float(c)), px * s, py * s); vec2 g = (t.rg * 255.0 - 127.5) / 127.0 * forca;
    sobe += lado == 0 ? vec3(0.0, g.y, g.x) : lado == 1 ? vec3(g.x, 0.0, g.y) : vec3(g, 0.0);
    return t.ba;
  }
`
