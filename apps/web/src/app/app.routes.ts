import type { Route, Routes } from '@angular/router';

import { DASHBOARD_ITEM_ID, NAVIGATION_ITEMS } from './core/shell/navigation';

/** Feature routes are lazy-loaded (ENG-NG-021). */
const dashboardRoute: Route = {
  path: '',
  title: 'Dashboard',
  loadComponent: () => import('./features/dashboard/dashboard').then((module) => module.Dashboard),
};

/** Every navigation item except the dashboard opens the shared "not available yet" page. */
const placeholderRoutes: Routes = NAVIGATION_ITEMS.filter(
  (item) => item.id !== DASHBOARD_ITEM_ID,
).map((item) => ({
  path: item.path,
  title: item.label,
  data: { section: item.label },
  loadComponent: () =>
    import('./features/placeholder/placeholder').then((module) => module.Placeholder),
}));

const notFoundRoute: Route = {
  path: '**',
  title: 'Page not found',
  loadComponent: () => import('./features/not-found/not-found').then((module) => module.NotFound),
};

export const routes: Routes = [dashboardRoute, ...placeholderRoutes, notFoundRoute];
