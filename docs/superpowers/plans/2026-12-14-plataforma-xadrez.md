# Plataforma de Xadrez — Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Site estático em pt-BR com problemas de xadrez, jogo contra o Stockfish, análise de partidas e biblioteca de 50 aberturas + 50 defesas.

**Architecture:** SPA Vite + React + TypeScript, sem servidor. Lógica pura (regras de problemas, Elo, classificação de lances, parse UCI, storage) em módulos testáveis em `src/lib/`; Stockfish WASM single-thread em Web Worker atrás de `src/lib/engine.ts`; telas em `src/pages/`. Dados estáticos em `public/puzzles/` e `src/data/openings.json`.

**Tech Stack:** Vite 6, React 19, TypeScript (strict), react-router-dom (HashRouter), chess.js, react-chessboard, stockfish (npm, build lite single-thread), Vitest + @testing-library/react + jsdom.

**Spec:** `docs/superpowers/specs/2026-12-14-plataforma-xadrez-design.md`

## Global Constraints

- Toda a interface e conteúdo em português (pt-BR).
- 100% navegador; nenhum servidor, conta ou banco. Dados do usuário só em `localStorage`.
- Stockfish WASM **single-thread** (sem exigência de COOP/COEP), sempre em Web Worker.
- Licença do projeto: GPLv3 (arquivo `LICENSE`). Créditos à base de problemas do Lichess (CC0) na página inicial e no README.
- Visual próprio: nada de logos, nomes de marca ou paleta copiados do chess.com/Lichess. Modo escuro.
- Layout responsivo (funciona em celular ≥360 px de largura).
- Rating inicial dos problemas: 1200; Elo K=32; próximo problema sorteado em rating ±150.
- Classificação de lances: `winChance(cp) = 2/(1+exp(-0.00368208·cp)) - 1`; perda ≥0,1 imprecisão, ≥0,2 erro, ≥0,3 capivarada (perda medida em winChance na escala −1..1 dividida por 2, i.e. em pontos de 0..1).
- Análise: profundidade padrão 14.
- Biblioteca: exatamente 50 entradas `side: "white"` e 50 `side: "black"`.

## Review Focus

1. **Promoção em problemas e no jogo:** lances UCI com 5 caracteres (`e7e8q`) devem ser aceitos e comparados corretamente; promoção no jogo abre escolha de peça. → teste em Task 4 (`accepts promotion move`) e Task 5 (`promotion move applied`).
2. **PGN colado inválido:** mostrar mensagem "PGN inválido" sem quebrar a página. → teste em Task 6 (`parsePgnSafe returns error for garbage`).
3. **`localStorage` corrompido ou cheio:** JSON inválido volta ao padrão; erro de cota não derruba o app. → teste em Task 3.
4. **Avaliações de mate (sem `cp`):** mate convertido para cp ±100000 antes da classificação, para não gerar NaN. → teste em Task 6 (`mate scores classify without NaN`).
5. **Mate alternativo no problema:** lance diferente do da base que dá mate conta como certo. → teste em Task 4 (`accepts alternative mating move`).

## Estrutura de arquivos

```
package.json, vite.config.ts, tsconfig.json, index.html, LICENSE, README.md
scripts/build-puzzles.mjs          # gera public/puzzles/*.json
public/puzzles/r0600.json ...      # problemas por faixa de 200 pontos
public/stockfish/                  # stockfish.js + .wasm copiados do pacote
src/main.tsx, src/App.tsx          # rotas e layout
src/styles.css                     # tema
src/components/Board.tsx           # wrapper do react-chessboard
src/components/EvalBar.tsx, EvalGraph.tsx, MoveList.tsx
src/lib/engine.ts, uci.ts          # Stockfish
src/lib/storage.ts, elo.ts
src/lib/puzzles.ts                 # sessão de problema + carregamento
src/lib/levels.ts                  # níveis 1–8
src/lib/analysis.ts                # winChance, classificação, análise de partida
src/lib/openings.ts                # tipos + acesso
src/data/openings.json
src/pages/Home.tsx, Puzzles.tsx, Play.tsx, Analysis.tsx, Openings.tsx, OpeningDetail.tsx
tests/*.test.ts(x)
```

