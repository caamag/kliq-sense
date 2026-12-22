import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Api } from '../../core/api';
import { apiMessage } from '../../core/auth';
import { I18n, TPipe } from '../../core/i18n';
import { CATEGORY_CLASS, KIND_INFO, categoryLabels, categoryOne, formatScore } from '../../core/kinds';
import { Category, Kind, Report, Source, TemplateSummary } from '../../core/models';
import { Toast } from '../../core/toast';
import { Bar, BarChart, Gauge, LineChart, LinePoint, Pictogram, Segment, SplitBar } from '../../shared/charts';
import { Icon } from '../../shared/icon';

type Period = '7d' | '30d' | '90d' | '12m' | 'custom';

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const SOURCE_LABEL: Record<Source, { label: string; icon: string }> = {
  link: { label: 'Link direto', icon: 'link' },
  qr: { label: 'QR code', icon: 'qr' },
  whatsapp: { label: 'WhatsApp', icon: 'whatsapp' },
  email: { label: 'E-mail', icon: 'mail' },
};

@Component({
  selector: 'app-reports',
  imports: [FormsModule, RouterLink, TPipe, Icon, LineChart, BarChart, SplitBar, Pictogram, Gauge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reports.html',
  styleUrl: './reports.scss',
})
export class ReportsPage implements OnInit {
  private api = inject(Api);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private toast = inject(Toast);
  readonly i18n = inject(I18n);

  readonly templates = signal<TemplateSummary[] | null>(null);
  readonly selected = signal<string | null>(null);
  readonly period = signal<Period>('30d');
  readonly from = signal(iso(new Date(Date.now() - 29 * 864e5)));
  readonly to = signal(iso(new Date()));
  readonly report = signal<Report | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly commentFilter = signal<'all' | Category>('all');
  readonly exporting = signal(false);

  readonly kinds = KIND_INFO;
  readonly sourceInfo = SOURCE_LABEL;
  readonly catClass = CATEGORY_CLASS;
  readonly periods: { id: Period; label: string }[] = [
    { id: '7d', label: '7 dias' },
    { id: '30d', label: '30 dias' },
    { id: '90d', label: '90 dias' },
    { id: '12m', label: '12 meses' },
    { id: 'custom', label: 'Personalizado' },
  ];

  readonly kind = computed<Kind>(() => this.report()?.template.kind ?? 'nps');
  readonly labels = computed(() => categoryLabels(this.kind()));
  readonly s = computed(() => this.report()?.summary);

  async ngOnInit() {
    try {
      const list = await this.api.templates();
      this.templates.set(list);
      const wanted = this.route.snapshot.queryParamMap.get('modelo');
      const pick = list.find((t) => t.id === wanted) ?? list[0];
      if (pick) {
        this.selected.set(pick.id);
        this.load();
      }
    } catch (err) {
      this.error.set(apiMessage(err));
    }
  }

  selectTemplate(id: string) {
    this.selected.set(id);
    this.router.navigate([], { queryParams: { modelo: id }, replaceUrl: true });
    this.load();
  }

  setPeriod(p: Period) {
    this.period.set(p);
    if (p === 'custom') return;
    const days = { '7d': 7, '30d': 30, '90d': 90, '12m': 365 }[p];
    this.from.set(iso(new Date(Date.now() - (days - 1) * 864e5)));
    this.to.set(iso(new Date()));
    this.load();
  }

  setRange(which: 'from' | 'to', value: string) {
    if (!value) return;
    (which === 'from' ? this.from : this.to).set(value);
    this.load();
  }

  async load() {
    const id = this.selected();
    if (!id) return;
    this.loading.set(true);
    this.error.set(null);
    try {
      this.report.set(await this.api.report(id, { from: this.from(), to: this.to() }));
    } catch (err) {
      this.error.set(apiMessage(err));
    } finally {
      this.loading.set(false);
    }
  }

  async exportCsv() {
    const r = this.report();
    if (!r) return;
    this.exporting.set(true);
    try {
      const blob = await this.api.exportCsv(r.template.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `respostas-${r.template.title.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      this.toast.show(this.i18n.t(apiMessage(err)));
    } finally {
      this.exporting.set(false);
    }
  }

  // ---------- números ----------

  score(v: number | null | undefined) {
    return formatScore(this.kind(), v);
  }

  /** Variação contra o período anterior, já com sinal */
  delta(cur: number | null | undefined, prev: number | null | undefined, digits = 0): { text: string; dir: 'up' | 'down' | 'flat' } | null {
    if (cur == null || prev == null) return null;
    const d = +(cur - prev).toFixed(digits);
    if (d === 0) return { text: this.i18n.t('igual'), dir: 'flat' };
    return { text: `${d > 0 ? '+' : '−'}${this.i18n.num(Math.abs(d), digits)}`, dir: d > 0 ? 'up' : 'down' };
  }

  readonly segments = computed<Segment[]>(() => {
    const s = this.s();
    const l = this.labels();
    if (!s) return [];
    return [
      { key: 'neg', label: this.i18n.t(l.negative), count: s.negative, pct: s.negativePct },
      { key: 'neu', label: this.i18n.t(l.neutral), count: s.neutral, pct: s.neutralPct },
      { key: 'pos', label: this.i18n.t(l.positive), count: s.positive, pct: s.positivePct },
    ];
  });

  readonly pictoLine = computed(() => {
    const s = this.s();
    if (!s || !s.responses) return '';
    const l = this.labels();
    const n = (p: number) => Math.round(p / 10);
    return this.i18n.t('De cada 10 clientes, {p} são {pl}, {u} {ul} e {d} {dl}.', {
      p: n(s.positivePct), pl: this.i18n.t(l.positive).toLowerCase(),
      u: n(s.neutralPct), ul: this.i18n.t(l.neutral).toLowerCase(),
      d: n(s.negativePct), dl: this.i18n.t(l.negative).toLowerCase(),
    });
  });

  private bucketLabel(date: string): string {
    const g = this.report()?.period.granularity;
    if (g === 'month') return this.i18n.date(date, { month: 'short', year: '2-digit' });
    return this.i18n.date(date, { day: '2-digit', month: 'short' });
  }

  /** Linha: nota acumulada no período. Pontos claros: nota de cada dia/semana/mês. */
  readonly evolution = computed<LinePoint[]>(() =>
    (this.report()?.evolution ?? []).map((e) => {
      const acc = e.cumulative == null ? '' : `${this.i18n.t('Acumulada')}: ${this.score(e.cumulative)}`;
      const own =
        e.score == null
          ? this.i18n.t('Sem respostas')
          : `${this.i18n.t(this.bucketName())}: ${this.score(e.score)} · ${this.i18n.t(e.responses === 1 ? '1 resposta' : '{n} respostas', { n: e.responses })}`;
      return { label: this.bucketLabel(e.date), value: e.cumulative, raw: e.score, tip: [acc, own].filter(Boolean).join(' · ') };
    }),
  );

  /** "Dia", "Semana" ou "Mês", conforme a granularidade do relatório */
  bucketName(): string {
    const g = this.report()?.period.granularity;
    return g === 'month' ? 'Mês' : g === 'week' ? 'Semana' : 'Dia';
  }

  readonly volume = computed<Bar[]>(() =>
    (this.report()?.evolution ?? []).map((e, i, arr) => {
      const every = Math.max(1, Math.ceil(arr.length / 6));
      return {
        label: i % every === 0 ? this.bucketLabel(e.date) : '',
        value: e.responses,
        tip: `${this.bucketLabel(e.date)} · ${this.i18n.t(e.responses === 1 ? '1 resposta' : '{n} respostas', { n: e.responses })}`,
        tone: 'soft' as const,
      };
    }),
  );

  private tone(v: number): 'pos' | 'neu' | 'neg' {
    if (this.kind() === 'nps') return v >= 9 ? 'pos' : v >= 7 ? 'neu' : 'neg';
    return v >= 4 ? 'pos' : v === 3 ? 'neu' : 'neg';
  }

  readonly histogram = computed<Bar[]>(() =>
    (this.report()?.histogram ?? []).map((h) => ({
      label: String(h.value),
      value: h.count,
      tip: this.i18n.t('Nota {v}: {n}', { v: h.value, n: h.count }),
      tone: this.tone(h.value),
    })),
  );

  readonly weekdays = computed<Bar[]>(() => {
    const names = [1, 2, 3, 4, 5, 6, 7].map((d) => this.i18n.date(`2024-01-0${d}`, { weekday: 'short' }));
    return (this.report()?.weekdays ?? []).map((w) => ({
      label: names[w.weekday].replace('.', ''),
      value: w.count,
      tip: this.i18n.t(w.count === 1 ? '1 resposta' : '{n} respostas', { n: w.count }),
      tone: 'main' as const,
    }));
  });

  readonly textCount = computed(() =>
    (this.report()?.questions ?? []).filter((q) => q.type === 'text').reduce((s, q) => s + q.answered, 0),
  );

  readonly sourcesTotal = computed(() => (this.report()?.sources ?? []).reduce((s, x) => s + x.count, 0));

  readonly comments = computed(() => {
    const r = this.report();
    if (!r) return [];
    const f = this.commentFilter();
    return r.questions
      .filter((q) => q.type === 'text')
      .flatMap((q) => (q.latest ?? []).map((c) => ({ ...c, question: q.text })))
      .filter((c) => f === 'all' || c.category === f)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 20);
  });

  categoryName(c: Category | null) {
    return this.i18n.t(categoryOne(this.kind(), c));
  }

  scaleQuestionBars(q: Report['questions'][number]): Bar[] {
    return (q.distribution ?? []).map((d) => ({
      label: String(d.value),
      value: d.count,
      tip: this.i18n.t('Nota {v}: {n}', { v: d.value, n: d.count }),
      tone: q.isPrimary ? this.tone(d.value) : 'main',
    }));
  }

  pct(part: number | undefined, total: number) {
    return total ? Math.round(((part ?? 0) / total) * 100) : 0;
  }

  readonly fmtScore = (v: number) => (this.kind() === 'nps' ? (v > 0 ? `+${v}` : String(v)) : `${v}%`);
}
