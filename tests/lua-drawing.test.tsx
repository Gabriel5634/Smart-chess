import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import Lua from '../src/components/Lua';
import type { LuaMood } from '../src/lib/lua';

const MOODS: LuaMood[] = ['feliz', 'empolgada', 'pensativa', 'preocupada', 'assustada', 'comemorando'];

describe('desenho da Lua', () => {
  it('desenha os 6 humores com rótulo acessível', () => {
    for (const mood of MOODS) {
      const { container, unmount } = render(<Lua mood={mood} />);
      const svg = container.querySelector('svg')!;
      expect(svg.getAttribute('aria-label')).toBe(`Lua ${mood}`);
      expect(svg.getAttribute('role')).toBe('img');
      expect(svg.getAttribute('data-mood')).toBe(mood);
      unmount();
    }
  });

  it('humores diferentes têm desenhos diferentes', () => {
    const html = MOODS.map((m) => {
      const { container, unmount } = render(<Lua mood={m} />);
      const h = container.innerHTML.replace(/data-mood="\w+"|aria-label="[^"]*"/g, '');
      unmount();
      return h;
    });
    expect(new Set(html).size).toBe(MOODS.length);
  });

  it('tem a plaquinha com o nome', () => {
    const { container } = render(<Lua mood="feliz" size={80} />);
    expect(container.textContent).toContain('Lua');
    expect(container.querySelector('svg')!.getAttribute('width')).toBe('80');
  });
});