---

### Task 1: Projeto, layout e tabuleiro

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `LICENSE` (GPLv3), `.gitignore`, `src/main.tsx`, `src/App.tsx`, `src/styles.css`, `src/components/Board.tsx`, 5 páginas vazias em `src/pages/`
- Test: `tests/App.test.tsx`

**Interfaces:**
- Produces: rotas `#/`, `#/problemas`, `#/jogar`, `#/analisar`, `#/analisar/:gameId`, `#/aberturas`, `#/aberturas/:id`.
- Produces: `<Board fen: string; orientation: 'white'|'black'; onMove?: (from: string, to: string, promotion?: string) => boolean; arrows?: [string,string][]; highlights?: string[]; lastMove?: [string,string] />`

- [ ] **Step 1:** `git init`; `npm create vite@latest . -- --template react-ts`; instalar `chess.js react-chessboard react-router-dom stockfish` e dev `vitest @testing-library/react @testing-library/jest-dom jsdom`. Configurar `test.environment = 'jsdom'` em `vite.config.ts` e `base: './'`.
- [ ] **Step 2: Teste falho** `renders nav with four sections`: renderiza `<App/>` e espera links com textos `Problemas`, `Jogar`, `Analisar`, `Aberturas`.
- [ ] **Step 3:** Rodar `npx vitest run tests/App.test.tsx` → FAIL.
- [ ] **Step 4:** Implementar `App` com `HashRouter`, barra de navegação, páginas placeholder, `Board` (tema de cores próprio, tabuleiro quadrado responsivo `min(90vw, 560px)`), `styles.css` com modo escuro.
- [ ] **Step 5:** `npx vitest run` → PASS; `npm run build` sem erros.
- [ ] **Step 6:** Commit `feat: estrutura do projeto, rotas e tabuleiro`.

### Task 2: Motor Stockfish

**Files:**
- Create: `src/lib/uci.ts`, `src/lib/engine.ts`, script `postinstall` em `package.json` que copia `node_modules/stockfish/src/stockfish-*-lite-single*.{js,wasm}` para `public/stockfish/` (nomes exatos conforme a versão instalada; renomear para `stockfish.js`/`stockfish.wasm`).
- Test: `tests/uci.test.ts`

**Interfaces:**
- Produces: `type Score = { cp: number } | { mate: number }`
- Produces: `parseInfo(line: string): { depth: number; score: Score; pv: string[] } | null`
- Produces: `parseBestMove(line: string): string | null`
- Produces: `class Engine { static create(): Engine; analyze(fen: string, depth: number): Promise<{ score: Score; pv: string[]; bestMove: string }>; play(fen: string, skill: number, movetimeMs: number): Promise<string>; stop(): void; terminate(): void }` — score sempre do ponto de vista das **brancas**.

- [ ] **Step 1: Testes falhos:** `parses cp info` (`info depth 12 ... score cp -35 ... pv e7e5 g1f3` → `{depth:12, score:{cp:-35}, pv:['e7e5','g1f3']}`), `parses mate info` (`score mate 3` → `{mate:3}`), `ignores non-pv info` (`info string ...` → `null`), `parses bestmove` (`bestmove e2e4 ponder e7e5` → `'e2e4'`; `bestmove (none)` → `null`).
- [ ] **Step 2:** `npx vitest run tests/uci.test.ts` → FAIL.
- [ ] **Step 3:** Implementar `uci.ts`. Implementar `Engine` com `new Worker('stockfish/stockfish.js')`, fila de comandos (um pedido por vez; novo pedido envia `stop` e aguarda `bestmove` do anterior), `uci`/`isready` na criação, `setoption name Skill Level` em `play`. Converter score para perspectiva das brancas usando o lado a jogar no FEN.
- [ ] **Step 4:** Testes → PASS. Verificação manual: `npm run dev`, no console da página `(await import('/src/lib/engine.ts')).Engine.create().analyze('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 10)` retorna `bestMove` não vazio.
- [ ] **Step 5:** Commit `feat: integração com Stockfish em Web Worker`.

