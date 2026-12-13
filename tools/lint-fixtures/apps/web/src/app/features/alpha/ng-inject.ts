import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Title } from '@angular/platform-browser';

@Component({ selector: 'app-ctor', template: '', changeDetection: ChangeDetectionStrategy.OnPush })
export class CtorComponent {
  public constructor(private readonly title: Title) {}
  public read(): string {
    return this.title.getTitle();
  }
}
