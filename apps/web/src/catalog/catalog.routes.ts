import type { Routes } from '@angular/router';

/** One route per catalog page. Later milestones of roadmap phase 07 add their pages here. */
export const CATALOG_PAGES = ['tokens'] as const;

export const catalogRoutes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'tokens' },
  {
    path: 'tokens',
    title: 'Design tokens · catalog',
    loadComponent: () => import('./pages/tokens').then((module) => module.Tokens),
  },
];
