# Como o crescimento da vila pode falhar

Lista feita antes do código.
Cada item aponta o cenário que o procura, em `conferir-mundo.mjs` (C) ou `testar-mundo.mjs obra` (T).

1. Peça aparece sem nada embaixo ou ao lado (parede pulando fiada, telha antes do caibro, andaime no ar). C: cada peça, na ordem em que é posta, encosta no chão ou em peça já posta.
2. Etapas fora de ordem, ou uma etapa nunca acontece. C e T: a obra inteira, do lote vazio à casa pronta.
3. A casa pronta fica diferente da casa que a regra da vila faria. C: ao fim, todas as peças finais estão de pé, sem andaime nem enchimento cru.
4. Material some ou nasce do nada. C e T: trazido = no monte + na mão + na obra, em qualquer instante, e o monte nunca fica negativo.
5. Peça aparece sem ninguém ali. C: quem põe está a menos de um braço comprido da peça no momento em que ela surge.
6. Quem trabalha teleporta entre uma tarefa e outra. C: a posição de cada pessoa é contínua no tempo.
7. Morador atravessa parede, água, cerca ou árvore. C: amostras de todos os caminhos, inclusive com as casas novas de pé.
8. Duas pessoas ocupam o mesmo lugar. T: distância mínima entre quem está à vista.
9. Lote novo em cima de casa, rua, água, ponte, torre ou vila vizinha. C: mesmos testes dos lotes antigos, para os futuros.
10. Lote futuro muda conforme a ordem das perguntas ou a sessão. C: duas engines, ordem invertida, mesmos lotes e mesma obra.
11. O lote futuro mexe na vila que já existia. C: os lotes antigos são os mesmos.
12. Vila sem lote livre: quebra, ou obra em lugar impossível. C: mundo com vila pequena sem lote; ninguém constrói e todos seguem a rotina.
13. Sair de perto e voltar reinicia ou congela a obra. T: ir a 500 m, esperar, voltar.
14. Recarregar a página perde o andamento, ou um `localStorage` recusado quebra a página. T.
15. Duas vilas à vista: uma obra interfere na outra, ou uma não anda. T.
16. Outro mundo ou outro ajuste herda o andamento do anterior. T.
17. Casa terminada sem morador, sem "por quê?" ou invisível de longe. T.
18. Ao abrir a página não se vê obra nenhuma. T: canteiro dentro da tela, sem mexer em nada.
19. A página fica pesada. T: `fluidez`.

Não cobre: toda combinação de semente e ajustes, nem aparelhos reais de celular.
