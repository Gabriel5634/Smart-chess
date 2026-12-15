export type MoveMark = { symbol: string; color: string; label: string } | null;

export default function MoveList({
  moves,
  marks,
  current,
  onSelect,
}: {
  moves: string[];
  /** Indexado pelo meio-lance (1 = primeiro lance). */
  marks: MoveMark[];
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
          {[i, i + 1].map((j) => {
            if (j >= moves.length) return <span key={j} />;
            const mark = marks[j + 1];
            return (
              <button
                key={j}
                className={`mv ${current === j + 1 ? 'current' : ''}`}
                onClick={() => onSelect(j + 1)}
                title={mark?.label}
              >
                {mark && (
                  <span className="mv-icon" style={{ background: mark.color }}>
                    {mark.symbol}
                  </span>
                )}
                {moves[j]}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
