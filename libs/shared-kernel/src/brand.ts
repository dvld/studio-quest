declare const brandSymbol: unique symbol;

/** A nominal type: a value that cannot be mixed up with another brand (ENG-TS-017). */
export type Brand<TValue, TName extends string> = TValue & { readonly [brandSymbol]: TName };
