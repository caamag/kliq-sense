import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Api } from '../../core/api';
import { apiCode, apiMessage } from '../../core/auth';
import { I18n, TPipe } from '../../core/i18n';
import { PublicSurvey, Source } from '../../core/models';
import { Icon } from '../../shared/icon';
import { LanguageSwitcher } from '../../shared/language-switcher';
import { Logo } from '../../shared/logo';
import { ScaleInput } from '../../shared/scale-input';

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const SOURCES: Source[] = ['link', 'qr', 'whatsapp', 'email'];

/** Página pública que o cliente final responde (sem login). */
@Component({
  selector: 'app-survey',
  imports: [FormsModule, TPipe, Icon, LanguageSwitcher, Logo, ScaleInput],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './survey.html',
  styleUrl: './survey.scss',
})
export class SurveyPage implements OnInit {
  private api = inject(Api);
  private route = inject(ActivatedRoute);
  readonly i18n = inject(I18n);

  readonly token = input.required<string>();
  readonly survey = signal<PublicSurvey | null>(null);
  readonly state = signal<'loading' | 'form' | 'closed' | 'missing' | 'done' | 'error'>('loading');
  readonly answers = signal<Record<string, unknown>>({});
  readonly name = signal('');
  readonly email = signal('');
  readonly tried = signal(false);
  readonly sending = signal(false);
  readonly error = signal<string | null>(null);
  readonly thanks = signal('');

  readonly requiredCount = computed(() => (this.survey()?.questions ?? []).filter((q) => q.required).length + 2);
  readonly answeredCount = computed(() => {
    const a = this.answers();
    const qs = (this.survey()?.questions ?? []).filter((q) => q.required && this.filled(a[q.id]));
    return qs.length + (this.name().trim() ? 1 : 0) + (EMAIL_RE.test(this.email().trim()) ? 1 : 0);
  });
  readonly progress = computed(() => Math.round((this.answeredCount() / Math.max(1, this.requiredCount())) * 100));

  async ngOnInit() {
    try {
      const s = await this.api.survey(this.token());
      this.survey.set(s);
      this.state.set(s.isActive ? 'form' : 'closed');
      document.title = `${s.title} · ${s.company}`;
    } catch (err) {
      this.state.set(apiCode(err) === 'survey_not_found' ? 'missing' : 'error');
    }
  }

  set(id: string, value: unknown) {
    this.answers.update((a) => ({ ...a, [id]: value }));
  }

  num(id: string): number | null {
    const v = this.answers()[id];
    return typeof v === 'number' ? v : null;
  }

  filled(v: unknown): boolean {
    return v !== undefined && v !== null && !(typeof v === 'string' && !v.trim());
  }

  missing(id: string, required: boolean): boolean {
    return this.tried() && required && !this.filled(this.answers()[id]);
  }

  nameInvalid() {
    return this.tried() && !this.name().trim();
  }

  emailInvalid() {
    return this.tried() && !EMAIL_RE.test(this.email().trim());
  }

  async submit() {
    const s = this.survey();
    if (!s) return;
    this.tried.set(true);
    this.error.set(null);
    const firstMissing = s.questions.find((q) => q.required && !this.filled(this.answers()[q.id]));
    if (this.nameInvalid() || this.emailInvalid() || firstMissing) {
      this.error.set('Responda as perguntas marcadas para enviar.');
      setTimeout(() => document.querySelector('.invalid, .q.missing')?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
      return;
    }
    const src = this.route.snapshot.queryParamMap.get('src') as Source | null;
    this.sending.set(true);
    try {
      const res = await this.api.submit(this.token(), {
        name: this.name().trim(),
        email: this.email().trim(),
        source: src && SOURCES.includes(src) ? src : 'link',
        answers: this.answers(),
      });
      this.thanks.set(res.thankYou);
      this.state.set('done');
      window.scrollTo({ top: 0 });
    } catch (err) {
      if (apiCode(err) === 'survey_closed') this.state.set('closed');
      else this.error.set(apiMessage(err));
    } finally {
      this.sending.set(false);
    }
  }
}
