// Menyimpan LUT di IndexedDB agar tidak perlu impor ulang
const STORE = 'luts'

function open() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('film-sim', 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'name' })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function run(mode, action) {
  const db = await open()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode)
    const request = action(tx.objectStore(STORE))
    tx.oncomplete = () => { db.close(); resolve(request.result) }
    tx.onabort = () => { db.close(); reject(tx.error) }
  })
}

export const getLuts = () => run('readonly', (store) => store.getAll())
export const saveLut = (lut) => run('readwrite', (store) => store.put(lut))
export const deleteLut = (name) => run('readwrite', (store) => store.delete(name))
