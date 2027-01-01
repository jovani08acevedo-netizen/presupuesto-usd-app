'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

function createStorage() {
  let local = null;
  let backup = null;
  const failures = { localWrite: false, backupWrite: false };
  const localStorage = {
    getItem: () => local,
    setItem: (_, value) => {
      if (failures.localWrite) throw new Error('Sin espacio');
      local = value;
    }
  };
  const indexedDB = {
    open() {
      const request = {};
      queueMicrotask(() => {
        request.result = {
          close() {},
          transaction(_, mode) {
            const tx = {
              objectStore() {
                return {
                  get() {
                    const read = {};
                    queueMicrotask(() => { read.result = backup; read.onsuccess(); });
                    return read;
                  },
                  put(value) {
                    queueMicrotask(() => {
                      if (failures.backupWrite) {
                        tx.error = new Error('Sin espacio');
                        tx.onerror();
                      } else {
                        backup = structuredClone(value);
                        tx.oncomplete();
                      }
                    });
                  }
                };
              }
            };
            assert.ok(['readonly', 'readwrite'].includes(mode));
            return tx;
          }
        };
        request.onsuccess();
      });
      return request;
    }
  };
  const source = fs.readFileSync(path.join(__dirname, '..', 'finance-storage.js'), 'utf8');
  const context = vm.createContext({ localStorage, indexedDB, navigator: {} });
  vm.runInContext(source + '\nglobalThis.storage = FinanceStorage;', context);
  return { storage: context.storage, failures };
}

test('una copia antigua no vuelve a guardar un movimiento eliminado', async () => {
  const { storage } = createStorage();
  const first = await storage.load('2027-01');
  first.movimientos.push({ id: 'm', tipo: 'gasto', monto: 10, fecha: '2027-01-01' });
  await storage.save(first);
  const outdated = structuredClone(await storage.load('2027-01'));
  const current = await storage.load('2027-01');
  current.movimientos = [];
  await storage.save(current);
  outdated.metas.push({ id: 'meta', nombre: 'Meta', objetivo: 100, actual: 0 });
  await assert.rejects(storage.save(outdated), error => error.code === 'STALE_STATE');
  assert.equal((await storage.load('2027-01')).movimientos.length, 0);
});

test('una eliminación se conserva aunque solo se pueda guardar en IndexedDB', async () => {
  const { storage, failures } = createStorage();
  const current = await storage.load('2027-01');
  current.movimientos.push({ id: 'm', tipo: 'gasto', monto: 10, fecha: '2027-01-01' });
  await storage.save(current);
  failures.localWrite = true;
  current.movimientos = [];
  const result = await storage.save(current);
  assert.equal(result.localSaved, false);
  assert.equal(result.backupSaved, true);
  assert.equal((await storage.load('2027-01')).movimientos.length, 0);
});

test('si fallan las dos copias, no se confirma la eliminación', async () => {
  const { storage, failures } = createStorage();
  const current = await storage.load('2027-01');
  current.movimientos.push({ id: 'm', tipo: 'gasto', monto: 10, fecha: '2027-01-01' });
  await storage.save(current);
  current.movimientos = [];
  failures.localWrite = true;
  failures.backupWrite = true;
  await assert.rejects(storage.save(current), /No se pudo guardar/);
  assert.equal((await storage.load('2027-01')).movimientos[0].id, 'm');
});
