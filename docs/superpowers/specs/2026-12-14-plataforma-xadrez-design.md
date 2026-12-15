# Plataforma de Xadrez — Design

Data: 2026-12-14

## 1. Intenção e porquê

Projeto pessoal, passado pelo pai do usuário: uma plataforma de xadrez própria para treinar sozinho. Inspiração na experiência do chess.com e do Lichess (problemas, análise com motor), mas com identidade visual própria. Não há jogo entre pessoas.

Sucesso = abrir um link no navegador e conseguir: resolver problemas, jogar contra o Stockfish, revisar as próprias partidas com o motor e estudar aberturas e defesas.

## 2. Funcionalidades

### 2.1 Problemas (puzzles)
- Fonte: base pública do Lichess (`lichess_db_puzzle.csv`, licença CC0). Usamos uma seleção de ~10.000 problemas, distribuídos por faixa de dificuldade (rating 600–2800) e com os temas mais comuns.
- Formato da base: a coluna `FEN` é a posição **antes** do lance do adversário; o primeiro lance de `Moves` é do adversário (jogado automaticamente, com animação) e depois o usuário responde. Lances alternam usuário/adversário até o fim da sequência.
- Lance errado: marca o problema como falho, mostra a solução sob demanda. Lance que dá mate também conta como certo, mesmo se diferente do da base (regra do Lichess).
- Rating do usuário nos problemas: começa em 1200, atualizado por Elo simples (K=32) contra o rating do problema. O próximo problema é sorteado perto do rating atual (±150).
- Filtros: por tema (mate em 1/2/3, garfo, cravada, espeto, sacrifício, final, etc.) e modo "dificuldade livre".
- Botões: dica (destaca a peça que deve mover), ver solução, próximo, analisar posição com o Stockfish.
- Histórico e rating salvos no navegador (`localStorage`).

### 2.2 Jogar contra o Stockfish
- Usuário escolhe cor (brancas, pretas, aleatório) e nível 1–8.
- Níveis mapeiam para `Skill Level` do Stockfish + tempo por lance (ex.: nível 1 = Skill 0, 50 ms; nível 8 = Skill 20, 1.500 ms). Tabela exata é decisão do construtor, calibrada para o nível 1 ser vencível por iniciante.
- Recursos: desfazer lance, desistir, virar tabuleiro, promoção com escolha de peça, destaque de último lance e xeque, som de lance.
- Sem relógio.
- Fim de partida (mate, afogamento, repetição, 50 lances, material insuficiente, desistência): partida salva automaticamente (PGN + data + nível + resultado) e botão "Analisar esta partida".

### 2.3 Análise de partidas
- Entrada: partidas salvas (lista) ou PGN colado pelo usuário.
- O Stockfish avalia cada posição (profundidade ~14, ajustável) em segundo plano, com barra de progresso.
- Mostra: barra de avaliação, gráfico de avaliação ao longo da partida, melhor lance (seta no tabuleiro) e linha principal, navegação lance a lance (setas do teclado).
- Classificação de lances pela perda de chance de vitória (método do Lichess, `winChance = 2/(1+e^(-0.00368208·cp)) - 1`): imprecisão ≥0,1, erro ≥0,2, capivarada ≥0,3. Contagem por lado no resumo.
- Permite explorar lances alternativos a partir de qualquer posição (análise livre, sem alterar a partida salva).

### 2.4 Biblioteca de aberturas e defesas
- 100 entradas: **50 aberturas** (sistemas escolhidos pelas brancas, ex.: Italiana, Ruy López, Gambito da Dama, Londres) e **50 defesas** (respostas das pretas, ex.: Siciliana, Francesa, Caro-Kann, Índia do Rei).
- Cada entrada: nome em português (e nome internacional), código ECO, lado, sequência de lances (6–12 lances), ideia principal (2–4 frases), planos típicos, uma armadilha ou erro comum quando houver.
- Tela: lista com busca e filtro (aberturas/defesas, primeiro lance 1.e4/1.d4/outros); ao abrir, tabuleiro com navegação pelos lances e o texto ao lado.
- Botão "Analisar posição" leva a posição final para a análise livre.
- Todo o conteúdo escrito pelo Claude. Teste automático valida que todas as sequências são legais com `chess.js`. Textos devem ser revisados pelo usuário/pai.

## 3. Objetivos, não-objetivos e anti-objetivos

**Objetivos:** as quatro funcionalidades acima, interface em português (pt-BR), funcionar em computador e celular (layout responsivo), publicação gratuita.

**Não-objetivos:** jogo online entre pessoas, contas/login, servidor ou banco de dados, relógio, aplicativo de celular nativo, base completa de 5 milhões de problemas.

**Anti-objetivos (fracasso mesmo funcionando):**
- Copiar visual, logos ou nomes do chess.com/Lichess.
- Aberturas com lances errados ou ilegais.
- Stockfish travando a tela (precisa rodar em Web Worker).
- Nível 1 impossível de vencer para iniciante.

## 4. Restrições

- Roda 100% no navegador; hospedagem estática (GitHub Pages ou Vercel).
- Stockfish em WASM **single-thread** (pacote `stockfish`, build "lite"), para não exigir os cabeçalhos COOP/COEP que a hospedagem estática nem sempre permite.
- Licenças: Stockfish é GPLv3 → o código do projeto deve ser aberto (repositório público com licença GPLv3). Problemas do Lichess são CC0 (citar a fonte mesmo assim, por cortesia).
- Dados do usuário só no `localStorage` do navegador (limpar dados do navegador apaga o progresso).

## 5. Abordagens consideradas

| Abordagem | Prós | Contras |
|---|---|---|
| **A. Site 100% no navegador** (escolhida) | Grátis, sem servidor, fácil de compartilhar por link | Progresso só no navegador usado; base de problemas limitada a uma seleção |
| B. Site com servidor e banco | Contas, base completa | Custo, manutenção, muito mais trabalho; sem jogo online não compensa |
| C. Programa de computador | Offline | Difícil de mostrar e compartilhar; nenhuma vantagem real |

Usuário escolheu **A**.

## 6. Decisões técnicas (chamadas do Claude)

- **Stack:** Vite + React + TypeScript.
- **Regras:** `chess.js`.
- **Tabuleiro:** `react-chessboard` (setas, destaques, arrastar e clicar), peças e cores com tema próprio.
- **Motor:** `stockfish` (WASM lite single-thread) em Web Worker, via um módulo `engine` com fila de comandos UCI.
- **Problemas:** script Node (`scripts/build-puzzles`) baixa a base do Lichess uma vez, seleciona ~10.000 e gera arquivos JSON divididos por faixa de rating em `public/puzzles/` (carregados sob demanda).
- **Aberturas:** `src/data/openings.json`.
- **Navegação:** 4 seções no menu (Problemas, Jogar, Analisar, Aberturas) + página inicial com atalhos e rating atual.
- **Testes:** Vitest para lógica (validação de problemas, classificação de lances, Elo, legalidade das aberturas).

## 7. Deixado para o construtor

- Paleta de cores e tema visual (identidade própria, modo escuro).
- Calibração exata dos níveis do Stockfish.
- Lista exata dos temas de problemas mostrados no filtro.
- Quais 100 aberturas/defesas (cobrindo as mais populares e didáticas).
