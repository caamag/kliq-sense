import { ChangeDetectionStrategy, Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../../core/api';
import { apiMessage } from '../../core/auth';
import { I18n, TPipe } from '../../core/i18n';
import { KIND_INFO, formatScore, scoreTone } from '../../core/kinds';
import { Kind, TemplateSummary } from '../../core/models';
import { Toast } from '../../core/toast';
import { Icon } from '../../shared/icon';

@Component({
  selector: 'app-templates',
  imports: [RouterLink, TPipe, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './templates.html',
  styleUrl: './templates.scss',
})
export class TemplatesPage {
  private api = inject(Api);
  private router = inject(Router);
  private toast = inject(Toast);
  readonly i18n = inject(I18n);

  readonly items = signal<TemplateSummary[] | null>(null);
  readonly error = signal<string | null>(null);
  readonly filter = signal<'all' | Kind>('all');
  readonly toDelete = signal<TemplateSummary | null>(null);
  readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('confirm');

  readonly kinds = KIND_INFO;
  readonly kindList: Kind[] = ['nps', 'csat'];
  readonly formatScore = formatScore;
  readonly scoreTone = scoreTone;

  constructor() {
    this.load();
  }

  async load() {
    try {
      this.items.set(await this.api.templates());
    } catch (err) {
      this.error.set(apiMessage(err));
    }
  }

  visible(): TemplateSummary[] {
    const f = this.filter();
    return (this.items() ?? []).filter((t) => f === 'all' || t.kind === f);
  }

  totals() {
    const list = this.items() ?? [];
    return {
      templates: list.length,
      active: list.filter((t) => t.isActive).length,
      responses: list.reduce((s, t) => s + t.stats.responses, 0),
    };
  }

  create(kind: Kind) {
    this.router.navigate(['/modelos/novo'], { queryParams: { tipo: kind } });
  }

  async toggle(t: TemplateSummary) {
    try {
      await this.api.setActive(t.id, !t.isActive);
      this.items.update((list) => list!.map((x) => (x.id === t.id ? { ...x, isActive: !t.isActive } : x)));
      this.toast.show(this.i18n.t(t.isActive ? 'Pesquisa pausada' : 'Pesquisa ativada'));
    } catch (err) {
      this.toast.show(this.i18n.t(apiMessage(err)));
    }
  }

  async duplicate(t: TemplateSummary) {
    try {
      const copy = await this.api.duplicate(t.id);
      this.toast.show(this.i18n.t('Modelo duplicado'));
      this.router.navigate(['/modelos', copy.id]);
    } catch (err) {
      this.toast.show(this.i18n.t(apiMessage(err)));
    }
  }

  askDelete(t: TemplateSummary) {
    this.toDelete.set(t);
    this.dialog()?.nativeElement.showModal();
  }

  closeDelete() {
    this.dialog()?.nativeElement.close();
    this.toDelete.set(null);
  }

  async confirmDelete() {
    const t = this.toDelete();
    if (!t) return;
    try {
      await this.api.deleteTemplate(t.id);
      this.items.update((list) => list!.filter((x) => x.id !== t.id));
      this.toast.show(this.i18n.t('Modelo excluído'));
    } catch (err) {
      this.toast.show(this.i18n.t(apiMessage(err)));
    }
    this.closeDelete();
  }
}
