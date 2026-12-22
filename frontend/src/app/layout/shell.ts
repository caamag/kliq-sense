import { ChangeDetectionStrategy, Component, ElementRef, HostListener, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Auth } from '../core/auth';
import { TPipe } from '../core/i18n';
import { Icon } from '../shared/icon';
import { LanguageSwitcher } from '../shared/language-switcher';
import { Logo } from '../shared/logo';

/**
 * Estrutura do painel: menu lateral só com ícones (o nome aparece ao passar o mouse),
 * marca, idioma e conta na barra do topo. No celular o menu vira uma barra embaixo.
 */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, TPipe, Icon, LanguageSwitcher, Logo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class Shell {
  readonly auth = inject(Auth);
  private host = inject(ElementRef<HTMLElement>);
  readonly menuOpen = signal(false);

  readonly nav = [
    { to: '/modelos', label: 'Modelos', icon: 'clipboard', exact: false },
    { to: '/relatorios', label: 'Relatórios', icon: 'chart', exact: false },
    { to: '/empresa', label: 'Empresa', icon: 'building', exact: false },
  ];

  get initials(): string {
    const name = this.auth.user()?.name ?? '';
    return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('') || 'K';
  }

  @HostListener('document:click', ['$event'])
  closeOnOutside(e: MouseEvent) {
    const menu = (this.host.nativeElement as HTMLElement).querySelector('.account');
    if (this.menuOpen() && menu && !menu.contains(e.target as Node)) this.menuOpen.set(false);
  }

  @HostListener('document:keydown.escape')
  closeOnEscape() {
    this.menuOpen.set(false);
  }
}
