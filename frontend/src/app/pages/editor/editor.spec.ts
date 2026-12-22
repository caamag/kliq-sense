import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { Api } from '../../core/api';
import { Toast } from '../../core/toast';
import { ApiMock, apiError, apiMock, isErr } from '../../testing/api-mock';
import { template } from '../../testing/fixtures';
import { EditorPage } from './editor';

async function setup(opts: { id?: string; tipo?: string; load?: unknown } = {}) {
  const api: ApiMock = apiMock();
  if (isErr(opts.load)) api.template.mockRejectedValue(opts.load);
  else api.template.mockResolvedValue(opts.load ?? template({ responseCount: 0 }));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: Api, useValue: api },
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(opts.tipo ? { tipo: opts.tipo } : {}) } } },
    ],
  });
  const nav = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  const toast = vi.spyOn(TestBed.inject(Toast), 'show');
  const fixture = TestBed.createComponent(EditorPage);
  if (opts.id) fixture.componentRef.setInput('id', opts.id);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, cmp: fixture.componentInstance, el: fixture.nativeElement as HTMLElement, api, nav, toast };
}

describe('EditorPage — creating', () => {
  afterEach(() => vi.useRealTimers());

  it('starts with the NPS defaults', async () => {
    const { cmp, el } = await setup();
    expect(cmp.editing()).toBe(false);
    expect(cmp.kind()).toBe('nps');
    expect(cmp.scaleIcon()).toBe('numbers');
    expect(cmp.questions().length).toBe(2);
    expect(cmp.scaleRange(cmp.questions()[0])).toEqual([0, 10]);
    expect(cmp.thankYou()).toContain('Obrigado');
    expect(el.textContent).toContain('Novo modelo');
  });

  it('opens on CSAT from the query string', async () => {
    const { cmp, el } = await setup({ tipo: 'csat' });
    expect(cmp.kind()).toBe('csat');
    expect(cmp.scaleIcon()).toBe('stars');
    expect(cmp.scaleRange(cmp.questions()[0])).toEqual([1, 5]);
    expect(el.querySelectorAll('.preview app-scale-input').length).toBeGreaterThan(0);
  });

  it('swaps the default primary text when switching kind, keeping custom texts', async () => {
    const { cmp } = await setup();
    cmp.applyKind('csat');
    expect(cmp.questions()[0].text).toContain('satisfeito');
    cmp.update(cmp.questions()[0].uid, { text: 'Minha pergunta' });
    cmp.applyKind('nps');
    expect(cmp.questions()[0].text).toBe('Minha pergunta');
    cmp.questions.set([]);
    cmp.applyKind('csat');
    expect(cmp.questions().length).toBe(2);
  });

  it('adds, edits, moves and removes questions up to the limit', async () => {
    vi.useFakeTimers();
    const { cmp, fixture, el } = await setup();
    cmp.addQuestion('boolean');
    cmp.addQuestion('scale');
    cmp.addQuestion('text');
    fixture.detectChanges();
    vi.runAllTimers();
    const fields = el.querySelectorAll<HTMLTextAreaElement>('.q-text');
    expect(fields[fields.length - 1].placeholder).toBe('Quer deixar um comentário?');
    expect(cmp.questions().map((q) => q.type)).toEqual(['scale', 'text', 'boolean', 'scale', 'text']);
    expect(cmp.questions()[2].required).toBe(true);
    expect(cmp.questions()[4].required).toBe(false);
    expect(cmp.hasExtraScale()).toBe(true);

    cmp.move(0, -1); // fora da lista: nada muda
    cmp.move(4, 1);
    cmp.move(1, 1);
    expect(cmp.questions().map((q) => q.type)).toEqual(['scale', 'boolean', 'text', 'scale', 'text']);

    const primary = cmp.questions()[0];
    cmp.remove(primary.uid); // a principal não sai
    cmp.remove(cmp.questions()[1].uid);
    expect(cmp.questions().length).toBe(4);

    while (!cmp.full()) cmp.addQuestion('text');
    cmp.addQuestion('text');
    expect(cmp.questions().length).toBe(10);
    fixture.detectChanges();
    expect(el.textContent).toContain('10/10');
  });

  it('keeps preview answers separate from the form', async () => {
    const { cmp } = await setup();
    const uid = cmp.questions()[0].uid;
    expect(cmp.previewNumber(uid)).toBeNull();
    cmp.setPreview(uid, 8);
    expect(cmp.previewNumber(uid)).toBe(8);
    cmp.setPreview(uid, 'texto');
    expect(cmp.previewNumber(uid)).toBeNull();
  });

  it('validates before saving', async () => {
    const { cmp, api, fixture, el } = await setup();
    await cmp.save();
    expect(cmp.error()).toBe('Dê um título ao modelo.');
    cmp.title.set('Pesquisa');
    cmp.update(cmp.questions()[1].uid, { text: '  ' });
    await cmp.save();
    expect(cmp.error()).toBe('Escreva o texto de todas as perguntas.');
    expect(cmp.invalidText(cmp.questions()[1])).toBe(true);
    fixture.detectChanges();
    expect(el.querySelector('[role=alert]')).not.toBeNull();
    expect(api.createTemplate).not.toHaveBeenCalled();
  });

  it('creates the template and opens the share page', async () => {
    const { cmp, api, nav, toast } = await setup();
    api.createTemplate.mockResolvedValue(template({ id: 'novo' }));
    cmp.title.set('Pesquisa');
    await cmp.save();
    const body = api.createTemplate.mock.calls[0][0];
    expect(body.kind).toBe('nps');
    expect(body.questions[0]).not.toHaveProperty('uid');
    expect(nav).toHaveBeenCalledWith(['/modelos', 'novo', 'compartilhar']);
    expect(toast).toHaveBeenCalledWith('Modelo criado! Agora é só compartilhar.');
  });

  it('shows save errors', async () => {
    const { cmp, api } = await setup();
    api.createTemplate.mockRejectedValue(apiError(422, 'x', 'Ícone de escala inválido.'));
    cmp.title.set('Pesquisa');
    await cmp.save();
    expect(cmp.error()).toBe('Ícone de escala inválido.');
    expect(cmp.saving()).toBe(false);
  });
});

