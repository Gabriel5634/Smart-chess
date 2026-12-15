# Sons, visão do passado e revisão — Plano

**Spec:** `docs/superpowers/specs/2026-12-15-som-setas-revisao-design.md`
**Execução:** inline (escolha anterior do usuário), revisão final por revisor separado.

## Global Constraints
- pt-BR; visual próprio; nada de arquivos de áudio externos.
- Limites e fórmulas exatamente como no spec.

## Review Focus
1. Navegar o passado enquanto o motor pensa: o lance do motor entra na partida, a vista continua no passado.
2. Promoção/roque/xeque com som certo (mate toca som de fim).
3. Revisão de PGN começando de FEN próprio (sem livro).
4. Avaliações de mate na precisão (sem NaN).
5. Som desligado persiste após recarregar.

### Task 1: Sons
- `src/lib/sound.ts`: `type SoundKind = 'move'|'capture'|'check'|'castle'|'promote'|'start'|'end'|'illegal'|'correct'|'wrong'`; `soundForMove(m: Move, after: Chess): SoundKind` (mate/fim → 'end', xeque → 'check', promoção → 'promote', roque → 'castle', captura → 'capture', senão 'move'); `playSound(k)`; `isSoundOn()/setSoundOn(b)` (storage `soundOn`, padrão true).
- Botão no topo (`App.tsx`). Pages usam `soundForMove`.
- Testes `tests/sound.test.ts`: cada tipo; `setSoundOn(false)` persiste.

### Task 2: Visão do passado
- `src/lib/browse.ts`: `browse(view: number|null, total: number, key: 'ArrowLeft'|'ArrowRight'|'Home'|'End'): number|null` (null = lance atual; total = nº de posições − 1).
- `Play.tsx` e `Puzzles.tsx`: lista de FENs; tabuleiro só leitura e aviso quando `view !== null`.
- Testes: `tests/browse.test.ts`; `tests/play-browse.test.tsx` (Board mock recebe `onMove` undefined no passado; lance do motor durante a vista não muda a vista).

### Task 3: MultiPV
- `uci.ts`: `parseInfo` devolve `multipv` (padrão 1) e aceita qualquer índice.
- `engine.ts`: `analyze(fen, depth, multipv = 1)` devolve também `lines: {score, pv}[]` (perspectiva das brancas, ordenadas); `play` força MultiPV 1.
- Testes em `tests/uci.test.ts`.

### Task 4: Lógica da revisão
- `src/lib/review.ts`: `winPct(cp)`, `moveAccuracy(before, after)`, `gameAccuracy(list)`, `isSacrifice(fen, uci)`, `bookPlies(startFen, sanMoves)`, `classify(input)`, `reviewGame(engine, sanMoves, depth, onProgress, startFen?)`, `commentFor(...)`, `CLASS_INFO` (rótulo, símbolo, cor).
- Testes `tests/review.test.ts` com os limites do spec.

### Task 5: Tela de revisão
- `Board.tsx`: prop `badge?: { square; symbol; color }` via `squareRenderer`.
- `Analysis.tsx`: precisão, tabela-resumo, cartão do lance (ícone + comentário + melhor linha), badge, sons ao navegar.
- `OpeningDetail.tsx`: sons ao navegar.

### Task 6: Final
- Suite completa, build, revisão por subagente, juntar na main, push.