### Task 3: Armazenamento e Elo

**Files:**
- Create: `src/lib/storage.ts`, `src/lib/elo.ts`
- Test: `tests/storage.test.ts`, `tests/elo.test.ts`

**Interfaces:**
- Produces: `type SavedGame = { id: string; date: string; pgn: string; level: number; userColor: 'white'|'black'; result: '1-0'|'0-1'|'1/2-1/2'; reason: string }`
- Produces: `loadJSON<T>(key: string, fallback: T): T`, `saveJSON(key: string, value: unknown): boolean` (false em erro de cota)
- Produces: `getGames(): SavedGame[]`, `addGame(g: Omit<SavedGame,'id'|'date'>): SavedGame`, `getGame(id: string): SavedGame | undefined`
- Produces: `getPuzzleRating(): number` (padrão 1200), `setPuzzleRating(r: number): void`, `recordPuzzle(id: string, solved: boolean): void`, `getPuzzleHistory(): { id: string; solved: boolean; date: string }[]`
- Produces: `updateRating(user: number, puzzle: number, solved: boolean, k = 32): number` (arredondado)

- [ ] **Step 1: Testes falhos:** `updateRating(1200,1200,true) === 1216`; `updateRating(1200,1200,false) === 1184`; `updateRating(1200,1600,true) === 1229`; `loadJSON returns fallback on invalid JSON` (`localStorage.setItem('k','{oops')` → fallback); `saveJSON returns false when setItem throws` (mock que lança `QuotaExceededError`); `getPuzzleRating defaults to 1200`; `addGame then getGame roundtrip`.
- [ ] **Step 2:** Rodar → FAIL.
- [ ] **Step 3:** Implementar. Chaves com prefixo `xadrez:v1:`. Histórico de problemas limitado aos últimos 2.000.
- [ ] **Step 4:** Rodar → PASS.
- [ ] **Step 5:** Commit `feat: armazenamento local e rating Elo`.

### Task 4: Problemas

**Files:**
- Create: `scripts/build-puzzles.mjs`, `public/puzzles/*.json`, `src/lib/puzzles.ts`, `src/pages/Puzzles.tsx`
- Test: `tests/puzzles.test.ts`

**Interfaces:**
- Consumes: Task 3 (`getPuzzleRating`, `setPuzzleRating`, `recordPuzzle`, `updateRating`), Task 1 `Board`, Task 2 `Engine` (botão "Analisar posição").
- Produces: `type Puzzle = { id: string; fen: string; moves: string[]; rating: number; themes: string[] }`
- Produces: `class PuzzleSession { constructor(p: Puzzle); fen: string; orientation: 'white'|'black'; playOpponentMove(): string /* uci */; tryMove(uci: string): 'correct'|'wrong'|'solved'; hint(): string /* casa de origem */; solution(): string[]; failed: boolean }`
- Produces: `loadBucket(rating: number): Promise<Puzzle[]>`, `pickPuzzle(rating: number, theme?: string, exclude?: Set<string>): Promise<Puzzle>`
- Produces: `PUZZLE_THEMES: { key: string; label: string }[]` (rótulos pt-BR: `mateIn1`→"Mate em 1", `mateIn2`, `mateIn3`, `fork`→"Garfo", `pin`→"Cravada", `skewer`→"Espeto", `sacrifice`→"Sacrifício", `endgame`→"Final", `discoveredAttack`→"Ataque descoberto", `hangingPiece`→"Peça solta", `backRankMate`→"Mate no corredor", `promotion`→"Promoção")

