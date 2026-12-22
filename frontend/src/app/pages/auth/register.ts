import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Auth, apiMessage } from '../../core/auth';
import { TPipe } from '../../core/i18n';
import { Icon } from '../../shared/icon';
import { AuthShell } from './auth-shell';

@Component({
  selector: 'app-register',
  imports: [AuthShell, FormsModule, RouterLink, TPipe, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-auth-shell [title]="'Criar conta' | t" [subtitle]="'Comece a ouvir seus clientes em poucos minutos.' | t">
      <form class="form" (ngSubmit)="submit()">
        <label class="field-label">
          {{ 'Nome da empresa' | t }}
          <input class="field" name="companyName" autocomplete="organization" required [(ngModel)]="companyName" />
        </label>
        <div class="row">
          <label class="field-label">
            {{ 'Seu nome' | t }}
            <input class="field" name="name" autocomplete="name" required [(ngModel)]="name" />
          </label>
          <label class="field-label">
            {{ 'E-mail' | t }}
            <input class="field" type="email" name="email" autocomplete="email" required [(ngModel)]="email" />
          </label>
        </div>
        <label class="field-label">
          {{ 'Senha' | t }}
          <span class="pw">
            <input class="field" [type]="showPw() ? 'text' : 'password'" name="password" autocomplete="new-password" minlength="8" required [(ngModel)]="password" />
            <button type="button" class="eye" (click)="showPw.set(!showPw())" [attr.aria-label]="(showPw() ? 'Esconder senha' : 'Mostrar senha') | t" [attr.aria-pressed]="showPw()">
              <app-icon name="eye" [size]="18" />
            </button>
          </span>
          <span class="hint">{{ 'Pelo menos 8 caracteres.' | t }}</span>
        </label>
        @if (error()) {
          <p class="alert" role="alert"><app-icon name="alert" [size]="18" />{{ error()! | t }}</p>
        }
        <button type="submit" class="btn btn-primary btn-lima submit" [disabled]="busy()">
          {{ (busy() ? 'Criando conta…' : 'Criar conta') | t }}
          <span class="btn-dot dark">
            @if (busy()) { <span class="spinner"></span> } @else { <app-icon name="arrow-right" [size]="16" /> }
          </span>
        </button>
      </form>
      <span foot>{{ 'Já tem conta?' | t }} <a routerLink="/entrar">{{ 'Entrar' | t }}</a></span>
    </app-auth-shell>
  `,
  styleUrl: './auth-form.scss',
})
export class RegisterPage {
  private auth = inject(Auth);
  private router = inject(Router);
  companyName = '';
  name = '';
  email = '';
  password = '';
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly showPw = signal(false);

  async submit() {
    if (!this.companyName.trim() || !this.name.trim() || !this.email.trim()) {
      this.error.set('Preencha todos os campos.');
      return;
    }
    if (this.password.length < 8) {
      this.error.set('A senha precisa ter pelo menos 8 caracteres.');
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    try {
      await this.auth.register({ companyName: this.companyName, name: this.name, email: this.email, password: this.password });
      this.router.navigateByUrl('/modelos');
    } catch (err) {
      this.error.set(apiMessage(err, 'Não foi possível criar a conta.'));
    } finally {
      this.busy.set(false);
    }
  }
}
