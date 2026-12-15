import { Link } from 'react-router-dom';
import { getGames, getPuzzleRating } from '../lib/storage';

const SHORTCUTS = [
  { to: '/problemas', icon: '🧩', title: 'Problemas', text: 'Encontre o melhor lance e suba seu rating.' },
  { to: '/jogar', icon: '♟', title: 'Jogar', text: 'Enfrente o Stockfish em 8 níveis de força.' },
  { to: '/analisar', icon: '📈', title: 'Analisar', text: 'Veja seus erros e os melhores lances.' },
  { to: '/aberturas', icon: '📚', title: 'Aberturas', text: '50 aberturas e 50 defesas explicadas.' },
];

export default function Home() {
  const rating = getPuzzleRating();
  const games = getGames().length;
  return (
    <section className="page">
      <h1>Bem-vindo à Casa do Cavalo</h1>
      <div className="row" style={{ gap: '1rem', marginBottom: '1.2rem' }}>
        <div className="card">
          <div className="muted">Rating de problemas</div>
          <div style={{ fontSize: '2rem', fontWeight: 700 }}>{rating}</div>
        </div>
        <div className="card">
          <div className="muted">Partidas salvas</div>
          <div style={{ fontSize: '2rem', fontWeight: 700 }}>
            {games} {games === 1 ? 'partida' : 'partidas'}
          </div>
        </div>
      </div>
      <div className="opening-grid">
        {SHORTCUTS.map((s) => (
          <Link key={s.to} to={s.to} className="card opening-card">
            <div style={{ fontSize: '2rem' }} aria-hidden="true">
              {s.icon}
            </div>
            <strong>{s.title}</strong>
            <span className="muted">{s.text}</span>
          </Link>
        ))}
      </div>
      <p className="muted" style={{ marginTop: '2rem', fontSize: '0.85rem' }}>
        Motor: Stockfish (licença GPLv3), rodando no seu navegador. Problemas: base aberta do Lichess
        (domínio público, CC0). Seu progresso fica salvo só neste navegador.
      </p>
    </section>
  );
}
