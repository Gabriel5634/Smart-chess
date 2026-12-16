import { Link } from 'react-router-dom';
import { getGames, getPuzzleRating } from '../lib/storage';

const SECTIONS = [
  { to: '/problemas', glyph: '♘', title: 'Problemas', text: 'Encontre o melhor lance e suba seu rating.' },
  { to: '/jogar', glyph: '♔', title: 'Jogar', text: 'Enfrente o Stockfish em 8 níveis de força, ou a Lua no máximo.' },
  { to: '/analisar', glyph: '♗', title: 'Analisar', text: 'Veja seus erros e os melhores lances.' },
  { to: '/aberturas', glyph: '♖', title: 'Aberturas', text: '50 aberturas e 50 defesas explicadas.' },
  { to: '/historia', glyph: '♕', title: 'História', text: 'Partidas clássicas comentadas pela Lua.' },
];

/** Lances escritos à mão na súmula: o começo da Italiana, na mesma notação do resto do site. */
const SHEET_MOVES: [string, string][] = [
  ['e4', 'e5'],
  ['Nf3', 'Nc6'],
  ['Bc4', 'Bc5'],
  ['c3', 'Nf6'],
];

export default function Home() {
  const rating = getPuzzleRating();
  const games = getGames().length;
  return (
    <section className="page home">
      <div className="home-hero">
        <div className="home-intro">
          <h1 className="home-title">Smart Chess</h1>
          <p className="home-lede">
            Treine tática, jogue contra o Stockfish, revise suas partidas e estude aberturas. Tudo roda no seu
            navegador, sem conta e sem servidor.
          </p>
          <div className="row home-actions">
            <Link to="/problemas" className="button-like primary">
              Resolver um problema
            </Link>
            <Link to="/jogar" className="button-like">
              Começar uma partida
            </Link>
          </div>
        </div>

        <figure className="sheet" aria-label="Sua súmula">
          <div className="sheet-head">
            <span className="sheet-name">Súmula</span>
            <span className="sheet-sub">Treino no Smart Chess</span>
          </div>
          <dl className="sheet-fields">
            <div>
              <dt>Rating de problemas</dt>
              <dd className="ink">{rating}</dd>
            </div>
            <div>
              <dt>Partidas salvas</dt>
              <dd className="ink">
                {games} {games === 1 ? 'partida' : 'partidas'}
              </dd>
            </div>
          </dl>
          <div className="sheet-cols" aria-hidden="true">
            <span />
            <span>Brancas</span>
            <span>Pretas</span>
          </div>
          <ol className="sheet-rows" aria-hidden="true">
            {SHEET_MOVES.map(([w, b], i) => (
              <li key={i}>
                <span className="n">{i + 1}</span>
                <span className="ink">{w}</span>
                <span className="ink">{b}</span>
              </li>
            ))}
            <li className="sheet-next">
              <span className="n">{SHEET_MOVES.length + 1}</span>
              <span className="ink faint">sua vez…</span>
              <span />
            </li>
            <li>
              <span className="n">{SHEET_MOVES.length + 2}</span>
              <span />
              <span />
            </li>
          </ol>
        </figure>
      </div>

      <h2 className="home-h2">Escolha o que treinar hoje</h2>
      <ul className="home-sections">
        {SECTIONS.map((s) => (
          <li key={s.to}>
            <Link to={s.to}>
              <span className="glyph" aria-hidden="true">
                {s.glyph}
              </span>
              <strong>{s.title}</strong>
              <span className="muted">{s.text}</span>
            </Link>
          </li>
        ))}
      </ul>

      <p className="muted credits">
        Motor: Stockfish (licença GPLv3), rodando no seu navegador. Problemas: base aberta do Lichess (domínio
        público, CC0). Seu progresso fica salvo só neste navegador.
      </p>
    </section>
  );
}
