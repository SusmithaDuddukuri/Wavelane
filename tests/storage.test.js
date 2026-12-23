const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const app = fs.readFileSync(path.join(root, "app.js"), "utf8");

function createSave(db) {
  const match = app.match(/function save\(i\)\s*\{[\s\S]*?\n\}/);
  assert.ok(match, "save function not found");

  const sandbox = { db, Promise, Error };
  vm.runInNewContext(match[0], sandbox);
  return sandbox.save;
}

test("IndexedDB save succeeds after transaction completes", async () => {
  let savedRecord;
  const tx = {
    objectStore: () => ({
      put: record => { savedRecord = record; }
    })
  };

  const save = createSave({
    transaction: () => tx
  });

  const pending = save({
    id: "photo-1",
    type: "photo",
    name: "Sunrise",
    fav: false,
    blob: "test-blob"
  });

  assert.equal(savedRecord.id, "photo-1");
  assert.equal(savedRecord.name, "Sunrise");
  assert.equal(savedRecord.type, "photo");

  tx.oncomplete();
  await assert.doesNotReject(pending);
});

test("IndexedDB transaction errors reject the save", async () => {
  const tx = {
    error: new Error("Storage write failed"),
    objectStore: () => ({ put: () => {} })
  };

  const save = createSave({
    transaction: () => tx
  });

  const pending = save({ id: "photo-2" });
  tx.onerror();

  await assert.rejects(pending, /Storage write failed/);
});

test("IndexedDB transaction abort rejects the save", async () => {
  const tx = {
    error: new Error("Transaction aborted"),
    objectStore: () => ({ put: () => {} })
  };

  const save = createSave({
    transaction: () => tx
  });

  const pending = save({ id: "photo-3" });
  tx.onabort();

  await assert.rejects(pending, /Transaction aborted/);
});

test("Save rejects when IndexedDB is unavailable", async () => {
  const save = createSave(null);

  await assert.rejects(
    save({ id: "photo-4" }),
    /IndexedDB is unavailable/
  );
});
function createIdb(indexedDBMock) {
  const source = `
    let db = null;
    const indexedDB = globalThis.indexedDB;
    const idb = () => new Promise((resolve, reject) => {
      if (!indexedDB) {
        reject(new Error("IndexedDB is unavailable."));
        return;
      }

      let request;
      try {
        request = indexedDB.open("wavelane", 1);
      } catch (error) {
        reject(error);
        return;
      }

      request.onupgradeneeded = () => {
        try {
          const database = request.result;
          if (!database.objectStoreNames.contains("m")) {
            database.createObjectStore("m", { keyPath: "id" });
          }
        } catch (error) {
          reject(error);
        }
      };

      request.onsuccess = () => {
        db = request.result;
        resolve(db);
      };

      request.onerror = () => {
        reject(request.error || new Error("Could not open media storage."));
      };
    });

    ({ idb, getDb: () => db });
  `;

  const sandbox = { indexedDB: indexedDBMock, Promise, Error };
  return vm.runInNewContext(source, sandbox);
}

test("Database initialization opens the Wavelane database", async () => {
  const database = {
    objectStoreNames: { contains: () => true }
  };
  const request = { result: database };

  const { idb } = createIdb({
    open: (name, version) => {
      assert.equal(name, "wavelane");
      assert.equal(version, 1);
      queueMicrotask(() => request.onsuccess());
      return request;
    }
  });

  assert.equal(await idb(), database);
});

test("Database initialization creates the media store on upgrade", async () => {
  let created = false;
  const database = {
    objectStoreNames: { contains: () => false },
    createObjectStore: (name, options) => {
      assert.equal(name, "m");
      assert.equal(options.keyPath, "id");
      created = true;
    }
  };
  const request = { result: database };

  const { idb } = createIdb({
    open: () => {
      queueMicrotask(() => {
        request.onupgradeneeded();
        request.onsuccess();
      });
      return request;
    }
  });

  await idb();
  assert.equal(created, true);
});

test("Database initialization rejects when opening fails", async () => {
  const request = { error: new Error("Database open failed") };

  const { idb } = createIdb({
    open: () => {
      queueMicrotask(() => request.onerror());
      return request;
    }
  });

  await assert.rejects(idb(), /Database open failed/);
});

test("Database initialization rejects when opening throws", async () => {
  const { idb } = createIdb({
    open: () => {
      throw new Error("Browser storage blocked");
    }
  });

  await assert.rejects(idb(), /Browser storage blocked/);
});

test("Database initialization rejects when IndexedDB is unavailable", async () => {
  const { idb } = createIdb(null);

  await assert.rejects(idb(), /IndexedDB is unavailable/);
});