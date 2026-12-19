# Barra de jogadores em Jogar e História

## Por quê
Hoje os nomes aparecem só no título da página: não dá para ver de relance quem está de brancas
e quem está de pretas. O dono pediu barras em cima e embaixo do tabuleiro, como em outros sites
de xadrez: foto da pessoa (real, ou um avatar de pessoa) e nome.

## O que muda
- **Barra de jogador** acima e abaixo do tabuleiro, da largura dele: avatar redondo, nome,
  detalhe (rating em Jogar), peças capturadas e vantagem de material (`+2`). A barra de quem tem
  a vez fica destacada. A barra de baixo é sempre do lado da orientação do tabuleiro; em Jogar,
  "Virar tabuleiro" troca as barras de lugar.
- **História**: foto real (Wikimedia Commons) dos jogadores que aparecem em 12 ou mais partidas
  (25 pessoas; Frank Marshall não tem foto livre na Wikipedia e fica com as iniciais); os demais
  ganham avatar genérico com as iniciais. Em Jogar, "Você" usa uma silhueta de pessoa. Nome mostrado como
  "Nome Sobrenome". Créditos das fotos (autor e licença) no rodapé da partida, só das fotos
  mostradas. As partidas não têm rating, então não há número ao lado do nome.
- **Jogar**: você aparece como "Você" com avatar genérico; o Stockfish com ícone de robô e
  "nível N"; a Lua com a imagem dela (humor variando como hoje) e 3200. O card lateral da Lua sai.

## Não-objetivos
- Fotos para todos os 316 jogadores; rating histórico; nome do usuário configurável.

## Abordagens
1. **Fotos baixadas para `public/players/` por um script, com manifesto JSON (escolhida).**
   Funciona offline, carrega rápido, créditos ficam versionados.
2. Fotos carregadas direto do Wikimedia em tempo de execução: menos arquivos no repo, mas
   depende de rede externa e expõe o visitante a terceiros. Descartada (o projeto preza privacidade).
3. Só avatares genéricos: simples, mas não atende ao pedido de "foto dela mesmo".

## Como (decisões do builder)
- `scripts/fetch-player-photos.mjs`: busca a imagem principal do artigo da Wikipedia de cada
  jogador, baixa miniatura de 128px e grava `src/data/players.json` (chave = sobrenome
  normalizado, nome completo, arquivo, autor, licença, link).
- `src/lib/players.ts`: encontra o jogador pelo nome do PGN (sobrenome sem acento, conferindo a
  inicial do primeiro nome quando houver), formata o nome, gera iniciais, calcula capturas e
  material a partir do FEN.
- `src/components/PlayerBar.tsx` + CSS; o tabuleiro encolhe a altura das duas barras para
  continuar cabendo na tela.
