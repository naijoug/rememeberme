export class VocabularyDB {
  private connection?: Promise<IDBDatabase>;
  constructor(private name = 'rememberme-vocabulary-v2') {}
  private open(): Promise<IDBDatabase> {
    return this.connection ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(this.name, 1);
      let blocked = false;
      request.onupgradeneeded = () => request.result.createObjectStore('partitions');
      request.onsuccess = () => {
        // A blocked open can still succeed after its caller has retried.
        if (blocked) { request.result.close(); return; }
        request.result.onversionchange = () => { request.result.close(); this.connection = undefined; };
        resolve(request.result);
      };
      request.onerror = () => reject(request.error);
      request.onblocked = () => {
        blocked = true;
        reject(new Error('Close older extension pages to complete the vocabulary upgrade.'));
      };
    }).catch(error => {
      this.connection = undefined;
      throw error;
    });
  }
  async read<T>(key: string): Promise<T | undefined> {
    const database = await this.open();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction('partitions', 'readonly');
      const request = transaction.objectStore('partitions').get(key);
      transaction.oncomplete = () => resolve(request.result as T | undefined);
      transaction.onerror = transaction.onabort = () => reject(transaction.error);
    });
  }
  async write<T>(key: string, value: T): Promise<void> {
    return this.writeMany([[key, value]]);
  }
  async writeMany(values: [string, unknown][]): Promise<void> {
    const database = await this.open();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction('partitions', 'readwrite', { durability: 'strict' });
      for (const [key, value] of values) transaction.objectStore('partitions').put(value, key);
      transaction.oncomplete = () => resolve();
      transaction.onerror = transaction.onabort = () => reject(transaction.error ?? new Error('Vocabulary transaction aborted.'));
    });
  }
  /** Synchronous read/validate/write inside one transaction. Never await in update. */
  async update<T>(keys: string[], update: (values: Map<string, unknown>) => { writes: [string, unknown][]; result: T }): Promise<T> {
    const database = await this.open();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction('partitions', 'readwrite', { durability: 'strict' });
      const objectStore = transaction.objectStore('partitions'), values = new Map<string, unknown>();
      const unique = [...new Set(keys)]; let remaining = unique.length, result: T, failure: unknown;
      const apply = () => {
        try {
          const updated = update(values); result = updated.result;
          for (const [key, value] of updated.writes) objectStore.put(value, key);
        } catch (error) { failure = error; transaction.abort(); }
      };
      for (const key of unique) {
        const request = objectStore.get(key);
        request.onsuccess = () => { values.set(key, request.result); if (--remaining === 0) apply(); };
      }
      if (!remaining) apply();
      transaction.oncomplete = () => resolve(result);
      transaction.onerror = transaction.onabort = () => reject(failure ?? transaction.error ?? new Error('Vocabulary transaction aborted.'));
    });
  }
  async initialize<T>(key: string, value: T): Promise<T> {
    const database = await this.open();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction('partitions', 'readwrite', { durability: 'strict' });
      const store = transaction.objectStore('partitions'); const request = store.get(key);
      let result = value;
      request.onsuccess = () => { if (request.result !== undefined) result = request.result; else store.put(value, key); };
      transaction.oncomplete = () => resolve(result);
      transaction.onerror = transaction.onabort = () => reject(transaction.error);
    });
  }
}
