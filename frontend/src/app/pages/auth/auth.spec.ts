import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Auth } from '../../core/auth';
import { apiError } from '../../testing/api-mock';
import { mount } from '../../testing/mount';
import { LoginPage } from './login';
import { RegisterPage } from './register';

function setup() {
  const auth = { login: vi.fn().mockResolvedValue(undefined), register: vi.fn().mockResolvedValue(undefined) };
  TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: Auth, useValue: auth }] });
  const nav = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  return { auth, nav };
}

describe('LoginPage', () => {
  it('asks for both fields before calling the API', async () => {
    const { auth } = setup();
    const { cmp, el, fixture } = mount(LoginPage);
    await cmp.submit();
    fixture.detectChanges();
    expect(auth.login).not.toHaveBeenCalled();
    expect(el.querySelector('[role=alert]')?.textContent).toContain('Preencha e-mail e senha.');
  });

  it('logs in and opens the templates page', async () => {
    const { auth, nav } = setup();
    const { cmp } = mount(LoginPage);
    cmp.email = 'ana@x.com';
    cmp.password = 'segredo123';
    await cmp.submit();
    expect(auth.login).toHaveBeenCalledWith('ana@x.com', 'segredo123');
    expect(nav).toHaveBeenCalledWith('/modelos');
    expect(cmp.busy()).toBe(false);
  });

  it('shows the backend error and toggles the password', async () => {
    const { auth } = setup();
    auth.login.mockRejectedValue(apiError(401, 'invalid_credentials', 'E-mail ou senha incorretos.'));
    const { cmp, el, fixture } = mount(LoginPage);
    cmp.email = 'a@x.com';
    cmp.password = 'x';
    await cmp.submit();
    expect(cmp.error()).toBe('E-mail ou senha incorretos.');

    el.querySelector<HTMLButtonElement>('.eye')!.click();
    fixture.detectChanges();
    expect(el.querySelector<HTMLInputElement>('input[name=password]')!.type).toBe('text');
  });
});

describe('RegisterPage', () => {
  function filled() {
    const r = mount(RegisterPage);
    Object.assign(r.cmp, { companyName: 'Café', name: 'Ana', email: 'ana@x.com', password: '12345678' });
    return r;
  }

  it('validates required fields and password length', async () => {
    const { auth } = setup();
    const { cmp } = mount(RegisterPage);
    await cmp.submit();
    expect(cmp.error()).toBe('Preencha todos os campos.');
    Object.assign(cmp, { companyName: 'Café', name: 'Ana', email: 'ana@x.com', password: '123' });
    await cmp.submit();
    expect(cmp.error()).toBe('A senha precisa ter pelo menos 8 caracteres.');
    expect(auth.register).not.toHaveBeenCalled();
  });

  it('creates the account and opens the templates page', async () => {
    const { auth, nav } = setup();
    const { cmp, el, fixture } = filled();
    el.querySelector<HTMLButtonElement>('.eye')!.click();
    fixture.detectChanges();
    await cmp.submit();
    expect(auth.register).toHaveBeenCalledWith({ companyName: 'Café', name: 'Ana', email: 'ana@x.com', password: '12345678' });
    expect(nav).toHaveBeenCalledWith('/modelos');
  });

  it('falls back to a generic message on unknown errors', async () => {
    const { auth } = setup();
    auth.register.mockRejectedValue(new Error('x'));
    const { cmp, el, fixture } = filled();
    await cmp.submit();
    fixture.detectChanges();
    expect(el.querySelector('[role=alert]')?.textContent).toContain('Não foi possível criar a conta.');
  });
});

describe('auth forms in the DOM', () => {
  async function type(el: HTMLElement, name: string, value: string) {
    const input = el.querySelector<HTMLInputElement>(`input[name=${name}]`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  it('submits the login form with what was typed', async () => {
    const { auth } = setup();
    const { el, fixture } = mount(LoginPage);
    await fixture.whenStable();
    await type(el, 'email', 'ana@x.com');
    await type(el, 'password', 'segredo123');
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    expect(auth.login).toHaveBeenCalledWith('ana@x.com', 'segredo123');
  });

  it('submits the register form with what was typed', async () => {
    const { auth } = setup();
    const { el, fixture } = mount(RegisterPage);
    await fixture.whenStable();
    await type(el, 'companyName', 'Café');
    await type(el, 'name', 'Ana');
    await type(el, 'email', 'ana@x.com');
    await type(el, 'password', '12345678');
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    expect(auth.register).toHaveBeenCalledWith({ companyName: 'Café', name: 'Ana', email: 'ana@x.com', password: '12345678' });
  });
});
