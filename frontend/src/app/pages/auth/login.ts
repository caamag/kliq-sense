import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Auth, apiMessage } from '../../core/auth';
import { I18n, TPipe } from '../../core/i18n';
import { Icon } from '../../shared/icon';
import { AuthShell } from './auth-shell';

@Component({
  selector: 'app-login',
  imports: [AuthShell, FormsModule, RouterLink, TPipe, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-auth-shell [title]="'Entrar' | t" [subtitle]="'Acesse as pesquisas e os resultados da sua empresa.' | t">
      <form class="form" (ngSubmit)="submit()">
        <label class="field-label">
          {{ 'E-mail' | t }}
          <input class="field" type="email" name="email" autocomplete="email" required [(ngModel)]="email" />
        </label>
        <label class="field-label">
          {{ 'Senha' | t }}
          <span class="pw">
            <input class="field" [type]="showPw() ? 'text' : 'password'" name="password" autocomplete="current-password" required [(ngModel)]="password" />
            <button type="button" class="eye" (click)="showPw.set(!showPw())" [attr.aria-label]="(showPw() ? 'Esconder senha' : 'Mostrar senha') | t" [attr.aria-pressed]="showPw()">
              <app-icon name="eye" [size]="18" />
            </button>
          </span>
        </label>
        @if (error()) {
          <p class="alert" role="alert"><app-icon name="alert" [size]="18" />{{ error()! | t }}</p>
        }
        <button type="submit" class="btn btn-primary btn-lima submit" [disabled]="busy()">
          {{ (busy() ? 'Entrando…' : 'Entrar') | t }}
          <span class="btn-dot dark">
            @if (busy()) { <span class="spinner"></span> } @else { <app-icon name="arrow-right" [size]="16" /> }
          </span>
        </button>
      </form>
      <span foot>{{ 'Ainda não tem conta?' | t }} <a routerLink="/cadastro">{{ 'Criar conta grátis' | t }}</a></span>
    </app-auth-shell>
  `,
  styleUrl: './auth-form.scss',
})
export class LoginPage {
  private auth = inject(Auth);
  private router = inject(Router);
  readonly i18n = inject(I18n);
  email = '';
  password = '';
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly showPw = signal(false);

  async submit() {
    if (!this.email || !this.password) {
      this.error.set('Preencha e-mail e senha.');
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    try {
      await this.auth.login(this.email, this.password);
      this.router.navigateByUrl('/modelos');
    } catch (err) {
      this.error.set(apiMessage(err, 'Não foi possível entrar.'));
    } finally {
      this.busy.set(false);
    }
  }
}
