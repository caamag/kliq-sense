import { Injectable, Pipe, PipeTransform, inject, signal } from '@angular/core';
import { TRANSLATIONS } from './translations';

/**
 * Idiomas do Kliq Sense: português (padrão), inglês e espanhol.
 *
 * O texto em português é a própria chave: `t('Salvar')` devolve "Salvar", "Save" ou "Guardar".
 * O que faltar traduzir cai no português, nunca numa chave crua. Traduções em ./translations.ts.
 */
export type Lang = 'pt' | 'en' | 'es';
export type Vars = Record<string, string | number>;

export const LANGS: { id: Lang; short: string; label: string; locale: string }[] = [
  { id: 'pt', short: 'PT', label: 'Português', locale: 'pt-BR' },
  { id: 'en', short: 'EN', label: 'English', locale: 'en-US' },
  { id: 'es', short: 'ES', label: 'Español', locale: 'es-ES' },
];

const KEY = 'kliq.lang';
const isLang = (v: unknown): v is Lang => v === 'pt' || v === 'en' || v === 'es';

function detectLang(): Lang {
  try {
    const saved = localStorage.getItem(KEY);
    if (isLang(saved)) return saved;
  } catch {
    /* sem storage */
  }
  const code = (navigator.languages?.[0] ?? navigator.language ?? '').slice(0, 2).toLowerCase();
  return code === 'en' || code === 'es' ? code : 'pt';
}

@Injectable({ providedIn: 'root' })
export class I18n {
  readonly lang = signal<Lang>(detectLang());

  constructor() {
    this.applyDocumentLang();
  }

  get locale(): string {
    return LANGS.find((l) => l.id === this.lang())!.locale;
  }

  setLang(lang: Lang) {
    this.lang.set(lang);
    try {
      localStorage.setItem(KEY, lang);
    } catch {
      /* sem storage */
    }
    this.applyDocumentLang();
  }

  t(text: string, vars?: Vars): string {
    const lang = this.lang();
    let out = lang === 'pt' ? text : (TRANSLATIONS[text]?.[lang] ?? text);
    if (vars) for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(String(v));
    return out;
  }

  /** Número no formato do idioma (1.234 / 1,234) */
  num(value: number | null | undefined, digits = 0): string {
    if (value == null) return '—';
    return new Intl.NumberFormat(this.locale, { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(value);
  }

  date(iso: string | null | undefined, opts: Intl.DateTimeFormatOptions = { day: '2-digit', month: 'short', year: 'numeric' }): string {
    if (!iso) return '—';
    const d = iso.length === 10 ? new Date(`${iso}T12:00:00`) : new Date(iso);
    return new Intl.DateTimeFormat(this.locale, opts).format(d);
  }

  /** "há 3 dias", "2 hours ago"… */
  relative(iso: string | null | undefined): string {
    if (!iso) return '—';
    const diff = (new Date(iso).getTime() - Date.now()) / 1000;
    const rtf = new Intl.RelativeTimeFormat(this.locale, { numeric: 'auto' });
    const abs = Math.abs(diff);
    if (abs < 60) return rtf.format(Math.round(diff), 'second');
    if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute');
    if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour');
    if (abs < 86400 * 30) return rtf.format(Math.round(diff / 86400), 'day');
    if (abs < 86400 * 365) return rtf.format(Math.round(diff / (86400 * 30)), 'month');
    return rtf.format(Math.round(diff / (86400 * 365)), 'year');
  }

  private applyDocumentLang() {
    document.documentElement.lang = this.locale;
  }
}

/** `{{ 'Salvar' | t }}` — reavalia quando o idioma muda (lê o signal). */
@Pipe({ name: 't', pure: false })
export class TPipe implements PipeTransform {
  private i18n = inject(I18n);
  transform(text: string, vars?: Vars): string {
    return this.i18n.t(text, vars);
  }
}
