import { TestBed } from '@angular/core/testing';
import { Api } from '../../core/api';
import { Auth } from '../../core/auth';
import { Company } from '../../core/models';
import { Toast } from '../../core/toast';
import { ApiMock, apiError, apiMock, settle } from '../../testing/api-mock';
import { SESSION } from '../../testing/fixtures';
import { CompanyPage, LOGO_MAX_BYTES } from './company';

const COMPANY: Company = { id: 'c1', name: 'Café Aurora', description: 'Cafeteria artesanal', logoUrl: null, logoSource: null };

async function setup(load: Company | Error = COMPANY) {
  localStorage.setItem('kliq-sense.session', JSON.stringify(SESSION));
  const api: ApiMock = apiMock();
  if (load instanceof Error || 'status' in (load as object)) api.company.mockRejectedValue(load);
  else api.company.mockResolvedValue(load);
  TestBed.configureTestingModule({ providers: [{ provide: Api, useValue: api }] });
  const toast = vi.spyOn(TestBed.inject(Toast), 'show');
  const fixture = TestBed.createComponent(CompanyPage);
  fixture.detectChanges();
  await settle();
  fixture.detectChanges();
  return { fixture, cmp: fixture.componentInstance, el: fixture.nativeElement as HTMLElement, api, toast };
}

const file = (type: string, size = 10) => new File([new Uint8Array(size)], 'logo', { type });

describe('CompanyPage', () => {
  afterEach(() => localStorage.clear());

  it('loads the company into the form and the preview', async () => {
    const { cmp, el } = await setup();
    expect(cmp.name()).toBe('Café Aurora');
    expect(cmp.description()).toBe('Cafeteria artesanal');
    expect(el.querySelector('.pv-initial')?.textContent).toBe('C');
    expect(el.textContent).toContain('Cafeteria artesanal');
    expect(el.querySelector('.remove')).toBeNull();
    expect(TestBed.inject(Auth).company()?.description).toBe('Cafeteria artesanal');
  });

  it('shows a load error', async () => {
    const { cmp, el } = await setup(apiError(500, 'x', 'Falhou.') as unknown as Error);
    expect(cmp.error()).toBe('Falhou.');
    expect(el.querySelector('.alert')?.textContent).toContain('Falhou.');
  });

  it('starts in link mode for a URL logo and previews it', async () => {
    const { cmp, el, fixture } = await setup({ ...COMPANY, logoUrl: 'https://x.com/l.png', logoSource: 'url' });
    expect(cmp.logoMode()).toBe('url');
    expect(cmp.previewLogo()).toBe('https://x.com/l.png');
    expect(el.querySelector('.pv-logo')).not.toBeNull();
    el.querySelector('.pv-logo')!.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(el.querySelector('.pv-warn')).not.toBeNull();
    cmp.logoUrl.set('  ');
    expect(cmp.previewLogo()).toBeNull();
  });

  it('previews an uploaded file only in file mode', async () => {
    const { cmp } = await setup({ ...COMPANY, logoUrl: '/api/public/companies/c1/logo?v=1', logoSource: 'file' });
    expect(cmp.previewLogo()).toBe('/api/public/companies/c1/logo?v=1');
    cmp.logoMode.set('url');
    expect(cmp.previewLogo()).toBeNull();
  });

  it('validates and uploads a logo file', async () => {
    const { cmp, api, toast } = await setup();
    await cmp.upload(file('image/gif'));
    expect(cmp.formError()).toBe('Use uma imagem PNG, JPG, SVG ou WebP.');
    await cmp.upload(file('image/png', LOGO_MAX_BYTES + 1));
    expect(cmp.formError()).toBe('A imagem passou de 2 MB.');
    expect(api.uploadLogo).not.toHaveBeenCalled();

    api.uploadLogo.mockResolvedValue({ ...COMPANY, logoUrl: '/logo?v=2', logoSource: 'file' });
    await cmp.upload(file('image/png'));
    expect(cmp.formError()).toBeNull();
    expect(cmp.logoMode()).toBe('file');
    expect(cmp.uploading()).toBe(false);
    expect(toast).toHaveBeenCalledWith('Logo atualizada');

    api.uploadLogo.mockRejectedValue(apiError(413, 'logo_too_large', 'Grande demais.'));
    await cmp.upload(file('image/webp'));
    expect(cmp.formError()).toBe('Grande demais.');
  });

  it('takes files from the picker and from a drop', async () => {
    const { cmp } = await setup();
    const upload = vi.spyOn(cmp, 'upload').mockResolvedValue(undefined);
    const input = document.createElement('input');
    input.type = 'file';
    const f = file('image/png');
    Object.defineProperty(input, 'files', { value: [f] });
    cmp.onPick({ target: input } as unknown as Event);
    expect(upload).toHaveBeenCalledWith(f);

    cmp.dragging.set(true);
    const prevent = vi.fn();
    cmp.onDrop({ preventDefault: prevent, dataTransfer: { files: [f] } } as unknown as DragEvent);
    expect(prevent).toHaveBeenCalled();
    expect(cmp.dragging()).toBe(false);
    cmp.onDrop({ preventDefault: prevent, dataTransfer: null } as unknown as DragEvent);
    cmp.onPick({ target: { files: [], value: 'x' } } as unknown as Event);
    expect(upload).toHaveBeenCalledTimes(2);
  });

  it('removes the logo', async () => {
    const { cmp, api, toast, el } = await setup({ ...COMPANY, logoUrl: 'https://x.com/l.png', logoSource: 'url' });
    expect(el.querySelector('.remove')).not.toBeNull();
    api.deleteLogo.mockResolvedValue(COMPANY);
    await cmp.removeLogo();
    expect(cmp.logoUrl()).toBe('');
    expect(toast).toHaveBeenCalledWith('Logo removida');
    api.deleteLogo.mockRejectedValue(apiError(500, 'x', 'Não deu.'));
    await cmp.removeLogo();
    expect(cmp.formError()).toBe('Não deu.');
  });

  it('validates and saves the details', async () => {
    const { cmp, api, toast } = await setup();
    cmp.name.set('  ');
    await cmp.save();
    expect(cmp.formError()).toBe('Preencha o nome da empresa.');

    cmp.name.set(' Aurora ');
    cmp.logoMode.set('url');
    cmp.logoUrl.set('ftp://x');
    await cmp.save();
    expect(cmp.formError()).toBe('O link da logo precisa começar com http:// ou https://.');

    api.updateCompany.mockResolvedValue({ ...COMPANY, name: 'Aurora' });
    cmp.logoUrl.set('https://x.com/l.png');
    await cmp.save();
    expect(api.updateCompany).toHaveBeenLastCalledWith({ name: 'Aurora', description: 'Cafeteria artesanal', logoUrl: 'https://x.com/l.png' });
    expect(toast).toHaveBeenCalledWith('Dados da empresa salvos');
    expect(cmp.saving()).toBe(false);

    cmp.logoMode.set('file');
    api.updateCompany.mockRejectedValue(apiError(422, 'x', 'Inválido.'));
    await cmp.save();
    expect(api.updateCompany).toHaveBeenLastCalledWith({ name: 'Aurora', description: 'Cafeteria artesanal' });
    expect(cmp.formError()).toBe('Inválido.');
  });
});
