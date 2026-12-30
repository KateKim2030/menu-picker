// The user's own recipes, kept in this device's browser database (photos are too big for localStorage).
(function (root) {
  "use strict";
  let db = null;
  const open = () => db || (db = new Promise((ok, no) => {
    const q = indexedDB.open("gyeongga-recipes", 1);
    q.onupgradeneeded = () => q.result.createObjectStore("mine", { keyPath: "id" });
    q.onsuccess = () => ok(q.result);
    q.onerror = () => { db = null; no(q.error); };
  }));
  const run = (mode, fn) => open().then((d) => new Promise((ok, no) => {
    const t = d.transaction("mine", mode), r = fn(t.objectStore("mine"));
    t.oncomplete = () => ok(r && r.result);
    t.onerror = t.onabort = () => no(t.error);
  }));
  root.STORE = {
    all: () => run("readonly", (s) => s.getAll()),
    put: (list) => run("readwrite", (s) => { list.forEach((x) => s.put(x)); }),
    del: (id) => run("readwrite", (s) => { s.delete(id); }),
  };
})(self);
