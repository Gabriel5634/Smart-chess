export type MoveMark = { symbol: string; color: string; label: string } | null;

export default function MoveList({
  moves,
  marks,
  current,
  onSelect,
  startFen,
}: {
  moves: string[];
  /** Indexado pelo meio-lance (1 = primeiro lance). */
  marks: MoveMark[];
  current: number;
  onSelect: (ply: number) => void;
  /** Posição inicial; define o número do primeiro lance e se as pretas começam. */
  startFen?: string;
}) {
  const parts = startFen?.split(' ') ?? [];
  const blackFirst = parts[1] === 'b';
  const firstNumber = Math.max(1, Number(parts[5]) || 1);
  // Com as pretas começando, a primeira casa das brancas fica vazia ("…").
  const offset = blackFirst ? 1 : 0;
  const slots = moves.length + offset;
  const rows: number[] = [];
  for (let i = 0; i < slots; i += 2) rows.push(i);
  return (
    <div className="movelist">
      {rows.map((i) => (
        <div className="movelist-row" key={i}>
          <span className="muted">{firstNumber + i / 2}.</span>
          {[i, i + 1].map((slot) => {
            const j = slot - offset;
            if (j < 0) return <span key={slot} className="muted">…</span>;
            if (j >= moves.length) return <span key={slot} />;
            const mark = marks[j + 1];
            return (
              <button
                key={slot}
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
