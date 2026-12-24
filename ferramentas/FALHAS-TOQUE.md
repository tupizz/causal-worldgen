# Como o toque pode dar errado

Lista feita antes de mexer no comportamento.
Os cenários de `testar-jogo.mjs celular` saem daqui e usam toque de verdade (eventos de toque do Chrome, não cliques).

## Andar

1. O primeiro dedo de uma pinça manda o boneco andar.
2. Depois da pinça, o dedo que sobra vira passo.
3. Arrastar o polegar vira toque num lugar quando ele sai do chão.
4. O dedo sai da tela e o boneco continua andando sozinho.
5. O aplicativo troca, o aparelho gira ou o toque é cancelado com o polegar apoiado, e o boneco continua andando.
6. Um segundo dedo num botão solta o direcional ou o direcional impede o botão.
7. Encostar de leve (tremor do dedo) conta como arrasto e o toque se perde.
8. Segurar parado anda para debaixo do dedo, que tapa o destino.
9. O boneco encosta em parede, cerca, obra ou rio e fica preso.
10. Canhoto não alcança o controle: ele só nasce de um lado.
11. Toque em cima de um painel atravessa e vira passo.
12. Toque na borda inferior disputa com a barra de gestos do aparelho.

## Ver

13. Painel, botão ou aviso em cima do construtor.
14. Painel da obra em cima da obra em que ele trabalha.
15. O dedo que anda tapa o construtor.
16. A próxima obra fica fora da tela e nada diz para onde.
17. A câmera balança a cada passo ou some com o caminho à frente.

## Tela

18. Alvo menor que 48 px ou colado no vizinho.
19. "Outra vila" apaga a partida com um toque.
20. Algo passa da borda, do recorte ou fica atrás da barra do Safari.
21. Quadro menor que o aparelho (link publicado) corta os botões.

## Voltar

22. Girar o aparelho perde a partida ou o enquadramento.
23. A aba fecha ou recarrega e a vila recomeça do zero.
24. O navegador recusa `localStorage` e a página quebra.
25. Voltando do segundo plano o jogo dá um salto.
26. Um toque na tela final ou num botão logo depois de ele aparecer faz algo sem querer.