- [ ] **Step 1: Script de dados.** `scripts/build-puzzles.mjs`: baixa `https://database.lichess.org/lichess_db_puzzle.csv.zst` (stream, descompressão com pacote dev `fzstd` ou `zstd-codec`), filtra `Popularity ≥ 80` e `NbPlays ≥ 500`, seleciona até 900 por faixa de 200 pontos de 600 a 2800 (11 faixas, ~10.000 total) priorizando variedade de temas, grava `public/puzzles/r0600.json` … `r2600.json` com `Puzzle[]`. Rodar `node scripts/build-puzzles.mjs`; esperado: 11 arquivos, total entre 9.000 e 10.000, cada um < 400 KB. Commitar os JSON gerados.
- [ ] **Step 2: Testes falhos** (com puzzles fixos no teste):
  - `orientation is side to move after opponent move` (FEN com brancas a jogar → orientação `black`).
  - `correct sequence solves`: aplicar lances da solução → `'correct'` … `'solved'`.
  - `wrong move fails`: lance diferente e sem mate → `'wrong'` e `failed === true`.
  - `accepts alternative mating move`: puzzle cujo último lance é mate e existe outro mate → o outro lance retorna `'solved'`.
  - `accepts promotion move`: puzzle com solução `e7e8q` → `tryMove('e7e8q') === 'solved'`.
  - `hint returns origin square` do próximo lance do usuário.
- [ ] **Step 3:** Rodar → FAIL.
- [ ] **Step 4:** Implementar `PuzzleSession` com `chess.js`; `pickPuzzle` sorteia em `rating ±150` (carregando 1–2 faixas), filtra por tema, evita ids de `exclude`; se vazio, alarga para ±300.
- [ ] **Step 5:** Rodar → PASS.
- [ ] **Step 6:** Tela `Puzzles.tsx`: rating atual, filtro de tema, modo "Dificuldade livre" (seletor de faixa 600–2800 que substitui o rating do usuário no sorteio; nesse modo o rating não muda), tabuleiro (lance do adversário animado após 500 ms), feedback "Correto!"/"Errado", botões Dica, Ver solução (anima a solução), Próximo, Analisar posição (abre `#/analisar` com o FEN via estado de rota). Atualiza rating só na primeira tentativa de cada problema. Crédito "Problemas: base aberta do Lichess (CC0)".
- [ ] **Step 7:** Verificação manual: resolver 3 problemas, errar 1; rating muda e persiste após recarregar.
- [ ] **Step 8:** Commit `feat: problemas com rating`.

### Task 5: Jogar contra o Stockfish

**Files:**
- Create: `src/lib/levels.ts`, `src/lib/game.ts`, `src/pages/Play.tsx`
- Test: `tests/game.test.ts`

**Interfaces:**
- Consumes: Task 2 `Engine.play`, Task 3 `addGame`, Task 1 `Board`.
- Produces: `LEVELS: { level: number; skill: number; movetimeMs: number }[]` = `[1:0/50, 2:3/100, 3:6/150, 4:9/250, 5:12/400, 6:15/700, 7:18/1000, 8:20/1500]`
- Produces: `gameOverReason(chess: Chess): null | 'xeque-mate'|'afogamento'|'repetição'|'50 lances'|'material insuficiente'`
- Produces: `resultFor(chess: Chess, resignedColor?: 'white'|'black'): '1-0'|'0-1'|'1/2-1/2'|null`

- [ ] **Step 1: Testes falhos:** `detects checkmate` (mate do pastor → `'xeque-mate'`, `resultFor` → `'1-0'`), `detects stalemate`, `resign gives win to other side` (`resultFor(chess,'white') === '0-1'`), `promotion move applied` (FEN com peão em e7, `move({from:'e7',to:'e8',promotion:'n'})` gera cavalo em e8), `LEVELS has 8 entries ascending skill`.
- [ ] **Step 2:** Rodar → FAIL.
- [ ] **Step 3:** Implementar `levels.ts` e `game.ts`.
- [ ] **Step 4:** Rodar → PASS.
- [ ] **Step 5:** Tela `Play.tsx`: escolha de cor (brancas/pretas/aleatório) e nível; motor joga quando é sua vez (indicador "Stockfish pensando…"); desfazer (volta até seu último lance), desistir, virar tabuleiro, escolha de peça na promoção, destaque de último lance e xeque, som de lance (`public/sounds/move.mp3`, `capture.mp3` gerados ou de licença livre). No fim: modal com resultado, salva via `addGame`, botão "Analisar esta partida" → `#/analisar/:id`. Worker encerrado ao sair da página.
- [ ] **Step 6:** Verificação manual: vencer o nível 1 jogando normalmente; partida aparece na lista de Analisar.
- [ ] **Step 7:** Commit `feat: jogar contra o Stockfish`.

