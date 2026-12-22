import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TPipe } from '../../core/i18n';
import { Icon } from '../../shared/icon';
import { LanguageSwitcher } from '../../shared/language-switcher';
import { Logo } from '../../shared/logo';
import { SurveyIllustration } from './survey-illustration';

/**
 * Login e cadastro: cartão dividido ao meio.
 * Esquerda: "kliq sense" no topo e uma cena ilustrada de pesquisa de satisfação.
 * Direita: painel escuro com o formulário, separado por uma curva orgânica.
 */
@Component({
  selector: 'app-auth-shell',
  imports: [TPipe, Icon, LanguageSwitcher, Logo, SurveyIllustration],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './auth-shell.html',
  styleUrl: './auth-shell.scss',
})
export class AuthShell {
  readonly title = input.required<string>();
  readonly subtitle = input.required<string>();
}
