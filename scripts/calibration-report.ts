/**
 * Relatório de calibração a partir das partidas de scripts/calibrate.ts.
 * Uso: node scripts/calibration-report.ts [--in docs/calibration/games.jsonl] [--out docs/calibration/report.md]
 *
 * - Resultado de cada confronto, com diferença de Elo e intervalo de 95%.
 * - Ajuste conjunto (Bradley–Terry, empate = meio ponto) com L1 = 0; intervalos por bootstrap.
 * - Transitividade: confrontos não vizinhos comparados com o que o ajuste prevê.
 * - Comportamento por nível: tipos de lance, tempo e nós por lance (máquina do teste).
 * Tudo em escala RELATIVA do motor; não é rating humano.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fitRatings, pairElo } from '../src/lib/calibration-math.ts';
import type { Game } from '../src/lib/calibration-math.ts';

function arg(name: string, def: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
}
const IN = path.resolve(arg('in', 'docs/calibration/games.jsonl'));
const OUT = path.resolve(arg('out', 'docs/calibration/report.md'));
const BOOT = Number(arg('bootstrap', '300'));

type Rec = Game & {
  reason: string;
  plies: number;
  stats: Record<'white' | 'black', { moves: number; kinds: Record<string, number>; ms: number; nodes: number; maxMs: number }>;
};
const games: Rec[] = fs
  .readFileSync(IN, 'utf8')
  .split('\n')
  .filter((l) => l.trim())
  .map((l) => JSON.parse(l));

const order = (p: string) => (p.startsWith('L') ? Number(p.slice(1)) : p.startsWith('E') ? 100 + Number(p.slice(1)) / 100 : 1000);
const players = [...new Set(games.flatMap((g) => [g.white, g.black]))].sort((a, b) => order(a) - order(b));
const fmt = (x: number, d = 0) => (Number.isFinite(x) ? (x >= 0 ? '+' : '') + x.toFixed(d) : x > 0 ? '+∞' : '−∞');

// 1) Confrontos
const pairKey = (a: string, b: string) => (order(a) <= order(b) ? `${a}|${b}` : `${b}|${a}`);
const pairs = new Map<string, Rec[]>();
for (const g of games) {
  const k = pairKey(g.white, g.black);
  pairs.set(k, [...(pairs.get(k) ?? []), g]);
}

// 2) Ajuste + bootstrap (reamostra partidas dentro de cada confronto)
const fit = fitRatings(games, 'L1');
const rng = (() => {
  let s = 12345;
  return () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
})();
const boots: Record<string, number>[] = [];
for (let b = 0; b < BOOT; b++) {
  const sample: Game[] = [];
  for (const list of pairs.values()) for (let i = 0; i < list.length; i++) sample.push(list[Math.floor(rng() * list.length)]);
  boots.push(fitRatings(sample, 'L1'));
}
const ci = (f: (r: Record<string, number>) => number) => {
  const v = boots.map(f).filter(Number.isFinite).sort((a, b) => a - b);
  return [v[Math.floor(v.length * 0.025)], v[Math.floor(v.length * 0.975)]];
};

const lines: string[] = [];
lines.push('# Relatório de calibração dos níveis', '');
lines.push(`Partidas: ${games.length}. Gerado em ${new Date().toISOString().slice(0, 10)} a partir de \`${path.basename(IN)}\`.`, '');
lines.push(
  '**Escala:** Elo relativo do motor, com o nível 1 em 0. Não é rating do Chess.com nem da FIDE;',
  'ver a seção "Escalas" no fim.',
  '',
);

lines.push('## Ratings ajustados (todas as partidas juntas)', '');
lines.push('| Jogador | Elo relativo | IC 95% (bootstrap) | Partidas |', '|---|---|---|---|');
for (const p of players) {
  const [lo, hi] = ci((r) => r[p]);
  const n = games.filter((g) => g.white === p || g.black === p).length;
  lines.push(`| ${p} | ${fmt(fit[p])} | ${fmt(lo)} a ${fmt(hi)} | ${n} |`);
}
lines.push('');

lines.push('## Distância entre níveis vizinhos', '');
lines.push('| Degrau | Ajuste conjunto | IC 95% | Só o confronto direto | IC 95% direto | Partidas diretas |', '|---|---|---|---|---|---|');
const levels = players.filter((p) => p.startsWith('L'));
let allPositive = true;
for (let i = 1; i < levels.length; i++) {
  const [a, b] = [levels[i - 1], levels[i]];
  const [lo, hi] = ci((r) => r[b] - r[a]);
  if (!(lo > 0)) allPositive = false;
  const direct = pairs.get(pairKey(a, b)) ?? [];
  const d = direct.length ? pairElo(direct, b) : null;
  lines.push(
    `| ${a} → ${b} | ${fmt(fit[b] - fit[a])} | ${fmt(lo)} a ${fmt(hi)} | ${d ? fmt(d.elo) : '—'} | ${d ? `${fmt(d.lo)} a ${fmt(d.hi)}` : '—'} | ${direct.length} |`,
  );
}
lines.push('', allPositive ? '**Todos os degraus têm IC 95% acima de zero.**' : '**Atenção: algum degrau tem IC 95% que inclui zero ou negativo.**', '');

lines.push('## Todos os confrontos', '');
lines.push('| Confronto (A × B) | Partidas | V / E / D de B | Pontos de B | Elo B − A | IC 95% | Previsto pelo ajuste | Resíduo (z) |', '|---|---|---|---|---|---|---|---|');
for (const [k, list] of [...pairs.entries()].sort()) {
  const [a, b] = k.split('|');
  const d = pairElo(list, b);
  const pred = fit[b] - fit[a];
  const se = (d.hi - d.lo) / (2 * 1.96);
  const z = Number.isFinite(d.elo) && se > 0 ? (d.elo - pred) / se : NaN;
  lines.push(
    `| ${a} × ${b} | ${list.length} | ${d.w} / ${d.d} / ${d.l} | ${(d.score * 100).toFixed(1)}% | ${fmt(d.elo)} | ${fmt(d.lo)} a ${fmt(d.hi)} | ${fmt(pred)} | ${Number.isFinite(z) ? z.toFixed(2) : '—'} |`,
  );
}
lines.push('', 'Resíduo |z| > 2 indica confronto que o modelo de uma só escala não explica bem (não transitividade).', '');

lines.push('## Comportamento por nível (máquina do teste)', '');
lines.push(
  '| Nível | Lances | Melhor | Bom | Erro posicional | Erro tático | Tempo médio por lance | Pior tempo | Nós médios |',
  '|---|---|---|---|---|---|---|---|---|',
);
for (const p of levels) {
  const tot = { moves: 0, ms: 0, nodes: 0, maxMs: 0, kinds: {} as Record<string, number> };
  for (const g of games) {
    for (const side of ['white', 'black'] as const) {
      if (g[side] !== p) continue;
      const s = g.stats[side];
      tot.moves += s.moves;
      tot.ms += s.ms;
      tot.nodes += s.nodes;
      tot.maxMs = Math.max(tot.maxMs, s.maxMs);
      for (const [kk, v] of Object.entries(s.kinds)) tot.kinds[kk] = (tot.kinds[kk] ?? 0) + v;
    }
  }
  const pct = (kk: string) => `${(((tot.kinds[kk] ?? 0) / tot.moves) * 100).toFixed(1)}%`;
  lines.push(
    `| ${p} | ${tot.moves} | ${pct('melhor')} | ${pct('bom')} | ${pct('posicional')} | ${pct('tatico')} | ${(tot.ms / tot.moves).toFixed(0)} ms | ${tot.maxMs.toFixed(0)} ms | ${Math.round(tot.nodes / tot.moves)} |`,
  );
}
lines.push('');

const reasons: Record<string, number> = {};
for (const g of games) reasons[g.reason] = (reasons[g.reason] ?? 0) + 1;
lines.push('## Fim das partidas', '', Object.entries(reasons).map(([r, n]) => `- ${r}: ${n}`).join('\n'), '');

lines.push(
  '## Escalas',
  '',
  '- Os números acima medem os níveis **uns contra os outros** e contra referências do próprio Stockfish',
  '  (`E<elo>` = `UCI_LimitStrength` + `UCI_Elo`, com nós fixos por lance). O `UCI_Elo` nominal só vale nas',
  '  condições em que o Stockfish o calibrou (outro controle de tempo, contra outros motores), então as',
  '  referências servem de régua interna, não de âncora absoluta.',
  '- Rating do Chess.com é outra população (humanos) e outro sistema (Glicko). Motores fracos artificiais',
  '  erram de um jeito diferente de humanos; a relação entre as escalas não é conhecida sem dados de',
  '  partidas humanas contra estes níveis. Por isso nenhum número daqui deve aparecer como "Elo Chess.com".',
  '- Intervalos de 95% cobrem só o ruído de amostragem destas partidas. Não cobrem: aberturas escolhidas,',
  '  diferença entre motor contra motor e humano contra motor, nem variação de hardware.',
  '',
);

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, lines.join('\n'));
fs.writeFileSync(
  OUT.replace(/\.md$/, '.json'),
  JSON.stringify(
    Object.fromEntries(players.map((p) => [p, { elo: Math.round(fit[p]), ci95: ci((r) => r[p]).map(Math.round) }])),
    null,
    2,
  ),
);
console.log(`Relatório: ${OUT}`);
console.log(lines.slice(0, 40).join('\n'));
