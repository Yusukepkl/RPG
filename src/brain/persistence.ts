/**
 * Camada de persistência do Cérebro Narrativo (`src/brain/`).
 * Suporta IndexedDB (via contrato estrutural sem dependência de DOM) e InMemory,
 * com fila de escrita serializada (write queue), `schemaVersion`, checksum FNV-1a
 * e snapshots verificáveis. Zero `any`, zero `as unknown as`.
 */

import {
  BRAIN_SCHEMA_VERSION,
  type BrainSnapshotPayload,
  type LoadResult,
  type PersistedEnvelope,
} from './types';

export interface StorageAdapter {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
  listKeys(): Promise<readonly string[]>;
  clear(): Promise<void>;
}

/**
 * Serialização JSON canônica (chaves de objeto ordenadas) para checksum determinístico.
 */
export function canonicalStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalStringify(item)).join(',')}]`;
  }
  const entries = Object.entries(value)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const serialized = entries.map(
    ([k, v]) => `${JSON.stringify(k)}:${canonicalStringify(v)}`,
  );
  return `{${serialized.join(',')}}`;
}

/**
 * Checksum FNV-1a 32-bit em hexadecimal (8 chars) sobre string canônica.
 */
export function computeChecksum(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export class InMemoryStorageAdapter implements StorageAdapter {
  private readonly store = new Map<string, string>();

  async get(key: string): Promise<string | null> {
    return this.store.get(key) ?? null;
  }

  async set(key: string, value: string): Promise<void> {
    this.store.set(key, value);
  }

  async delete(key: string): Promise<void> {
    this.store.delete(key);
  }

  async listKeys(): Promise<readonly string[]> {
    return Array.from(this.store.keys()).sort();
  }

  async clear(): Promise<void> {
    this.store.clear();
  }

  /**
   * Utilitário de inspeção/teste para simular corrupção ou ler bruto.
   */
  setRaw(key: string, raw: string): void {
    this.store.set(key, raw);
  }
}

/**
 * Interfaces estruturais mínimas para IndexedDB sem importar tipos do DOM.
 */
export interface IDBRequestLike<T> {
  readonly result: T;
  readonly error: Error | null;
  onsuccess: (() => void) | null;
  onerror: (() => void) | null;
}

export interface IDBOpenRequestLike extends IDBRequestLike<IDBDatabaseLike> {
  onupgradeneeded: (() => void) | null;
}

export interface IDBObjectStoreLike {
  get(key: string): IDBRequestLike<unknown>;
  put(value: string, key: string): IDBRequestLike<unknown>;
  delete(key: string): IDBRequestLike<unknown>;
  getAllKeys(): IDBRequestLike<readonly unknown[]>;
  clear(): IDBRequestLike<unknown>;
}

export interface IDBTransactionLike {
  objectStore(name: string): IDBObjectStoreLike;
}

export interface IDBDatabaseLike {
  readonly objectStoreNames: { contains(name: string): boolean };
  createObjectStore(name: string): IDBObjectStoreLike;
  transaction(storeName: string, mode: 'readonly' | 'readwrite'): IDBTransactionLike;
  close(): void;
}

export interface IDBFactoryLike {
  open(name: string, version?: number): IDBOpenRequestLike;
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isIDBFactoryLike(value: unknown): value is IDBFactoryLike {
  return isObjectRecord(value) && typeof value['open'] === 'function';
}

export function resolveGlobalIndexedDB(): IDBFactoryLike | null {
  const g: unknown = globalThis;
  if (!isObjectRecord(g)) return null;
  const candidate = g['indexedDB'];
  return isIDBFactoryLike(candidate) ? candidate : null;
}

export class IndexedDBStorageAdapter implements StorageAdapter {
  private readonly factory: IDBFactoryLike;
  private readonly dbName: string;
  private readonly storeName: string;
  private dbPromise: Promise<IDBDatabaseLike> | null = null;

  constructor(
    factory: IDBFactoryLike,
    dbName = 'uvp-narrative-brain',
    storeName = 'snapshots',
  ) {
    this.factory = factory;
    this.dbName = dbName;
    this.storeName = storeName;
  }

  private openDb(): Promise<IDBDatabaseLike> {
    if (this.dbPromise) {
      return this.dbPromise;
    }
    this.dbPromise = new Promise<IDBDatabaseLike>((resolve, reject) => {
      const req = this.factory.open(this.dbName, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(this.storeName)) {
          db.createObjectStore(this.storeName);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('Falha ao abrir IndexedDB'));
    });
    return this.dbPromise;
  }

  private runRequest<T>(req: IDBRequestLike<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('Erro de operação IndexedDB'));
    });
  }

  async get(key: string): Promise<string | null> {
    const db = await this.openDb();
    const store = db.transaction(this.storeName, 'readonly').objectStore(this.storeName);
    const value = await this.runRequest(store.get(key));
    return typeof value === 'string' ? value : null;
  }

  async set(key: string, value: string): Promise<void> {
    const db = await this.openDb();
    const store = db.transaction(this.storeName, 'readwrite').objectStore(this.storeName);
    await this.runRequest(store.put(value, key));
  }

  async delete(key: string): Promise<void> {
    const db = await this.openDb();
    const store = db.transaction(this.storeName, 'readwrite').objectStore(this.storeName);
    await this.runRequest(store.delete(key));
  }

  async listKeys(): Promise<readonly string[]> {
    const db = await this.openDb();
    const store = db.transaction(this.storeName, 'readonly').objectStore(this.storeName);
    const keys = await this.runRequest(store.getAllKeys());
    return keys
      .filter((k): k is string => typeof k === 'string')
      .sort();
  }

  async clear(): Promise<void> {
    const db = await this.openDb();
    const store = db.transaction(this.storeName, 'readwrite').objectStore(this.storeName);
    await this.runRequest(store.clear());
  }
}

export type SchemaMigrationFn = (payload: BrainSnapshotPayload) => BrainSnapshotPayload;

export interface BrainPersistenceOptions {
  readonly adapter?: StorageAdapter;
  readonly schemaVersion?: number;
  readonly migrations?: Readonly<Record<number, SchemaMigrationFn>>;
}

function isPersistedEnvelope(value: unknown): value is PersistedEnvelope {
  if (!isObjectRecord(value)) return false;
  if (typeof value['schemaVersion'] !== 'number') return false;
  if (typeof value['slotId'] !== 'string') return false;
  if (typeof value['savedAtTurn'] !== 'number') return false;
  if (typeof value['checksum'] !== 'string') return false;
  if (!isObjectRecord(value['payload'])) return false;
  const payload = value['payload'];
  if (!isObjectRecord(payload['prng']) || !isObjectRecord(payload['eventStore'])) {
    return false;
  }
  return true;
}

export class BrainPersistence {
  private readonly adapter: StorageAdapter;
  private readonly currentSchemaVersion: number;
  private readonly migrations: Readonly<Record<number, SchemaMigrationFn>>;
  private writeQueue: Promise<void> = Promise.resolve();
  private pendingWrites = 0;

  constructor(options?: BrainPersistenceOptions) {
    if (options?.adapter) {
      this.adapter = options.adapter;
    } else {
      const idb = resolveGlobalIndexedDB();
      this.adapter = idb ? new IndexedDBStorageAdapter(idb) : new InMemoryStorageAdapter();
    }
    this.currentSchemaVersion = options?.schemaVersion ?? BRAIN_SCHEMA_VERSION;
    this.migrations = options?.migrations ?? {};
  }

  get queueDepth(): number {
    return this.pendingWrites;
  }

  /**
   * Enfileira uma operação de escrita para garantir ordem FIFO sem corrida.
   */
  private enqueueWrite<T>(task: () => Promise<T>): Promise<T> {
    this.pendingWrites += 1;
    const resultPromise = this.writeQueue.then(task);
    this.writeQueue = resultPromise.then(
      () => {
        this.pendingWrites -= 1;
      },
      () => {
        this.pendingWrites -= 1;
      },
    );
    return resultPromise;
  }

  async flush(): Promise<void> {
    await this.writeQueue;
  }

  saveSnapshot(slotId: string, payload: BrainSnapshotPayload): Promise<PersistedEnvelope> {
    return this.enqueueWrite(async () => {
      const normalizedPayload: BrainSnapshotPayload = {
        ...payload,
        schemaVersion: this.currentSchemaVersion,
      };
      const checksum = computeChecksum(canonicalStringify(normalizedPayload));
      const envelope: PersistedEnvelope = {
        schemaVersion: this.currentSchemaVersion,
        slotId,
        savedAtTurn: normalizedPayload.savedAtTurn,
        checksum,
        payload: normalizedPayload,
      };
      await this.adapter.set(slotId, canonicalStringify(envelope));
      return envelope;
    });
  }

  async loadSnapshot(slotId: string): Promise<LoadResult> {
    await this.writeQueue;
    const raw = await this.adapter.get(slotId);
    if (raw === null) {
      return {
        ok: false,
        error: 'NOT_FOUND',
        message: `Snapshot não encontrado para o slot "${slotId}".`,
      };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return {
        ok: false,
        error: 'INVALID_ENVELOPE',
        message: `JSON inválido no slot "${slotId}".`,
      };
    }

    if (!isPersistedEnvelope(parsed)) {
      return {
        ok: false,
        error: 'INVALID_ENVELOPE',
        message: `Envelope corrompido ou incompleto no slot "${slotId}".`,
      };
    }

    const expectedChecksum = computeChecksum(canonicalStringify(parsed.payload));
    if (expectedChecksum !== parsed.checksum) {
      return {
        ok: false,
        error: 'CORRUPTED_CHECKSUM',
        message: `Checksum divergente no slot "${slotId}": esperado ${expectedChecksum}, encontrado ${parsed.checksum}.`,
      };
    }

    if (parsed.schemaVersion > this.currentSchemaVersion) {
      return {
        ok: false,
        error: 'UNSUPPORTED_SCHEMA',
        message: `schemaVersion ${parsed.schemaVersion} é mais novo que o suportado (${this.currentSchemaVersion}).`,
      };
    }

    let currentVersion = parsed.schemaVersion;
    let payload = parsed.payload;
    let migratedFrom: number | undefined;

    while (currentVersion < this.currentSchemaVersion) {
      const migrate = this.migrations[currentVersion];
      if (!migrate) {
        return {
          ok: false,
          error: 'UNSUPPORTED_SCHEMA',
          message: `Sem migração registrada de schemaVersion ${currentVersion} para ${currentVersion + 1}.`,
        };
      }
      if (migratedFrom === undefined) {
        migratedFrom = currentVersion;
      }
      payload = migrate(payload);
      currentVersion += 1;
    }

    const finalPayload: BrainSnapshotPayload = {
      ...payload,
      schemaVersion: currentVersion,
    };
    const finalEnvelope: PersistedEnvelope = {
      ...parsed,
      schemaVersion: currentVersion,
      checksum: computeChecksum(canonicalStringify(finalPayload)),
      payload: finalPayload,
    };

    return {
      ok: true,
      envelope: finalEnvelope,
      ...(migratedFrom !== undefined ? { migratedFrom } : {}),
    };
  }

  deleteSnapshot(slotId: string): Promise<void> {
    return this.enqueueWrite(async () => {
      await this.adapter.delete(slotId);
    });
  }

  async listSlots(): Promise<readonly string[]> {
    await this.writeQueue;
    return this.adapter.listKeys();
  }

  clearAll(): Promise<void> {
    return this.enqueueWrite(async () => {
      await this.adapter.clear();
    });
  }
}
