import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'modelos' },
  { path: 'entrar', canActivate: [guestGuard], loadComponent: () => import('./pages/auth/login').then((m) => m.LoginPage) },
  { path: 'cadastro', canActivate: [guestGuard], loadComponent: () => import('./pages/auth/register').then((m) => m.RegisterPage) },
  // Pesquisa pública que o cliente final responde
  { path: 'p/:token', loadComponent: () => import('./pages/survey/survey').then((m) => m.SurveyPage) },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/shell').then((m) => m.Shell),
    children: [
      { path: 'modelos', loadComponent: () => import('./pages/templates/templates').then((m) => m.TemplatesPage) },
      { path: 'modelos/novo', loadComponent: () => import('./pages/editor/editor').then((m) => m.EditorPage) },
      { path: 'modelos/:id', loadComponent: () => import('./pages/editor/editor').then((m) => m.EditorPage) },
      { path: 'modelos/:id/compartilhar', loadComponent: () => import('./pages/share/share').then((m) => m.SharePage) },
      { path: 'relatorios', loadComponent: () => import('./pages/reports/reports').then((m) => m.ReportsPage) },
      { path: 'empresa', loadComponent: () => import('./pages/company/company').then((m) => m.CompanyPage) },
    ],
  },
  { path: '**', redirectTo: 'modelos' },
];
