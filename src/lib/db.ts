// Channels can be tens of thousands: localStorage (5MB) is too small, so they live in IndexedDB.
import type { Channel } from "./iptv";

const DB = "maxtv";
const STORE = "channels";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => { db.close(); resolve(req.result); };
    tx.onerror = () => { db.close(); reject(tx.error); };
    tx.onabort = () => { db.close(); reject(tx.error); };
  });
}

export const saveChannels = (id: string, channels: Channel[]) => run("readwrite", (s) => s.put(channels, id));
export const loadChannels = (id: string) => run<Channel[] | undefined>("readonly", (s) => s.get(id) as IDBRequest<Channel[] | undefined>);
export const deleteChannels = (id: string) => run("readwrite", (s) => s.delete(id));

// generic cache (movies / series catalogues)
export const saveKV = (key: string, value: unknown) => run("readwrite", (st) => st.put(value, key));
export const loadKV = <T,>(key: string) => run<T | undefined>("readonly", (st) => st.get(key) as IDBRequest<T | undefined>);
