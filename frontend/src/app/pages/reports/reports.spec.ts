import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { Api } from '../../core/api';
import { Report } from '../../core/models';
import { Toast } from '../../core/toast';
import { ApiMock, apiError, apiMock, isErr, settle } from '../../testing/api-mock';
import { report, summary } from '../../testing/fixtures';
import { ReportsPage } from './reports';

const CSAT_SUMMARY = summary({ id: 't2', kind: 'csat', title: 'Delivery' });

async function setup(opts: { list?: unknown; modelo?: string; rep?: Report | Error } = {}) {
  const api: ApiMock = apiMock();
  const list = opts.list ?? [summary(), CSAT_SUMMARY];
  if (isErr(list)) api.templates.mockRejectedValue(list);
  else api.templates.mockResolvedValue(list);
  if (isErr(opts.rep)) api.report.mockRejectedValue(opts.rep);
  else api.report.mockResolvedValue(opts.rep ?? report());
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: Api, useValue: api },
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(opts.modelo ? { modelo: opts.modelo } : {}) } } },
    ],
  });
  const nav = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  const toast = vi.spyOn(TestBed.inject(Toast), 'show');
  const fixture = TestBed.createComponent(ReportsPage);
  fixture.detectChanges();
  await fixture.whenStable();
  await settle();
  fixture.detectChanges();
  return { fixture, cmp: fixture.componentInstance, el: fixture.nativeElement as HTMLElement, api, nav, toast };
}

const csatReport = () => {
  const r = report();
  return {
    ...r,
    template: { ...r.template, id: 't2', kind: 'csat' as const, title: 'Delivery' },
    period: { ...r.period, granularity: 'month' as const },
    histogram: [1, 2, 3, 4, 5].map((v) => ({ value: v, count: v })),
    summary: { ...r.summary, score: 80, responses: 8, previousResponses: 8, previousScore: 80 },
  };
};

