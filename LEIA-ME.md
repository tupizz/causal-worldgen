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
- `terra.js` (relevo, rios, lagos, clima, rocha), `povo.js` (vilas, estradas, pontes, lotes), `mato.js` (plantas), `gente.js` (o dia de cada morador), `andar.js` (por onde se pode andar), `obra.js` (as etapas de uma obra), `crescer.js` (a vila que aumenta), `porque.js` (as explicações), `construir.js` (as peças de cada construção).
- `regras.js`: o que uma vila pode ter, onde cada coisa gosta de ficar e por quê. Para ensinar algo novo ao motor, acrescente uma entrada ali.
- `mundo/`: a página. O cálculo pesado roda em ajudantes separados (`oficina.js`), para a tela não travar.
- Vista de longe: `mundo/retratos.js` fotografa cada construção pronta no ângulo da câmera e mostra a foto no lugar do modelo, com a distância de cada ponto guardada, para as árvores passarem na frente e atrás.
  `mundo/ar.js` diz onde há nuvem, põe a sombra delas no chão e a névoa do fundo, que crescem conforme a câmera sobe.
- Nuvens: `mundo/nuvens.js` desenha o volume numa imagem pequena antes do mundo e a deita por cima como o último objeto da cena.
  Trocar de alvo depois da imagem principal custa várias vezes mais na placa, então não mude essa ordem.
  Perto do meio da vista elas encolhem em flocos, para a vila continuar à vista.
- Chão: `cena/solo.js` calcula sete materiais (capim, trevo, terra, areia, lama, pedra, folhas) e `mundo/terreno.js` escolhe e mistura os três mais fortes de cada ponto.
- Água: `mundo/aguas.js` dá cor pela profundidade, correnteza, brilho do sol e espuma onde há causa (pilar, roda, cais, pedra, praia).
  `mundo/reflexo.js` fotografa casas e árvores de cabeça para baixo, só de perto e quando a vista muda.
- Desempenho: `node ferramentas/medir-mundo.mjs antes.html mundo.html` compara duas versões cena por cena, em rodadas alternadas, com a placa e o processador 4x mais lento (`--rodadas`, `--cenas longe`, `--partes`).
  Compare sempre assim, porque o tempo solto varia muito com a máquina cheia.
  `ferramentas/orcamento.mjs` diz quanto cada parte do mundo pode custar.
- `node ferramentas/conferir-mundo.mjs 12 500` confere 12 mundos a partir do número 500: rios, pontes, estradas, casas, moradores e os números das explicações.
- `node ferramentas/testar-mundo.mjs` usa a página como uma pessoa usaria, também em tamanho de celular.
  Com `longe` confere só a vista de longe, com `chao`, `agua`, `nuvens` e `desempenho` só cada uma dessas partes, com `construtor` a sombra das nuvens no jogo, e com `fluidez` mede os quadros por segundo.

### Moradores e obras

- Cada morador tem casa, ofício e um dia: sai, trabalha com o gesto do ofício, busca e leva coisas, para para conversar e descansa.
  Toque nele para saber o que está fazendo agora e por quê.
- A vila cresce nos lotes que a semente e `regras.js` reservam, até seis por vila.
  Os moradores buscam madeira, pedra, barro, areia e palha onde existem, levam ao canteiro e constroem em 15 etapas, do lote marcado ao canteiro limpo.
  Uma casa leva de 10 a 20 minutos, e a pronta ganha morador antes de a próxima começar.
- Toque na obra para ver a etapa, o que falta, o que há no monte e quem trabalha nela.
- Os dias e as obras são calculados pela semente e pelo relógio do mundo, então o mesmo endereço dá o mesmo resultado.
  Só o tempo passado fica guardado, no próprio aparelho; se o navegador não deixar, a página começa do início.
- O desenho está em `mundo/moradores.js` e `mundo/canteiros.js`, e os bonecos em `jogo/bonecos.js`.
- A aparência de cada morador sai da semente: corpo, idade, pele, rosto, cabelo, barba, roupa e acessórios, e ninguém da mesma vila sai como cópia.
- O pé que apoia fica preso no chão, o corpo se inclina ao acelerar e na ladeira, e cada um anda do seu jeito.
- No trabalho a ferramenta encosta na peça, na rocha, no tronco ou na fileira da horta, e os bancos (bigorna, mesa, cavalete) só aparecem onde o mundo não tem o objeto.
- O corpo fica em `jogo/gente/`: `aparencia.js` (quem é), `roupa.js` e `cabeca.js` (a malha), `gestos.js` (o que as mãos fazem), `passo.js` (os pés) e `animar.js` (o esqueleto de cada quadro).
- `node ferramentas/testar-gente.mjs` mede a gente onde a página a põe: variedade, rostos, pé no chão, olhar, obra, pano, andar, gestos e ladeira.
  Rode só um deles pelo nome, e o que pode dar errado está em `ferramentas/FALHAS-GENTE.md`.
