const DATABASE_NAME = "kammweb-muster";
const DATABASE_VERSION = 1;
let databasePromise;

export async function getDatabase() {
  if (!databasePromise) {
    databasePromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains("patterns")) database.createObjectStore("patterns", { keyPath: "id" });
        if (!database.objectStoreNames.contains("progress")) database.createObjectStore("progress", { keyPath: "patternId" });
        if (!database.objectStoreNames.contains("settings")) database.createObjectStore("settings", { keyPath: "key" });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  return databasePromise;
}

export async function listPatterns() {
  return requestStore("patterns", "getAll");
}

export async function savePattern(pattern) {
  return transaction("patterns", "readwrite", (store) => store.put({ ...pattern, updatedAt: new Date().toISOString() }));
}

export async function removePattern(id) {
  return transaction("patterns", "readwrite", (store) => store.delete(id));
}

export async function getProgress(patternId) {
  const record = await requestStore("progress", "get", patternId);
  return record?.completedPicks ?? 0;
}

export async function setProgress(patternId, completedPicks) {
  const value = Math.max(0, Math.trunc(Number(completedPicks) || 0));
  return transaction("progress", "readwrite", (store) => store.put({ patternId, completedPicks: value, updatedAt: new Date().toISOString() }));
}

export async function getSetting(key, fallback = null) {
  const record = await requestStore("settings", "get", key);
  return record?.value ?? fallback;
}

export async function setSetting(key, value) {
  return transaction("settings", "readwrite", (store) => store.put({ key, value }));
}

export async function exportWorkspace() {
  const [patterns, progress] = await Promise.all([requestStore("patterns", "getAll"), requestStore("progress", "getAll")]);
  return { schemaVersion: 1, exportedAt: new Date().toISOString(), patterns, progress };
}

async function requestStore(storeName, method, key) {
  const database = await getDatabase();
  return new Promise((resolve, reject) => {
    const request = database.transaction(storeName, "readonly").objectStore(storeName)[method](key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function transaction(storeName, mode, operation) {
  const database = await getDatabase();
  return new Promise((resolve, reject) => {
    const active = database.transaction(storeName, mode);
    const request = operation(active.objectStore(storeName));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    active.onerror = () => reject(active.error);
  });
}
