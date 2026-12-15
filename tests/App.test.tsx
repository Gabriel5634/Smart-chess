import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import App from '../src/App';

describe('App', () => {
  it('renders nav with four sections', () => {
    render(<App />);
    const nav = screen.getByRole('navigation');
    for (const label of ['Problemas', 'Jogar', 'Analisar', 'Aberturas']) {
      expect(nav).toHaveTextContent(label);
      expect(screen.getAllByRole('link', { name: label }).length).toBeGreaterThan(0);
    }
  });
});
