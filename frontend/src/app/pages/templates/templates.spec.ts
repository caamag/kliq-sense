import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Api } from '../../core/api';
import { Toast } from '../../core/toast';
import { ApiMock, apiError, apiMock, isErr } from '../../testing/api-mock';
import { summary } from '../../testing/fixtures';
import { mount } from '../../testing/mount';
import { TemplatesPage } from './templates';

const NPS = summary();
const CSAT = summary({ id: 't2', kind: 'csat', title: 'Delivery', isActive: false, stats: { responses: 5, score: 80, positivePct: 80, negativePct: 0, lastResponseAt: null } });
const EMPTY = summary({ id: 't3', title: 'Sem respostas', stats: { responses: 0, score: null, positivePct: 0, negativePct: 0, lastResponseAt: null } });

async function setup(list: unknown = [NPS, CSAT, EMPTY]) {
  const api: ApiMock = apiMock();
  if (isErr(list)) api.templates.mockRejectedValue(list);
  else api.templates.mockResolvedValue(list);
  TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: Api, useValue: api }] });
  const router = TestBed.inject(Router);
  const nav = vi.spyOn(router, 'navigate').mockResolvedValue(true);
  const toast = vi.spyOn(TestBed.inject(Toast), 'show');
  const m = mount(TemplatesPage);
  await m.fixture.whenStable();
  m.fixture.detectChanges();
  return { ...m, api, nav, toast };
}

describe('TemplatesPage', () => {
  it('lists templates with totals and filters by kind', async () => {
    const { cmp, el, fixture } = await setup();
    expect(cmp.totals()).toEqual({ templates: 3, active: 2, responses: 15 });
    expect(el.textContent).toContain('Experiência na loja');
    expect(el.textContent).toContain('Delivery');
    cmp.filter.set('csat');
    fixture.detectChanges();
    expect(cmp.visible().map((t) => t.id)).toEqual(['t2']);
    expect(el.textContent).not.toContain('Experiência na loja');
  });

  it('shows the welcome panel when there are no templates', async () => {
    const { el, cmp, nav } = await setup([]);
    expect(el.textContent).toContain('Qual pesquisa você quer criar primeiro?');
    cmp.create('csat');
    expect(nav).toHaveBeenCalledWith(['/modelos/novo'], { queryParams: { tipo: 'csat' } });
  });

  it('shows a loading error', async () => {
    const { el, cmp } = await setup(apiError(500, 'x', 'Servidor fora do ar.'));
    expect(cmp.error()).toBe('Servidor fora do ar.');
    expect(el.textContent).toContain('Servidor fora do ar.');
  });

  it('pauses and activates surveys', async () => {
    const { cmp, api, toast } = await setup();
    api.setActive.mockResolvedValue({});
    await cmp.toggle(NPS);
    expect(api.setActive).toHaveBeenCalledWith('t1', false);
    expect(cmp.items()![0].isActive).toBe(false);
    expect(toast).toHaveBeenLastCalledWith('Pesquisa pausada');
    await cmp.toggle(CSAT);
    expect(toast).toHaveBeenLastCalledWith('Pesquisa ativada');

    api.setActive.mockRejectedValue(apiError(500, 'x', 'Falhou.'));
    await cmp.toggle(NPS);
    expect(toast).toHaveBeenLastCalledWith('Falhou.');
  });

  it('duplicates and opens the copy', async () => {
    const { cmp, api, nav, toast } = await setup();
    api.duplicate.mockResolvedValue({ id: 'copia' });
    await cmp.duplicate(NPS);
    expect(nav).toHaveBeenCalledWith(['/modelos', 'copia']);
    expect(toast).toHaveBeenCalledWith('Modelo duplicado');
    api.duplicate.mockRejectedValue(new Error('x'));
    await cmp.duplicate(NPS);
    expect(toast).toHaveBeenLastCalledWith('Algo deu errado. Tente de novo.');
  });

  it('confirms before deleting', async () => {
    const { cmp, api, el, fixture, toast } = await setup();
    api.deleteTemplate.mockResolvedValue(undefined);
    cmp.askDelete(CSAT);
    fixture.detectChanges();
    expect(el.querySelector('dialog')?.hasAttribute('open')).toBe(true);
    expect(el.querySelector('dialog')?.textContent).toContain('Delivery');
    await cmp.confirmDelete();
    expect(api.deleteTemplate).toHaveBeenCalledWith('t2');
    expect(cmp.items()!.map((t) => t.id)).toEqual(['t1', 't3']);
    expect(toast).toHaveBeenCalledWith('Modelo excluído');
    expect(cmp.toDelete()).toBeNull();

    await cmp.confirmDelete(); // nada selecionado
    expect(api.deleteTemplate).toHaveBeenCalledTimes(1);

    api.deleteTemplate.mockRejectedValue(apiError(404, 'x', 'Modelo não encontrado.'));
    cmp.askDelete(NPS);
    await cmp.confirmDelete();
    expect(toast).toHaveBeenLastCalledWith('Modelo não encontrado.');
    expect(cmp.items()!.length).toBe(2);
  });

  it('cancels the delete dialog', async () => {
    const { cmp } = await setup();
    cmp.askDelete(NPS);
    cmp.closeDelete();
    expect(cmp.toDelete()).toBeNull();
  });
});
