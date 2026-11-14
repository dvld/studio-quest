import type { IdGenerator } from '@studioquest/shared-kernel';

/** Generates random identifiers with the Web Crypto API. Domain code receives it as a port. */
export class CryptoIdGenerator implements IdGenerator {
  public next(): string {
    return globalThis.crypto.randomUUID();
  }
}
