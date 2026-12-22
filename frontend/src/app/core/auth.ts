import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Company, Session, User } from './models';

const KEY = 'kliq-sense.session';

@Injectable({ providedIn: 'root' })
export class Auth {
  private http = inject(HttpClient);
  private router = inject(Router);
  private session = signal<Session | null>(this.load());

  readonly user = computed<User | null>(() => this.session()?.user ?? null);
  readonly company = computed<Company | null>(() => this.session()?.company ?? null);
  readonly loggedIn = computed(() => !!this.session());

  get token(): string | null {
    return this.session()?.token ?? null;
  }

  async login(email: string, password: string) {
    const s = await firstValueFrom(this.http.post<Session>('/api/auth/login', { email, password }));
    this.save(s);
  }

  async register(body: { companyName: string; name: string; email: string; password: string }) {
    const s = await firstValueFrom(this.http.post<Session>('/api/auth/register', body));
    this.save(s);
  }

  /** Atualiza os dados da empresa guardados na sessão (depois de salvar a página Empresa). */
  setCompany(company: Company) {
    const s = this.session();
    if (s) this.save({ ...s, company });
  }

  logout() {
    this.save(null);
    this.router.navigateByUrl('/entrar');
  }

  private save(s: Session | null) {
    this.session.set(s);
    try {
      if (s) localStorage.setItem(KEY, JSON.stringify(s));
      else localStorage.removeItem(KEY);
    } catch {
      /* sem storage */
    }
  }

  private load(): Session | null {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? (JSON.parse(raw) as Session) : null;
    } catch {
      return null;
    }
  }
}

/** Manda o token em toda chamada à API e desloga se a sessão expirou. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(Auth);
  const token = auth.token;
  const isPublic = req.url.startsWith('/api/public') || req.url.startsWith('/api/auth/login') || req.url.startsWith('/api/auth/register');
  const request = token && !isPublic ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
  return next(request).pipe(
    tap({
      error: (err: unknown) => {
        if (err instanceof HttpErrorResponse && err.status === 401 && !isPublic) auth.logout();
      },
    }),
  );
};

export const authGuard: CanActivateFn = () => {
  const auth = inject(Auth);
  return auth.loggedIn() ? true : inject(Router).createUrlTree(['/entrar']);
};

export const guestGuard: CanActivateFn = () => {
  const auth = inject(Auth);
  return auth.loggedIn() ? inject(Router).createUrlTree(['/modelos']) : true;
};

/** Mensagem do backend (em português, traduzida na tela) ou uma genérica. */
export function apiMessage(err: unknown, fallback = 'Algo deu errado. Tente de novo.'): string {
  if (err instanceof HttpErrorResponse) {
    const msg = (err.error as { error?: { message?: string } } | null)?.error?.message;
    if (msg) return msg;
    if (err.status === 0 || err.status === 504 || err.status === 502) return 'Não foi possível falar com o servidor.';
  }
  return fallback;
}

export function apiCode(err: unknown): string | null {
  if (err instanceof HttpErrorResponse) return (err.error as { error?: { code?: string } } | null)?.error?.code ?? null;
  return null;
}
