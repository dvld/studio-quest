import type { Brand } from './brand';

export type Label = Brand<string, 'label'>;
export interface Thing {
  readonly name: string;
}
export const MAX_ITEMS = 3;
export const identityName = 'identity';
export function isReady(isOn: boolean): boolean {
  return isOn;
}
export function describe(value: 'a' | 'b'): string {
  switch (value) {
    case 'a':
      return 'first';
    case 'b':
      return 'second';
  }
}
export class Counter {
  private count = 0;
  public next(): number {
    this.count += 1;
    return this.count;
  }
}
export function fixedDate(): Date {
  return new Date(0);
}
