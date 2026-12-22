import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

/*
 * Gráficos do Kliq Sense, em SVG puro.
 * Regras: traços finos (linha 2px), barras com pontas arredondadas apoiadas na base, 2px de folga
 * entre preenchimentos, grade discreta, um só eixo por gráfico e dica (tooltip) ao passar o mouse.
 * Cores das categorias: --pos (verde) · --neu (cinza, ponto neutro) · --neg (laranja).
 */

/** Passo "redondo" do eixo para no máximo 4 intervalos */
export const tickUnit = (span: number) => [5, 10, 20, 25, 50].find((u) => span / u <= 4) ?? 50;

/** value: linha principal (contínua). raw: valor de cada período, desenhado como ponto claro. */
export interface LinePoint { label: string; value: number | null; raw?: number | null; tip: string }

/** Linha da evolução da nota, com mira e dica no hover. */
@Component({
  selector: 'app-line-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wrap" (mouseleave)="hover.set(null)">
      <svg [attr.viewBox]="'0 0 ' + W + ' ' + H" preserveAspectRatio="none" class="svg" role="img" [attr.aria-label]="ariaLabel()">
        @for (t of ticks(); track t) {
          <line [attr.x1]="PL" [attr.x2]="W - PR" [attr.y1]="y(t)" [attr.y2]="y(t)" class="grid" [class.zero]="t === 0 && domain()[0] < 0" />
        }
        @if (area()) { <path [attr.d]="area()" class="area" /> }
        <path [attr.d]="path()" class="line" />
        @if (hover() !== null) {
          <line [attr.x1]="x(hover()!)" [attr.x2]="x(hover()!)" [attr.y1]="PT" [attr.y2]="H - PB" class="cross" />
        }
        @for (p of points(); track $index; let i = $index) {
          <rect [attr.x]="x(i) - step() / 2" [attr.y]="0" [attr.width]="step()" [attr.height]="H" fill="transparent" (mouseenter)="hover.set(i)" />
        }
      </svg>
      <!-- Pontos em HTML para ficarem redondos (o SVG estica na horizontal) -->
      <div class="marks" aria-hidden="true">
        @for (p of rawDots(); track p.i) {
          <span class="raw" [class.on]="hover() === p.i" [style.left.%]="(p.x / W) * 100" [style.top.%]="(p.y / H) * 100"></span>
        }
        @for (p of dots(); track p.i) {
          <span class="pt" [class.on]="hover() === p.i" [class.last]="p.last" [style.left.%]="(p.x / W) * 100" [style.top.%]="(p.y / H) * 100"></span>
        }
      </div>
      <div class="yaxis" aria-hidden="true">
        @for (t of ticks(); track t) { <span [style.top.%]="(y(t) / H) * 100">{{ fmt()(t) }}</span> }
      </div>
      <div class="xaxis" aria-hidden="true">
        @for (l of xLabels(); track $index) { <span [style.left.%]="(x(l.i) / W) * 100">{{ l.label }}</span> }
      </div>
      @if (hover() !== null && points()[hover()!]; as p) {
        <div class="tip" [style.left.%]="(x(hover()!) / W) * 100" [class.flip]="x(hover()!) > W * 0.7">
          <strong>{{ p.label }}</strong><span>{{ p.tip }}</span>
        </div>
      }
    </div>
  `,
  styles: `
    :host { display: block; }
    .wrap { position: relative; height: 240px; padding-left: 40px; padding-bottom: 22px; }
    .svg { width: 100%; height: 100%; overflow: visible; display: block; }
    .grid { stroke: #e7ece8; stroke-width: 1; vector-effect: non-scaling-stroke; }
    .grid.zero { stroke: #b9c4bf; stroke-dasharray: 4 4; }
    .line { fill: none; stroke: var(--floresta); stroke-width: 2.5; vector-effect: non-scaling-stroke; stroke-linejoin: round; stroke-linecap: round; }
    .area { fill: rgba(135, 197, 58, .16); }
    .marks { position: absolute; left: 40px; right: 0; top: 0; bottom: 22px; pointer-events: none; }
    .marks span { position: absolute; border-radius: 50%; transform: translate(-50%, -50%); transition: transform .15s; }
    .raw { width: 7px; height: 7px; background: var(--folha); opacity: .45; }
    .raw.on { opacity: .9; transform: translate(-50%, -50%) scale(1.3); }
    .pt { width: 10px; height: 10px; background: #fff; border: 2.5px solid var(--floresta); opacity: 0; }
    .pt.on, .pt.last { opacity: 1; }
    .pt.on { transform: translate(-50%, -50%) scale(1.2); }
    .cross { stroke: var(--salvia); stroke-width: 1; stroke-dasharray: 3 3; vector-effect: non-scaling-stroke; }
    .yaxis { position: absolute; left: 0; top: 0; bottom: 22px; width: 34px; }
    .yaxis span { position: absolute; right: 0; transform: translateY(-50%); font-size: 11px; color: var(--salvia); }
    .xaxis { position: absolute; left: 40px; right: 0; bottom: 0; height: 18px; }
    .xaxis span { position: absolute; transform: translateX(-50%); font-size: 11px; color: var(--salvia); white-space: nowrap; }
    .tip { position: absolute; top: 4px; transform: translateX(12px); pointer-events: none; display: flex; flex-direction: column; gap: 2px;
      padding: 8px 12px; border-radius: 12px; background: var(--noite); color: #fff; font-size: 12px; white-space: nowrap; box-shadow: 0 12px 24px -12px rgba(3,28,4,.6); z-index: 2; }
    .tip.flip { transform: translateX(calc(-100% - 12px)); }
    .tip strong { font-weight: 600; color: var(--lima); }
  `,
})
export class LineChart {
  readonly points = input.required<LinePoint[]>();
  readonly min = input(0);
  readonly max = input(100);
  readonly fmt = input<(v: number) => string>((v) => String(v));
  readonly ariaLabel = input('');
  readonly hover = signal<number | null>(null);

  readonly W = 600;
  readonly H = 218;
  readonly PL = 0;
  readonly PR = 0;
  readonly PT = 8;
  readonly PB = 8;

  readonly step = computed(() => (this.W - this.PL - this.PR) / Math.max(1, this.points().length - 1));

  /**
   * Faixa do eixo ajustada aos dados (com folga), dentro dos limites da escala.
   * Assim a variação aparece, em vez de uma linha achatada entre −100 e +100.
   */
  readonly domain = computed<[number, number]>(() => {
    const vals = this.points().flatMap((p) => [p.value, p.raw]).filter((v): v is number => v != null);
    if (!vals.length) return [this.min(), this.max()];
    const full = this.max() - this.min();
    const pad = Math.max(full * 0.05, 5);
    let lo = Math.max(this.min(), Math.min(...vals) - pad);
    let hi = Math.min(this.max(), Math.max(...vals) + pad);
    const minSpan = full * 0.25;
    if (hi - lo < minSpan) {
      const mid = (hi + lo) / 2;
      lo = Math.max(this.min(), mid - minSpan / 2);
      hi = Math.min(this.max(), lo + minSpan);
      lo = Math.max(this.min(), hi - minSpan);
    }
    const unit = tickUnit(hi - lo);
    return [Math.max(this.min(), Math.floor(lo / unit) * unit), Math.min(this.max(), Math.ceil(hi / unit) * unit)];
  });

  readonly ticks = computed(() => {
    const [lo, hi] = this.domain();
    const unit = tickUnit(hi - lo);
    const out: number[] = [];
    for (let t = lo; t <= hi + 0.001; t += unit) out.push(Math.round(t));
    return out;
  });

  x(i: number) {
    const n = this.points().length;
    return n <= 1 ? this.W / 2 : this.PL + i * this.step();
  }
  y(v: number) {
    const [lo, hi] = this.domain();
    return this.PT + (1 - (v - lo) / (hi - lo || 1)) * (this.H - this.PT - this.PB);
  }

  readonly dots = computed(() => {
    const pts = this.points().flatMap((p, i) => (p.value == null ? [] : [{ i, x: this.x(i), y: this.y(p.value), last: false }]));
    if (pts.length) pts[pts.length - 1].last = true;
    return pts;
  });

  readonly rawDots = computed(() =>
    this.points().flatMap((p, i) => (p.raw == null ? [] : [{ i, x: this.x(i), y: this.y(p.raw) }])),
  );

  /** Linha contínua: períodos sem dado são pulados, sem quebrar o traço */
  readonly path = computed(() =>
    this.dots().map((p, k) => `${k ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' '),
  );

  readonly area = computed(() => {
    const pts = this.dots();
    if (pts.length < 2) return '';
    const [lo, hi] = this.domain();
    const base = this.y(Math.max(lo, Math.min(0, hi)));
    return `M${pts[0].x} ${base} ` + pts.map((p) => `L${p.x} ${p.y}`).join(' ') + ` L${pts[pts.length - 1].x} ${base} Z`;
  });

  readonly xLabels = computed(() => {
    const pts = this.points();
    const every = Math.max(1, Math.ceil(pts.length / 6));
    return pts.map((p, i) => ({ i, label: p.label })).filter((_, i) => i % every === 0 || i === pts.length - 1)
      .filter((l, idx, arr) => idx === arr.length - 1 || arr[arr.length - 1].i - l.i >= every * 0.6);
  });
}

export interface Bar { label: string; value: number; tip: string; tone?: 'pos' | 'neu' | 'neg' | 'main' | 'soft' }

/** Colunas verticais (histograma das notas, volume por período, dias da semana). */
@Component({
  selector: 'app-bar-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="bars" [style.height.px]="height()" (mouseleave)="hover.set(null)" role="img" [attr.aria-label]="ariaLabel()">
      @for (b of bars(); track $index; let i = $index) {
        <div class="col" (mouseenter)="hover.set(i)">
          @if (showValues()) { <span class="val">{{ b.value || '' }}</span> }
          <span class="bar" [class]="'bar ' + (b.tone ?? 'main')" [class.dim]="hover() !== null && hover() !== i"
            [style.height.%]="max() ? (b.value / max()) * 100 : 0"></span>
          <span class="lbl">{{ b.label }}</span>
          @if (hover() === i) { <span class="tip">{{ b.tip }}</span> }
        </div>
      }
    </div>
  `,
  styles: `
    :host { display: block; }
    .bars { display: flex; align-items: stretch; gap: 2px; padding-bottom: 22px; position: relative; }
    .col { position: relative; flex: 1; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; min-width: 0; }
    .bar { width: min(100%, 36px); min-height: 2px; border-radius: 4px 4px 0 0; transition: opacity .15s, height .6s var(--ease-out); }
    .bar.main { background: var(--floresta); }
    .bar.soft { background: var(--folha); }
    .bar.pos { background: var(--pos); }
    .bar.neu { background: var(--neu); }
    .bar.neg { background: var(--neg); }
    .bar.dim { opacity: .45; }
    .val { font-size: 11px; font-weight: 600; color: var(--ardosia); margin-bottom: 4px; }
    .lbl { position: absolute; bottom: -20px; font-size: 11px; color: var(--salvia); white-space: nowrap; }
    .tip { position: absolute; bottom: calc(100% + 4px); left: 50%; transform: translateX(-50%); z-index: 2; pointer-events: none;
      padding: 6px 10px; border-radius: 10px; background: var(--noite); color: #fff; font-size: 12px; white-space: nowrap; }
  `,
})
export class BarChart {
  readonly bars = input.required<Bar[]>();
  readonly height = input(180);
  readonly showValues = input(false);
  readonly ariaLabel = input('');
  readonly hover = signal<number | null>(null);
  readonly max = computed(() => Math.max(0, ...this.bars().map((b) => b.value)));
}

export interface Segment { key: 'pos' | 'neu' | 'neg'; label: string; count: number; pct: number }

/** Barra 100% empilhada (detratores · neutros · promotores) com rótulos. */
@Component({
  selector: 'app-split-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="split" [class.dark]="dark()" role="img" [attr.aria-label]="aria()">
      @for (s of segments(); track s.key) {
        @if (s.pct > 0) {
          <span class="seg" [class]="'seg ' + s.key" [style.flex-grow]="s.pct" [title]="s.label + ': ' + s.count + ' (' + s.pct + '%)'">
            @if (s.pct >= 9) { <b>{{ round(s.pct) }}%</b> }
          </span>
        }
      }
    </div>
  `,
  styles: `
    :host { display: block; }
    .split { display: flex; gap: 2px; height: 34px; border-radius: 10px; overflow: hidden; background: #eef2ef; }
    .split.dark { background: rgba(255,255,255,.08); }
    .seg { display: flex; align-items: center; justify-content: center; min-width: 4px; flex-basis: 0; font-size: 12px; }
    .seg b { font-weight: 700; }
    .pos { background: var(--pos); color: #fff; }
    .neu { background: var(--neu); color: var(--noite); }
    .neg { background: var(--neg); color: var(--noite); }
    .dark .pos { background: var(--pos-d); }
    .dark .neu { background: var(--neu-d); color: #fff; }
    .dark .neg { background: var(--neg-d); }
  `,
})
export class SplitBar {
  readonly segments = input.required<Segment[]>();
  readonly dark = input(false);
  readonly aria = computed(() => this.segments().map((s) => `${s.label} ${s.pct}%`).join(', '));
  round(v: number) {
    return Math.round(v);
  }
}

/** Pictograma: de cada 10 clientes, quantos promovem, ficam neutros ou detratam. */
@Component({
  selector: 'app-pictogram',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="people" role="img" [attr.aria-label]="aria()">
      @for (p of people(); track $index) {
        <svg viewBox="0 0 24 32" [class]="p" aria-hidden="true">
          <circle cx="12" cy="7" r="5.5" />
          <path d="M2.5 30v-6.5C2.5 17.8 6.8 14.5 12 14.5s9.5 3.3 9.5 9V30Z" />
        </svg>
      }
    </div>
  `,
  styles: `
    :host { display: block; }
    .people { display: grid; grid-template-columns: repeat(10, 1fr); gap: 6px; }
    svg { width: 100%; height: auto; max-height: 56px; }
    .pos { fill: var(--pos); }
    .neu { fill: var(--neu); }
    .neg { fill: var(--neg); }
    .empty { fill: #e3e8e4; }
    svg { animation: enter-up .5s var(--ease-out) both; }
    @for $i from 1 through 10 { svg:nth-child(#{$i}) { animation-delay: #{$i * 0.04}s; } }
  `,
})
export class Pictogram {
  /** Percentuais (somam ~100) */
  readonly pos = input(0);
  readonly neu = input(0);
  readonly neg = input(0);
  readonly aria = input('');

  /** Arredonda para 10 pessoas pelo método do maior resto (a soma dá sempre 10) */
  readonly people = computed(() => {
    const raw = [
      { k: 'neg', v: this.neg() / 10 },
      { k: 'neu', v: this.neu() / 10 },
      { k: 'pos', v: this.pos() / 10 },
    ];
    const total = raw.reduce((s, r) => s + r.v, 0);
    if (!total) return Array(10).fill('empty');
    const base = raw.map((r) => ({ ...r, n: Math.floor(r.v), rest: r.v - Math.floor(r.v) }));
    let left = 10 - base.reduce((s, r) => s + r.n, 0);
    [...base].sort((a, b) => b.rest - a.rest).forEach((r) => {
      if (left > 0) {
        r.n++;
        left--;
      }
    });
    return base.flatMap((r) => Array(r.n).fill(r.k)).reverse();
  });
}

/** Medidor em meia-lua para a nota principal (NPS −100…100 ou CSAT 0…100). */
@Component({
  selector: 'app-gauge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 200 112" class="g" aria-hidden="true">
      <path d="M16 100 A84 84 0 0 1 184 100" class="track" />
      @if (value() !== null) {
        <path d="M16 100 A84 84 0 0 1 184 100" class="fill" pathLength="100" [attr.stroke-dasharray]="frac() * 100 + ' 100'" />
        <circle [attr.cx]="knob().x" [attr.cy]="knob().y" r="7" class="knob" />
      }
    </svg>
  `,
  styles: `
    :host { display: block; }
    .g { width: 100%; overflow: visible; }
    .track { fill: none; stroke: rgba(255,255,255,.1); stroke-width: 14; stroke-linecap: round; }
    .fill { fill: none; stroke: var(--lima); stroke-width: 14; stroke-linecap: round; animation: grow 1.1s var(--ease-out) both; }
    .knob { fill: var(--noite); stroke: var(--lima); stroke-width: 4; }
    @keyframes grow { from { stroke-dasharray: 0 100; } }
  `,
})
export class Gauge {
  readonly value = input<number | null>(null);
  readonly min = input(0);
  readonly max = input(100);
  readonly frac = computed(() => {
    const v = this.value();
    if (v == null) return 0;
    return Math.max(0, Math.min(1, (v - this.min()) / (this.max() - this.min())));
  });
  readonly knob = computed(() => {
    const a = Math.PI * (1 - this.frac());
    return { x: 100 + 84 * Math.cos(a), y: 100 - 84 * Math.sin(a) };
  });
}
