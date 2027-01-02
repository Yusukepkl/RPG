import test from 'node:test';
import assert from 'node:assert/strict';

import {
  AKUMA_NO_MI_LAYER_ID,
  BRAIN_SCHEMA_VERSION,
  POWER_SYSTEM_IDS,
  isPowerLayerId,
  isPowerSystemId,
  type BrainSnapshotPayload,
  type WorldCatalog,
} from '../types';
import { Mulberry32, hashStringToSeed } from '../prng';
import { CatalogValidator, EventStore, EventValidationError } from '../eventStore';
import {
  BrainPersistence,
  InMemoryStorageAdapter,
  IndexedDBStorageAdapter,
  canonicalStringify,
  computeChecksum,
  type IDBDatabaseLike,
  type IDBFactoryLike,
  type IDBObjectStoreLike,
  type IDBOpenRequestLike,
  type IDBRequestLike,
} from '../persistence';

const SAMPLE_CATALOG: WorldCatalog = {
  entities: {
    'CAP-001': {
      id: 'CAP-001',
      name: 'Jhon',
      rank: 'C',
      factionId: 'FAC-BANDO',
      power: {
        primarySystem: 'haki',
        stage: 2,
        akumaNoMi: {
          layerId: AKUMA_NO_MI_LAYER_ID,
          fruitName: 'Fruta da Brasa',
          category: 'Logia',
          rank: 'B',
          stage: 2,
          element: 'fogo',
        },
      },
    },
    'NPC-001': {
      id: 'NPC-001',
      name: 'Mara',
      rank: 'D',
      factionId: 'FAC-BANDO',
      power: { primarySystem: 'alquimia', stage: 2 },
    },
    'NPC-002': {
      id: 'NPC-002',
      name: 'Nyxia Sol',
      rank: 'B',
      factionId: 'FAC-MARINHA',
      power: { primarySystem: 'energia_amaldicoada', stage: 3 },
    },
    'NPC-003': {
      id: 'NPC-003',
      name: 'Bento Mirante',
      rank: 'C',
      factionId: 'FAC-MARINHA',
      power: { primarySystem: 'arsenal_vigilante', stage: 2 },
    },
  },
  locations: {
    'LOC-001': {
      id: 'LOC-001',
      name: 'Porto de Santa Irene',
      region: 'east_blue',
      rankFloor: 'E',
      rankCeiling: 'C',
    },
    'LOC-002': {
      id: 'LOC-002',
      name: 'Enseada do Sal',
      region: 'east_blue',
      rankFloor: 'E',
      rankCeiling: 'B',
    },
  },
  factions: {
    'FAC-BANDO': { id: 'FAC-BANDO', name: 'Bando do Convés', region: 'east_blue' },
    'FAC-MARINHA': { id: 'FAC-MARINHA', name: 'Patrulha do Cais', region: 'east_blue' },
  },
};

function createFakeIndexedDB(): IDBFactoryLike {
  const stores = new Map<string, Map<string, string>>();

  function makeReq<T>(value: T): IDBRequestLike<T> {
    const req: IDBRequestLike<T> = {
      result: value,
      error: null,
      onsuccess: null,
      onerror: null,
    };
    queueMicrotask(() => {
      if (req.onsuccess) req.onsuccess();
    });
    return req;
  }

  function makeObjectStore(map: Map<string, string>): IDBObjectStoreLike {
    return {
      get: (key: string) => makeReq<unknown>(map.get(key)),
      put: (value: string, key: string) => {
        map.set(key, value);
        return makeReq<unknown>(key);
      },
      delete: (key: string) => {
        map.delete(key);
        return makeReq<unknown>(undefined);
      },
      getAllKeys: () => makeReq<readonly unknown[]>(Array.from(map.keys())),
      clear: () => {
        map.clear();
        return makeReq<unknown>(undefined);
      },
    };
  }

  const db: IDBDatabaseLike = {
    objectStoreNames: {
      contains: (name: string) => stores.has(name),
    },
    createObjectStore: (name: string) => {
      const map = new Map<string, string>();
      stores.set(name, map);
      return makeObjectStore(map);
    },
    transaction: (storeName: string) => ({
      objectStore: (name: string) => {
        const target = stores.get(name) ?? stores.get(storeName);
        if (!target) {
          throw new Error(`ObjectStore não existe: ${name}`);
        }
        return makeObjectStore(target);
      },
    }),
    close: () => {},
  };

  return {
    open: () => {
      const req: IDBOpenRequestLike = {
        result: db,
        error: null,
        onsuccess: null,
        onerror: null,
        onupgradeneeded: null,
      };
      queueMicrotask(() => {
        if (req.onupgradeneeded) req.onupgradeneeded();
        if (req.onsuccess) req.onsuccess();
      });
      return req;
    },
  };
}

