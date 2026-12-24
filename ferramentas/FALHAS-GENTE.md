# Como as pessoas podem falhar

Lista escrita antes do código.
Os cenários de `testar-gente.mjs` saem daqui, e o esperado vem do pedido, não do programa.
A lista não é completa: o que só o olho pega (parecer boneco) se confere em fotos e vídeos do `palco.mjs`.

## Aparência

1. Duas pessoas da mesma vila saem parecidas demais (mesma silhueta, cores, cabeça e chapéu).
2. A mesma pessoa muda de cara ao sair da tela e voltar, ao recarregar ou ao trocar de detalhe.
3. Um ofício só tem um jeito de se vestir, ou só homens, ou só mulheres.
4. O ofício deixa de ser reconhecido: falta a peça que o identifica.
5. Todos com o mesmo corpo: altura, largura, ombro e quadril quase iguais.
6. Criança com barba, idoso sem sinal de idade, saia atravessando a perna.
7. Peça solta no ar ou buraco no corpo em alguma combinação de roupa, cabelo e chapéu.
8. O boneco de longe fica de outra cor ou outro tamanho que o de perto.
9. Listras tremidas (moiré) no tecido por sombra de si mesmo, em qualquer distância.

## Movimento

1. O pé apoiado escorrega: andando, parando, virando, empurrado por outra pessoa.
2. Junta pula entre dois quadros: ao começar a andar, parar, trocar de gesto, o relógio saltar, voltar à tela.
3. Perna esticada que não alcança o chão, joelho que dobra ao contrário ou estala.
4. O pé entra no chão inclinado ou flutua sobre ele.
5. A passada não combina com a velocidade: patina devagar, dá passinhos correndo.
6. Todos em passo sincronizado, no mesmo ritmo.
7. Vira o corpo de uma vez numa esquina do caminho.
8. Braço, mão ou carga atravessam o tronco, a cabeça ou a saia; um pé atravessa o outro.
9. A mão não segura o que carrega: ferramenta solta, segunda mão no ar.
10. No golpe, a ferramenta para no ar ou passa através do que trabalha.
11. Olhos e cabeça apontam para o nada, ou a cabeça vira além do pescoço.
12. Parado como estátua.
13. Saia, avental, cabelo e carga rígidos, ou balançando sem parar depois que a pessoa parou.
14. Duas pessoas no mesmo lugar no canteiro.

## Custo

1. Montar o corpo de quem entra na tela trava um quadro.
2. O tempo de CPU ou de GPU das pessoas passa do que era.
3. A memória cresce a cada vila visitada.

## Cenários e limites

| cenário | medida | limite |
| --- | --- | --- |
| andar em linha, de criança a idoso, com e sem carga | deslocamento do pé enquanto apoiado | até 1 cm |
| andar, parar, virar 90 e 180 graus, correr | idem, e maior salto de uma junta em 1/60 s | 1 cm; 12 cm |
| cada gesto, e cada troca gesto -> andar -> gesto | maior salto de junta em 1/60 s | 12 cm |
| subir e descer ladeira | sola contra o chão no apoio | até 3 cm |
| cada gesto com alvo | ferramenta ao alvo no instante do golpe | até 6 cm |
| cada gesto e cada carga | mão à pega do objeto | até 4 cm |
| tudo acima | mão ou antebraço dentro do tronco ou cabeça; um pé dentro do outro | até 3 cm |
| 12 vilas de sementes diferentes | pares na mesma vila com menos de 3 diferenças visíveis | nenhum |
| 20 e 48 pessoas na tela | CPU e GPU por quadro | até o que era antes |