describe('ReportsPage', () => {
  it('opens the first template and renders every section', async () => {
    const { cmp, api, el } = await setup();
    expect(cmp.selected()).toBe('t1');
    expect(api.report).toHaveBeenCalledWith('t1', { from: cmp.from(), to: cmp.to() });
    for (const text of ['Evolução da nota', 'Retrato dos clientes', 'Pergunta a pergunta', 'Comentários', 'Canais de origem', 'Últimas respostas']) {
      expect(el.textContent).toContain(text);
    }
    expect(el.textContent).toContain('+30');
    expect(el.querySelectorAll('app-bar-chart').length).toBeGreaterThan(2);
  });

  it('opens the template from the query string', async () => {
    const { cmp } = await setup({ modelo: 't2' });
    expect(cmp.selected()).toBe('t2');
  });

  it('shows an empty state without templates', async () => {
    const { cmp, api, el } = await setup({ list: [] });
    expect(cmp.selected()).toBeNull();
    expect(api.report).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Nenhum modelo ainda');
    await cmp.load();
    await cmp.exportCsv();
    expect(api.exportCsv).not.toHaveBeenCalled();
  });

  it('shows errors from the list and from the report', async () => {
    expect((await setup({ list: apiError(500, 'x', 'Lista falhou.') })).cmp.error()).toBe('Lista falhou.');
    TestBed.resetTestingModule();
    const { cmp, el } = await setup({ rep: apiError(422, 'x', 'Escolha um período de até 3 anos.') });
    expect(cmp.error()).toBe('Escolha um período de até 3 anos.');
    expect(el.textContent).toContain('Escolha um período de até 3 anos.');
  });

  it('switches template and period', async () => {
    const { cmp, api, nav } = await setup();
    cmp.selectTemplate('t2');
    expect(nav).toHaveBeenCalledWith([], { queryParams: { modelo: 't2' }, replaceUrl: true });
    expect(api.report).toHaveBeenLastCalledWith('t2', expect.any(Object));

    cmp.setPeriod('7d');
    const days = (new Date(cmp.to()).getTime() - new Date(cmp.from()).getTime()) / 864e5;
    expect(Math.round(days)).toBe(6);
    const calls = api.report.mock.calls.length;
    cmp.setPeriod('custom');
    expect(api.report.mock.calls.length).toBe(calls);
    cmp.setRange('from', '');
    expect(api.report.mock.calls.length).toBe(calls);
    cmp.setRange('from', '2026-01-01');
    cmp.setRange('to', '2026-02-01');
    expect(api.report).toHaveBeenLastCalledWith('t2', { from: '2026-01-01', to: '2026-02-01' });
  });

  it('computes deltas, segments and the pictogram sentence', async () => {
    const { cmp } = await setup();
    expect(cmp.delta(30, 10)).toEqual({ text: '+20', dir: 'up' });
    expect(cmp.delta(7.5, 8.1, 1)).toEqual({ text: '−0,6', dir: 'down' });
    expect(cmp.delta(5, 5)).toEqual({ text: 'igual', dir: 'flat' });
    expect(cmp.delta(null, 5)).toBeNull();
    expect(cmp.segments().map((s) => s.label)).toEqual(['Detratores', 'Neutros', 'Promotores']);
    expect(cmp.pictoLine()).toBe('De cada 10 clientes, 5 são promotores, 3 neutros e 2 detratores.');
    expect(cmp.score(-5)).toBe('-5');
    expect(cmp.fmtScore(20)).toBe('+20');
    expect(cmp.fmtScore(-20)).toBe('-20');
  });

  it('builds chart data', async () => {
    const { cmp } = await setup();
    expect(cmp.evolution()[1].tip).toBe('Acumulada: +50 · Sem respostas');
    expect(cmp.evolution()[0].tip).toBe('Acumulada: +50 · Dia: +50 · 4 respostas');
    expect(cmp.evolution().map((p) => [p.value, p.raw])).toEqual([[50, 50], [50, null], [30, 17]]);
    expect(cmp.bucketName()).toBe('Dia');
    expect(cmp.volume().length).toBe(3);
    expect(cmp.histogram().map((h) => h.tone)).toEqual([...Array(7).fill('neg'), 'neu', 'neu', 'pos', 'pos']);
    expect(cmp.weekdays()[1].tip).toBe('1 resposta');
    expect(cmp.weekdays()[0].label).not.toContain('.');
    expect(cmp.textCount()).toBe(3);
    expect(cmp.sourcesTotal()).toBe(10);
    expect(cmp.pct(3, 10)).toBe(30);
    expect(cmp.pct(undefined, 10)).toBe(0);
    expect(cmp.pct(3, 0)).toBe(0);
    const primary = cmp.report()!.questions[0];
    expect(cmp.scaleQuestionBars(primary).at(-1)?.tone).toBe('pos');
    expect(cmp.scaleQuestionBars({ ...primary, isPrimary: false })[0].tone).toBe('main');
    expect(cmp.scaleQuestionBars({ ...primary, distribution: undefined })).toEqual([]);
  });

  it('filters comments by category', async () => {
    const { cmp, fixture, el } = await setup();
    expect(cmp.comments().map((c) => c.text)).toEqual(['Ótimo', 'Demorou', 'Ok']);
    cmp.commentFilter.set('negative');
    fixture.detectChanges();
    expect(cmp.comments().map((c) => c.text)).toEqual(['Demorou']);
    cmp.commentFilter.set('neutral');
    fixture.detectChanges();
    expect(el.textContent).toContain('Ok');
    expect(cmp.categoryName('negative')).toBe('Detrator');
    expect(cmp.categoryName(null)).toBe('—');
  });

  it('names weekly buckets', async () => {
    const r = report();
    const { cmp } = await setup({ rep: { ...r, period: { ...r.period, granularity: 'week' } } });
    expect(cmp.bucketName()).toBe('Semana');
  });

  it('uses CSAT labels and monthly buckets', async () => {
    const { cmp, fixture, el } = await setup({ rep: csatReport() });
    fixture.detectChanges();
    expect(cmp.kind()).toBe('csat');
    expect(cmp.segments()[0].label).toBe('Insatisfeitos');
    expect(cmp.histogram().map((h) => h.tone)).toEqual(['neg', 'neg', 'neu', 'pos', 'pos']);
    expect(cmp.bucketName()).toBe('Mês');
    expect(cmp.fmtScore(80)).toBe('80%');
    expect(cmp.evolution()[0].label).toMatch(/26/);
    expect(el.textContent).toContain('80%');
  });

  it('handles a period without answers', async () => {
    const r = report();
    const empty: Report = {
      ...r,
      summary: { ...r.summary, responses: 0, score: null, average: null, previousResponses: 0, previousScore: null, previousAverage: null },
      evolution: [{ date: '2026-12-22', responses: 1, score: 10, average: 9, cumulative: null }],
      questions: r.questions.map((q) => ({ ...q, latest: q.latest ? [] : undefined })),
    };
    const { cmp, el } = await setup({ rep: empty });
    expect(cmp.pictoLine()).toBe('');
    expect(cmp.evolution()[0].value).toBeNull();
    expect(cmp.evolution()[0].tip).toContain('1 resposta');
    expect(el.textContent).toContain('Nenhuma resposta neste período.');
  });

  it('has no derived data before a report loads', async () => {
    const { cmp } = await setup({ list: [] });
    expect(cmp.segments()).toEqual([]);
    expect(cmp.comments()).toEqual([]);
    expect(cmp.kind()).toBe('nps');
  });

  it('exports the CSV and reports failures', async () => {
    const { cmp, api, toast } = await setup();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    api.exportCsv.mockResolvedValue(new Blob(['a;b']));
    await cmp.exportCsv();
    expect(api.exportCsv).toHaveBeenCalledWith('t1');
    expect(click).toHaveBeenCalled();
    expect(cmp.exporting()).toBe(false);

    api.exportCsv.mockRejectedValue(apiError(500, 'x', 'Falhou.'));
    await cmp.exportCsv();
    expect(toast).toHaveBeenCalledWith('Falhou.');
    click.mockRestore();
  });
});
