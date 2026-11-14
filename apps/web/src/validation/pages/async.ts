import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { interval, map, take } from 'rxjs';

/**
 * R-04: values changed by a timer, by `fetch` and by an RxJS stream reach the screen with no zone
 * and no manual change detection. Only signals change, and Angular schedules the render.
 */
@Component({
  selector: 'app-validation-async',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="mb-4 text-2xl font-semibold">Async</h1>
    <p>
      Timer: <span data-testid="timer">{{ timerValue() }}</span>
    </p>
    <p>
      Fetch: <span data-testid="fetch">{{ fetchValue() }}</span>
    </p>
    <p>
      Stream: <span data-testid="stream">{{ streamValue() }}</span>
    </p>
  `,
})
export class Async {
  protected readonly timerValue = signal('waiting');
  protected readonly fetchValue = signal('waiting');
  protected readonly streamValue = toSignal(
    interval(50).pipe(
      take(3),
      map((index) => `tick ${String(index + 1)}`),
    ),
    { initialValue: 'waiting' },
  );

  public constructor() {
    setTimeout(() => {
      this.timerValue.set('fired');
    }, 50);
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      const response = await fetch('/favicon.svg');
      this.fetchValue.set(`status ${String(response.status)}`);
    } catch {
      this.fetchValue.set('failed');
    }
  }
}
