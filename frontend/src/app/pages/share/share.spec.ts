import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Api } from '../../core/api';
import { Toast } from '../../core/toast';
import { ApiMock, apiError, apiMock, isErr } from '../../testing/api-mock';
import { template } from '../../testing/fixtures';
import { SharePage } from './share';

async function setup(load: unknown = template()) {
  const api: ApiMock = apiMock();
  if (isErr(load)) api.template.mockRejectedValue(load);
  else api.template.mockResolvedValue(load);
  TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: Api, useValue: api }] });
  const toast = vi.spyOn(TestBed.inject(Toast), 'show');
  const fixture = TestBed.createComponent(SharePage);
  fixture.componentRef.setInput('id', 't1');
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, cmp: fixture.componentInstance, el: fixture.nativeElement as HTMLElement, api, toast };
}

describe('SharePage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(navigator, 'clipboard');
  });

  it('builds a link per channel', async () => {
    const { cmp, el } = await setup();
    const base = `${location.origin}/p/abc123`;
    expect(cmp.linkFor('link')).toBe(base);
    expect(cmp.linkFor('qr')).toBe(`${base}?src=qr`);
    expect(el.querySelector('code, .link-box, input')?.textContent ?? '').toBeDefined();
    expect(el.textContent).toContain('Experiência na loja');
  });

  it('puts the link in the message, or at the end if {link} was removed', async () => {
    const { cmp } = await setup();
    expect(cmp.composed('whatsapp')).toContain('?src=whatsapp');
    expect(cmp.composed('whatsapp')).not.toContain('{link}');
    cmp.message.set('Responda, por favor');
    expect(cmp.composed('email')).toBe(`Responda, por favor\n${location.origin}/p/abc123?src=email`);
    expect(cmp.whatsappUrl()).toMatch(/^https:\/\/wa\.me\/\?text=Responda/);
    expect(cmp.mailUrl()).toMatch(/^mailto:\?subject=Experi%C3%AAncia%20na%20loja&body=/);
  });

  it('copies to the clipboard and reports failures', async () => {
    const { cmp, toast } = await setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    await cmp.copy('abc');
    expect(writeText).toHaveBeenCalledWith('abc');
    expect(toast).toHaveBeenLastCalledWith('Link copiado');
    await cmp.copy('abc', 'Mensagem copiada');
    expect(toast).toHaveBeenLastCalledWith('Mensagem copiada');

    writeText.mockRejectedValue(new Error('negado'));
    await cmp.copy('abc');
    expect(toast).toHaveBeenLastCalledWith('Não foi possível copiar. Selecione e copie manualmente.');
  });

  it('downloads the QR code only when it exists', async () => {
    const { cmp } = await setup();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    cmp.qr.set(null);
    cmp.downloadQr();
    expect(click).not.toHaveBeenCalled();
    cmp.qr.set('data:image/png;base64,xyz');
    cmp.downloadQr();
    expect(click).toHaveBeenCalledTimes(1);
  });

  it('changes the QR color', async () => {
    const { cmp, fixture } = await setup();
    cmp.qrColor.set('green');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(cmp.qrColor()).toBe('green');
  });

  it('pauses and activates the survey', async () => {
    const { cmp, api, toast } = await setup();
    api.setActive.mockResolvedValue({});
    await cmp.toggleActive();
    expect(api.setActive).toHaveBeenCalledWith('t1', false);
    expect(cmp.template()!.isActive).toBe(false);
    expect(toast).toHaveBeenLastCalledWith('Pesquisa pausada');
    await cmp.toggleActive();
    expect(toast).toHaveBeenLastCalledWith('Pesquisa ativada');

    api.setActive.mockRejectedValue(apiError(500, 'x', 'Falhou.'));
    await cmp.toggleActive();
    expect(toast).toHaveBeenLastCalledWith('Falhou.');
  });

  it('shows the load error and does nothing without a template', async () => {
    const { cmp, el, api } = await setup(apiError(404, 'not_found', 'Modelo não encontrado.'));
    expect(cmp.error()).toBe('Modelo não encontrado.');
    expect(el.textContent).toContain('Modelo não encontrado.');
    expect(cmp.linkFor('qr')).toBe('');
    expect(cmp.mailUrl()).toContain('subject=&');
    await cmp.toggleActive();
    expect(api.setActive).not.toHaveBeenCalled();
    cmp.qr.set('data:x');
    expect(() => cmp.downloadQr()).not.toThrow();
  });
});
