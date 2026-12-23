# Torres em ruínas

Abra `torres-em-ruinas.html` com duplo clique.
Arraste para girar, espaço pausa, `n` gera outra torre, setas trocam entre as seis prontas.
`?semente=777` no endereço abre sempre a mesma torre.

- `gerador/`: a receita, sem Three.js. É a parte que iria para o Unity.
- `cena/`: luz, sombra, água, câmera e tela.
- `npm run build` refaz o HTML.
- `npm run conferir` procura peça flutuando ou fora de ordem em 306 torres.
- `node ferramentas/testar-pagina.mjs` usa a página como uma pessoa usaria.
- `npm run video` grava as seis torres.

## Mundo sem fim (o motor)

`mundo.html` abre com dois cliques e mostra um mundo que não acaba.
Cada coisa tem uma causa, e a ordem é sempre a mesma: relevo, água, clima, vilas, estradas, casas, plantas, moradores.
Toque em qualquer ponto para saber por que aquilo está ali.
`#m=7` no endereço abre sempre o mesmo mundo; `&agua=80&serra=30&mata=50&gente=60` mudam os ajustes.

O motor está em `engine/` e não desenha nada, então serve também para outro jogo:

```js
import { criarEngine } from './engine/engine.js'
const mundo = criarEngine({ semente: 7, ajustes: { agua: 0.6 } })
mundo.solo(x, z)      // altura do chão
mundo.porque(x, z)    // o que há ali e por quê
mundo.vilas(x, z, 300).map(mundo.planta)   // vilas por perto e seus lotes
```

- `nucleo.js`: sorteio pelo lugar e as camadas, calculadas só quando alguém pergunta.
- `terra.js` (relevo, rios, lagos, clima, rocha), `povo.js` (vilas, estradas, pontes, lotes), `mato.js` (plantas), `gente.js` (quem vai aonde), `porque.js` (as explicações), `construir.js` (as peças de cada construção).
- `regras.js`: o que uma vila pode ter, onde cada coisa gosta de ficar e por quê. Para ensinar algo novo ao motor, acrescente uma entrada ali.
- `mundo/`: a página. O cálculo pesado roda em ajudantes separados (`oficina.js`), para a tela não travar.
- Vista de longe: `mundo/retratos.js` fotografa cada construção pronta no ângulo da câmera e mostra a foto no lugar do modelo, com a distância de cada ponto guardada, para as árvores passarem na frente e atrás.
  `mundo/ar.js` põe a sombra das nuvens e a névoa do fundo, que crescem conforme a câmera sobe.
- `node ferramentas/conferir-mundo.mjs 12 500` confere 12 mundos a partir do número 500: rios, pontes, estradas, casas, moradores e os números das explicações.
- `node ferramentas/testar-mundo.mjs` usa a página como uma pessoa usaria, também em tamanho de celular. Com `longe` confere só a vista de longe e com `fluidez` mede os quadros por segundo.

## Vila inteira

`vila.html` abre com dois cliques e monta uma vila completa: igreja, dois moinhos, ponte, praça, casas, hortas e uma torre em ruínas.
O botão Cinza tira a cor e Colorir devolve.
O gerador está em `gerador/vila.js` (planta da vila e relevo), `gerador/obras.js` (construções), `gerador/oficios.js` (o trabalho de cada casa), `gerador/flora.js` (29 espécies de planta) e `gerador/materiais.js` (cores).
O desenho está em `cena/mundo.js`, que junta `chao.js` (terra, grama e pedrinhas), `materia.js` (pedra, telha, madeira, palha, vidro), `plantas-vivas.js`, `agua.js` e `fumaca.js`.
Nada disso usa imagem pronta: toda textura é calculada.

`bancada.html` mostra cada planta de perto.

- `node ferramentas/build.mjs` refaz as páginas. Com nomes no fim (`vila.html construtor.html`), refaz só essas.
- `node ferramentas/fotos-vila.mjs` tira as fotos.
- `node ferramentas/testar-vila.mjs` usa a página como uma pessoa usaria.
- `node ferramentas/conferir-vila.mjs 32` confere a geometria de várias vilas.

## Jogo do construtor

`construtor.html` abre com dois cliques.
Você anda pelo mapa, as obras sobem quando você chega perto, os vizinhos ajudam por 20 segundos e os contratados ficam para sempre.

- `jogo/simulacao.js` e `jogo/mapa.js` são as regras (ritmo, moedas, caminhos) e não dependem do Three.js. Os números para calibrar estão em `REGRAS`.
- `jogo/jogo.js` desenha, `jogo/bonecos.js` são os moradores e construtores (cada um com altura, roupa, chapéu e ferramenta próprios) e `jogo/canteiro.js` são as pilhas de material, que diminuem conforme a obra sobe.
- `node ferramentas/conferir-jogo.mjs 32` joga partidas inteiras sem tela e confere as regras a cada passo.
- `node ferramentas/testar-jogo.mjs` joga a página com teclado, mouse e toque. Com `uso` roda só os passos e com `fluidez` só a medida de quadros por segundo; `testar-vila.mjs` aceita o mesmo.
- `node ferramentas/video-jogo.mjs 3` grava uma partida.
