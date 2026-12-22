import { TestBed } from '@angular/core/testing';
import { I18n, TPipe } from './i18n';

function fresh() {
  TestBed.resetTestingModule();
  return TestBed.inject(I18n);
}

describe('I18n', () => {
  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('uses the saved language first', () => {
    localStorage.setItem('kliq.lang', 'es');
    const i18n = fresh();
    expect(i18n.lang()).toBe('es');
    expect(document.documentElement.lang).toBe('es-ES');
  });

  it('falls back to the browser language, then Portuguese', () => {
    localStorage.clear();
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en-GB']);
    expect(fresh().lang()).toBe('en');
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['fr-FR']);
    expect(fresh().lang()).toBe('pt');
  });

  it('survives a storage that throws', () => {
    localStorage.clear();
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['es']);
    const i18n = fresh();
    expect(i18n.lang()).toBe('es');
    expect(() => i18n.setLang('pt')).not.toThrow();
    expect(i18n.lang()).toBe('pt');
  });

  it('translates, keeps unknown keys and fills variables', () => {
    localStorage.setItem('kliq.lang', 'pt');
    const i18n = fresh();
    expect(i18n.t('Salvar')).toBe('Salvar');
    i18n.setLang('en');
    expect(localStorage.getItem('kliq.lang')).toBe('en');
    expect(document.documentElement.lang).toBe('en-US');
    expect(i18n.t('Salvar')).toBe('Save');
    expect(i18n.t('Texto sem tradução')).toBe('Texto sem tradução');
    expect(i18n.t('{n} respostas', { n: 3 })).toBe('3 responses');
    i18n.setLang('es');
    expect(i18n.t('Salvar')).toBe('Guardar');
  });

  it('formats numbers and dates per locale', () => {
    const i18n = fresh();
    i18n.setLang('pt');
    expect(i18n.num(1234.5, 1)).toBe('1.234,5');
    expect(i18n.num(null)).toBe('—');
    expect(i18n.date(null)).toBe('—');
    expect(i18n.date('2026-12-22')).toContain('2026');
    i18n.setLang('en');
    expect(i18n.num(1234)).toBe('1,234');
    expect(i18n.date('2026-12-22T15:00:00Z', { year: 'numeric' })).toBe('2026');
  });

  it('describes relative times in every unit', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-22T12:00:00Z'));
    const i18n = fresh();
    i18n.setLang('en');
    const ago = (s: number) => i18n.relative(new Date(Date.now() - s * 1000).toISOString());
    expect(i18n.relative(undefined)).toBe('—');
    expect(ago(10)).toBe('10 seconds ago');
    expect(ago(120)).toBe('2 minutes ago');
    expect(ago(3 * 3600)).toBe('3 hours ago');
    expect(ago(2 * 86400)).toBe('2 days ago');
    expect(ago(65 * 86400)).toBe('2 months ago');
    expect(ago(800 * 86400)).toBe('2 years ago');
  });

  it('exposes translations through the t pipe', () => {
    const i18n = fresh();
    i18n.setLang('en');
    const pipe = TestBed.runInInjectionContext(() => new TPipe());
    expect(pipe.transform('Nota {v}: {n}', { v: 9, n: 2 })).toBe('Score 9: 2');
  });
});
