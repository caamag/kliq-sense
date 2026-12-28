import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { Api } from '../../core/api';
import { ApiMock, apiError, apiMock, isErr } from '../../testing/api-mock';
import { survey } from '../../testing/fixtures';
import { SurveyPage } from './survey';

async function setup(opts: { load?: unknown; src?: string } = {}) {
  const api: ApiMock = apiMock();
  if (isErr(opts.load)) api.survey.mockRejectedValue(opts.load);
  else api.survey.mockResolvedValue(opts.load ?? survey());
  api.submit.mockResolvedValue({ ok: true, thankYou: 'Valeu!' });
  TestBed.configureTestingModule({
    providers: [
      { provide: Api, useValue: api },
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(opts.src ? { src: opts.src } : {}) } } },
    ],
  });
  const fixture = TestBed.createComponent(SurveyPage);
  fixture.componentRef.setInput('token', 'tok');
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, cmp: fixture.componentInstance, el: fixture.nativeElement as HTMLElement, api };
}

function fill(cmp: SurveyPage) {
  cmp.name.set('Bia');
  cmp.email.set('bia@x.com');
  cmp.set('q1', 4);
  cmp.set('q2', true);
}

describe('SurveyPage', () => {
  afterEach(() => vi.useRealTimers());

  it('loads the survey and sets the page title', async () => {
    const { cmp, el, api } = await setup();
    expect(api.survey).toHaveBeenCalledWith('tok');
    expect(cmp.state()).toBe('form');
    expect(document.title).toBe('Atendimento do delivery · Café Aurora');
    expect(el.textContent).toContain('Satisfação?');
    expect(el.querySelectorAll('app-scale-input').length).toBe(1);
  });

  it('tracks progress over required answers, name and email', async () => {
    const { cmp } = await setup();
    expect(cmp.requiredCount()).toBe(4);
    expect(cmp.progress()).toBe(0);
    cmp.name.set('Bia');
    cmp.email.set('não é email');
    cmp.set('q1', 5);
    expect(cmp.progress()).toBe(50);
    cmp.email.set('bia@x.com');
    cmp.set('q2', false);
    expect(cmp.progress()).toBe(100);
    expect(cmp.num('q1')).toBe(5);
    expect(cmp.num('q2')).toBeNull();
  });

  it('flags what is missing and does not send', async () => {
    vi.useFakeTimers();
    const { cmp, api, fixture, el } = await setup();
    cmp.set('q3', '   ');
    await cmp.submit();
    fixture.detectChanges();
    vi.runAllTimers();
    expect(api.submit).not.toHaveBeenCalled();
    expect(cmp.nameInvalid()).toBe(true);
    expect(cmp.emailInvalid()).toBe(true);
    expect(cmp.missing('q1', true)).toBe(true);
    expect(cmp.missing('q3', false)).toBe(false);
    expect(cmp.error()).toBe('Responda as perguntas marcadas para enviar.');
    expect(el.querySelector('.q.missing')).not.toBeNull();
  });

  it('sends the answers with a known source and shows the thanks', async () => {
    const { cmp, api, fixture, el } = await setup({ src: 'whatsapp' });
    fill(cmp);
    await cmp.submit();
    fixture.detectChanges();
    expect(api.submit).toHaveBeenCalledWith('tok', { name: 'Bia', email: 'bia@x.com', source: 'whatsapp', answers: { q1: 4, q2: true } });
    expect(cmp.state()).toBe('done');
    expect(el.textContent).toContain('Valeu!');
  });

  it('ignores unknown sources', async () => {
    const { cmp, api } = await setup({ src: 'pombo' });
    fill(cmp);
    await cmp.submit();
    expect(api.submit.mock.calls[0][1].source).toBe('link');
  });

  it('closes the form if the survey was paused meanwhile', async () => {
    const { cmp, api } = await setup();
    api.submit.mockRejectedValue(apiError(410, 'survey_closed', 'Esta pesquisa não está mais recebendo respostas.'));
    fill(cmp);
    await cmp.submit();
    expect(cmp.state()).toBe('closed');
  });

  it('asks the customer to wait when sending too often', async () => {
    const { cmp, api } = await setup();
    api.submit.mockRejectedValue(apiError(429, 'rate_limited', 'Muitas tentativas em pouco tempo. Aguarde um minuto e tente de novo.'));
    fill(cmp);
    await cmp.submit();
    expect(cmp.state()).toBe('form');
    expect(cmp.error()).toBe('Muitas tentativas em pouco tempo. Aguarde um minuto e tente de novo.');
    expect(cmp.sending()).toBe(false);
  });

  it('shows other submit errors and lets the user retry', async () => {
    const { cmp, api } = await setup();
    api.submit.mockRejectedValue(apiError(422, 'invalid_answer', 'Nota fora da escala.'));
    fill(cmp);
    await cmp.submit();
    expect(cmp.state()).toBe('form');
    expect(cmp.error()).toBe('Nota fora da escala.');
    expect(cmp.sending()).toBe(false);
  });

  it.each([
    [survey({ isActive: false }), 'closed', 'Esta pesquisa foi encerrada'],
    [apiError(404, 'survey_not_found', 'Pesquisa não encontrada.'), 'missing', 'Pesquisa não encontrada'],
    [apiError(0, 'x', ''), 'error', 'Não foi possível carregar a pesquisa'],
  ])('shows the %# state screen', async (load, state, text) => {
    const { cmp, el } = await setup({ load });
    expect(cmp.state()).toBe(state);
    expect(el.textContent).toContain(text);
  });

  it('does nothing when submitting without a survey', async () => {
    const { cmp, api } = await setup({ load: apiError(500) });
    await cmp.submit();
    expect(api.submit).not.toHaveBeenCalled();
    expect(cmp.requiredCount()).toBe(2);
  });
});
