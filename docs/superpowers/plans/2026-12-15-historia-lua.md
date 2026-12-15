# Aba História com a Lua — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Aba "História" com 1000 partidas históricas e a Lua (golden em desenho) comentando cada lance, tudo estático e público.

**Architecture:** Dois scripts de build (Node 24, que roda `.ts` direto) escolhem as 1000 partidas dos PGN do PGN Mentor e gravam a análise do Stockfish (profundidade 12, MultiPV 2) em `public/history/`. O navegador só lê esses JSON, monta a revisão com `buildReview` e gera as falas da Lua com modelos determinísticos.

**Tech Stack:** React 19, TypeScript 7, Vite 8, chess.js 1.4, react-chessboard 5, Stockfish 19 (pacote `stockfish`, `bin/stockfish-19-lite-single.js` em Node via stdin/stdout), Vitest.

**Spec:** `docs/superpowers/specs/2026-12-15-historia-lua-design.md`

## Global Constraints

- Site 100% estático; nada de servidor nem chave de API.
- Exatamente 1000 partidas publicadas.
- Cotas: Fischer 160, Kasparov 160, Tal 160, Carlsen 160, Karpov 140, Capablanca 140, Morphy 40, Anderssen 40. Vagas que sobram vão, nesta ordem, para Tal, Fischer, Kasparov, Carlsen, Karpov, Capablanca.
- Partida em dois arquivos: fica com quem venceu; empate, com quem jogou de brancas; se nenhum for da coleção, com o primeiro arquivo na ordem das cotas.
- Filtros (menos para as absurdas): descartar evento com blitz, rapid, bullet, simul, blind, exhib, `5'`, `3'`, `1'` (sem diferenciar maiúsculas) e partidas com menos de 20 ou mais de 150 meios-lances.
- Prioridade na cota: absurdas, Campeonato Mundial/Candidatos (`world ch`, `wch`, `world championship`, `candidat`), vitórias do jogador da coleção, resto; desempate por data e ordem no arquivo.
- Id: `<colecao>-<ano>-<sobrenome brancas>-<sobrenome pretas>[-n]`, minúsculo, sem acento, só `a-z0-9-`.
- Análise: Stockfish profundidade 12, MultiPV 2, avaliação gravada do ponto de vista das brancas.
- `public/history/index.json` < 300 KB; cada `public/history/games/<id>.json` < 25 KB.
- Lua: desenho SVG próprio; humores `feliz | empolgada | pensativa | preocupada | assustada | comemorando`.
- Discordância Stockfish × história (decisão do dono): em partida absurda, lance sacrifício classificado Imprecisão/Erro/Lance perdido/Capivarada vira "Histórico" (não conta na precisão) e a Lua conta os dois lados citando o melhor lance.
- Créditos na aba: "Partidas: PGN Mentor (pgnmentor.com)" e "Análise: Stockfish".
- PGN brutos ficam fora do repo (`scratchpad/pgn-extracted`); nunca commitar.
- Textos em português do Brasil.

## Review Focus

1. Partida com roque, promoção ou en passant: lances e fala da Lua aparecem sem erro (teste em Task 5 e na integridade dos dados, Task 4).
2. Falha de rede ao abrir uma partida: aviso com "Tentar de novo", nada travado (teste em Task 7).
3. Endereço `/historia/<id inexistente>`: "Partida não encontrada" com link para a lista (teste em Task 7).
4. Busca com acento ou caixa diferente ("capablanca", "São Petersburgo", "TAL") encontra igual (teste em Task 1).
5. Final por mate, abandono ou empate: fala final da Lua certa para cada caso (teste em Task 5).

---

### Task 1: Tipos e leitura dos dados da História

**Files:**
- Create: `src/lib/history.ts`
- Test: `tests/history.test.ts`

