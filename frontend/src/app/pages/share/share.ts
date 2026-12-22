import { ChangeDetectionStrategy, Component, OnInit, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import QRCode from 'qrcode';
import { Api } from '../../core/api';
import { apiMessage } from '../../core/auth';
import { I18n, TPipe } from '../../core/i18n';
import { KIND_INFO } from '../../core/kinds';
import { Source, Template } from '../../core/models';
import { Toast } from '../../core/toast';
import { Icon } from '../../shared/icon';

/**
 * Compartilhar a pesquisa: link, QR code e atalhos para WhatsApp e e-mail.
 * Cada canal leva um `?src=` no link, para o relatório mostrar de onde vieram as respostas.
 */
@Component({
  selector: 'app-share',
  imports: [FormsModule, RouterLink, TPipe, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './share.html',
  styleUrl: './share.scss',
})
export class SharePage implements OnInit {
  private api = inject(Api);
  private toast = inject(Toast);
  readonly i18n = inject(I18n);

  readonly id = input.required<string>();
  readonly template = signal<Template | null>(null);
  readonly error = signal<string | null>(null);
  readonly qr = signal<string | null>(null);
  readonly message = signal('');
  readonly qrColor = signal<'dark' | 'green'>('dark');
  readonly kinds = KIND_INFO;

  readonly baseUrl = computed(() => {
    const t = this.template();
    return t ? `${location.origin}/p/${t.shareToken}` : '';
  });

  constructor() {
    // QR code: refeito quando a cor muda
    effect(() => {
      const url = this.linkFor('qr');
      const color = this.qrColor() === 'dark' ? '#031C04' : '#195609';
      if (!url) return;
      QRCode.toDataURL(url, { width: 640, margin: 2, errorCorrectionLevel: 'M', color: { dark: color, light: '#FFFFFF' } })
        .then((data) => this.qr.set(data))
        .catch(() => this.qr.set(null));
    });
  }

  async ngOnInit() {
    try {
      const t = await this.api.template(this.id());
      this.template.set(t);
      this.message.set(
        this.i18n.t('Olá! Queremos saber como foi sua experiência. Leva menos de um minuto: {link}', { link: '{link}' }),
      );
    } catch (err) {
      this.error.set(apiMessage(err));
    }
  }

  linkFor(source: Source): string {
    const base = this.baseUrl();
    if (!base) return '';
    return source === 'link' ? base : `${base}?src=${source}`;
  }

  /** Mensagem com o link do canal no lugar de {link} (ou no fim, se o admin apagou a marcação) */
  composed(source: Source): string {
    const link = this.linkFor(source);
    const msg = this.message().trim();
    return msg.includes('{link}') ? msg.split('{link}').join(link) : `${msg}\n${link}`.trim();
  }

  whatsappUrl(): string {
    return `https://wa.me/?text=${encodeURIComponent(this.composed('whatsapp'))}`;
  }

  mailUrl(): string {
    const subject = this.template()?.title ?? '';
    return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(this.composed('email'))}`;
  }

  async copy(text: string, done = 'Link copiado') {
    try {
      await navigator.clipboard.writeText(text);
      this.toast.show(this.i18n.t(done));
    } catch {
      this.toast.show(this.i18n.t('Não foi possível copiar. Selecione e copie manualmente.'));
    }
  }

  downloadQr() {
    const data = this.qr();
    const t = this.template();
    if (!data || !t) return;
    const a = document.createElement('a');
    a.href = data;
    a.download = `qrcode-${t.shareToken}.png`;
    a.click();
  }

  async toggleActive() {
    const t = this.template();
    if (!t) return;
    try {
      await this.api.setActive(t.id, !t.isActive);
      this.template.set({ ...t, isActive: !t.isActive });
      this.toast.show(this.i18n.t(t.isActive ? 'Pesquisa pausada' : 'Pesquisa ativada'));
    } catch (err) {
      this.toast.show(this.i18n.t(apiMessage(err)));
    }
  }
}
