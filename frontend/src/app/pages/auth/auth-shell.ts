import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TPipe } from '../../core/i18n';
import { Icon } from '../../shared/icon';
import { LanguageSwitcher } from '../../shared/language-switcher';
import { Logo } from '../../shared/logo';
import { SurveyIllustration } from './survey-illustration';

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
