# Sons, visão do passado e revisão de partida — Design curto

Data: 2026-12-15. Aprovado pelo usuário ("pode fazer").

## Intenção
Deixar a plataforma mais parecida com a experiência do chess.com, com visual próprio:
sons, navegar pelo passado com o teclado e uma revisão de partida completa.

## O que muda
1. **Sons** (gerados no navegador, sem arquivos): lance, captura, xeque, roque, promoção,
   início/fim de partida, lance ilegal, acerto/erro em problema. Tocam no jogo, problemas,
   análise e biblioteca. Botão liga/desliga no topo, salvo no navegador.
2. **Visão do passado** no jogo e nos problemas: ←/→ (e Home/End) navegam pelos lances já
   jogados. Fora do lance atual o tabuleiro é só leitura, aparece um aviso com botão
   "Voltar ao lance atual". Só no lance atual dá para mexer. Decisão (15/12/2026): se o
   Stockfish terminar de pensar enquanto você olha o passado, o lance dele entra na partida;
   a tela continua no lance que você está vendo.
3. **Revisão de partida** na tela Analisar:
   - Precisão (%) por jogador: fórmula pública do Lichess por lance
     (`103.1668·e^(−0.04354·Δ) − 3.1669 + 1`, Δ = queda da chance de vitória em pontos
     percentuais), média simples.
   - Classificação de cada lance: Brilhante, Ótimo, Melhor, Excelente, Bom, Livro,
     Imprecisão, Erro, Lance perdido, Capivarada. Limites pela perda de pontos esperados
     (0..1): <0,02 Excelente, <0,05 Bom, <0,10 Imprecisão, <0,20 Erro, ≥0,20 Capivarada.
     Melhor = lance do motor (ou perda <0,005). Ótimo = melhor lance e o 2º melhor perde
     ≥0,10. Brilhante = melhor/quase melhor que sacrifica material, sem estar já
     totalmente ganho (chance antes <97%) e sem ficar perdido depois. Livro = posição
     da biblioteca de aberturas. Lance perdido = depois de erro/capivarada do adversário,
     perder ≥0,10 sem ficar perdido.
   - Tabela-resumo por jogador, ícone da classificação no tabuleiro, comentário em
     pt-BR por lance com o melhor lance e sua linha, barra, gráfico, setas.
   - Motor analisa com MultiPV 2 (mais lento; barra de progresso).

## Não-objetivos
Copiar ícones, cores, nomes de marca ou textos do chess.com. Contas, servidor.

## Abordagens
- Sons: WebAudio sintetizado (escolhido) vs. arquivos de áudio (sem fonte livre adequada).
- Revisão: classificação por perda de pontos esperados com MultiPV 2 (escolhido) vs. só
  perda de centipeões (não permite Ótimo/Brilhante).
