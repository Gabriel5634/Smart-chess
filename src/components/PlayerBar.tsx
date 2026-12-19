import type { ReactNode } from 'react';
import { initials } from '../lib/players';
import type { PieceType } from '../lib/players';

export type PlayerAvatar =
  | { kind: 'photo'; src: string }
  | { kind: 'initials' }
  | { kind: 'node'; node: ReactNode };

type Props = {
  name: string;
  avatar: PlayerAvatar;
  /** Texto ao lado do nome, como o rating. */
  detail?: string;
  color: 'white' | 'black';
  toMove: boolean;
  /** Peças do adversário que este jogador capturou. */
  captured: PieceType[];
  advantage: number;
};

const GLYPH: Record<PieceType, string> = { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛' };
const PIECE_NAME: Record<PieceType, string> = { p: 'peão', n: 'cavalo', b: 'bispo', r: 'torre', q: 'dama' };

/** Silhueta genérica de pessoa, para quem não tem foto. */
export function PersonIcon() {
  return (
    <svg className="player-person" viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="15" r="7.5" />
      <path d="M5 40c0-9 6.7-15 15-15s15 6 15 15z" />
    </svg>
  );
}

/** Faixa de um jogador acima ou abaixo do tabuleiro: foto, nome, capturas e vantagem. */
export default function PlayerBar({ name, avatar, detail, color, toMove, captured, advantage }: Props) {
  const side = color === 'white' ? 'Brancas' : 'Pretas';
  return (
    <div
      role="group"
      aria-label={`${side}: ${name}`}
      aria-current={toMove ? 'true' : undefined}
      className={`player-bar${toMove ? ' to-move' : ''}`}
    >
      <div className="player-avatar" aria-hidden="true">
        {avatar.kind === 'photo' ? (
          <img src={avatar.src} alt="" draggable={false} />
        ) : avatar.kind === 'node' ? (
          avatar.node
        ) : (
          <span className="player-initials">{initials(name)}</span>
        )}
      </div>
      <div className="player-info">
        <div className="player-name">
          <span className={`side-swatch ${color}`} title={side} />
          <strong>{name}</strong>
          {detail && <span className="player-detail">({detail})</span>}
        </div>
        <div className="player-material">
          {captured.length > 0 && (
            <span
              className={`player-captured cap-${color === 'white' ? 'black' : 'white'}`}
              aria-label={`Capturou: ${captured.map((t) => PIECE_NAME[t]).join(', ')}`}
            >
              {captured.map((t) => GLYPH[t]).join('')}
            </span>
          )}
          {advantage > 0 && <span className="player-adv">+{advantage}</span>}
        </div>
      </div>
    </div>
  );
}
