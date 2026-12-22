import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TPipe } from '../../core/i18n';
import { Icon } from '../../shared/icon';
import { LanguageSwitcher } from '../../shared/language-switcher';
import { Logo } from '../../shared/logo';

/**
 * Login e cadastro: cartão dividido ao meio, como no Kliq Manager.
 * Esquerda: ilustração clara (símbolo se encaixando + cartões de opinião flutuando).
 * Direita: painel escuro com o formulário, separado por uma curva orgânica.
 */
@Component({
  selector: 'app-auth-shell',
  imports: [TPipe, Icon, LanguageSwitcher, Logo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './auth-shell.html',
  styleUrl: './auth-shell.scss',
})
export class AuthShell {
  readonly title = input.required<string>();
  readonly subtitle = input.required<string>();
  readonly pieces = [
    { c: '#B2E32A', a: [18, 18], b: [50, 18], tx: -46, ty: 0, d: '.2s' },
    { c: '#87C53A', a: [82, 18], b: [82, 50], tx: 0, ty: -46, d: '.32s' },
    { c: '#195609', a: [82, 82], b: [50, 82], tx: 46, ty: 0, d: '.44s' },
    { c: '#435559', a: [18, 82], b: [18, 50], tx: 0, ty: 46, d: '.56s' },
  ];
  readonly bars = [38, 52, 46, 66, 80, 92];
}