test('types: exatamente os 12 IDs reais do repositório + camada paralela akuma_no_mi', () => {
  const expected = [
    'haki',
    'chakra',
    'energia_amaldicoada',
    'mana',
    'reiatsu',
    'nen',
    'respiracao',
    'ki',
    'ferro_negro',
    'alquimia',
    'fator_mutante',
    'arsenal_vigilante',
  ];
  assert.deepEqual([...POWER_SYSTEM_IDS], expected);
  assert.equal(POWER_SYSTEM_IDS.length, 12);

  for (const id of expected) {
    assert.equal(isPowerSystemId(id), true);
    assert.equal(isPowerLayerId(id), true);
  }
  assert.equal(isPowerSystemId('akuma_no_mi'), false);
  assert.equal(isPowerLayerId('akuma_no_mi'), true);
  assert.equal(isPowerLayerId('maldicao'), false);
  assert.equal(isPowerLayerId('magia'), false);
});

test('Mulberry32: determinismo absoluto, intervalos, weightedPick, shuffle e restore bit a bit', () => {
  const rngA = new Mulberry32(424242);
  const rngB = new Mulberry32(424242);

  for (let i = 0; i < 200; i += 1) {
    const a = rngA.next();
    const b = rngB.next();
    assert.equal(a, b);
    assert.ok(a >= 0 && a < 1);
  }

  const saved = rngA.getState();
  const futureA: number[] = [];
  for (let i = 0; i < 50; i += 1) {
    futureA.push(rngA.next());
  }

  const restored = Mulberry32.fromState(saved);
  const futureRestored: number[] = [];
  for (let i = 0; i < 50; i += 1) {
    futureRestored.push(restored.next());
  }
  assert.deepEqual(futureRestored, futureA);
  assert.equal(restored.getState().calls, saved.calls + 50);

  // nextInt inclusivo e string seed
  const rngStr1 = new Mulberry32('mar-do-leste');
  const rngStr2 = new Mulberry32(hashStringToSeed('mar-do-leste'));
  for (let i = 0; i < 100; i += 1) {
    const n1 = rngStr1.nextInt(3, 7);
    const n2 = rngStr2.nextInt(3, 7);
    assert.equal(n1, n2);
    assert.ok(n1 >= 3 && n1 <= 7);
  }

  // weightedPick e shuffle determinísticos
  const items = [
    { item: 'a', weight: 10 },
    { item: 'b', weight: 1 },
    { item: 'c', weight: 0 },
  ];
  const counts: Record<string, number> = { a: 0, b: 0, c: 0 };
  for (let i = 0; i < 300; i += 1) {
    const picked = rngStr1.weightedPick(items);
    counts[picked] = (counts[picked] ?? 0) + 1;
  }
  assert.ok((counts['a'] ?? 0) > (counts['b'] ?? 0));
  assert.equal(counts['c'], 0);

  const s1 = rngA.fork('branch-1').shuffle(['1', '2', '3', '4', '5']);
  const s2 = rngA.fork('branch-1').shuffle(['1', '2', '3', '4', '5']);
  assert.deepEqual(s1, s2);
});