### Task 6: Análise de partidas

**Files:**
- Create: `src/lib/analysis.ts`, `src/components/EvalBar.tsx`, `src/components/EvalGraph.tsx`, `src/components/MoveList.tsx`, `src/pages/Analysis.tsx`
- Test: `tests/analysis.test.ts`

**Interfaces:**
- Consumes: Task 2 `Engine.analyze`, `Score`; Task 3 `getGames`, `getGame`.
- Produces: `scoreToCp(s: Score): number` (mate n>0 → 100000 − n, n<0 → −100000 − n)
- Produces: `winChance(cp: number): number` (fórmula das Global Constraints, faixa −1..1)
- Produces: `type Judgment = 'imprecisão'|'erro'|'capivarada'|null`
- Produces: `classifyMove(before: Score, after: Score, mover: 'white'|'black'): Judgment` — perda = `(wc(antes) − wc(depois)) / 2` da perspectiva de quem jogou; limites 0,1/0,2/0,3.
- Produces: `parsePgnSafe(pgn: string): { ok: true; moves: string[] /*SAN*/; headers: Record<string,string> } | { ok: false; error: string }`
- Produces: `analyzeGame(engine: Engine, sanMoves: string[], depth: number, onProgress: (i: number, total: number) => void): Promise<{ fen: string; score: Score; bestMove: string; pv: string[]; judgment: Judgment }[]>`

- [ ] **Step 1: Testes falhos:** `winChance(0) === 0`; `winChance(1000) > 0.95`; `blunder detected` (antes `{cp:50}`, depois `{cp:-400}`, brancas → `'capivarada'`); `small loss ignored` (`{cp:30}`→`{cp:10}` → `null`); `black perspective` (antes `{cp:-200}`, depois `{cp:300}`, pretas → `'capivarada'`); `mate scores classify without NaN` (antes `{mate:2}`, depois `{cp:0}`, brancas → `'capivarada'`; resultado nunca lança nem é NaN); `parsePgnSafe returns error for garbage` (`'abc xyz'` → `ok:false`); `parsePgnSafe parses valid PGN`.
- [ ] **Step 2:** Rodar → FAIL.
- [ ] **Step 3:** Implementar `analysis.ts`.
- [ ] **Step 4:** Rodar → PASS.
- [ ] **Step 5:** Tela `Analysis.tsx`: sem `:gameId` mostra lista de partidas salvas (data, nível, resultado) + caixa "Colar PGN" + entrada de FEN vinda de problemas/aberturas. Com partida: barra de progresso da análise; `EvalBar` vertical; `EvalGraph` (SVG, clique leva ao lance); `MoveList` com marcadores `?!`, `?`, `??` e cores; seta do melhor lance; linha principal em SAN; navegação por setas ←/→; resumo de imprecisões/erros/capivaradas por lado. Análise livre: mover peças cria variante temporária (botão "Voltar à partida"). Profundidade ajustável (10/14/18).
- [ ] **Step 6:** Verificação manual: analisar uma partida salva na Task 5; colar PGN inválido mostra "PGN inválido".
- [ ] **Step 7:** Commit `feat: análise de partidas`.

### Task 7: Biblioteca de aberturas e defesas

**Files:**
- Create: `src/data/openings.json`, `src/lib/openings.ts`, `src/pages/Openings.tsx`, `src/pages/OpeningDetail.tsx`
- Test: `tests/openings.test.ts`

