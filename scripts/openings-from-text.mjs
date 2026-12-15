// Converte as listas de texto (id|nome|nome internacional|ECO|lances|ideia|plano...|armadilha?)
// em src/data/openings.json. Uso: node scripts/openings-from-text.mjs brancas.txt pretas.txt
import { readFileSync, writeFileSync } from 'node:fs';

function parse(file, side) {
  return readFileSync(file, 'utf8')
    .split('\n')
    .filter((l) => l.trim())
    .map((line) => {
      const [id, name, intlName, eco, moves, idea, ...rest] = line.split('|').map((s) => s.trim());
      if (rest.length < 3 || rest.length > 4) throw new Error(`${id}: esperado 3 planos e armadilha opcional`);
      const plans = rest.slice(0, 3);
      const trap = rest[3];
      const m = moves.split(/\s+/);
      const firstMove = m[0] === 'e4' ? 'e4' : m[0] === 'd4' ? 'd4' : 'outros';
      return { id, name, intlName, eco, side, firstMove, moves: m, idea, plans, ...(trap ? { trap } : {}) };
    });
}

const [white, black] = process.argv.slice(2);
const all = [...parse(white, 'white'), ...parse(black, 'black')];
writeFileSync('src/data/openings.json', JSON.stringify(all, null, 1) + '\n');
console.log(all.length, 'entradas');
