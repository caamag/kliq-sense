import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { I18n, LANGS, TPipe } from '../core/i18n';
import { Icon } from './icon';

/** PT · EN · ES — um toque para mudar; a escolha fica salva no aparelho. */
@Component({
  selector: 'app-language-switcher',
  imports: [Icon, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="ls" [class.dark]="tone() === 'dark'" role="radiogroup" [attr.aria-label]="'Idioma' | t">
      <app-icon name="globe" [size]="15" class="globe" />
      @for (l of langs; track l.id) {
        <button type="button" role="radio" [attr.aria-checked]="l.id === i18n.lang()" [attr.aria-label]="l.label"
          [title]="l.label" [attr.lang]="l.locale" (click)="i18n.setLang(l.id)">{{ l.short }}</button>
      }
    </div>
  `,
  styles: `
    .ls { display: inline-flex; align-items: center; gap: 2px; padding: 4px; border-radius: 999px; border: 1px solid var(--borda); background: #fff; }
    .globe { margin: 0 6px; color: var(--floresta); }
    button { min-height: 30px; min-width: 38px; padding: 0 8px; border: 0; border-radius: 999px; background: transparent;
      font-size: 12px; font-weight: 600; letter-spacing: .04em; color: var(--ardosia); transition: background .2s, color .2s; }
    button:hover { color: var(--noite); }
    button[aria-checked='true'] { background: var(--floresta); color: #fff; }
    .dark { background: transparent; border-color: var(--borda-escura); }
    .dark .globe { color: var(--salvia-clara); }
    .dark button { color: var(--salvia-clara); }
    .dark button:hover { color: #fff; }
    .dark button[aria-checked='true'] { background: var(--lima); color: var(--noite); }
  `,
})
export class LanguageSwitcher {
  readonly i18n = inject(I18n);
  readonly tone = input<'light' | 'dark'>('light');
  readonly langs = LANGS;
}
