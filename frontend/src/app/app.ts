import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { BrandIntro } from './shared/brand-intro';
import { Toast } from './core/toast';

const INTRO_KEY = 'kliq.intro';

/** A abertura da marca roda uma vez por sessão, ao acessar o site (não na pesquisa do cliente final). */
function shouldShowIntro(): boolean {
  if (location.pathname.startsWith('/p/')) return false;
  try {
    return sessionStorage.getItem(INTRO_KEY) !== '1';
  } catch {
    return true;
  }
}

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, BrandIntro],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.intro-on]': 'introPlaying()' },
  template: `
    @if (showIntro()) {
      <app-brand-intro product="sense" (reveal)="introPlaying.set(false)" (done)="finishIntro()" />
    }
    <router-outlet />
    @if (toast.message(); as msg) {
      <div class="toast" role="status"><span class="dot"></span>{{ msg }}</div>
    }
  `,
  styles: `:host { display: block; }`,
})
export class App {
  readonly toast = inject(Toast);
  readonly showIntro = signal(shouldShowIntro());
  /** Enquanto a abertura cobre a tela, as entradas da página ficam pausadas */
  readonly introPlaying = signal(this.showIntro());

  finishIntro() {
    this.showIntro.set(false);
    try {
      sessionStorage.setItem(INTRO_KEY, '1');
    } catch {
      /* sem storage */
    }
  }
}
