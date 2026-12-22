import { Injectable, signal } from '@angular/core';

/** Aviso curto no rodapé ("Link copiado", "Modelo salvo"…). */
@Injectable({ providedIn: 'root' })
export class Toast {
  readonly message = signal<string | null>(null);
  private timer?: ReturnType<typeof setTimeout>;

  show(message: string) {
    clearTimeout(this.timer);
    this.message.set(message);
    this.timer = setTimeout(() => this.message.set(null), 2600);
  }
}
