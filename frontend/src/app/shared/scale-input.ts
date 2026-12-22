import { ChangeDetectionStrategy, Component, computed, input, model, signal } from '@angular/core';
import { Kind, ScaleIcon } from '../core/models';
import { NgTemplateOutlet } from '@angular/common';
import { TPipe } from '../core/i18n';

/** Boca de cada carinha (1 = muito triste … 5 = muito feliz) */
const MOUTHS = ['M8 17c1.2-2.6 6.8-2.6 8 0', 'M8.5 16.2c1.5-1.2 5.5-1.2 7 0', 'M8.5 15.5h7', 'M8.5 14.8c1.5 1.4 5.5 1.4 7 0', 'M7.8 14c.6 3.4 7.8 3.4 8.4 0Z'];

/**
 * Pergunta de escala: números (NPS 0–10 ou 1–5), estrelas, carinhas ou corações.
 * Funciona como um grupo de rádio (setas do teclado mudam a nota).
 */
@Component({
  selector: 'app-scale-input',
  imports: [TPipe, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div [class]="'scale ' + mode()" [attr.role]="readonly() ? null : 'radiogroup'" [attr.aria-label]="readonly() ? null : label()" (mouseleave)="hover.set(null)">
      @for (v of values(); track v) {
        @if (readonly()) {
          <span class="opt" [class.on]="isOn(v)" [class.sel]="value() === v" aria-hidden="true">
            <ng-container *ngTemplateOutlet="glyph; context: { $implicit: v }" />
          </span>
        } @else {
          <button type="button" role="radio" class="opt"
            [attr.aria-checked]="value() === v" [attr.aria-label]="v + ' / ' + max()"
            [attr.tabindex]="tabIndexFor(v)"
            [class.on]="isOn(v)" [class.sel]="value() === v"
            (click)="pick(v)" (mouseenter)="hover.set(v)" (keydown)="key($event, v)">
            <ng-container *ngTemplateOutlet="glyph; context: { $implicit: v }" />
          </button>
        }
      }
    </div>
    @if (showLabels()) {
      <div class="ends" aria-hidden="true">
        <span>{{ lowLabel() | t }}</span><span>{{ highLabel() | t }}</span>
      </div>
    }

    <ng-template #glyph let-v>
      @switch (mode()) {
        @case ('stars') {
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.8 2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9Z" /></svg>
        }
        @case ('hearts') {
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 12.6 12 20l-7.5-7.4A5 5 0 1 1 12 6a5 5 0 1 1 7.5 6.6Z" /></svg>
        }
        @case ('emojis') {
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="9.5" />
            <circle cx="9" cy="10" r="1.1" class="eye" /><circle cx="15" cy="10" r="1.1" class="eye" />
            <path [attr.d]="mouth(v)" />
          </svg>
        }
        @default { <span>{{ v }}</span> }
      }
    </ng-template>
  `,
  styles: `
    :host { display: block; }
    .scale { display: flex; flex-wrap: wrap; gap: 8px; }
    .opt { display: inline-flex; align-items: center; justify-content: center; border: 1px solid var(--borda-forte); background: #fff; color: var(--ardosia);
      transition: background .18s, color .18s, border-color .18s, transform .18s; }
    .opt:is(button):hover { border-color: var(--floresta); color: var(--noite); transform: translateY(-2px); }

    .numbers .opt { flex: 1 1 0; min-width: 40px; height: 48px; border-radius: 12px; font-weight: 600; font-size: 15px; background: #f1f4f1; border-color: transparent; }
    .numbers.nps { gap: 6px; }
    .numbers.nps .opt { min-width: 34px; }
    .numbers .opt.sel { background: var(--floresta); color: #fff; box-shadow: 0 10px 22px -12px rgba(25, 86, 9, .8); }

    .stars .opt, .hearts .opt { width: 52px; height: 52px; border-radius: 14px; border-color: transparent; background: transparent; }
    .stars svg, .hearts svg { width: 34px; height: 34px; fill: #e6ebe7; stroke: #cfd8d2; stroke-width: 1.2; stroke-linejoin: round; transition: fill .18s, stroke .18s, transform .25s; }
    .stars .opt.on svg { fill: var(--folha); stroke: var(--folha-simbolo); }
    .hearts .opt.on svg { fill: var(--neg); stroke: #b8441f; }
    .opt.sel svg { transform: scale(1.12); }

    .emojis .opt { width: 58px; height: 58px; border-radius: 14px; background: #f1f4f1; border-color: transparent; }
    .emojis svg { width: 32px; height: 32px; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
    .emojis .eye { fill: currentColor; stroke: none; }
    .emojis .opt.sel { background: var(--floresta); color: #fff; box-shadow: 0 10px 22px -12px rgba(25, 86, 9, .8); }

    .ends { display: flex; justify-content: space-between; gap: 12px; margin-top: 8px; font-size: 12px; color: var(--salvia); }
    @media (max-width: 480px) {
      .numbers.nps .opt { min-width: calc((100% - 30px) / 6); flex: 0 0 calc((100% - 30px) / 6); height: 44px; }
      .emojis .opt { width: 52px; height: 52px; }
    }
  `,
})
export class ScaleInput {
  readonly min = input(1);
  readonly max = input(5);
  readonly icon = input<ScaleIcon>('numbers');
  readonly kind = input<Kind>('csat');
  readonly label = input('');
  readonly readonly = input(false);
  readonly showLabels = input(true);
  readonly value = model<number | null>(null);
  readonly hover = signal<number | null>(null);

  /** A escala 0–10 do NPS é sempre numérica */
  readonly mode = computed(() => {
    const base = this.max() - this.min() > 5 ? 'numbers' : this.icon();
    return base === 'numbers' && this.max() === 10 ? 'numbers nps' : base;
  });
  readonly values = computed(() => Array.from({ length: this.max() - this.min() + 1 }, (_, i) => this.min() + i));
  readonly lowLabel = computed(() => (this.max() === 10 ? 'Nada provável' : 'Muito insatisfeito'));
  readonly highLabel = computed(() => (this.max() === 10 ? 'Muito provável' : 'Muito satisfeito'));

  isOn(v: number): boolean {
    const m = this.mode();
    if (m !== 'stars' && m !== 'hearts') return false;
    const ref = this.hover() ?? this.value();
    return ref != null && v <= ref;
  }

  mouth(v: number): string {
    const idx = Math.round(((v - this.min()) / (this.max() - this.min())) * 4);
    return MOUTHS[idx];
  }

  tabIndexFor(v: number): number {
    const cur = this.value();
    return cur === v || (cur == null && v === this.min()) ? 0 : -1;
  }

  pick(v: number) {
    if (!this.readonly()) this.value.set(v);
  }

  key(e: KeyboardEvent, v: number) {
    const delta = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0;
    if (!delta) return;
    e.preventDefault();
    const next = Math.min(this.max(), Math.max(this.min(), v + delta));
    this.pick(next);
    const group = (e.currentTarget as HTMLElement).parentElement;
    (group?.children[next - this.min()] as HTMLElement | undefined)?.focus();
  }
}
