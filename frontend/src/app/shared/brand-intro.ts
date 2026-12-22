import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, ViewEncapsulation, input, output, signal } from '@angular/core';
import { TPipe } from '../core/i18n';

/**
 * Abertura padrão da marca Kliq — a mesma do site e do Kliq Manager (portada de React para Angular).
 *
 * Coreografia (≈3,4 s):
 *  1. As quatro peças do símbolo se encaixam em volta do centro.
 *  2. O lettering "kli" é desenhado; o "q" aparece flutuando FORA da palavra, à direita.
 *  3. O "q" se aproxima, recua (antecipação) e dispara até se encaixar.
 *  4. No encontro: brilho verde, anel, faíscas e o "clique!" em cima do "q".
 *  5. O nome do produto ("sense") sobe embaixo do logotipo, seguido da assinatura.
 *  6. Cortina noite + lima sobe e revela a página.
 */
export const BRAND_INTRO_HOLD = 3400;
const CURTAIN_MS = 1100;
const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ']);

@Component({
  selector: 'app-brand-intro',
  imports: [TPipe],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './brand-intro.scss',
  template: `
    <div class="bi" [class.bi-out]="out()" role="status" [attr.aria-label]="'Carregando {name}' | t: { name: 'kliq ' + product() }">
      <div class="bi-layer bi-lima"></div>
      <div class="bi-layer bi-dark">
        <div class="bi-grid"></div>
        <div class="bi-glow"></div>
      </div>

      <div class="bi-stage">
        <div class="bi-lockup">
          <div class="bi-flash"></div>
          <svg class="bi-logo" viewBox="-10 -30 344 188" overflow="visible" aria-hidden="true">
            <g class="bi-bump">
              <svg x="0" y="5" width="92" height="92" viewBox="0 0 100 100" overflow="visible">
                @for (p of pieces; track p.cls) {
                  <g class="bi-piece" [class]="'bi-piece ' + p.cls">
                    <line [attr.x1]="p.a[0]" [attr.y1]="p.a[1]" [attr.x2]="p.b[0]" [attr.y2]="p.b[1]" [attr.stroke]="p.c" stroke-width="15" stroke-linecap="round" />
                    <circle [attr.cx]="p.a[0]" [attr.cy]="p.a[1]" r="12" [attr.fill]="p.c" />
                    <circle [attr.cx]="p.b[0]" [attr.cy]="p.b[1]" r="12" [attr.fill]="p.c" />
                  </g>
                }
                <circle class="bi-core" cx="50" cy="50" r="12" fill="#fff" />
              </svg>
              <svg x="120" y="0" width="194" height="128" viewBox="0 0 194 128" overflow="visible">
                <g fill="none" stroke="#fff" stroke-width="14" stroke-linecap="round" stroke-linejoin="round">
                  <path class="bi-stroke bi-s1" d="M12 12V90" />
                  <path class="bi-stroke bi-s2" d="M14 68C26 62 36 52 44 40" />
                  <path class="bi-stroke bi-s2" d="M27 57C34 68 40 79 45 90" />
                  <path class="bi-stroke bi-s3" d="M68 12V74C68 85 73 90 82 90" />
                  <path class="bi-stroke bi-s4" d="M106 52V90" />
                  <g class="bi-q">
                    <circle cx="150" cy="67" r="22" />
                    <path d="M172 46V110C172 117 176 120 182 120" />
                  </g>
                </g>
                <circle class="bi-ring" cx="128" cy="67" r="16" fill="none" stroke="#B2E32A" />
                @for (a of sparks; track a) {
                  <line class="bi-spark" x1="128" y1="40" x2="128" y2="30" stroke="#B2E32A" stroke-width="4" stroke-linecap="round"
                    [style.--a]="a + 'deg'" style="transform-origin: 128px 67px; transform-box: view-box" />
                }
                <circle class="bi-dot" cx="106" cy="24" r="9" fill="#B2E32A" />
              </svg>
            </g>
          </svg>
          <span class="bi-click">{{ 'clique!' | t }}</span>
          <span class="bi-product">{{ product() }}</span>
        </div>
        <p class="bi-tag">{{ tagline() | t }}</p>
      </div>
    </div>
  `,
})
export class BrandIntro implements OnInit, OnDestroy {
  readonly product = input('sense');
  readonly tagline = input('Opiniões que fazem sentido.');
  /** A cortina começou a subir (bom momento para animar a página) */
  readonly reveal = output<void>();
  /** A abertura terminou e pode ser removida */
  readonly done = output<void>();

  readonly out = signal(false);
  readonly pieces = [
    { c: '#B2E32A', a: [18, 18], b: [50, 18], cls: 'bi-p1' },
    { c: '#87C53A', a: [82, 18], b: [82, 50], cls: 'bi-p2' },
    { c: '#4E9A3A', a: [82, 82], b: [50, 82], cls: 'bi-p3' },
    { c: '#8FA5A5', a: [18, 82], b: [18, 50], cls: 'bi-p4' },
  ];
  readonly sparks = Array.from({ length: 8 }, (_, i) => i * 45);

  private timers: ReturnType<typeof setTimeout>[] = [];
  private unlock: () => void = () => {};

  ngOnInit() {
    this.unlock = lockScroll();
    this.timers.push(
      setTimeout(() => {
        window.scrollTo(0, 0);
        this.out.set(true);
        this.reveal.emit();
      }, BRAND_INTRO_HOLD),
      setTimeout(() => {
        this.unlock();
        this.done.emit();
      }, BRAND_INTRO_HOLD + CURTAIN_MS),
    );
  }

  ngOnDestroy() {
    this.timers.forEach(clearTimeout);
    this.unlock();
  }
}

/** Trava a rolagem durante a abertura (roda do mouse, toque e teclado). Devolve a função que destrava. */
function lockScroll() {
  const html = document.documentElement;
  const restoration = history.scrollRestoration;
  if (restoration) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);
  html.classList.add('intro-lock');
  document.body.classList.add('intro-lock');
  const block = (e: Event) => e.preventDefault();
  const blockKeys = (e: KeyboardEvent) => {
    if (SCROLL_KEYS.has(e.key)) e.preventDefault();
  };
  window.addEventListener('wheel', block, { passive: false });
  window.addEventListener('touchmove', block, { passive: false });
  window.addEventListener('keydown', blockKeys);
  let locked = true;
  return () => {
    if (!locked) return;
    locked = false;
    html.classList.remove('intro-lock');
    document.body.classList.remove('intro-lock');
    window.removeEventListener('wheel', block);
    window.removeEventListener('touchmove', block);
    window.removeEventListener('keydown', blockKeys);
    if (restoration) history.scrollRestoration = restoration;
  };
}
