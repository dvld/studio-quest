import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ConfirmationService, type MenuItem, MessageService } from 'primeng/api';
import { ButtonDirective } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { Drawer } from 'primeng/drawer';
import { Menu } from 'primeng/menu';
import { timer } from 'rxjs';

import { FocusReturn } from '../support/focus-return';

/** R-04: dialog, drawer, menu, popup menu, confirm dialog and toast. */
@Component({
  selector: 'app-validation-overlays',
  imports: [ButtonDirective, Dialog, Drawer, Menu],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="mb-4 text-2xl font-semibold">Overlays</h1>
    <p>
      Last action: <span data-testid="last-action">{{ lastAction() }}</span>
    </p>

    <section aria-labelledby="dialog-heading" class="my-6">
      <h2 id="dialog-heading" class="mb-2 text-xl font-semibold">Dialog</h2>
      <button type="button" pButton (click)="openDialog($event)">Open dialog</button>
      <p-dialog
        header="Example dialog"
        closeAriaLabel="Close"
        [modal]="true"
        [(visible)]="dialogOpen"
        (onHide)="focusReturn.restore()"
      >
        <p>Dialog content</p>
        <label for="dialog-input" class="mb-1 block">Dialog field</label>
        <input id="dialog-input" class="border-surface-300 mb-2 block rounded-md border p-2" />
        <button type="button" pButton (click)="dialogOpen.set(false)">Close dialog</button>
      </p-dialog>
    </section>

    <section aria-labelledby="menu-heading" class="my-6">
      <h2 id="menu-heading" class="mb-2 text-xl font-semibold">Menu</h2>
      <p-menu [model]="items" ariaLabel="Example menu" />
      <button type="button" pButton (click)="popup.toggle($event)">Open popup menu</button>
      <p-menu #popup [model]="items" [popup]="true" ariaLabel="Example popup menu" />
    </section>

    <section aria-labelledby="drawer-heading" class="my-6">
      <h2 id="drawer-heading" class="mb-2 text-xl font-semibold">Drawer</h2>
      <button type="button" pButton (click)="openDrawer($event)">Open drawer</button>
      <p-drawer
        header="Example drawer"
        ariaCloseLabel="Close"
        [(visible)]="drawerOpen"
        (onHide)="focusReturn.restore()"
      >
        <p>Drawer content</p>
      </p-drawer>
    </section>

    <section aria-labelledby="confirm-heading" class="my-6">
      <h2 id="confirm-heading" class="mb-2 text-xl font-semibold">Confirm dialog</h2>
      <button type="button" pButton (click)="confirmDelete($event)">Delete item</button>
    </section>

    <section aria-labelledby="toast-heading" class="my-6">
      <h2 id="toast-heading" class="mb-2 text-xl font-semibold">Toast</h2>
      <button type="button" pButton (click)="toastLater()">Show toast later</button>
    </section>
  `,
})
export class Overlays {
  private readonly confirmations = inject(ConfirmationService);
  private readonly messages = inject(MessageService);
  protected readonly focusReturn = inject(FocusReturn);

  protected readonly dialogOpen = signal(false);
  protected readonly drawerOpen = signal(false);
  protected readonly lastAction = signal('none');

  protected readonly items: MenuItem[] = [
    {
      label: 'Rename',
      command: () => {
        this.lastAction.set('rename');
      },
    },
    {
      label: 'Archive',
      command: () => {
        this.lastAction.set('archive');
      },
    },
  ];

  protected openDialog(event: Event): void {
    this.focusReturn.remember(event);
    this.dialogOpen.set(true);
  }

  protected openDrawer(event: Event): void {
    this.focusReturn.remember(event);
    this.drawerOpen.set(true);
  }

  protected confirmDelete(event: Event): void {
    this.focusReturn.remember(event);
    this.confirmations.confirm({
      header: 'Delete item',
      message: 'Delete the item? This cannot be undone.',
      accept: () => {
        this.lastAction.set('delete accepted');
      },
      reject: () => {
        this.lastAction.set('delete rejected');
      },
    });
  }

  /** The toast is added from an asynchronous callback, with no change detection call. */
  protected toastLater(): void {
    timer(50).subscribe(() => {
      this.messages.add({ severity: 'success', summary: 'Saved', detail: 'Saved from a timer.' });
    });
  }
}
