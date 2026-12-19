# Barra de jogadores Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Barras com avatar, nome, capturas e vantagem acima e abaixo do tabuleiro em Jogar e História.

**Architecture:** Fotos baixadas uma vez por script para `public/players/` com manifesto
`src/data/players.json`; lógica pura em `src/lib/players.ts`; componente `PlayerBar` usado pelas
duas páginas dentro de uma coluna `.board-col`.

**Tech Stack:** React 19, TypeScript, chess.js, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-19-barra-jogadores-design.md`

## Global Constraints
- Fotos reais só para jogadores com 12 ou mais partidas no índice da História (25 pessoas).
- Créditos: autor + licença + link de cada foto mostrada, no rodapé da partida.
- Textos em português; "Você", "Stockfish", "nível N", "Lua", `3200`.
- Tabuleiro + duas barras continuam cabendo na altura da tela.

## Review Focus
- Nomes de PGN em formatos diferentes ("Carlsen,M", "Morphy, Paul ", "Spassky, Boris V") devem achar a foto.
- Sobrenome igual de pessoa diferente (ex.: "Byrne, Donald") não pode ganhar a foto errada: confere a inicial.
- Promoção: peça a mais que o inicial não pode gerar captura negativa.
- Virar o tabuleiro em Jogar troca as barras de lugar.
- Nome sem vírgula ("Lua", "Você") formata sem quebrar e gera iniciais.

---

### Task 1: Fotos e manifesto
**Files:** Create `scripts/fetch-player-photos.mjs`, `public/players/*.jpg`, `src/data/players.json`
- [ ] Script: para cada um dos 25 (título da Wikipedia fixo no script), pede `prop=pageimages` + `imageinfo` com `extmetadata` (Artist, LicenseShortName, DescriptionUrl), baixa a miniatura de 128px, grava entrada `{ key, name, initial, file, author, license, url }`.
- [ ] Rodar, conferir 25 arquivos e o JSON.

### Task 2: `src/lib/players.ts` (test: `tests/players.test.ts`)
**Produces:**
- `findPlayer(pgnName: string): PlayerPhoto | null`
- `displayName(pgnName: string): string` — "Capablanca, Jose Raul" → "Jose Raul Capablanca"; com foto usa o nome do manifesto.
- `initials(name: string): string` — até 2 letras.
- `material(fen: string): Record<'white'|'black', { captured: PieceType[]; advantage: number }>` — `captured` são peças do adversário que faltam (nunca negativo, ordem p,n,b,r,q); `advantage` > 0 só para quem está na frente (p1 n3 b3 r5 q9).
- [ ] Testes: Carlsen,M / Morphy, Paul  / Spassky, Boris V acham foto; "Byrne, Donald" não acha; FEN inicial sem capturas; FEN com dama extra por promoção não gera negativo; posição com cavalo a menos dá `advantage` 3 ao outro.

### Task 3: `src/components/PlayerBar.tsx` + CSS (test: `tests/player-bar.test.tsx`)
**Produces:** `PlayerBar({ name, avatar, detail?, color, toMove, captured, advantage })`, `avatar` = `{ kind:'photo', src } | { kind:'initials', text } | { kind:'node', node }`.
- [ ] Teste: mostra nome, detalhe, `+3`, `aria-current` quando `toMove`.
- [ ] CSS `.board-col`, `.player-bar`, `.player-bar.to-move`; `.board-col .board-wrap` desconta 2×46px da altura.

### Task 4: Integrar
**Files:** `src/pages/Play.tsx`, `src/pages/HistoryGame.tsx`, testes existentes.
- [ ] Jogar: barra de cima = adversário quando orientação = cor do usuário; Lua usa `<Lua size={36}>`; Stockfish robô; remove card da Lua. Teste: virar troca a ordem.
- [ ] História: orientação brancas; barras com foto/iniciais; créditos das fotos mostradas.
- [ ] `npx tsc -p tsconfig.json`, `npm test`, `npm run build`, conferir no navegador; commit.
