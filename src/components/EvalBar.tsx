import { scoreToCp, winChance } from '../lib/analysis';
import type { Score } from '../lib/engine';

export function formatScore(s: Score | undefined): string {
  if (!s) return '…';
  if ('mate' in s) return `${s.mate > 0 ? '' : '-'}M${Math.abs(s.mate)}`;
  if (Math.abs(s.cp) >= 100000) return s.cp > 0 ? '1-0' : '0-1';
  return `${s.cp > 0 ? '+' : ''}${(s.cp / 100).toFixed(1)}`;
}

export default function EvalBar({ score, orientation }: { score?: Score; orientation: 'white' | 'black' }) {
  const white = score ? (winChance(scoreToCp(score)) + 1) / 2 : 0.5;
  const pct = `${(white * 100).toFixed(1)}%`;
  return (
    <div
      className="evalbar"
      style={{ flexDirection: orientation === 'white' ? 'column-reverse' : 'column' }}
      title={formatScore(score)}
      aria-label={`Avaliação ${formatScore(score)}`}
    >
      <div className="evalbar-white" style={{ height: pct }} />
      <span className="evalbar-text">{formatScore(score)}</span>
    </div>
  );
}
