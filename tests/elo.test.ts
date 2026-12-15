import { describe, it, expect } from 'vitest';
import { updateRating } from '../src/lib/elo';

describe('updateRating', () => {
  it('win against equal gains 16', () => expect(updateRating(1200, 1200, true)).toBe(1216));
  it('loss against equal loses 16', () => expect(updateRating(1200, 1200, false)).toBe(1184));
  it('win against stronger gains more', () => expect(updateRating(1200, 1600, true)).toBe(1229));
});
