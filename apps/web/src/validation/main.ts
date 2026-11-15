import { bootstrapApplication } from '@angular/platform-browser';

import { ValidationApp } from './validation-app';
import { validationConfig } from './validation.config';
import './test-hooks';

/**
 * Entry point of the compatibility validation build (roadmap phase 04, risks R-01, R-04, R-05).
 * It is compiled only by `ng build --configuration validation` and is never part of the product.
 */
bootstrapApplication(ValidationApp, validationConfig).catch((error: unknown) => {
  console.error('validation bootstrap failed', error);
});
