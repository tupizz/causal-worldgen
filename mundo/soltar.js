// Some buffers belong to many shapes at once (the grid of the land, the card of the plants). Freeing one shape must leave them alone.
const DIVIDIDOS = new Set()
export const dividir = (b) => { DIVIDIDOS.add(b); return b }
export function soltar(g) {
  for (const [k, a] of Object.entries(g.attributes)) if (DIVIDIDOS.has(a)) g.deleteAttribute(k)
  if (DIVIDIDOS.has(g.index)) g.setIndex(null)
  g.dispose()
}
