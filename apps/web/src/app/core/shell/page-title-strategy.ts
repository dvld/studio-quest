import { Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { TitleStrategy, type RouterStateSnapshot } from '@angular/router';

export const APPLICATION_NAME = 'StudioQuest';

/** Builds the document title as "Page · StudioQuest", so each page has a distinct title (WCAG 2.4.2). */
@Injectable()
export class PageTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);

  public override updateTitle(snapshot: RouterStateSnapshot): void {
    const pageTitle = this.buildTitle(snapshot);
    this.title.setTitle(
      pageTitle === undefined ? APPLICATION_NAME : `${pageTitle} · ${APPLICATION_NAME}`,
    );
  }
}
