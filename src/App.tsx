import { HashRouter, NavLink, Route, Routes } from 'react-router-dom';
import Home from './pages/Home';
import Puzzles from './pages/Puzzles';
import Play from './pages/Play';
import Analysis from './pages/Analysis';
import Openings from './pages/Openings';
import OpeningDetail from './pages/OpeningDetail';

const SECTIONS = [
  { to: '/problemas', label: 'Problemas' },
  { to: '/jogar', label: 'Jogar' },
  { to: '/analisar', label: 'Analisar' },
  { to: '/aberturas', label: 'Aberturas' },
];

export default function App() {
  return (
    <HashRouter>
      <header className="topbar">
        <NavLink to="/" className="brand">
          <span aria-hidden="true">♞</span> Casa do Cavalo
        </NavLink>
        <nav>
          {SECTIONS.map((s) => (
            <NavLink key={s.to} to={s.to}>
              {s.label}
            </NavLink>
          ))}
        </nav>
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
        </Routes>
      </main>
    </HashRouter>
  );
}
