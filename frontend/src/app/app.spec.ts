import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';
import { Toast } from './core/toast';
import { Shell } from './layout/shell';
import { SESSION } from './testing/fixtures';
import { mount } from './testing/mount';

describe('App', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));
  afterEach(() => sessionStorage.clear());

  it('plays the brand intro once per session', () => {
    const { cmp, el, fixture } = mount(App);
    expect(cmp.showIntro()).toBe(true);
    expect(el.querySelector('app-brand-intro')).not.toBeNull();
    expect(el.classList).toContain('intro-on');

    cmp.introPlaying.set(false);
    cmp.finishIntro();
    fixture.detectChanges();
    expect(el.querySelector('app-brand-intro')).toBeNull();
    expect(sessionStorage.getItem('kliq.intro')).toBe('1');

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    expect(mount(App).cmp.showIntro()).toBe(false);
  });

  it('never shows the intro on the public survey', () => {
    history.pushState({}, '', '/p/abc');
    expect(mount(App).cmp.showIntro()).toBe(false);
    history.pushState({}, '', '/');
  });

  it('shows toasts', () => {
    sessionStorage.setItem('kliq.intro', '1');
    const { el, fixture } = mount(App);
    TestBed.inject(Toast).show('Link copiado');
    fixture.detectChanges();
    expect(el.querySelector('.toast')?.textContent).toContain('Link copiado');
  });

  it('still shows the intro when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('x'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('x'); });
    const { cmp } = mount(App);
    expect(cmp.showIntro()).toBe(true);
    expect(() => cmp.finishIntro()).not.toThrow();
    vi.restoreAllMocks();
  });
});

describe('routes', () => {
  afterEach(() => localStorage.clear());

  it('lazy-loads every page', async () => {
    const all = [...routes, ...(routes.find((r) => r.children)?.children ?? [])];
    const loaded = await Promise.all(all.filter((r) => r.loadComponent).map((r) => (r.loadComponent as () => Promise<unknown>)()));
    expect(loaded.every(Boolean)).toBe(true);
  });

  it('redirects guests to the login page and unknown paths to templates', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/relatorios');
    expect(router.url).toBe('/entrar');

    localStorage.setItem('kliq-sense.session', JSON.stringify(SESSION));
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
    const logged = TestBed.inject(Router);
    await logged.navigateByUrl('/nada-aqui');
    expect(logged.url).toBe('/modelos');
  });
});

describe('Shell', () => {
  beforeEach(() => {
    localStorage.setItem('kliq-sense.session', JSON.stringify(SESSION));
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });
  afterEach(() => localStorage.clear());

  it('shows the account initials and opens the menu', () => {
    const { cmp, el, fixture } = mount(Shell);
    expect(cmp.initials).toBe('AS');
    expect(el.textContent).toContain('Café Aurora');
    el.querySelector<HTMLButtonElement>('.avatar-btn')!.click();
    fixture.detectChanges();
    expect(cmp.menuOpen()).toBe(true);

    el.querySelector<HTMLElement>('.account')!.click();
    expect(cmp.menuOpen()).toBe(true);
    document.body.click();
    expect(cmp.menuOpen()).toBe(false);

    cmp.menuOpen.set(true);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(cmp.menuOpen()).toBe(false);
  });

  it('links to the company page and logs out from the menu', () => {
    const { cmp, el, fixture } = mount(Shell);
    vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    el.querySelector<HTMLButtonElement>('.avatar-btn')!.click();
    fixture.detectChanges();
    const company = el.querySelector<HTMLAnchorElement>('a.menu-item')!;
    expect(company.getAttribute('href')).toBe('/empresa');
    company.click();
    expect(cmp.menuOpen()).toBe(false);
    cmp.menuOpen.set(true);
    fixture.detectChanges();
    el.querySelector<HTMLButtonElement>('button.menu-item')!.click();
    expect(localStorage.getItem('kliq-sense.session')).toBeNull();
  });

  it('shows the side rail with labelled icons', () => {
    const { el } = mount(Shell);
    const links = [...el.querySelectorAll<HTMLAnchorElement>('.side a')].map((a) => a.getAttribute('href'));
    expect(links).toEqual(expect.arrayContaining(['/modelos', '/relatorios', '/empresa', '/modelos/novo']));
    expect(el.querySelector('.side')?.textContent).toContain('Novo modelo');
  });

  it('falls back to K without a name', () => {
    localStorage.setItem('kliq-sense.session', JSON.stringify({ ...SESSION, user: { ...SESSION.user, name: '' } }));
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    expect(mount(Shell).cmp.initials).toBe('K');
  });
});
