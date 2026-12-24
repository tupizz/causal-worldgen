// The engine speaks Portuguese or English. Every sentence keeps both side by side, where it is made:
//   diz('Poço', 'Well')
// Only words depend on it: ids, lot types and the names of villages, rivers and lakes are the same in both, and so is the world.
export function falar(lingua = 'pt') {
  const en = lingua === 'en', diz = (pt, ingles) => (en ? ingles : pt)
  diz.en = en
  // One decimal place, with the mark each language uses.
  diz.um = (v) => (en ? v.toFixed(1) : v.toFixed(1).replace('.', ','))
  return diz
}