- `node ferramentas/testar-mundo.mjs obra` acompanha uma casa inteira subir na página, e `semGuardar` abre sem poder guardar nada.
  O que pode dar errado nas obras está em `ferramentas/FALHAS-OBRA.md`.

## Vila inteira

`vila.html` abre com dois cliques e monta uma vila completa: igreja, dois moinhos, ponte, praça, casas, hortas e uma torre em ruínas.
O botão Cinza tira a cor e Colorir devolve.
O gerador está em `gerador/vila.js` (planta da vila e relevo), `gerador/obras.js` (construções), `gerador/oficios.js` (o trabalho de cada casa), `gerador/flora.js` (29 espécies de planta) e `gerador/materiais.js` (cores).
O desenho está em `cena/mundo.js`, que junta `chao.js` (terra, grama e pedrinhas), `materia.js` (pedra, telha, madeira, palha, vidro), `plantas-vivas.js`, `agua.js` e `fumaca.js`, e `nuvem.js` para quem pedir a sombra das nuvens.
Nada disso usa imagem pronta: toda textura é calculada.

`bancada.html` mostra cada planta de perto.

- `node ferramentas/build.mjs` refaz as páginas. Com nomes no fim (`vila.html construtor.html`), refaz só essas.
  O código de `mundo.html` e de `construtor.html` vai comprimido dentro da página, que se abre sozinha (`ferramentas/abrir-pacote.js`): sem isso elas passam do tamanho que o `orca artifacts` aceita.
  Para comprimir outra página, ponha `comprimir: true` nela em `ferramentas/build.mjs`.
  O build para se alguma página levar o caminho da pasta pessoal desta máquina.
- `node ferramentas/fotos-vila.mjs` tira as fotos.
- `node ferramentas/testar-vila.mjs` usa a página como uma pessoa usaria.
- `node ferramentas/conferir-vila.mjs 32` confere a geometria de várias vilas.

## Jogo do construtor

`construtor.html` abre com dois cliques.
Você anda pelo mapa, as obras sobem quando você chega perto, os vizinhos ajudam por 20 segundos e os contratados ficam para sempre.
Sombras de nuvens passam pela vila.
A câmera do jogo fica abaixo delas, então as nuvens em si não aparecem.

### No celular

- Arraste o polegar em qualquer ponto para andar: o direcional nasce onde o dedo pousa, então serve para as duas mãos, em pé e deitado.
  Toque num lugar ou numa obra para ir até lá, e use dois dedos para aproximar.
- A seta com o nome da obra mostra onde está a próxima; toque nela para ir.
- Cinza, Som e Outra vila ficam no botão de menu, e trocar uma vila começada pede um segundo toque.
- A partida fica guardada no aparelho (no computador também).
  Se o navegador não deixar, como no visualizador do link publicado, o jogo segue só na memória.
- Como o toque pode falhar está em `ferramentas/FALHAS-TOQUE.md`.

### Peças

- `jogo/simulacao.js` e `jogo/mapa.js` são as regras (ritmo, moedas, caminhos) e não dependem do Three.js. Os números para calibrar estão em `REGRAS`.
- `jogo/toque.js` é o que os dedos fazem, e `jogo/tela.js` é o marcador, as moedas que voam, o aro e a vibração.
- `jogo/jogo.js` desenha, `jogo/bonecos.js` são os moradores e construtores (corpo articulado, com roupa, rosto, cabelo, ferramenta e carga de cada ofício, em adultos, idosos e crianças) e `jogo/canteiro.js` são as pilhas de material, que diminuem conforme a obra sobe.
- `node ferramentas/medir-jogo.mjs` mede o quadro num celular fraco (processador 4x mais lento) no começo, no meio da obra e com a vila pronta.
  Com `--partes` diz onde vai o tempo, e com outra página antes do nome compara as duas.
  O que o quadro pode custar está em `ferramentas/orcamento.mjs`, e `testar-mundo.mjs desempenho` reprova quem passar.
  O tempo é quase todo de chamadas de desenho, então junte o que se repete numa malha só (veja `jogo/estacas.js`).
- `node ferramentas/conferir-jogo.mjs 32` joga partidas inteiras sem tela e confere as regras a cada passo.
- `node ferramentas/testar-jogo.mjs` joga a página com teclado, mouse e toque de verdade, em tamanhos de celular e tablet (`testar-toque.mjs`).
  Com `uso` roda só os passos, com `toque` só os do celular e com `fluidez` só a medida de quadros por segundo; `testar-vila.mjs` aceita `uso` e `fluidez`.
  `PAGINA=/caminho/antiga.html` mede outra versão com os mesmos passos.
- `node ferramentas/video-jogo.mjs 3` grava uma partida.
