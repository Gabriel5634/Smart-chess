import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import Lua from '../src/components/Lua';
import type { LuaMood } from '../src/lib/lua';

const MOODS: LuaMood[] = ['feliz', 'empolgada', 'pensativa', 'preocupada', 'assustada', 'comemorando'];

describe('desenho da Lua', () => {
  it('mostra a imagem da Lua nos 6 humores, com rótulo acessível', () => {
    for (const mood of MOODS) {
      const { container, unmount } = render(<Lua mood={mood} />);
      const box = container.querySelector('[role="img"]')!;
      expect(box.getAttribute('aria-label')).toBe(`Lua ${mood}`);
      expect(box.getAttribute('data-mood')).toBe(mood);
      const img = box.querySelector('img')!;
      expect(img.getAttribute('src')).toMatch(/lua\.webp$/);
      expect(img.getAttribute('alt')).toBe('');
      unmount();
    }
  });

  it('cada humor tem um sinal diferente', () => {
    const html = MOODS.map((m) => {
      const { container, unmount } = render(<Lua mood={m} />);
      const h = container.innerHTML.replace(/data-mood="\w+"|aria-label="[^"]*"/g, '');
      unmount();
      return h;
    });
    expect(new Set(html).size).toBe(MOODS.length);
  });

  it('respeita o tamanho', () => {
    const { container } = render(<Lua mood="feliz" size={80} />);
    expect((container.querySelector('[role="img"]') as HTMLElement).style.width).toBe('80px');
  });
});
