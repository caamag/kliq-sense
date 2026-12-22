import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * Logotipo de produto Kliq: símbolo + lettering "kliq" + sufixo "sense" (Sora Light, Sálvia).
 * Regras do manual: o kliq lidera, o sufixo é menor e mais leve, o pingo lima fica só no kliq.
 */
@Component({
  selector: 'app-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display:inline-flex' },
  template: `
    @if (markOnly()) {
      <svg [attr.height]="height()" [attr.width]="height()" viewBox="0 0 100 100" role="img" aria-label="kliq">
        <g stroke-width="15" stroke-linecap="round">
          @for (p of pieces(); track $index) {
            <line [attr.x1]="p.a[0]" [attr.y1]="p.a[1]" [attr.x2]="p.b[0]" [attr.y2]="p.b[1]" [attr.stroke]="p.c" />
            <circle [attr.cx]="p.a[0]" [attr.cy]="p.a[1]" r="12" [attr.fill]="p.c" stroke="none" />
            <circle [attr.cx]="p.b[0]" [attr.cy]="p.b[1]" r="12" [attr.fill]="p.c" stroke="none" />
          }
        </g>
        <circle cx="50" cy="50" r="12" [attr.fill]="dark() ? '#FFFFFF' : '#031C04'" />
      </svg>
    } @else {
    <svg [attr.height]="height()" viewBox="0 0 560 128" role="img" [attr.aria-label]="'kliq ' + suffix()">
      @if (symbol()) {
        <svg x="0" y="5" width="92" height="92" viewBox="0 0 100 100">
          <g stroke-width="15" stroke-linecap="round">
            @for (p of pieces(); track $index) {
              <line [attr.x1]="p.a[0]" [attr.y1]="p.a[1]" [attr.x2]="p.b[0]" [attr.y2]="p.b[1]" [attr.stroke]="p.c" />
              <circle [attr.cx]="p.a[0]" [attr.cy]="p.a[1]" r="12" [attr.fill]="p.c" stroke="none" />
              <circle [attr.cx]="p.b[0]" [attr.cy]="p.b[1]" r="12" [attr.fill]="p.c" stroke="none" />
            }
          </g>
          <circle cx="50" cy="50" r="12" [attr.fill]="dark() ? '#FFFFFF' : '#031C04'" />
        </svg>
      }
      <svg [attr.x]="symbol() ? 120 : 0" y="0" width="194" height="128" viewBox="0 0 194 128">
        <g fill="none" [attr.stroke]="dark() ? '#FFFFFF' : '#031C04'" stroke-width="14" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 12V90" /><path d="M14 68C26 62 36 52 44 40" /><path d="M27 57C34 68 40 79 45 90" />
          <path d="M68 12V74C68 85 73 90 82 90" /><path d="M106 52V90" />
          <circle cx="150" cy="67" r="22" /><path d="M172 46V110C172 117 176 120 182 120" />
        </g>
        <circle cx="106" cy="24" r="9" [attr.fill]="dark() ? '#B2E32A' : '#87C53A'" />
      </svg>
      <text [attr.x]="symbol() ? 346 : 226" y="97" font-family="Sora, system-ui, sans-serif" font-weight="300" font-size="62"
        letter-spacing="1" [attr.fill]="dark() ? '#8FA5A5' : '#6B8383'">{{ suffix() }}</text>
    </svg>
    }
  `,
})
export class Logo {
  readonly tone = input<'light' | 'dark'>('light');
  readonly height = input(36);
  readonly suffix = input('sense');
  readonly symbol = input(true);
  /** Só o símbolo (menu lateral) */
  readonly markOnly = input(false);
  readonly dark = computed(() => this.tone() === 'dark');
  readonly pieces = computed(() => {
    const d = this.dark();
    return [
      { c: '#B2E32A', a: [18, 18], b: [50, 18] },
      { c: '#87C53A', a: [82, 18], b: [82, 50] },
      { c: d ? '#4E9A3A' : '#195609', a: [82, 82], b: [50, 82] },
      { c: d ? '#8FA5A5' : '#435559', a: [18, 82], b: [18, 50] },
    ];
  });
}