test('EventStore: append-only, índices O(1), imutabilidade e snapshot roundtrip', () => {
  const validator = new CatalogValidator(SAMPLE_CATALOG);
  const store = new EventStore({ validator });

  const ev1 = store.append({
    turn: 42,
    category: 'combat',
    locationId: 'LOC-001',
    actorIds: ['CAP-001'],
    targetIds: ['NPC-002'],
    witnessIds: ['NPC-001'],
    factionIds: ['FAC-BANDO', 'FAC-MARINHA'],
    powerSystems: ['haki', 'akuma_no_mi', 'energia_amaldicoada'],
    tags: ['duelo', 'cais'],
    intensity: 82,
    summary: 'Confronto no cais de Santa Irene.',
    payload: { dano: 18, sobreviventes: ['CAP-001', 'NPC-002'] },
  });

  const ev2 = store.append({
    turn: 43,
    category: 'rumor',
    locationId: 'LOC-002',
    actorIds: ['NPC-001'],
    witnessIds: ['NPC-003'],
    factionIds: ['FAC-MARINHA'],
    tags: ['cais', 'boato'],
    intensity: 35,
    summary: 'Boato sobre o duelo chega à Enseada do Sal.',
    causedByEventId: ev1.id,
  });

  assert.equal(store.size, 2);
  assert.equal(Object.isFrozen(ev1), true);
  assert.equal(Object.isFrozen(ev1.actorIds), true);
  assert.equal(Object.isFrozen(ev1.payload), true);

  assert.equal(store.getById(ev1.id), ev1);
  assert.deepEqual(store.getByTurn(42), [ev1]);
  assert.deepEqual(store.getByEntity('CAP-001'), [ev1]);
  assert.deepEqual(store.getByEntity('NPC-001'), [ev1, ev2]);
  assert.deepEqual(store.getByLocation('LOC-001'), [ev1]);
  assert.deepEqual(store.getByCategory('combat'), [ev1]);
  assert.deepEqual(store.getByFaction('FAC-MARINHA'), [ev1, ev2]);
  assert.deepEqual(store.getByTag('cais'), [ev1, ev2]);
  assert.deepEqual(store.getEffectsOf(ev1.id), [ev2]);

  // Roundtrip via snapshot preserva índices e sequência
  const snap = store.toSnapshot();
  const restored = EventStore.fromSnapshot(snap, { validator });
  assert.equal(restored.size, 2);
  assert.equal(restored.getById(ev1.id)?.summary, ev1.summary);
  assert.equal(restored.getEffectsOf(ev1.id).length, 1);

  const ev3 = restored.append({
    turn: 44,
    category: 'voyage',
    locationId: 'LOC-002',
    actorIds: ['CAP-001'],
    intensity: 20,
    summary: 'Partida ao amanhecer.',
  });
  assert.equal(ev3.seq, 3);
  assert.equal(ev3.id, 'EVT-000003');
});

test('CatalogValidator: rejeita entidades, locais, facções, sistemas e causas inválidos', () => {
  const validator = new CatalogValidator(SAMPLE_CATALOG);
  const store = new EventStore({ validator });

  assert.throws(
    () =>
      store.append({
        turn: -1,
        category: 'combat',
        locationId: 'LOC-999',
        actorIds: ['NPC-INEXISTENTE'],
        factionIds: ['FAC-INEXISTENTE'],
        intensity: 150,
        summary: '   ',
        causedByEventId: 'EVT-999999',
      }),
    (err: unknown) => {
      assert.ok(err instanceof EventValidationError);
      const codes = new Set(err.issues.map((i) => i.code));
      assert.ok(codes.has('INVALID_TURN'));
      assert.ok(codes.has('INVALID_INTENSITY'));
      assert.ok(codes.has('EMPTY_SUMMARY'));
      assert.ok(codes.has('UNKNOWN_LOCATION'));
      assert.ok(codes.has('UNKNOWN_ENTITY'));
      assert.ok(codes.has('UNKNOWN_FACTION'));
      assert.ok(codes.has('UNKNOWN_CAUSE_EVENT'));
      return true;
    },
  );
  assert.equal(store.size, 0);
});

