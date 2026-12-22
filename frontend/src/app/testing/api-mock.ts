import { HttpErrorResponse } from '@angular/common/http';
import { Api } from '../core/api';

export type ApiMock = { [K in keyof Api]: ReturnType<typeof vi.fn> };

/** Api falsa: cada método é um vi.fn() que você configura no teste. */
export function apiMock(): ApiMock {
  const names: (keyof Api)[] = [
    'templates', 'template', 'createTemplate', 'updateTemplate', 'setActive', 'duplicate',
    'deleteTemplate', 'report', 'exportCsv', 'survey', 'submit', 'company', 'updateCompany', 'uploadLogo', 'deleteLogo',
  ];
  return Object.fromEntries(names.map((n) => [n, vi.fn()])) as ApiMock;
}

/** Erro como o backend devolve: { error: { code, message } } */
export function apiError(status: number, code = 'erro', message = 'Falhou no servidor.') {
  return new HttpErrorResponse({ status, error: { error: { code, message } } });
}

/** Verdadeiro para valores que o mock deve rejeitar (HttpErrorResponse não herda de Error). */
export const isErr = (x: unknown): boolean => x instanceof Error || x instanceof HttpErrorResponse;

/** Espera as promessas pendentes (chamadas encadeadas à Api) terminarem. */
export const settle = () => new Promise((r) => setTimeout(r));
