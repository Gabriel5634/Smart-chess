import { scoreToCp, winChance } from '../lib/analysis';
import type { AnalyzedPosition } from '../lib/analysis';

const W = 300;
const H = 80;
const COLORS = { imprecisão: '#e0c13a', erro: '#e08a3a', capivarada: '#d95c5c' } as const;

export default function EvalGraph({
  positions,
  total,
  current,
  onSelect,
}: {
  positions: AnalyzedPosition[];
  total: number;
  current: number;
  onSelect: (ply: number) => void;
}) {
  if (total < 2) return null;
  const x = (i: number) => (i / (total - 1)) * W;
  const y = (p: AnalyzedPosition) => H / 2 - winChance(scoreToCp(p.score)) * (H / 2 - 2);
  const line = positions.map((p, i) => `${x(i)},${y(p)}`).join(' ');
  const area = positions.length ? `0,${H / 2} ${line} ${x(positions.length - 1)},${H / 2}` : '';
  return (
    <svg
      className="evalgraph"
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      role="img"
      aria-label="Gráfico de avaliação da partida"
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        onSelect(Math.round(((e.clientX - r.left) / r.width) * (total - 1)));
      }}
    >
      <rect width={W} height={H} fill="#2b313a" />
      <line x1={0} x2={W} y1={H / 2} y2={H / 2} stroke="#566" strokeWidth={0.5} />
      {area && <polygon points={area} fill="rgba(233,228,216,0.75)" />}
      {positions.map((p, i) =>
        p.judgment ? <circle key={i} cx={x(i)} cy={y(p)} r={2.5} fill={COLORS[p.judgment]} /> : null,
      )}
      <line x1={x(current)} x2={x(current)} y1={0} y2={H} stroke="#e0a73a" strokeWidth={1} />
    </svg>
  );
}