**Interfaces:**
- Produces:
  - `type Collection = 'fischer'|'kasparov'|'tal'|'carlsen'|'karpov'|'capablanca'|'morphy'|'anderssen'`
  - `const COLLECTIONS: { id: Collection; name: string; quota: number }[]` (ordem das cotas, nomes "Fischer", "Kasparov", "Tal", "Carlsen", "Karpov", "Capablanca", "Morphy", "Anderssen")
  - `type HistoryEntry = { id: string; white: string; black: string; event: string; site: string; year: number | null; result: '1-0'|'0-1'|'1/2-1/2'; eco: string; plies: number; collection: Collection; absurd: boolean; title?: string }`
  - `type PositionEval = { s: Score; b: string; pv: string[]; s2?: Score }` (s = avaliação brancas, b = melhor lance UCI, pv até 6 lances, s2 = 2ª linha)
  - `type HistoryGame = HistoryEntry & { moves: string[]; intro?: string; evals: PositionEval[] }`
  - `toAnalysisResults(evals: PositionEval[]): AnalysisResult[]` (preenche `score`, `pv`, `bestMove`, `lines` com 1 ou 2 linhas)
  - `filterHistory(list: HistoryEntry[], f: { collection?: Collection; absurd?: boolean; query?: string }): HistoryEntry[]` (busca sem acento/caixa em jogadores, evento, local, ano, título)
  - `loadHistoryIndex(): Promise<HistoryEntry[]>`, `loadHistoryGame(id: string): Promise<HistoryGame | null>` (null em 404; rejeita em falha de rede; valida formato mínimo); URLs `${BASE_URL}history/index.json` e `${BASE_URL}history/games/<id>.json`

- [ ] **Step 1: Write the failing tests**
  - `toAnalysisResults([{ s:{cp:20}, b:'e2e4', pv:['e2e4','e7e5'], s2:{cp:10} }])` → `[{ score:{cp:20}, bestMove:'e2e4', pv:['e2e4','e7e5'], lines:[{score:{cp:20},pv:['e2e4','e7e5']},{score:{cp:10},pv:[]}] }]`; sem `s2` → `lines` com 1 item.
  - `filterHistory`: `{query:'capablanca'}` acha "Capablanca, Jose Raul"; `{query:'São Petersburgo'}` acha site "Sao Petersburgo"; `{query:'TAL'}` acha "Tal, Mihail"; `{query:'1972'}` acha pelo ano; `{collection:'tal', absurd:true}` combina filtros.
  - `loadHistoryGame`: fetch 404 → `null`; fetch lança → rejeita; JSON sem `moves` array → rejeita com erro "Partida inválida".
