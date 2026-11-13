import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

@Component({ selector: 'app-input', template: '', changeDetection: ChangeDetectionStrategy.OnPush })
export class InputComponent {
  @Input() public label = '';
}