describe('EditorPage — editing', () => {
  it('loads the template and saves changes', async () => {
    const { cmp, api, toast, el } = await setup({ id: 't1' });
    expect(api.template).toHaveBeenCalledWith('t1');
    expect(cmp.editing()).toBe(true);
    expect(cmp.title()).toBe('Experiência na loja');
    expect(cmp.shareToken()).toBe('abc123');
    expect(el.textContent).toContain('Editar modelo');

    cmp.applyKind('csat'); // tipo não muda ao editar
    expect(cmp.kind()).toBe('nps');

    api.updateTemplate.mockResolvedValue(template({ title: 'Novo' }));
    await cmp.save();
    expect(api.updateTemplate).toHaveBeenCalledWith('t1', expect.objectContaining({ title: 'Experiência na loja' }));
    expect(toast).toHaveBeenCalledWith('Alterações salvas');
  });

  it('locks the structure once there are responses', async () => {
    const { cmp, el } = await setup({ id: 't1', load: template({ responseCount: 4 }) });
    expect(cmp.locked()).toBe(true);
    expect(el.textContent).toContain('Este modelo já tem 4 respostas');
    cmp.addQuestion('text');
    cmp.remove(cmp.questions()[2].uid);
    expect(cmp.questions().length).toBe(3);
  });

  it('shows a load error', async () => {
    const { cmp } = await setup({ id: 'x', load: apiError(404, 'not_found', 'Modelo não encontrado.') });
    expect(cmp.error()).toBe('Modelo não encontrado.');
    expect(cmp.loading()).toBe(false);
  });

  it('treats a missing response count as zero', async () => {
    const { cmp } = await setup({ id: 't1', load: template({ responseCount: undefined }) });
    expect(cmp.responseCount()).toBe(0);
  });
});