test('BrainPersistence (InMemory): write queue FIFO, checksum, corrupção e migração de schemaVersion', async () => {
  const memory = new InMemoryStorageAdapter();
  const persistence = new BrainPersistence({ adapter: memory });

  const rng = new Mulberry32(777);
  const store = new EventStore({ validator: new CatalogValidator(SAMPLE_CATALOG) });
  store.append({
    turn: 10,
    category: 'discovery',
    locationId: 'LOC-001',
    actorIds: ['CAP-001'],
    intensity: 40,
    summary: 'Mapa achado no trapiche.',
  });

  const payload1: BrainSnapshotPayload = {
    schemaVersion: BRAIN_SCHEMA_VERSION,
    savedAtTurn: 10,
    prng: rng.getState(),
    eventStore: store.toSnapshot(),
  };

  rng.next();
  const payload2: BrainSnapshotPayload = {
    schemaVersion: BRAIN_SCHEMA_VERSION,
    savedAtTurn: 11,
    prng: rng.getState(),
    eventStore: store.toSnapshot(),
  };

  // Dispara escritas concorrentes no mesmo slot; write queue garante ordem FIFO (payload2 por último)
  const [env1, env2] = await Promise.all([
    persistence.saveSnapshot('slot-main', payload1),
    persistence.saveSnapshot('slot-main', payload2),
  ]);
  assert.equal(env1.savedAtTurn, 10);
  assert.equal(env2.savedAtTurn, 11);
  assert.equal(persistence.queueDepth, 0);

  const loaded = await persistence.loadSnapshot('slot-main');
  assert.equal(loaded.ok, true);
  assert.equal(loaded.envelope?.savedAtTurn, 11);
  assert.equal(loaded.envelope?.checksum, env2.checksum);

  // Simula corrupção de 1 bit no payload salvo
  const raw = await memory.get('slot-main');
  assert.ok(raw !== null);
  memory.setRaw('slot-main', raw.replace('Mapa achado no trapiche.', 'Mapa alterado no trapiche.'));
  const corrupted = await persistence.loadSnapshot('slot-main');
  assert.equal(corrupted.ok, false);
  assert.equal(corrupted.error, 'CORRUPTED_CHECKSUM');

  // Migração de schemaVersion 1 -> 2
  await persistence.saveSnapshot('slot-v1', payload2);
  const persistenceV2 = new BrainPersistence({
    adapter: memory,
    schemaVersion: 2,
    migrations: {
      1: (p) => ({
        ...p,
        subsystemState: { ...(p.subsystemState ?? {}), migratedTag: true },
      }),
    },
  });
  const migrated = await persistenceV2.loadSnapshot('slot-v1');
  assert.equal(migrated.ok, true);
  assert.equal(migrated.migratedFrom, 1);
  assert.equal(migrated.envelope?.schemaVersion, 2);
  assert.equal(migrated.envelope?.payload.subsystemState?.['migratedTag'], true);

  // Checksum determinístico independente de ordem de chaves
  assert.equal(
    computeChecksum(canonicalStringify({ b: 2, a: 1 })),
    computeChecksum(canonicalStringify({ a: 1, b: 2 })),
  );
});

test('BrainPersistence (IndexedDBStorageAdapter): save, load, listSlots e delete', async () => {
  const fakeIdb = createFakeIndexedDB();
  const idbAdapter = new IndexedDBStorageAdapter(fakeIdb);
  const persistence = new BrainPersistence({ adapter: idbAdapter });

  const rng = new Mulberry32('idb-seed');
  const store = new EventStore();
  store.append({
    turn: 500,
    category: 'world_clock',
    locationId: 'LOC-001',
    actorIds: ['CAP-001'],
    intensity: 50,
    summary: 'Marco do turno 500.',
  });

  await persistence.saveSnapshot('autosave-500', {
    schemaVersion: BRAIN_SCHEMA_VERSION,
    savedAtTurn: 500,
    prng: rng.getState(),
    eventStore: store.toSnapshot(),
  });

  const slots = await persistence.listSlots();
  assert.deepEqual(slots, ['autosave-500']);

  const loaded = await persistence.loadSnapshot('autosave-500');
  assert.equal(loaded.ok, true);
  assert.equal(loaded.envelope?.payload.eventStore.events[0]?.turn, 500);

  await persistence.deleteSnapshot('autosave-500');
  const missing = await persistence.loadSnapshot('autosave-500');
  assert.equal(missing.ok, false);
  assert.equal(missing.error, 'NOT_FOUND');
});
