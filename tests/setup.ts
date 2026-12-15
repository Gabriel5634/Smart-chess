import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import { responseTiming } from '../src/lib/opponent';

// Nos testes o lance do adversário sai na hora (a espera mínima é só para pessoas).
responseTiming.enabled = false;

afterEach(() => {
  cleanup();
  localStorage.clear();
});
