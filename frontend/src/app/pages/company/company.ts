import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from '../../core/api';
import { Auth, apiMessage } from '../../core/auth';
import { I18n, TPipe } from '../../core/i18n';
import { Company } from '../../core/models';
import { Toast } from '../../core/toast';
import { Icon } from '../../shared/icon';

export const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/svg+xml', 'image/webp'];
export const LOGO_MAX_BYTES = 2 * 1024 * 1024;

/**
 * Dados da empresa: nome, descrição e logo (arquivo enviado ou link).
 * Aparecem no topo da pesquisa que o cliente final responde e no cartaz do QR code.
 */
@Component({
  selector: 'app-company',
  imports: [FormsModule, TPipe, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './company.html',
  styleUrl: './company.scss',
})
export class CompanyPage implements OnInit {
  private api = inject(Api);
  private auth = inject(Auth);
  private toast = inject(Toast);
  readonly i18n = inject(I18n);

  readonly company = signal<Company | null>(null);
  readonly error = signal<string | null>(null);
  readonly formError = signal<string | null>(null);
  readonly saving = signal(false);
  readonly uploading = signal(false);
  readonly dragging = signal(false);
  readonly logoBroken = signal(false);

  readonly name = signal('');
  readonly description = signal('');
  readonly logoMode = signal<'file' | 'url'>('file');
  readonly logoUrl = signal('');

  async ngOnInit() {
    try {
      this.apply(await this.api.company());
    } catch (err) {
      this.error.set(apiMessage(err));
    }
  }

  private apply(c: Company) {
    this.company.set(c);
    this.name.set(c.name);
    this.description.set(c.description ?? '');
    this.logoUrl.set(c.logoSource === 'url' ? (c.logoUrl ?? '') : '');
    if (c.logoSource) this.logoMode.set(c.logoSource);
    this.logoBroken.set(false);
    this.auth.setCompany(c);
  }

  /** Logo da prévia: o link digitado (ainda não salvo) ou a logo atual */
  previewLogo(): string | null {
    if (this.logoMode() === 'url') return this.logoUrl().trim() || null;
    const c = this.company();
    return c?.logoSource === 'file' ? (c.logoUrl ?? null) : null;
  }

  onPick(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file) this.upload(file);
  }

  onDrop(event: DragEvent) {
    event.preventDefault();
    this.dragging.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) this.upload(file);
  }

  async upload(file: File) {
    this.formError.set(null);
    if (!LOGO_TYPES.includes(file.type)) return this.formError.set('Use uma imagem PNG, JPG, SVG ou WebP.');
    if (file.size > LOGO_MAX_BYTES) return this.formError.set('A imagem passou de 2 MB.');
    this.uploading.set(true);
    try {
      this.apply(await this.api.uploadLogo(file));
      this.logoMode.set('file');
      this.toast.show(this.i18n.t('Logo atualizada'));
    } catch (err) {
      this.formError.set(apiMessage(err));
    }
    this.uploading.set(false);
  }

  async removeLogo() {
    this.formError.set(null);
    try {
      this.apply(await this.api.deleteLogo());
      this.logoUrl.set('');
      this.toast.show(this.i18n.t('Logo removida'));
    } catch (err) {
      this.formError.set(apiMessage(err));
    }
  }

  async save() {
    this.formError.set(null);
    if (!this.name().trim()) return this.formError.set('Preencha o nome da empresa.');
    const url = this.logoUrl().trim();
    if (this.logoMode() === 'url' && url && !/^https?:\/\//i.test(url)) {
      return this.formError.set('O link da logo precisa começar com http:// ou https://.');
    }
    this.saving.set(true);
    try {
      const body: { name: string; description: string; logoUrl?: string } = {
        name: this.name().trim(),
        description: this.description().trim(),
      };
      if (this.logoMode() === 'url') body.logoUrl = url;
      this.apply(await this.api.updateCompany(body));
      this.toast.show(this.i18n.t('Dados da empresa salvos'));
    } catch (err) {
      this.formError.set(apiMessage(err));
    }
    this.saving.set(false);
  }
}
