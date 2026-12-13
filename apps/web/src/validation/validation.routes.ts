import type { Routes } from '@angular/router';

export const validationRoutes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'controls' },
  {
    path: 'controls',
    title: 'Controls · validation',
    loadComponent: () => import('./pages/controls').then((module) => module.Controls),
  },
  {
    path: 'forms',
    title: 'Forms · validation',
    loadComponent: () => import('./pages/forms').then((module) => module.Forms),
  },
  {
    path: 'overlays',
    title: 'Overlays · validation',
    loadComponent: () => import('./pages/overlays').then((module) => module.Overlays),
  },
  {
    path: 'data',
    title: 'Data · validation',
    loadComponent: () => import('./pages/data').then((module) => module.Data),
  },
  {
    path: 'async',
    title: 'Async · validation',
    loadComponent: () => import('./pages/async').then((module) => module.Async),
  },
];
