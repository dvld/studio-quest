import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  type AbstractControl,
  type AsyncValidatorFn,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  type ValidationErrors,
  Validators,
} from '@angular/forms';
import { ButtonDirective } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { type Observable, map, timer } from 'rxjs';

/** An asynchronous validator: the handle "taken" is not available. It answers after a short delay. */
const handleAvailable: AsyncValidatorFn = (
  control: AbstractControl,
): Observable<ValidationErrors | null> =>
  timer(100).pipe(map(() => (control.value === 'taken' ? { taken: true } : null)));

/** R-04: a typed reactive form with synchronous and asynchronous validators, no manual change detection. */
@Component({
  selector: 'app-validation-forms',
  imports: [ButtonDirective, InputText, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="mb-4 text-2xl font-semibold">Forms</h1>
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <div class="mb-4">
        <label for="name" class="mb-1 block">Name</label>
        <input
          pInputText
          id="name"
          formControlName="name"
          autocomplete="off"
          aria-describedby="name-message"
          [attr.aria-invalid]="hasNameError()"
        />
        <p id="name-message" aria-live="polite" class="mt-1" data-testid="name-message">
          {{ nameMessage() }}
        </p>
      </div>

      <div class="mb-4">
        <label for="handle" class="mb-1 block">Handle</label>
        <input
          pInputText
          id="handle"
          formControlName="handle"
          autocomplete="off"
          aria-describedby="handle-message"
          [attr.aria-invalid]="hasHandleError()"
        />
        <p id="handle-message" aria-live="polite" class="mt-1" data-testid="handle-message">
          {{ handleMessage() }}
        </p>
      </div>

      <button type="submit" pButton>Save</button>
      <p class="mt-2">
        Form status: <span data-testid="form-status">{{ status() }}</span>
      </p>
      <p aria-live="polite" data-testid="form-result">{{ result() }}</p>
    </form>
  `,
})
export class Forms {
  private readonly builder = inject(NonNullableFormBuilder);

  protected readonly form = this.builder.group({
    name: ['', [Validators.required, Validators.minLength(3)]],
    handle: ['', { validators: [Validators.required], asyncValidators: [handleAvailable] }],
  });

  protected readonly status = toSignal(this.form.statusChanges, { initialValue: this.form.status });
  /**
   * A signal made from `statusChanges` alone is not enough. Signals skip a write of an equal value,
   * so typing "ab" while the form stays INVALID never notifies the messages below. The value
   * changes every time, so the messages also read it (finding recorded in ADR-0036).
   */
  private readonly value = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  });
  protected readonly result = signal('');
  private readonly submitted = signal(false);

  protected readonly nameMessage = computed(() => {
    this.status();
    this.value();
    const control = this.form.controls.name;
    if (!control.dirty && !this.submitted()) return '';
    if (control.hasError('required')) return 'Name is required.';
    if (control.hasError('minlength')) return 'Name must have at least 3 characters.';
    return '';
  });

  protected readonly handleMessage = computed(() => {
    this.value();
    const status = this.status();
    const control = this.form.controls.handle;
    if (!control.dirty && !this.submitted()) return '';
    if (control.hasError('required')) return 'Handle is required.';
    if (status === 'PENDING') return 'Checking availability.';
    if (control.hasError('taken')) return 'This handle is already taken.';
    return '';
  });

  protected readonly hasNameError = computed(() => this.nameMessage() !== '');
  protected readonly hasHandleError = computed(
    () => this.handleMessage() !== '' && this.handleMessage() !== 'Checking availability.',
  );

  protected submit(): void {
    this.submitted.set(true);
    this.result.set(
      this.form.valid
        ? `Saved ${this.form.controls.handle.value}.`
        : 'Fix the errors and try again.',
    );
  }
}
