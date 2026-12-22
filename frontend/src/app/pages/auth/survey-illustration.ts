import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * Ilustração vetorial do login: uma pessoa avaliando um atendimento pelo celular,
 * o notebook com a nota subindo, balões de opinião e plantas, tudo nas cores da Kliq.
 */
@Component({
  selector: 'app-survey-illustration',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display:block', 'aria-hidden': 'true' },
  styles: `
    svg { display: block; width: 100%; height: 100%; overflow: visible; }
    .bob { animation: bob 6s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
    .bob.b2 { animation-duration: 7.5s; animation-delay: -2s; }
    .bob.b3 { animation-duration: 8.5s; animation-delay: -4s; }
    .tap { animation: tap 2.6s ease-out infinite; transform-box: fill-box; transform-origin: center; }
    .grow { animation: grow 1.1s cubic-bezier(.34, 1.56, .64, 1) both; transform-box: fill-box; transform-origin: bottom; }
    @keyframes bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-9px); } }
    @keyframes tap { 0% { opacity: .9; transform: scale(.4); } 70%, 100% { opacity: 0; transform: scale(1.6); } }
    @keyframes grow { from { transform: scaleY(0); } to { transform: scaleY(1); } }
    @media (prefers-reduced-motion: reduce) { .bob, .tap { animation: none; } }
  `,
  template: `
    <svg viewBox="0 0 480 400" xmlns="http://www.w3.org/2000/svg">
      <!-- Fundo -->
      <circle cx="262" cy="206" r="176" fill="#E6F2D3" />
      <circle cx="262" cy="206" r="124" fill="#FFFFFF" fill-opacity=".55" />
      <ellipse cx="246" cy="374" rx="214" ry="15" fill="#031C04" fill-opacity=".08" />

      <!-- Relógio na parede -->
      <circle cx="446" cy="50" r="25" fill="#FFFFFF" stroke="#1D302C" stroke-width="4" />
      <path d="M446 50V36M446 50l10 5" stroke="#1D302C" stroke-width="3.5" stroke-linecap="round" fill="none" />
      <circle cx="446" cy="50" r="3" fill="#87C53A" />

      <!-- Mesa, notebook com a nota subindo e caneca -->
      <rect x="252" y="270" width="196" height="14" rx="7" fill="#195609" />
      <rect x="268" y="284" width="8" height="86" rx="4" fill="#DCE3DD" />
      <rect x="424" y="284" width="8" height="86" rx="4" fill="#DCE3DD" />
      <path d="M288 270h124l-9-11H297z" fill="#8FA5A5" />
      <rect x="302" y="184" width="98" height="75" rx="7" fill="#031C04" />
      <g>
        <rect class="grow" x="315" y="231" width="11" height="18" rx="2.5" fill="#4E9A3A" style="animation-delay:.3s" />
        <rect class="grow" x="331" y="222" width="11" height="27" rx="2.5" fill="#87C53A" style="animation-delay:.4s" />
        <rect class="grow" x="347" y="227" width="11" height="22" rx="2.5" fill="#87C53A" style="animation-delay:.5s" />
        <rect class="grow" x="363" y="210" width="11" height="39" rx="2.5" fill="#B2E32A" style="animation-delay:.6s" />
        <rect class="grow" x="379" y="198" width="11" height="51" rx="2.5" fill="#B2E32A" style="animation-delay:.7s" />
      </g>
      <path d="M320 224l16-9 16 5 16-17 16-11" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" fill="none" />
      <rect x="420" y="249" width="17" height="21" rx="4" fill="#B2E32A" />
      <path d="M437 254c7 0 7 10 0 10" stroke="#B2E32A" stroke-width="3.5" fill="none" />

      <!-- Planta no vaso -->
      <path d="M46 322h52l-7 48H53z" fill="#FFFFFF" stroke="#DCE3DD" stroke-width="2" />
      <path d="M72 322C70 296 58 282 44 276c8 14 14 30 28 46z" fill="#4E9A3A" />
      <path d="M72 322c0-30 8-50 22-60-2 20-8 42-22 60z" fill="#87C53A" />
      <path d="M72 322c-2-36-6-58-16-74 18 14 22 44 16 74z" fill="#195609" />
      <path d="M72 322c4-22 16-34 32-38-8 14-18 28-32 38z" fill="#B2E32A" />

      <!-- Pessoa avaliando pelo celular -->
      <rect x="158" y="286" width="19" height="82" rx="9.5" fill="#1D302C" />
      <rect x="183" y="286" width="19" height="82" rx="9.5" fill="#1D302C" />
      <ellipse cx="164" cy="370" rx="15" ry="7" fill="#B2E32A" />
      <ellipse cx="198" cy="370" rx="15" ry="7" fill="#B2E32A" />
      <path d="M154 216c-16 26-16 48-4 66" stroke="#87C53A" stroke-width="19" stroke-linecap="round" fill="none" />
      <rect x="146" y="194" width="68" height="104" rx="28" fill="#87C53A" />
      <path d="M164 198c6 10 26 10 32 0" stroke="#4E9A3A" stroke-width="4" stroke-linecap="round" fill="none" />
      <circle cx="150" cy="284" r="9.5" fill="#E2B08A" />
      <rect x="172" y="180" width="16" height="18" rx="6" fill="#D49E78" />
      <circle cx="180" cy="160" r="27" fill="#E2B08A" />
      <path d="M153 160c-2-26 18-36 34-32 14 3 22 14 21 30-8-12-22-17-36-14-8 2-14 8-19 16z" fill="#1D302C" />
      <circle cx="171" cy="164" r="2.8" fill="#031C04" />
      <circle cx="190" cy="164" r="2.8" fill="#031C04" />
      <path d="M171 174q9 9 19 0" stroke="#031C04" stroke-width="2.8" stroke-linecap="round" fill="none" />
      <circle cx="165" cy="172" r="4" fill="#F29C8A" fill-opacity=".45" />
      <circle cx="196" cy="172" r="4" fill="#F29C8A" fill-opacity=".45" />
      <path d="M206 216c18 12 30 8 38-8" stroke="#87C53A" stroke-width="19" stroke-linecap="round" fill="none" />

      <!-- Celular com a avaliação -->
      <g transform="rotate(-9 266 166)">
        <rect x="236" y="104" width="62" height="120" rx="13" fill="#031C04" />
        <rect x="242" y="114" width="50" height="100" rx="8" fill="#FFFFFF" />
        <rect x="250" y="121" width="34" height="5" rx="2.5" fill="#DCE3DD" />
        <circle cx="267" cy="150" r="16" fill="#B2E32A" />
        <circle cx="261" cy="146" r="2.2" fill="#031C04" />
        <circle cx="273" cy="146" r="2.2" fill="#031C04" />
        <path d="M259 154q8 8 16 0" stroke="#031C04" stroke-width="2.4" stroke-linecap="round" fill="none" />
        <g fill="#195609">
          <circle cx="251" cy="180" r="3.6" /><circle cx="259" cy="180" r="3.6" /><circle cx="267" cy="180" r="3.6" /><circle cx="275" cy="180" r="3.6" />
        </g>
        <circle cx="283" cy="180" r="3.6" fill="#DCE3DD" />
        <circle class="tap" cx="275" cy="180" r="8" fill="none" stroke="#87C53A" stroke-width="2" />
        <rect x="250" y="194" width="34" height="11" rx="5.5" fill="#195609" />
      </g>
      <circle cx="245" cy="206" r="9.5" fill="#E2B08A" />

      <!-- Balões de opinião -->
      <g class="bob">
        <path d="M318 88a24 24 0 1 1 10 40l-14 6 4-14a24 24 0 0 1 0-32z" fill="#FFFFFF" />
        <path d="M336 118l-10-10a6 6 0 0 1 10-7 6 6 0 0 1 10 7z" fill="#4E9A3A" />
      </g>
      <g class="bob b2">
        <circle cx="414" cy="146" r="20" fill="#B2E32A" />
        <path d="m414 134 3.6 7.4 8.1 1.1-5.9 5.7 1.4 8-7.2-3.8-7.2 3.8 1.4-8-5.9-5.7 8.1-1.1z" fill="#031C04" />
      </g>
      <g class="bob b3">
        <circle cx="240" cy="58" r="19" fill="#195609" />
        <circle cx="234" cy="54" r="2.3" fill="#FFFFFF" />
        <circle cx="246" cy="54" r="2.3" fill="#FFFFFF" />
        <path d="M232 62q8 8 16 0" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" fill="none" />
      </g>
      <g stroke="#87C53A" stroke-width="3" stroke-linecap="round">
        <path d="M384 92v10M379 97h10" />
        <path d="M128 112v8M124 116h8" />
        <path d="M444 214v8M440 218h8" />
      </g>
    </svg>
  `,
})
export class SurveyIllustration {}
