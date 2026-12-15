import type { LuaMood } from '../lib/lua';

/** A Lua: o desenho da golden do dono do site, com um sinal que muda conforme o humor. */

const SRC = `${import.meta.env.BASE_URL}lua.webp`;

/** Sinal no canto da imagem; "feliz" é o desenho como ele é. */
const MARK: Record<LuaMood, string | null> = {
  feliz: null,
  empolgada: '✨',
  pensativa: '🤔',
  preocupada: '😟',
  assustada: '😱',
  comemorando: '🎉',
};

export default function Lua({ mood, size = 120 }: { mood: LuaMood; size?: number }) {
  const mark = MARK[mood];
  return (
    <div
      role="img"
      aria-label={`Lua ${mood}`}
      data-mood={mood}
      className={`lua lua-${mood}`}
      style={{ width: `${size}px`, height: `${size}px` }}
    >
      <img src={SRC} alt="" draggable={false} />
      {mark && (
        <span className="lua-mark" aria-hidden="true">
          {mark}
        </span>
      )}
    </div>
  );
}