**Interfaces:**
- Consumes: Task 1 `Board`; rota de análise da Task 6 (passar FEN final).
- Produces: `type Opening = { id: string /*slug*/; name: string /*pt-BR*/; intlName: string; eco: string; side: 'white'|'black'; firstMove: 'e4'|'d4'|'outros'; moves: string[] /*SAN, 6–12 lances completos = 12–24 meios-lances*/; idea: string; plans: string[]; trap?: string }`
- Produces: `OPENINGS: Opening[]`, `getOpening(id: string): Opening | undefined`, `filterOpenings(q: string, side?: 'white'|'black', first?: Opening['firstMove']): Opening[]` (busca sem acento e sem diferenciar maiúsculas em `name` e `intlName`)

- [ ] **Step 1: Testes falhos:** `has 50 white and 50 black`; `ids unique`; `all move sequences legal` (cada `moves` aplicado com `chess.js` a partir da posição inicial sem erro); `moves length between 12 and 24 plies`; `eco matches /^[A-E]\d\d$/`; `idea non-empty and plans ≥ 2`; `filterOpenings('siciliana') finds Defesa Siciliana`; `filterOpenings('italiana') ignores accents`.
- [ ] **Step 2:** Rodar → FAIL.
- [ ] **Step 3:** Escrever `openings.json`. Brancas: sistemas e aberturas escolhidos pelas brancas (Italiana, Ruy López, Escocesa, Gambito do Rei, Vienense, Gambito da Dama, Londres, Catalã, Inglesa, Réti, Colle, Torre, Trompowsky, Gambito Evans, Ponziani, Bishop's, Quatro Cavalos, Gambito Smith-Morra, Alapin contra Siciliana, Ataque Índio do Rei, Bird, Larsen, etc. — completar até 50). Pretas: defesas (Siciliana e principais variantes Najdorf/Dragão/Sveshnikov/Taimanov, Francesa, Caro-Kann, Pirc, Moderna, Alekhine, Escandinava, Petrov, Philidor, Berlinense, Dois Cavalos, Índia do Rei, Nimzo-Índia, Índia da Dama, Grünfeld, Eslava, Semi-Eslava, Gambito da Dama Recusado, Gambito da Dama Aceito, Holandesa, Benoni, Benko, Budapeste, Bogo-Índia, etc. — completar até 50). Textos originais em pt-BR.
- [ ] **Step 4:** Rodar → PASS.
- [ ] **Step 5:** Telas: `Openings.tsx` com busca, abas Aberturas/Defesas, filtro por primeiro lance, cartões com nome, ECO e lances iniciais. `OpeningDetail.tsx` com tabuleiro (orientado pelo `side`), navegação ⏮ ◀ ▶ ⏭ e teclado, lista de lances clicável, ideia, planos, armadilha, botão "Analisar posição".
- [ ] **Step 6:** Commit `feat: biblioteca de 50 aberturas e 50 defesas`.

### Task 8: Página inicial, README e publicação

**Files:**
- Create: `src/pages/Home.tsx` (substitui placeholder), `README.md`, `.github/workflows/deploy.yml`
- Test: `tests/Home.test.tsx`

**Interfaces:**
- Consumes: Task 3 `getPuzzleRating`, `getGames`.

- [ ] **Step 1: Teste falho** `home shows rating and shortcuts`: com `localStorage` rating 1350 → texto `1350` e 4 atalhos.
- [ ] **Step 2:** Rodar → FAIL.
- [ ] **Step 3:** Implementar `Home` (rating de problemas, nº de partidas, atalhos para as 4 seções, créditos Stockfish GPLv3 e Lichess CC0). README em pt-BR: o que é, como rodar (`npm install`, `npm run dev`), como regerar problemas, licença. Workflow GitHub Pages (build + `actions/deploy-pages`).
- [ ] **Step 4:** `npx vitest run` → tudo PASS; `npm run build` OK; `npm run preview` e passar pelas 4 seções no navegador, inclusive em largura 375 px.
- [ ] **Step 5:** Commit `feat: página inicial e publicação`.
