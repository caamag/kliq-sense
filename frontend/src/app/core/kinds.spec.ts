import { categoryLabels, categoryOne, defaultQuestions, formatScore, scoreTone } from './kinds';

describe('kinds', () => {
  it('formats NPS with sign and CSAT with percent', () => {
    expect(formatScore('nps', 42)).toBe('+42');
    expect(formatScore('nps', 0)).toBe('0');
    expect(formatScore('nps', -10)).toBe('-10');
    expect(formatScore('csat', 87)).toBe('87%');
    expect(formatScore('csat', null)).toBe('—');
    expect(formatScore('nps', undefined)).toBe('—');
  });

  it('picks a tone per score band', () => {
    expect([50, 0, -1].map((s) => scoreTone('nps', s))).toEqual(['pos', 'neu', 'neg']);
    expect([80, 60, 59].map((s) => scoreTone('csat', s))).toEqual(['pos', 'neu', 'neg']);
    expect(scoreTone('csat', null)).toBe('none');
  });

  it('names categories for each kind', () => {
    expect(categoryLabels('nps').positive).toBe('Promotores');
    expect(categoryLabels('csat').negative).toBe('Insatisfeitos');
    expect(categoryOne('nps', 'negative')).toBe('Detrator');
    expect(categoryOne('csat', 'positive')).toBe('Satisfeito');
    expect(categoryOne('csat', null)).toBe('—');
  });

  it('starts each kind with one required primary scale question', () => {
    for (const kind of ['nps', 'csat'] as const) {
      const qs = defaultQuestions(kind);
      expect(qs.filter((q) => q.isPrimary)).toEqual([expect.objectContaining({ type: 'scale', required: true })]);
    }
  });
});
