import { ChangeDetectionStrategy, Component } from '@angular/core';

// Angular 22 makes OnPush the default, so the rule reports components that opt out of it.
@Component({
  selector: 'app-default',
  template: '',
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class DefaultComponent {}
