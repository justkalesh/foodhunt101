import { describe, expect, it } from 'vitest';
import { completions, correction, score } from '../utils/search';

const stall = (name: string, other = '', dishes = '') => ({ name, other, dishes });

describe('forgiving stall search', () => {
  it('matches exact words, word starts and small typos', () => {
    expect(score('rolls', stall('Rolls On'))).toBeGreaterThan(0);
    expect(score('rol', stall('Rolls On'))).toBeGreaterThan(0);
    expect(score('panner', stall('X', '', 'Paneer Tikka'))).toBeGreaterThan(0);
    expect(score('panee', stall('X', '', 'Paneer Tikka'))).toBeGreaterThan(0);
    expect(score('biryni', stall('X', '', 'Veg Biryani'))).toBeGreaterThan(0);
    expect(score('momos', stall('Rolls On', 'Fast food', 'Egg roll'))).toBe(0);
  });

  it('needs every typed word to match, and does not guess on very short words', () => {
    expect(score('paneer roll', stall('X', '', 'Paneer Tikka\nEgg roll'))).toBeGreaterThan(0);
    expect(score('paneer pizza', stall('X', '', 'Paneer Tikka'))).toBe(0);
    expect(score('tea', stall('Tealogy'))).toBeGreaterThan(0);
    expect(score('tee', stall('Tealogy'))).toBe(0);
  });

  it('ranks names above dishes, and name starts highest', () => {
    const byName = score('chai', stall('High On Chai'));
    const byDish = score('chai', stall('Juice Bar', '', 'Masala Chai'));
    expect(byName).toBeGreaterThan(byDish);
    expect(score('high', stall('High On Chai'))).toBeGreaterThan(byName);
  });

  it('suggests how to finish a word or phrase', () => {
    const vocab = ['Paneer Tikka', 'Paneer Roll', 'Pizza', 'High On Chai'];
    expect(completions('pan', vocab)).toEqual(['eer tikka']);
    expect(completions('paneer r', vocab)).toEqual(['oll']);
    expect(completions('hi', vocab)).toEqual(['gh on chai']);
    expect(completions('p', vocab)).toEqual([]);
    expect(completions('pizza', vocab)).toEqual([]);
    expect(completions('momo', ["Momo's Villa"])).toEqual(['s villa']);
    expect(completions('high on chai', [...vocab, 'Onion Rings'])).toEqual([]);
  });

  it('offers a correction when nothing matches', () => {
    expect(correction('pannerr tika', ['Paneer Tikka', 'Pizza'])).toBe('paneer tikka');
    expect(correction('pizza', ['Pizza'])).toBeNull();
  });
});
