import type { ReactNode } from 'react';
import type { LuaMood } from '../lib/lua';

/** A Lua: desenho próprio de uma golden retriever, com o rosto mudando conforme o humor. */

const FUR = '#e2a55a';
const FUR_DARK = '#c27f35';
const FUR_LIGHT = '#f5d9a8';
const INK = '#3b2a1e';

function Eyes({ mood }: { mood: LuaMood }): ReactNode {
  switch (mood) {
    case 'comemorando':
      // Olhos fechados de alegria (^ ^)
      return (
        <g stroke={INK} strokeWidth="5" fill="none" strokeLinecap="round">
          <path d="M66 92 Q76 80 86 92" />
          <path d="M114 92 Q124 80 134 92" />
        </g>
      );
    case 'assustada':
      return (
        <g>
          <circle cx="76" cy="90" r="13" fill="#fff" stroke={INK} strokeWidth="3" />
          <circle cx="124" cy="90" r="13" fill="#fff" stroke={INK} strokeWidth="3" />
          <circle cx="76" cy="90" r="4" fill={INK} />
          <circle cx="124" cy="90" r="4" fill={INK} />
        </g>
      );
    case 'pensativa':
      // Olhando para cima, para o lado
      return (
        <g fill={INK}>
          <ellipse cx="76" cy="90" rx="8" ry="10" />
          <ellipse cx="124" cy="90" rx="8" ry="10" />
          <circle cx="80" cy="84" r="3" fill="#fff" />
          <circle cx="128" cy="84" r="3" fill="#fff" />
        </g>
      );
    case 'empolgada':
      return (
        <g fill={INK}>
          <ellipse cx="76" cy="90" rx="10" ry="12" />
          <ellipse cx="124" cy="90" rx="10" ry="12" />
          <path d="M73 84 l3 -6 l3 6 l6 1 l-5 4 l2 6 l-6 -3 l-6 3 l2 -6 l-5 -4 z" fill="#fff" />
          <path d="M121 84 l3 -6 l3 6 l6 1 l-5 4 l2 6 l-6 -3 l-6 3 l2 -6 l-5 -4 z" fill="#fff" />
        </g>
      );
    default:
      return (
        <g fill={INK}>
          <ellipse cx="76" cy="90" rx="8" ry="10" />
          <ellipse cx="124" cy="90" rx="8" ry="10" />
          <circle cx="73" cy="86" r="3" fill="#fff" />
          <circle cx="121" cy="86" r="3" fill="#fff" />
        </g>
      );
  }
}

function Brows({ mood }: { mood: LuaMood }): ReactNode {
  const p = { stroke: FUR_DARK, strokeWidth: 5, strokeLinecap: 'round' as const, fill: 'none' };
  switch (mood) {
    case 'preocupada':
      return (
        <g {...p}>
          <path d="M64 74 L84 68" />
          <path d="M136 74 L116 68" />
        </g>
      );
    case 'assustada':
      return (
        <g {...p}>
          <path d="M64 66 Q76 58 88 66" />
          <path d="M112 66 Q124 58 136 66" />
        </g>
      );
    case 'pensativa':
      return (
        <g {...p}>
          <path d="M66 74 L86 74" />
          <path d="M114 70 Q124 62 136 68" />
        </g>
      );
    case 'empolgada':
      return (
        <g {...p}>
          <path d="M66 70 Q76 64 86 70" />
          <path d="M114 70 Q124 64 134 70" />
        </g>
      );
    default:
      return null;
  }
}

function Mouth({ mood }: { mood: LuaMood }): ReactNode {
  const line = { stroke: INK, strokeWidth: 4, strokeLinecap: 'round' as const, fill: 'none' };
  switch (mood) {
    case 'feliz':
      return (
        <g>
          <path d="M100 124 Q90 136 80 130 M100 124 Q110 136 120 130" {...line} />
          <path d="M94 132 Q100 150 106 132 Z" fill="#e8737f" stroke={INK} strokeWidth="2" />
        </g>
      );
    case 'empolgada':
    case 'comemorando':
      return (
        <g>
          <path d="M80 126 Q100 158 120 126 Z" fill="#6b2b2b" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          <path d="M90 140 Q100 158 110 140 Q100 134 90 140 Z" fill="#e8737f" />
        </g>
      );
    case 'pensativa':
      return <path d="M92 132 Q102 128 110 132" {...line} />;
    case 'preocupada':
      return <path d="M86 136 Q100 126 114 136" {...line} />;
    case 'assustada':
      return <ellipse cx="100" cy="136" rx="8" ry="10" fill="#6b2b2b" stroke={INK} strokeWidth="3" />;
  }
}

