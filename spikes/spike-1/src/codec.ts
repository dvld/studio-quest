// Spike 1. The record codec extension point (ADR-0021). Callers pass data; the store calls the codec.
// Only payload fields go through the codec. Key paths and indexed fields stay in clear, because
// IndexedDB cannot index an encrypted value.
export interface RecordCodec {
  readonly name: string;
  encode(value: unknown): Promise<unknown>;
  decode(stored: unknown): Promise<unknown>;
}

export const identityCodec: RecordCodec = {
  name: 'identity',
  encode: (value) => Promise.resolve(value),
  decode: (stored) => Promise.resolve(stored),
};

/** A synchronous transform (JSON to bytes), the cheapest non-trivial codec. */
export const bytesCodec: RecordCodec = {
  name: 'bytes',
  encode: (value) => Promise.resolve(new TextEncoder().encode(JSON.stringify(value))),
  decode: (stored) => Promise.resolve(JSON.parse(new TextDecoder().decode(stored as Uint8Array)) as unknown),
};

/**
 * AES-GCM through WebCrypto, used only to measure the cost and the asynchronous hazard. The key is a
 * random, non-extractable test key that lives in memory. This is not the encryption design.
 */
export async function createAesCodec(): Promise<RecordCodec> {
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  return {
    name: 'aes-gcm',
    async encode(value) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const data = new TextEncoder().encode(JSON.stringify(value));
      const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, data);
      return { iv, cipher };
    },
    async decode(stored) {
      const { iv, cipher } = stored as { iv: Uint8Array<ArrayBuffer>; cipher: ArrayBuffer };
      const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
      return JSON.parse(new TextDecoder().decode(plain)) as unknown;
    },
  };
}
