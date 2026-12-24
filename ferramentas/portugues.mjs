// Finds Portuguese left in English text. Proper names (villages, rivers, lakes) stay Portuguese on purpose, so they are
// taken out first; what is left may have no accented letters and none of the words below, none of which is also English.
const PALAVRAS = 'aqui aos até bem bosque braço cada caminho campo cana canteiro carroça casa chão chega com como da das de desde desce dia do dos ela ele em entre era essa este estrada faz fica fim floresta forno fundo gente hora lenha lote longe mais mata menino menina moinho morador moradora mundo nada não nas nem nos obra obras onde outra outro para parede pasto pau pedra pela pelo perto poço pode pois ponte porque praça qual quando quem rio roda rua sai sem sempre ser sobre sua tem terra torre toda todo uma vai vem vez vila volta aldeia horta feno barco barraca igreja sobrado colheita pausar continuar nova novo cinza colorir montar ajuda pedir contratar moedas construtores pronta equipe completa ajustes camadas relevo clima estradas casas plantas fechar girar esquerda direita'.split(' ')
const SOLTAS = new RegExp(`(^|[^\\p{L}’'-])(${PALAVRAS.join('|')})(?![\\p{L}’'-])`, 'iu')
export function portugues(texto, nomes = []) {
  let t = texto
  for (const n of [...nomes].sort((a, b) => b.length - a.length)) t = t.replaceAll(n, 'X')
  return t.match(/\p{L}*[àáâãçéêíóôõú]\p{L}*/iu)?.[0] ?? t.match(SOLTAS)?.[2] ?? t.match(/\d,\d/)?.[0] ?? null
}
