'use strict';

const FinanceStorage = (() => {
  const key = 'presupuesto_usd_v1';
  const store = 'state';
  let queue = Promise.resolve();
  const defaultCategories = [
    { id: 'vivienda', nombre: 'Vivienda', emoji: '🏠', color: '#007aff', tipo: 'gasto', limite: 1200 },
    { id: 'comida', nombre: 'Supermercado', emoji: '🛒', color: '#34c759', tipo: 'gasto', limite: 500 },
    { id: 'restaurantes', nombre: 'Restaurantes', emoji: '🍽️', color: '#ff9f0a', tipo: 'gasto', limite: 200 },
    { id: 'transporte', nombre: 'Transporte', emoji: '🚗', color: '#5856d6', tipo: 'gasto', limite: 250 },
    { id: 'servicios', nombre: 'Servicios', emoji: '💡', color: '#ffcc00', tipo: 'gasto', limite: 180 },
    { id: 'salud', nombre: 'Salud', emoji: '🩺', color: '#ff3b30', tipo: 'gasto', limite: 150 },
    { id: 'ocio', nombre: 'Ocio', emoji: '🎬', color: '#af52de', tipo: 'gasto', limite: 120 },
    { id: 'compras', nombre: 'Compras', emoji: '🛍️', color: '#ff2d55', tipo: 'gasto', limite: 150 },
    { id: 'sueldo', nombre: 'Sueldo', emoji: '💼', color: '#34c759', tipo: 'ingreso', limite: 0 },
    { id: 'freelance', nombre: 'Extra', emoji: '⚡', color: '#007aff', tipo: 'ingreso', limite: 0 }
  ];

  function defaults(month) {
    return {
      mes: month, categorias: defaultCategories.map(category => ({ ...category })),
      movimientos: [], metas: [], fijos: [],
      paymentPlan: { balance: null, payday: '', income: null, reserve: 0 },
      calendarPayments: []
    };
  }

  function openDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('presupuesto_usd_db', 1);
      req.onupgradeneeded = () => req.result.createObjectStore(store);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function load(month) {
    let loaded = null;
    let localError = false;
    let backupError = false;
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        loaded = JSON.parse(raw);
        if (!loaded || !Array.isArray(loaded.categorias)) throw new Error('Datos locales inválidos');
      }
    } catch (_) { localError = true; loaded = null; }
    try {
      const db = await openDB();
      const req = db.transaction(store, 'readonly').objectStore(store).get('main');
      const backup = await new Promise((resolve, reject) => {
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      db.close();
      if (backup && !Array.isArray(backup.categorias)) throw new Error('Datos de respaldo inválidos');
      const bothLegacy = loaded && backup && !loaded.revision && !backup.revision;
      if (backup && (!loaded || (backup.revision || 0) > (loaded.revision || 0) ||
        (bothLegacy && (backup.movimientos?.length || 0) >= (loaded.movimientos?.length || 0)))) loaded = backup;
    } catch (_) { backupError = true; }
    if (!loaded && (localError || backupError)) {
      throw new Error('No se pudieron leer todos los datos guardados. No se modificarán.');
    }
    return loaded && Array.isArray(loaded.categorias)
      ? { ...defaults(month), ...loaded, mes: loaded.mes || month }
      : defaults(month);
  }

  async function save(state) {
    const write = queue.catch(() => {}).then(async () => {
      const commit = async () => {
        const latest = await load(state.mes);
        const currentRevision = Number.isSafeInteger(state.revision) ? state.revision : 0;
        const latestRevision = Number.isSafeInteger(latest.revision) ? latest.revision : 0;
        if (currentRevision !== latestRevision) {
          const error = new Error('Los datos cambiaron en otra pestaña.');
          error.code = 'STALE_STATE';
          throw error;
        }
        state.revision = currentRevision + 1;
        const raw = JSON.stringify(state);
        let localSaved = false;
        try { localStorage.setItem(key, raw); localSaved = true; } catch (_) {}
        let backupSaved = false;
        try {
          const db = await openDB();
          try {
            const tx = db.transaction(store, 'readwrite');
            tx.objectStore(store).put(JSON.parse(raw), 'main');
            await new Promise((resolve, reject) => {
              tx.oncomplete = resolve;
              tx.onerror = () => reject(tx.error || new Error('No se pudo guardar en IndexedDB'));
              tx.onabort = () => reject(tx.error || new Error('El guardado fue cancelado'));
            });
            backupSaved = true;
          } finally { db.close(); }
        } catch (_) {}
        if (!localSaved && !backupSaved) {
          state.revision = currentRevision;
          throw new Error('No se pudo guardar la información en este dispositivo.');
        }
        return { localSaved, backupSaved };
      };
      if (navigator.locks) return navigator.locks.request('valeisac-finanzas', commit);
      return commit();
    });
    queue = write;
    return write;
  }

  return { defaults, load, save, key };
})();
