import { useState } from 'react';
import { HashRouter, NavLink, Route, Routes } from 'react-router-dom';
import { isSoundOn, playSound, setSoundOn } from './lib/sound';
import Home from './pages/Home';
import Puzzles from './pages/Puzzles';
import Play from './pages/Play';
import Analysis from './pages/Analysis';
import Openings from './pages/Openings';
import OpeningDetail from './pages/OpeningDetail';
import History from './pages/History';
import HistoryGame from './pages/HistoryGame';

const SECTIONS = [
  { to: '/problemas', label: 'Problemas' },
  { to: '/jogar', label: 'Jogar' },
  { to: '/analisar', label: 'Analisar' },
  { to: '/aberturas', label: 'Aberturas' },
  { to: '/historia', label: 'História' },
];

function SoundToggle() {
  const [on, setOn] = useState(isSoundOn);
  return (
    <button
      className="sound-toggle"
      aria-label={on ? 'Desligar som' : 'Ligar som'}
      title={on ? 'Desligar som' : 'Ligar som'}
      onClick={() => {
        setSoundOn(!on);
        setOn(!on);
        if (!on) playSound('move');
      }}
    >
      {on ? '🔊' : '🔇'}
    </button>
  );
}

export default function App() {
  return (
    <HashRouter>
      <header className="topbar">
        <NavLink to="/" className="brand">
          <span aria-hidden="true">♞</span> Smart Chess
        </NavLink>
        <nav>
          {SECTIONS.map((s) => (
            <NavLink key={s.to} to={s.to}>
              {s.label}
            </NavLink>
          ))}
        </nav>
        <SoundToggle />
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/problemas" element={<Puzzles />} />
          <Route path="/jogar" element={<Play />} />
          <Route path="/analisar" element={<Analysis />} />
          <Route path="/analisar/:gameId" element={<Analysis />} />
          <Route path="/aberturas" element={<Openings />} />
          <Route path="/aberturas/:id" element={<OpeningDetail />} />
          <Route path="/historia" element={<History />} />
          <Route path="/historia/:id" element={<HistoryGame />} />
        </Routes>
      </main>
    </HashRouter>
  );
}
