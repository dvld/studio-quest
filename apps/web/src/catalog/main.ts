import { bootstrapApplication } from '@angular/platform-browser';
import { CatalogApp } from './catalog-app';
import { catalogConfig } from './catalog.config';

/**
 * Entry point of the design system catalog (roadmap phase 07). It is compiled only by
 * `ng build --configuration catalog` and is never part of the product or deployed.
 */
bootstrapApplication(CatalogApp, catalogConfig).catch((error: unknown) => {
  console.error('catalog bootstrap failed', error);
});
