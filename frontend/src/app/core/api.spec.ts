import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { template } from '../testing/fixtures';
import { Api, TemplateInput } from './api';
import { Toast } from './toast';

describe('Api', () => {
  let api: Api;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(Api);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const input: TemplateInput = { kind: 'nps', title: 'T', description: '', thankYou: '', scaleIcon: 'stars', questions: [] };

  it('calls the template endpoints', async () => {
    const calls: [Promise<unknown>, string, string, unknown?][] = [
      [api.templates(), 'GET', '/api/templates'],
      [api.template('t1'), 'GET', '/api/templates/t1'],
      [api.createTemplate(input), 'POST', '/api/templates', input],
      [api.updateTemplate('t1', input), 'PUT', '/api/templates/t1', input],
      [api.setActive('t1', false), 'PATCH', '/api/templates/t1/status', { isActive: false }],
      [api.duplicate('t1'), 'POST', '/api/templates/t1/duplicate', {}],
      [api.deleteTemplate('t1'), 'DELETE', '/api/templates/t1'],
      [api.survey('tok'), 'GET', '/api/public/surveys/tok'],
    ];
    for (const [promise, method, url, body] of calls) {
      const req = http.expectOne({ method, url });
      expect(req.request.method).toBe(method);
      if (body !== undefined) expect(req.request.body).toEqual(body);
      req.flush(template());
      await promise;
    }
  });

  it('sends the report period with the browser timezone offset', async () => {
    const done = api.report('t1', { from: '2026-12-01', to: '2026-12-22', granularity: 'week' });
    const req = http.expectOne((r) => r.url === '/api/templates/t1/report');
    expect(req.request.params.get('from')).toBe('2026-12-01');
    expect(req.request.params.get('granularity')).toBe('week');
    expect(req.request.params.get('tzOffset')).toBe(String(-new Date().getTimezoneOffset()));
    req.flush({});
    await done;
  });

  it('downloads the CSV as a blob and submits public answers', async () => {
    const csv = api.exportCsv('t1');
    const req = http.expectOne('/api/templates/t1/responses.csv');
    expect(req.request.responseType).toBe('blob');
    req.flush(new Blob(['a;b']));
    expect(await csv).toBeInstanceOf(Blob);

    const body = { name: 'Bia', email: 'b@x.com', source: 'qr' as const, answers: { q1: 5 } };
    const sent = api.submit('tok', body);
    const post = http.expectOne('/api/public/surveys/tok/responses');
    expect(post.request.body).toEqual(body);
    post.flush({ ok: true, thankYou: 'Valeu' });
    expect((await sent).ok).toBe(true);
  });
});

describe('Toast', () => {
  afterEach(() => vi.useRealTimers());

  it('shows a message and hides it after a while', () => {
    vi.useFakeTimers();
    const toast = TestBed.inject(Toast);
    toast.show('Link copiado');
    expect(toast.message()).toBe('Link copiado');
    vi.advanceTimersByTime(2000);
    toast.show('Outro');
    vi.advanceTimersByTime(2000);
    expect(toast.message()).toBe('Outro');
    vi.advanceTimersByTime(700);
    expect(toast.message()).toBeNull();
  });
});
