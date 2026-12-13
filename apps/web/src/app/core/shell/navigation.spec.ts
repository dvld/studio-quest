import { routes } from '../../app.routes';
import { DASHBOARD_ITEM_ID, NAVIGATION_ITEMS } from './navigation';

describe('ENG-NG-021: navigation and routes', () => {
  it('has the dashboard first and unique ids, labels, paths and links', () => {
    expect(NAVIGATION_ITEMS[0]?.id).toBe(DASHBOARD_ITEM_ID);
    for (const field of ['id', 'label', 'path', 'link'] as const) {
      const values = NAVIGATION_ITEMS.map((item) => item[field]);
      expect(new Set(values).size).toBe(values.length);
    }
  });

  it('builds absolute links, and only the dashboard matches exactly', () => {
    for (const item of NAVIGATION_ITEMS) {
      expect(item.link).toBe(`/${item.path}`);
      expect(item.activeOptions.exact).toBe(item.id === DASHBOARD_ITEM_ID);
    }
  });

  it('has a route for every navigation item, each with a title and lazy loading', () => {
    for (const item of NAVIGATION_ITEMS) {
      const route = routes.find((candidate) => candidate.path === item.path);
      expect(route, item.id).toBeDefined();
      expect(route?.title).toBe(item.label);
      expect(route?.loadComponent).toBeTypeOf('function');
      expect(route?.component).toBeUndefined();
    }
  });

  it('ends with a not-found route', () => {
    expect(routes.at(-1)?.path).toBe('**');
    expect(routes.at(-1)?.title).toBe('Page not found');
  });

  it('passes the section name to the shared page through route data', () => {
    for (const item of NAVIGATION_ITEMS.filter((entry) => entry.id !== DASHBOARD_ITEM_ID)) {
      const route = routes.find((candidate) => candidate.path === item.path);
      expect(route?.data).toEqual({ section: item.label });
    }
  });
});
