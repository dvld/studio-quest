import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { Title } from '@angular/platform-browser';

@Component({
  selector: 'app-clean',
  template: `<p>{{ title() }}</p>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CleanComponent {
  public readonly title = input.required<string>();
  private readonly pageTitle = inject(Title);
  public read(): string {
    return this.pageTitle.getTitle();
  }
}
