import {
  BRAND_STORAGE_KEY,
  LocalStorageThemePreferenceStore,
  THEME_STORAGE_KEY,
  browserLocalStorage,
  type StorageLike,
} from './local-storage-theme-preference-store';

function memoryStorage(initial: Record<string, string> = {}): StorageLike & {
  readonly values: Record<string, string>;
} {
  const values = { ...initial };
  return {
    values,
    getItem: (key) => values[key] ?? null,
    setItem: (key, value) => {
      values[key] = value;
    },
  };
}

describe('D-09: local storage theme preference', () => {
  it('uses one device-level key', () => {
    expect(THEME_STORAGE_KEY).toBe('studioquest.theme');
  });

  it('reads and writes dark and light', () => {
    const storage = memoryStorage();
    const store = new LocalStorageThemePreferenceStore(storage);
    expect(store.read()).toBeUndefined();
    store.write('light');
    expect(storage.values[THEME_STORAGE_KEY]).toBe('light');
    expect(store.read()).toBe('light');
    store.write('dark');
    expect(store.read()).toBe('dark');
  });

  it('ignores a stored value that is not a theme', () => {
    for (const value of ['', 'blue', 'DARK', '{"mode":"dark"}']) {
      const store = new LocalStorageThemePreferenceStore(
        memoryStorage({ [THEME_STORAGE_KEY]: value }),
      );
      expect(store.read()).toBeUndefined();
    }
  });

  it('survives storage that throws on read and write', () => {
    const blocked: StorageLike = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('quota');
      },
    };
    const store = new LocalStorageThemePreferenceStore(blocked);
    expect(store.read()).toBeUndefined();
    expect(() => {
      store.write('light');
    }).not.toThrow();
  });

  it('survives missing storage', () => {
    const store = new LocalStorageThemePreferenceStore(undefined);
    expect(store.read()).toBeUndefined();
    expect(() => {
      store.write('dark');
    }).not.toThrow();
  });

  it('finds the browser localStorage', () => {
    expect(browserLocalStorage()).toBeDefined();
  });
});

describe('ENG-NG-055: local storage brand preference', () => {
  it('uses its own device-level key', () => {
    expect(BRAND_STORAGE_KEY).toBe('studioquest.brand');
  });

  it('reads and writes the two brands and ignores other values', () => {
    const storage = memoryStorage();
    const store = new LocalStorageThemePreferenceStore(storage);
    expect(store.readBrand()).toBeUndefined();
    store.writeBrand('themed');
    expect(storage.values[BRAND_STORAGE_KEY]).toBe('themed');
    expect(store.readBrand()).toBe('themed');
    storage.values[BRAND_STORAGE_KEY] = 'neon';
    expect(store.readBrand()).toBeUndefined();
  });

  it('survives missing and throwing storage', () => {
    const throwing: StorageLike = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    for (const storage of [undefined, throwing]) {
      const store = new LocalStorageThemePreferenceStore(storage);
      expect(store.readBrand()).toBeUndefined();
      expect(() => {
        store.writeBrand('themed');
      }).not.toThrow();
    }
  });
});
