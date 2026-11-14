export interface NavigationItem {
  readonly id: string;
  readonly label: string;
  /** Route path without a leading slash. The empty path is the dashboard. */
  readonly path: string;
  /** Absolute link for the router. */
  readonly link: string;
  /** Router link active options. The dashboard matches exactly, so it is not active on every page. */
  readonly activeOptions: { readonly exact: boolean };
}

function item(id: string, label: string, path: string): NavigationItem {
  return { id, label, path, link: `/${path}`, activeOptions: { exact: path === '' } };
}

/**
 * The main navigation, in display order. Only the dashboard has a page in this roadmap phase.
 * Every other item opens the shared "not available yet" page, so the structure of the product is
 * visible without implying features that do not exist.
 */
export const NAVIGATION_ITEMS: readonly NavigationItem[] = [
  item('dashboard', 'Dashboard', ''),
  item('projects', 'Projects', 'projects'),
  item('workflows', 'Workflows', 'workflows'),
  item('timer', 'Timer', 'timer'),
  item('analytics', 'Analytics', 'analytics'),
  item('settings', 'Settings', 'settings'),
];

export const DASHBOARD_ITEM_ID = 'dashboard';
