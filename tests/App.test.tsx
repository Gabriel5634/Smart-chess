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

describe('sound toggle', () => {
  it('toggles and persists sound setting', async () => {
    const { fireEvent } = await import('@testing-library/react');
    const { isSoundOn } = await import('../src/lib/sound');
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Desligar som' }));
    expect(isSoundOn()).toBe(false);
    expect(screen.getByRole('button', { name: 'Ligar som' })).toBeInTheDocument();
  });
});

describe('theme toggle', () => {
  it('switches between light and dark and remembers the choice', async () => {
    const { fireEvent } = await import('@testing-library/react');
    const { setTheme, getTheme } = await import('../src/lib/theme');
    setTheme('light');
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Usar tema escuro' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(getTheme()).toBe('dark');
    fireEvent.click(screen.getByRole('button', { name: 'Usar tema claro' }));
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(getTheme()).toBe('light');
  });
});
