# Smart Chess — plataforma de xadrez
https://gabriel5634.github.io/Smart-chess/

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
