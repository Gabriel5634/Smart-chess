# Relatório de calibração dos níveis

Partidas: 360. Gerado em 2026-12-15 a partir de `games.jsonl`.

**Escala:** Elo relativo do motor, com o nível 1 em 0. Não é rating do Chess.com nem da FIDE;
ver a seção "Escalas" no fim.

## Ratings ajustados (todas as partidas juntas)

| Jogador | Elo relativo | IC 95% (bootstrap) | Partidas |
|---|---|---|---|
| L1 | +0 | +0 a +0 | 60 |
| L2 | +314 | +197 a +514 | 80 |
| L3 | +689 | +514 a +1149 | 120 |
| L4 | +1008 | +783 a +1468 | 80 |
| L5 | +1310 | +1083 a +1868 | 120 |
| L6 | +1641 | +1403 a +2199 | 100 |
| L7 | +1850 | +1639 a +2479 | 100 |
| L8 | +1986 | +1747 a +2579 | 60 |

## Distância entre níveis vizinhos

| Degrau | Ajuste conjunto | IC 95% | Só o confronto direto | IC 95% direto | Partidas diretas |
|---|---|---|---|---|---|
| L1 → L2 | +314 | +197 a +514 | +338 | +212 a +655 | 40 |
| L2 → L3 | +375 | +256 a +650 | +407 | +274 a +985 | 40 |
| L3 → L4 | +320 | +196 a +530 | +319 | +199 a +583 | 40 |
| L4 → L5 | +302 | +192 a +481 | +301 | +192 a +509 | 40 |
| L5 → L6 | +331 | +250 a +464 | +338 | +240 a +513 | 40 |
| L6 → L7 | +209 | +140 a +307 | +228 | +150 a +333 | 40 |
| L7 → L8 | +135 | +76 a +202 | +147 | +88 a +216 | 40 |

**Todos os degraus têm IC 95% acima de zero.**

## Todos os confrontos

| Confronto (A × B) | Partidas | V / E / D de B | Pontos de B | Elo B − A | IC 95% | Previsto pelo ajuste | Resíduo (z) |
|---|---|---|---|---|---|---|---|
| L1 × L2 | 40 | 35 / 0 / 5 | 87.5% | +338 | +212 a +655 | +314 | 0.21 |
| L1 × L3 | 20 | 19 / 0 / 1 | 95.0% | +512 | +308 a +∞ | +689 | 0.00 |
| L2 × L3 | 40 | 36 / 1 / 3 | 91.3% | +407 | +274 a +985 | +375 | 0.18 |
| L3 × L4 | 40 | 34 / 1 / 5 | 86.3% | +319 | +199 a +583 | +320 | -0.01 |
| L3 × L5 | 20 | 19 / 1 / 0 | 97.5% | +636 | +442 a +∞ | +621 | 0.00 |
| L4 × L5 | 40 | 32 / 4 / 4 | 85.0% | +301 | +192 a +509 | +302 | -0.01 |
| L5 × L6 | 40 | 31 / 8 / 1 | 87.5% | +338 | +240 a +513 | +331 | 0.10 |
| L5 × L7 | 20 | 18 / 2 / 0 | 95.0% | +512 | +353 a +∞ | +540 | 0.00 |
| L6 × L7 | 40 | 24 / 15 / 1 | 78.8% | +228 | +150 a +333 | +209 | 0.40 |
| L6 × L8 | 20 | 14 / 6 / 0 | 85.0% | +301 | +190 a +513 | +344 | -0.52 |
| L7 × L8 | 40 | 16 / 24 / 0 | 70.0% | +147 | +88 a +216 | +135 | 0.37 |

Resíduo |z| > 2 indica confronto que o modelo de uma só escala não explica bem (não transitividade).

## Comportamento por nível (máquina do teste)

| Nível | Lances | Melhor | Bom | Erro posicional | Erro tático | Tempo médio por lance | Pior tempo | Nós médios |
|---|---|---|---|---|---|---|---|---|
| L1 | 2518 | 44.2% | 14.8% | 37.7% | 3.4% | 8 ms | 223 ms | 1328 |
| L2 | 3692 | 48.6% | 21.1% | 28.3% | 1.9% | 25 ms | 253 ms | 2913 |
| L3 | 5173 | 56.7% | 22.1% | 20.1% | 1.1% | 19 ms | 202 ms | 5747 |
| L4 | 4018 | 59.5% | 25.3% | 14.3% | 0.8% | 25 ms | 224 ms | 12582 |
| L5 | 5931 | 67.0% | 24.5% | 8.2% | 0.4% | 48 ms | 561 ms | 32359 |
| L6 | 5737 | 68.9% | 26.3% | 4.5% | 0.3% | 111 ms | 756 ms | 89120 |
| L7 | 6232 | 69.5% | 28.1% | 2.2% | 0.2% | 220 ms | 1079 ms | 187674 |
| L8 | 3624 | 66.9% | 32.5% | 0.6% | 0.0% | 1437 ms | 4015 ms | 1225666 |

## Fim das partidas

- mate: 102
- adjudicação: 196
- repetição: 40
- material: 14
- limite de lances: 5
- 50 lances: 3

## Escalas

- Os números acima medem os níveis **uns contra os outros** e contra referências do próprio Stockfish
  (`E<elo>` = `UCI_LimitStrength` + `UCI_Elo`, com nós fixos por lance). O `UCI_Elo` nominal só vale nas
  condições em que o Stockfish o calibrou (outro controle de tempo, contra outros motores), então as
  referências servem de régua interna, não de âncora absoluta.
- Rating do Chess.com é outra população (humanos) e outro sistema (Glicko). Motores fracos artificiais
  erram de um jeito diferente de humanos; a relação entre as escalas não é conhecida sem dados de
  partidas humanas contra estes níveis. Por isso nenhum número daqui deve aparecer como "Elo Chess.com".
- Intervalos de 95% cobrem só o ruído de amostragem destas partidas. Não cobrem: aberturas escolhidas,
  diferença entre motor contra motor e humano contra motor, nem variação de hardware.
