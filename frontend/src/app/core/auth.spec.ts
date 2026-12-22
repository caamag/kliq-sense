import { HttpClient, HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { SESSION } from '../testing/fixtures';
import { Auth, apiCode, apiMessage, authGuard, authInterceptor, guestGuard } from './auth';

const KEY = 'kliq-sense.session';

function setup() {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()],
  });
  return { auth: TestBed.inject(Auth), http: TestBed.inject(HttpTestingController), router: TestBed.inject(Router) };
}

const runGuard = (guard: typeof authGuard) =>
  TestBed.runInInjectionContext(() => guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot));

describe('Auth', () => {
  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('starts logged out without a saved session', () => {
    const { auth } = setup();
    expect(auth.loggedIn()).toBe(false);
    expect(auth.token).toBeNull();
    expect(auth.user()).toBeNull();
    expect(auth.company()).toBeNull();
  });

  it('restores the saved session and ignores broken JSON', () => {
    localStorage.setItem(KEY, JSON.stringify(SESSION));
    expect(setup().auth.user()?.name).toBe('Ana Souza');
    TestBed.resetTestingModule();
    localStorage.setItem(KEY, '{quebrado');
    expect(setup().auth.loggedIn()).toBe(false);
  });

  it('logs in and saves the session', async () => {
    const { auth, http } = setup();
    const done = auth.login('ana@empresa.com', 'segredo');
    const req = http.expectOne('/api/auth/login');
    expect(req.request.body).toEqual({ email: 'ana@empresa.com', password: 'segredo' });
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush(SESSION);
    await done;
    expect(auth.company()?.name).toBe('Café Aurora');
    expect(JSON.parse(localStorage.getItem(KEY)!).token).toBe('tok-123');
  });

  it('registers and saves the session', async () => {
    const { auth, http } = setup();
    const body = { companyName: 'Café', name: 'Ana', email: 'a@b.com', password: '12345678' };
    const done = auth.register(body);
    http.expectOne('/api/auth/register').flush(SESSION);
    await done;
    expect(auth.loggedIn()).toBe(true);
  });

  it('logs out, clears storage and goes to the login page', () => {
    localStorage.setItem(KEY, JSON.stringify(SESSION));
    const { auth, router } = setup();
    const nav = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    auth.logout();
    expect(auth.loggedIn()).toBe(false);
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(nav).toHaveBeenCalledWith('/entrar');
  });

  it('keeps working when storage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('x'); });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => { throw new Error('x'); });
    const { auth, router } = setup();
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    expect(auth.loggedIn()).toBe(false);
    expect(() => auth.logout()).not.toThrow();
  });
});

describe('authInterceptor', () => {
  afterEach(() => localStorage.clear());

  it('adds the bearer token to private calls only', () => {
    localStorage.setItem(KEY, JSON.stringify(SESSION));
    const { http } = setup();
    const client = TestBed.inject(HttpClient);
    client.get('/api/templates').subscribe();
    client.get('/api/public/surveys/x').subscribe();
    expect(http.expectOne('/api/templates').request.headers.get('Authorization')).toBe('Bearer tok-123');
    expect(http.expectOne('/api/public/surveys/x').request.headers.has('Authorization')).toBe(false);
  });

  it('logs out on 401 from a private call, not from a public one', async () => {
    localStorage.setItem(KEY, JSON.stringify(SESSION));
    const { http, auth, router } = setup();
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const client = TestBed.inject(HttpClient);

    const pub = firstValueFrom(client.post('/api/auth/login', {})).catch((e) => e);
    http.expectOne('/api/auth/login').flush({}, { status: 401, statusText: 'x' });
    await pub;
    expect(auth.loggedIn()).toBe(true);

    const other = firstValueFrom(client.get('/api/templates')).catch((e) => e);
    http.expectOne('/api/templates').flush({}, { status: 500, statusText: 'x' });
    await other;
    expect(auth.loggedIn()).toBe(true);

    const priv = firstValueFrom(client.get('/api/templates')).catch((e) => e);
    http.expectOne('/api/templates').flush({}, { status: 401, statusText: 'x' });
    await priv;
    expect(auth.loggedIn()).toBe(false);
  });
});

describe('guards', () => {
  afterEach(() => localStorage.clear());

  it('authGuard sends guests to the login page', () => {
    setup();
    const result = runGuard(authGuard) as UrlTree;
    expect(result.toString()).toBe('/entrar');
  });

  it('authGuard lets logged users in and guestGuard sends them to templates', () => {
    localStorage.setItem(KEY, JSON.stringify(SESSION));
    setup();
    expect(runGuard(authGuard)).toBe(true);
    expect((runGuard(guestGuard) as UrlTree).toString()).toBe('/modelos');
  });

  it('guestGuard lets guests in', () => {
    setup();
    expect(runGuard(guestGuard)).toBe(true);
  });
});

describe('apiMessage / apiCode', () => {
  const withBody = (status: number, error: unknown) => new HttpErrorResponse({ status, error });

  it('reads the backend message and code', () => {
    const err = withBody(422, { error: { code: 'invalid_email', message: 'Informe um e-mail válido.' } });
    expect(apiMessage(err)).toBe('Informe um e-mail válido.');
    expect(apiCode(err)).toBe('invalid_email');
  });

  it('explains network failures and falls back otherwise', () => {
    expect(apiMessage(withBody(0, null))).toBe('Não foi possível falar com o servidor.');
    expect(apiMessage(withBody(502, null))).toBe('Não foi possível falar com o servidor.');
    expect(apiMessage(withBody(500, null))).toBe('Algo deu errado. Tente de novo.');
    expect(apiMessage(new Error('x'), 'Outra')).toBe('Outra');
    expect(apiCode(withBody(500, null))).toBeNull();
    expect(apiCode('x')).toBeNull();
  });
});