function Extras({ mood }: { mood: LuaMood }): ReactNode {
  switch (mood) {
    case 'comemorando':
      return (
        <g>
          {/* Chapéu de festa e confete */}
          <path d="M100 6 L82 46 L118 46 Z" fill="#5a8fd8" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <circle cx="100" cy="6" r="5" fill="#e0b43a" />
          <path d="M88 34 L112 34 M85 41 L115 41" stroke="#fff" strokeWidth="3" />
          <rect x="20" y="30" width="7" height="7" fill="#e0b43a" transform="rotate(20 23 33)" />
          <rect x="170" y="44" width="7" height="7" fill="#d94545" transform="rotate(-15 173 47)" />
          <rect x="30" y="66" width="6" height="6" fill="#2bb3b1" transform="rotate(40 33 69)" />
          <rect x="164" y="16" width="6" height="6" fill="#83b64e" />
        </g>
      );
    case 'assustada':
      return <path d="M150 56 Q158 70 150 76 Q142 70 150 56 Z" fill="#8fd0f0" stroke="#4b93b8" strokeWidth="2" />;
    case 'pensativa':
      return (
        // Cor clara: o site tem fundo escuro.
        <g fill="#e8eef5" stroke={INK} strokeWidth="1.5">
          <circle cx="158" cy="50" r="4" />
          <circle cx="168" cy="38" r="5" />
          <text x="170" y="30" fontSize="26" fontWeight="bold">?</text>
        </g>
      );
    case 'empolgada':
      return (
        <g fill="#f2a0a8" opacity="0.7">
          <ellipse cx="62" cy="112" rx="9" ry="5" />
          <ellipse cx="138" cy="112" rx="9" ry="5" />
        </g>
      );
    default:
      return null;
  }
}

/** Orelhas caídas; erguem um pouco quando ela se anima e caem mais quando se preocupa. */
function Ears({ mood }: { mood: LuaMood }): ReactNode {
  const tilt = mood === 'empolgada' || mood === 'comemorando' ? -12 : mood === 'preocupada' || mood === 'assustada' ? 10 : 0;
  return (
    <g fill={FUR_DARK} stroke={INK} strokeWidth="3" strokeLinejoin="round">
      <path d="M52 58 Q22 66 26 118 Q30 140 48 132 Q62 104 64 70 Z" transform={`rotate(${tilt} 56 62)`} />
      <path d="M148 58 Q178 66 174 118 Q170 140 152 132 Q138 104 136 70 Z" transform={`rotate(${-tilt} 144 62)`} />
    </g>
  );
}

export default function Lua({ mood, size = 120 }: { mood: LuaMood; size?: number }) {
  return (
    <svg
      role="img"
      aria-label={`Lua ${mood}`}
      data-mood={mood}
      width={size}
      height={size}
      viewBox="0 0 200 200"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Pescoço e coleira */}
      <path d="M62 150 Q100 190 138 150 L146 196 L54 196 Z" fill={FUR} stroke={INK} strokeWidth="3" />
      <path d="M60 162 Q100 186 140 162 L140 174 Q100 198 60 174 Z" fill="#d94545" stroke={INK} strokeWidth="3" />
      <circle cx="100" cy="186" r="11" fill="#e0b43a" stroke={INK} strokeWidth="2" />
      <text x="100" y="190" fontSize="9" fontWeight="bold" textAnchor="middle" fill={INK}>
        Lua
      </text>
      {/* Cabeça */}
      <path
        d="M100 40 C140 40 158 68 156 104 C154 140 130 162 100 162 C70 162 46 140 44 104 C42 68 60 40 100 40 Z"
        fill={FUR}
        stroke={INK}
        strokeWidth="3"
      />
      <path d="M86 44 Q100 36 114 44 Q106 56 100 56 Q94 56 86 44 Z" fill={FUR_LIGHT} opacity="0.6" />
      <Ears mood={mood} />
      {/* Focinho */}
      <ellipse cx="100" cy="122" rx="32" ry="24" fill={FUR_LIGHT} stroke={INK} strokeWidth="3" />
      <ellipse cx="100" cy="110" rx="12" ry="8" fill={INK} />
      <ellipse cx="96" cy="107" rx="4" ry="2" fill="#fff" opacity="0.6" />
      <path d="M100 118 L100 124" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      <Mouth mood={mood} />
      <Eyes mood={mood} />
      <Brows mood={mood} />
      <Extras mood={mood} />
    </svg>
  );
}
