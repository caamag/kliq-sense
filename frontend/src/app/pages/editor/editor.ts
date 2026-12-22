import { CdkDrag, CdkDragDrop, CdkDragHandle, CdkDragPlaceholder, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Api, TemplateInput } from '../../core/api';
import { apiMessage } from '../../core/auth';
import { I18n, TPipe } from '../../core/i18n';
import { KIND_INFO, SCALE_ICONS, defaultQuestions } from '../../core/kinds';
import { Kind, Question, QuestionType, ScaleIcon } from '../../core/models';
import { Toast } from '../../core/toast';
import { Icon } from '../../shared/icon';
import { ScaleInput } from '../../shared/scale-input';

export const MAX_QUESTIONS = 10;

/** Pergunta em edição (uid local só para o @for acompanhar as linhas) */
interface DraftQuestion extends Question {
  uid: number;
}

let uidSeq = 1;
const draft = (q: Question): DraftQuestion => ({ ...q, uid: uidSeq++ });

const TYPE_INFO: Record<QuestionType, { label: string; icon: string; hint: string }> = {
  scale: { label: 'Escala', icon: 'sliders', hint: 'Nota de 1 a 5 com o ícone escolhido' },
  text: { label: 'Texto aberto', icon: 'text', hint: 'O cliente escreve o que quiser' },
  boolean: { label: 'Sim ou não', icon: 'toggle', hint: 'Duas opções: sim e não' },
};

@Component({
  selector: 'app-editor',
  imports: [FormsModule, RouterLink, TPipe, Icon, ScaleInput, CdkDropList, CdkDrag, CdkDragHandle, CdkDragPlaceholder],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './editor.html',
  styleUrl: './editor.scss',
})
export class EditorPage implements OnInit {
  private api = inject(Api);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private toast = inject(Toast);
  readonly i18n = inject(I18n);

  /** Vem da rota /modelos/:id (ausente ao criar) */
  readonly id = input<string>();

  readonly kinds = KIND_INFO;
  readonly kindList: Kind[] = ['nps', 'csat'];
  readonly icons = SCALE_ICONS;
  readonly types = TYPE_INFO;
  readonly typeList: QuestionType[] = ['scale', 'text', 'boolean'];
  readonly max = MAX_QUESTIONS;

  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly responseCount = signal(0);
  readonly shareToken = signal<string | null>(null);

  readonly kind = signal<Kind>('nps');
  readonly title = signal('');
  readonly description = signal('');
  readonly thankYou = signal('');
  readonly scaleIcon = signal<ScaleIcon>('stars');
  readonly isActive = signal(true);
  readonly questions = signal<DraftQuestion[]>([]);
  readonly submitted = signal(false);

  /** Respostas na prévia (só para testar o formulário) */
  readonly preview = signal<Record<number, unknown>>({});

  readonly editing = computed(() => !!this.id());
  readonly locked = computed(() => this.responseCount() > 0);
  readonly full = computed(() => this.questions().length >= MAX_QUESTIONS);
  readonly hasExtraScale = computed(() => this.questions().some((q) => q.type === 'scale' && !q.isPrimary));

  ngOnInit() {
    this.init();
  }

  private async init() {
    const id = this.id();
    if (!id) {
      const tipo = this.route.snapshot.queryParamMap.get('tipo');
      const kind: Kind = tipo === 'csat' ? 'csat' : 'nps';
      this.applyKind(kind, true);
      this.title.set('');
      this.thankYou.set(this.i18n.t('Obrigado! Sua opinião ajuda a gente a melhorar.'));
      return;
    }
    this.loading.set(true);
    try {
      const t = await this.api.template(id);
      this.kind.set(t.kind);
      this.title.set(t.title);
      this.description.set(t.description);
      this.thankYou.set(t.thankYou);
      this.scaleIcon.set(t.scaleIcon);
      this.isActive.set(t.isActive);
      this.questions.set(t.questions.map(draft));
      this.responseCount.set(t.responseCount ?? 0);
      this.shareToken.set(t.shareToken);
    } catch (err) {
      this.error.set(apiMessage(err));
    } finally {
      this.loading.set(false);
    }
  }