- [ ] **Step 2: Run** `npx vitest run tests/history.test.ts` — Expected: FAIL (módulo não existe).
- [ ] **Step 3: Implement** `src/lib/history.ts` (reaproveitar a normalização de `filterOpenings`: `normalize('NFD')` sem diacríticos, minúsculas).
- [ ] **Step 4: Run** `npx vitest run tests/history.test.ts` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(historia): tipos e leitura dos dados`

### Task 2: Seleção das 1000 partidas e lista das absurdas

**Files:**
- Create: `src/lib/history-select.ts` (só usado pelos scripts; importa apenas `chess.js` e tipos de `./history`)
- Create: `src/data/history-curated.ts`
- Create: `scripts/build-history.ts` (CLI: `node scripts/build-history.ts <pastaPGN>`)
- Test: `tests/history-select.test.ts`

**Interfaces:**
- Consumes: `Collection`, `COLLECTIONS`, `HistoryEntry`, `HistoryGame` (Task 1).
- Produces:
  - `type RawGame = { collection: Collection; order: number; headers: Record<string,string>; moves: string[] }`
  - `parsePgnFile(text: string, collection: Collection): RawGame[]` (divide em `\n(?=\[Event )`, `loadPgn` do chess.js, descarta as ilegais e as com FEN)
  - `isClassical(g: RawGame): boolean`, `dedupe(games: RawGame[]): RawGame[]` (regra de dono da Global Constraints; chave = jogadores + ano + lances)
  - `type Curated = { collection: Collection; white: string; black: string; year: number; lastSan: string; result: string; title: string; intro: string }`
  - `CURATED: Curated[]` (~30), em `src/data/history-curated.ts`
  - `selectHistory(games: RawGame[], curated: Curated[]): { entries: HistoryEntry[]; games: Omit<HistoryGame,'evals'>[]; moved: number }` (sempre 1000; `moved` = vagas remanejadas)
  - `makeId(g: RawGame, taken: Set<string>): string`
- O script grava `public/history/index.json` e `public/history/games/<id>.json` com `evals: []`, e **mantém** `evals` de um arquivo já existente com os mesmos lances (para não perder análise ao rodar de novo).

- [ ] **Step 1: Write the failing tests** (PGNs pequenos escritos no teste)
  - `parsePgnFile` lê 2 partidas, ignora uma ilegal e uma com `[FEN`.
  - `isClassical`: evento "Moscow blitz" → false; "Tal Memorial Rapid" → false; "Hoogovens 5'" → false; partida de 19 meios-lances → false; "Linares" com 60 → true.
  - `dedupe`: Karpov×Kasparov em `karpov` e `kasparov`, 0-1 → fica `kasparov`; empate → fica com quem jogou de brancas.
  - `makeId`: "Capablanca, José Raúl" × "Marshall, Frank" 1918 → `capablanca-1918-capablanca-marshall`; repetido → sufixo `-2`.
  - `selectHistory` com cotas reduzidas via dados falsos: absurda entra mesmo sendo "casual" com 18 meios-lances; falta numa coleção é remanejada na ordem Tal, Fischer, …; total = soma das cotas; duas execuções dão resultado idêntico.
  - `CURATED`: cada item tem `intro` com 2–4 frases e `title` não vazio; Imortal tem `lastSan: 'Be7#'`, `result: '1-0'`.
- [ ] **Step 2: Run** `npx vitest run tests/history-select.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `history-select.ts`, `history-curated.ts` e `scripts/build-history.ts`. As absurdas: Imortal, Sempre-Viva, Ópera, Partida do Século, Kasparov×Topalov 1999, Tal×Hecht 1962, Capablanca×Marshall 1918, Bernstein×Capablanca 1914, Fischer×Spassky 1972 (6ª), Karpov×Kasparov 1985 (16ª), Carlsen×Ernst 2004, Botvinnik×Tal 1960 e outras até ~30, cada uma conferida no PGN (jogadores, ano, último lance, resultado). Introduções só com fatos firmes, sem datas exatas nem frases atribuídas.
- [ ] **Step 4: Run** `npx vitest run tests/history-select.test.ts` — Expected: PASS. Depois `node scripts/build-history.ts <scratchpad>/pgn-extracted` — Expected: "1000 partidas", lista de remanejadas, e nenhuma absurda faltando (o script falha se faltar).
- [ ] **Step 5: Commit** (código e testes; dados ainda sem análise ficam para a Task 4)

### Task 3: Análise com o Stockfish em Node

**Files:**
- Create: `scripts/analyze-history.ts` (CLI: `node scripts/analyze-history.ts [--workers 8] [--depth 12]`)
- Create: `src/lib/history-analyze.ts` (parte testável)
- Test: `tests/history-analyze.test.ts`

**Interfaces:**
- Consumes: `parseInfo`, `parseBestMove` (`src/lib/uci.ts`), `PositionEval`, `HistoryGame` (Task 1).
- Produces:
  - `collectEval(lines: string[], fen: string): PositionEval` (usa a última info de cada multipv; converte para a visão das brancas; posição sem lances → `{s:{cp:±100000 ou 0}, b:'', pv:[]}` como `terminalScore` de `engine.ts`; `pv` cortada em 6)
  - `needsAnalysis(g: HistoryGame): boolean` (`evals.length !== moves.length + 1`)
- O script abre N processos `node node_modules/stockfish/bin/stockfish-19-lite-single.js`, distribui partidas, envia `uci`/`isready`/`setoption name MultiPV value 2`/`position fen`/`go depth 12`, grava cada partida ao terminar (retomável: pula as completas), mostra progresso.

- [ ] **Step 1: Write the failing tests**
  - Linhas reais (copiar do teste manual): `info depth 12 ... multipv 1 score cp 34 ... pv e2e4 e7e5 ...`, `multipv 2 score cp 21 ... pv d2d4 ...`, `bestmove e2e4` com FEN inicial → `{s:{cp:34}, b:'e2e4', pv: 6 primeiros, s2:{cp:21}}`.
  - Mesma coisa com pretas a jogar → sinais invertidos (`cp:-34`, `s2 cp:-21`); `mate 2` com pretas → `{mate:-2}`.
  - Posição de mate (`bestmove (none)`) → `s:{cp:100000}` se as brancas deram mate.
  - Linhas `lowerbound` ignoradas.
  - `needsAnalysis` true para `evals: []`, false quando completo.
- [ ] **Step 2: Run** `npx vitest run tests/history-analyze.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** os dois arquivos.
- [ ] **Step 4: Run** testes — Expected: PASS. Rodada curta: `node scripts/analyze-history.ts --workers 2 --limit 2` — Expected: 2 partidas com `evals` completos.
- [ ] **Step 5: Commit**

### Task 4: Gerar e conferir os dados publicados

**Files:**
- Create: `public/history/index.json`, `public/history/games/*.json` (gerados)
- Test: `tests/history-data.test.ts`

**Interfaces:**
- Consumes: scripts das Tasks 2 e 3; `CURATED`.

- [ ] **Step 1: Write the failing test** (lê os arquivos do disco)
  - `index.json` tem 1000 itens, ids únicos, todos com arquivo em `games/`; contagem por coleção bate com as cotas mais as remanejadas.
  - Cada partida: lances legais no chess.js; `evals.length === moves.length + 1`; `plies === moves.length`.
  - Cada absurda de `CURATED` está presente, marcada `absurd: true`, com o último lance e o resultado iguais aos de `CURATED`.
  - Existe ao menos uma partida com roque, uma com promoção e uma com en passant (para os testes de tela).
  - `index.json` < 300 KB; maior arquivo de partida < 25 KB.
- [ ] **Step 2: Run** — Expected: FAIL (sem dados).
- [ ] **Step 3: Generate** `node scripts/build-history.ts <pasta>` e depois `node scripts/analyze-history.ts --workers 12` em segundo plano (horas no máximo; retomável).
- [ ] **Step 4: Run** `npx vitest run tests/history-data.test.ts` — Expected: PASS.
- [ ] **Step 5: Commit** os dados (`feat(historia): 1000 partidas com análise`).

### Task 5: A fala da Lua

**Files:**
- Modify: `src/lib/review.ts` (adicionar `sacrifice: boolean` em `ReviewedMove`)
- Create: `src/lib/lua.ts`
- Test: `tests/lua.test.ts`

**Interfaces:**
- Consumes: `buildReview`, `ReviewedMove`, `Classification`, `CLASS_INFO`, `gameAccuracy` (`review.ts`); `HistoryGame`, `toAnalysisResults` (Task 1).
- Produces:
  - `type LuaMood = 'feliz'|'empolgada'|'pensativa'|'preocupada'|'assustada'|'comemorando'`
  - `type LuaMove = ReviewedMove & { historic: boolean }`
  - `reviewHistoryGame(g: HistoryGame): { moves: LuaMove[]; accuracy: { white: number|null; black: number|null } }` (precisão sem os lances `historic`)
  - `luaSays(g: HistoryGame, moves: LuaMove[], ply: number): { text: string; mood: LuaMood }` — ply 0 = introdução (curada ou automática com jogadores, evento e ano); último ply = lance + fala final; demais = fala do lance.
  - `HISTORIC_INFO = { label: 'Histórico', symbol: '♛', color: '#b07cd8' }`
- Regras: humor empolgada (brilhante/ótimo/histórico), feliz (melhor/excelente/bom/livro), pensativa (lance normal sem classe forte), preocupada (imprecisão/erro/perdido), assustada (capivarada), comemorando (mate no último lance). Fala menciona o sobrenome de quem jogou; capturas, xeque, roque e promoção têm frase própria; a escolha do modelo é `hash(id + ply) % n`. Final: mate → quem deu mate; vitória sem mate → "abandonou"; `1/2-1/2` → empate.

- [ ] **Step 1: Write the failing tests** (partidas montadas no teste com evals falsos)
  - Absurda com sacrifício que o Stockfish chama de erro → `historic: true`, fala contém "Stockfish" e o melhor lance em SAN, humor `empolgada`; o mesmo lance em partida não absurda → `historic: false`, humor `preocupada`.
  - Precisão ignora lances históricos (compara com precisão sem eles).
  - Capivarada → `assustada`; Brilhante → `empolgada`.
  - Mate no fim → `comemorando` e texto cita quem deu mate; `1-0` sem mate → texto contém "abandon"; `1/2-1/2` → "empate".
  - Fala cita o sobrenome ("Tal") e não é igual em dois lances seguidos com a mesma classificação.
  - Partida com roque, promoção e en passant gera falas sem lançar erro.
  - Mesmo `ply` chamado duas vezes → mesma fala.
- [ ] **Step 2: Run** `npx vitest run tests/lua.test.ts tests/review.test.ts` — Expected: FAIL nos novos.
- [ ] **Step 3: Implement**.
- [ ] **Step 4: Run** — Expected: PASS (e `review.test.ts` continua verde).
- [ ] **Step 5: Commit**

### Task 6: Desenho da Lua

**Files:**
- Create: `src/components/Lua.tsx`
- Test: `tests/lua-drawing.test.tsx`

**Interfaces:**
- Produces: `default function Lua({ mood, size = 120 }: { mood: LuaMood; size?: number })` → `<svg role="img" aria-label={`Lua ${mood}`} data-mood={mood}>`; golden em estilo desenho (cabeça, orelhas caídas, focinho, olhos, boca e sobrancelhas mudam por humor; coleira com plaquinha "Lua").

- [ ] **Step 1: Write the failing test**: para cada um dos 6 humores renderiza um `svg` com `aria-label` "Lua <humor>" e `data-mood`; dois humores diferentes geram marcação diferente.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** e conferir visualmente no navegador (captura de tela dos 6 humores).
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit**

### Task 7: Telas e menu

**Files:**
- Create: `src/pages/History.tsx`, `src/pages/HistoryGame.tsx`
- Modify: `src/App.tsx` (link "História" depois de "Aberturas"; rotas `/historia` e `/historia/:id`), `src/styles.css`
- Test: `tests/history-pages.test.tsx`, `tests/App.test.tsx`

**Interfaces:**
- Consumes: `loadHistoryIndex`, `loadHistoryGame`, `filterHistory`, `COLLECTIONS` (Task 1); `reviewHistoryGame`, `luaSays`, `HISTORIC_INFO` (Task 5); `Lua` (Task 6); `Board` (com `badge`), `EvalBar`, `MoveList` (com `marks`, `startFen`), `playSound`/`soundForMove`.
- Lista: botões por coleção (+ "Todas"), botão "Partidas absurdas", busca, paginação de 50 ("Anterior"/"Próxima"), item leva a `/historia/:id`. Créditos no rodapé.
- Partida: tabuleiro só leitura, barra de avaliação, Lua + balão (`role="status"`), lista de lances com ícones (histórico usa `HISTORIC_INFO`), ← → Home End e botões, som ao avançar, seta do melhor lance quando o lance não foi o melhor, botão "Abrir no Analisar" (`navigate('/analisar/pgn', { state: { pgn } })`). Erro de rede: `role="alert"` + "Tentar de novo". Id inexistente: "Partida não encontrada" + link "Voltar para a História".

- [ ] **Step 1: Write the failing tests** (fetch falso com 3 partidas)
  - App mostra link "História" e a rota abre a lista.
  - Lista: filtra por coleção, por "Partidas absurdas" e por busca; pagina com 60 itens falsos.
  - Partida: começa com a introdução e humor da Lua; ArrowRight muda a fala e o tabuleiro; End mostra a fala final; "Abrir no Analisar" navega com o PGN.
  - Fetch rejeita → alerta + "Tentar de novo" que recarrega com sucesso.
  - 404 → "Partida não encontrada" e link de volta.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement**.
- [ ] **Step 4: Run** `npx vitest run` — Expected: tudo PASS; conferir no navegador (desktop e 375 px).
- [ ] **Step 5: Commit**

## Finalização

- Mostrar ao dono, no chat, as introduções das absurdas antes de publicar.
- `npx tsc -p tsconfig.json`, `npx vitest run`, `npm run build` — Expected: sem erros.
- Revisão final do branch por revisor independente; corrigir Critical/Important com TDD.
- Juntar na `main`, testar, `git push origin main`, conferir o site publicado (lista, uma absurda, uma comum, celular).
