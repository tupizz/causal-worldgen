// Where the sun stands and how steep the camera looks down: the only place that says so. No Three.js here, as the workers that
// put the faces of a building in order read it too, and a face they leave out for one sun is missing under another.
// Study only: the hour is chosen when the page is built (ferramentas/estudo-horas.mjs).
export const HORA = 'dia'
const [x, y, z] = { dia: [-0.47, 1, 0.585], amanhecer: [-1.5, 0.62, 0.35], dourada: [1.35, 0.62, 0.15], noite: [-0.47, 1, 0.585] }[HORA], longe = Math.hypot(x, y, z)
export const RUMO_DO_SOL = [x / longe, y / longe, z / longe]
export const ELEVACAO = Math.atan(Math.SQRT1_2) // true isometric
