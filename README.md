# Casa do Cavalo — plataforma de xadrez

Site de xadrez para treinar sozinho, em português, que roda inteiro no navegador
(sem servidor e sem contas):

- **Problemas:** cerca de 10.000 posições para encontrar o melhor lance, com rating próprio,
  filtro por tema, dica e solução.
- **Jogar:** partidas contra o Stockfish em 8 níveis de força.
- **Analisar:** o Stockfish revisa suas partidas (ou um PGN colado) e marca imprecisões,
  erros e capivaradas.
- **Aberturas:** biblioteca com 50 aberturas (brancas) e 50 defesas (pretas), com lances,
  ideia principal, planos e armadilhas.

O progresso (rating e partidas) fica salvo no `localStorage` do navegador.

## Como rodar

Precisa do Node.js 22 ou mais novo.

```bash
npm install      # também copia o Stockfish para public/stockfish
npm run dev      # abre em http://localhost:5173
npm test         # roda os testes
npm run build    # gera o site em dist/
```

## Publicar

O workflow `.github/workflows/deploy.yml` publica no GitHub Pages a cada push na branch
`main`. No repositório, ative **Settings → Pages → Source: GitHub Actions**.

## Dados

- **Problemas:** `node scripts/build-puzzles.mjs` baixa a base do Lichess (~310 MB, guardada em
  `.puzzle-cache/`) e gera `public/puzzles/r0600.json` … `r2600.json` (900 problemas por faixa
  de 200 pontos). Precisa do Node.js 22.15+.
- **Aberturas:** o texto fica em `scripts/openings-white.txt` e `scripts/openings-black.txt`
  (uma abertura por linha: `id|nome|nome internacional|ECO|lances|ideia|plano 1|plano 2|plano 3|armadilha`).
  Depois de editar, rode
  `node scripts/openings-from-text.mjs scripts/openings-white.txt scripts/openings-black.txt`
  e `npm test` (os testes conferem se todos os lances são legais).

## Licença e créditos

- Código: GPLv3 (veja `LICENSE`), por usar o [Stockfish](https://stockfishchess.org/)
  (GPLv3) via [stockfish.js](https://github.com/nmrugg/stockfish.js).
- Problemas: [base aberta do Lichess](https://database.lichess.org/#puzzles) (CC0).
- Regras: [chess.js](https://github.com/jhlywa/chess.js); tabuleiro:
  [react-chessboard](https://github.com/Clariity/react-chessboard).
