import type { Judgment } from '../lib/analysis';

const MARK: Record<string, string> = { imprecisão: '?!', erro: '?', capivarada: '??' };

export default function MoveList({
  moves,
  judgments,
  current,
  onSelect,
}: {
  moves: string[];
  judgments: Judgment[];
  current: number;
  onSelect: (ply: number) => void;
}) {
  const rows: number[] = [];
  for (let i = 0; i < moves.length; i += 2) rows.push(i);
  return (
    <div className="movelist">
      {rows.map((i) => (
        <div className="movelist-row" key={i}>
          <span className="muted">{i / 2 + 1}.</span>
          {[i, i + 1].map((j) =>
            j < moves.length ? (
              <button
                key={j}
                className={`mv ${current === j + 1 ? 'current' : ''} ${judgments[j + 1] ? `j-${judgments[j + 1]}` : ''}`}
                onClick={() => onSelect(j + 1)}
              >
                {moves[j]}
                {judgments[j + 1] ? MARK[judgments[j + 1]!] : ''}
              </button>
            ) : (
              <span key={j} />
            ),
          )}
        </div>
      ))}
    </div>
  );
}