  /** Troca NPS/CSAT ao criar: a pergunta principal muda de escala, as demais ficam */
  applyKind(kind: Kind, reset = false) {
    if (this.editing()) return;
    const prevDefaults = defaultQuestions(this.kind()).map((q) => this.i18n.t(q.text));
    const next = defaultQuestions(kind).map((q) => draft({ ...q, text: this.i18n.t(q.text) }));
    this.kind.set(kind);
    this.scaleIcon.set(kind === 'nps' ? 'numbers' : 'stars');
    if (reset || this.questions().length === 0) {
      this.questions.set(next);
      return;
    }
    this.questions.update((list) =>
      list.map((q) => {
        if (q.isPrimary && prevDefaults.includes(q.text)) return { ...q, text: next[0].text };
        return q;
      }),
    );
    this.preview.set({});
  }

  addQuestion(type: QuestionType) {
    if (this.full() || this.locked()) return;
    const text = type === 'boolean' ? 'Você voltaria a comprar com a gente?' : type === 'text' ? 'Quer deixar um comentário?' : 'Como você avalia…?';
    this.questions.update((list) => [...list, draft({ type, text: '', required: type !== 'text', isPrimary: false })]);
    // Foco no campo da pergunta nova
    setTimeout(() => {
      const fields = document.querySelectorAll<HTMLTextAreaElement>('.q-text');
      const last = fields[fields.length - 1];
      if (last) {
        last.placeholder = this.i18n.t(text);
        last.focus();
      }
    });
  }

  update(uid: number, patch: Partial<Question>) {
    this.questions.update((list) => list.map((q) => (q.uid === uid ? { ...q, ...patch } : q)));
  }

  remove(uid: number) {
    if (this.locked()) return;
    this.questions.update((list) => list.filter((q) => q.uid !== uid || q.isPrimary));
  }

  /** Posição da pergunta principal: ela não sai do lugar e ninguém ocupa o lugar dela */
  readonly primaryIndex = computed(() => this.questions().findIndex((q) => q.isPrimary));
  readonly canDropAt = (index: number) => index !== this.primaryIndex();

  /** Soltou o bloco arrastado */
  drop(event: CdkDragDrop<DraftQuestion[]>) {
    const { previousIndex: from, currentIndex: to } = event;
    if (from === to || from === this.primaryIndex() || to === this.primaryIndex()) return;
    this.questions.update((list) => {
      const next = [...list];
      moveItemInArray(next, from, to);
      return next;
    });
  }

  /** Teclado: setas no puxador movem a pergunta (pulando a principal, que é fixa) */
  move(index: number, delta: number): boolean {
    const target = index + delta;
    const list = this.questions();
    if (target < 0 || target >= list.length || list[index].isPrimary || list[target].isPrimary) return false;
    this.questions.update((l) => {
      const next = [...l];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
    return true;
  }

  onHandleKey(event: KeyboardEvent, index: number) {
    const delta = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
    if (!delta) return;
    event.preventDefault();
    if (this.move(index, delta)) {
      setTimeout(() => document.querySelectorAll<HTMLElement>('.q-handle')[index + delta]?.focus());
    }
  }

  scaleRange(q: Question): [number, number] {
    return q.isPrimary && this.kind() === 'nps' ? [0, 10] : [1, 5];
  }

  setPreview(uid: number, value: unknown) {
    this.preview.update((p) => ({ ...p, [uid]: value }));
  }

  previewNumber(uid: number): number | null {
    const v = this.preview()[uid];
    return typeof v === 'number' ? v : null;
  }

  invalidText(q: Question): boolean {
    return this.submitted() && !q.text.trim();
  }

  async save() {
    this.submitted.set(true);
    this.error.set(null);
    if (!this.title().trim()) {
      this.error.set('Dê um título ao modelo.');
      return;
    }
    if (this.questions().some((q) => !q.text.trim())) {
      this.error.set('Escreva o texto de todas as perguntas.');
      return;
    }
    const body: TemplateInput = {
      title: this.title(),
      description: this.description(),
      thankYou: this.thankYou(),
      scaleIcon: this.scaleIcon(),
      isActive: this.isActive(),
      questions: this.questions().map(({ uid, scaleMin, scaleMax, position, ...q }) => q),
    };
    this.saving.set(true);
    try {
      const id = this.id();
      if (id) {
        const t = await this.api.updateTemplate(id, body);
        this.questions.set(t.questions.map(draft));
        this.toast.show(this.i18n.t('Alterações salvas'));
      } else {
        const t = await this.api.createTemplate({ ...body, kind: this.kind() });
        this.toast.show(this.i18n.t('Modelo criado! Agora é só compartilhar.'));
        this.router.navigate(['/modelos', t.id, 'compartilhar']);
      }
    } catch (err) {
      this.error.set(apiMessage(err));
    } finally {
      this.saving.set(false);
    }
  }
}
