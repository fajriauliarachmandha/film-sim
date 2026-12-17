// Menyimpan LUT dan resep di IndexedDB
function open() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('film-sim', 2)
    request.onupgradeneeded = () => {
      const db = request.result
      for (const name of ['luts', 'recipes']) {
        if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: 'name' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function run(store, mode, action) {
  const db = await open()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode)
    const request = action(tx.objectStore(store))
    tx.oncomplete = () => { db.close(); resolve(request.result) }
    tx.onabort = () => { db.close(); reject(tx.error) }
  })
}

export const getLuts = () => run('luts', 'readonly', (s) => s.getAll())
export const saveLut = (lut) => run('luts', 'readwrite', (s) => s.put(lut))
export const deleteLut = (name) => run('luts', 'readwrite', (s) => s.delete(name))

export const getRecipes = () => run('recipes', 'readonly', (s) => s.getAll())
export const saveRecipe = (recipe) => run('recipes', 'readwrite', (s) => s.put(recipe))
export const deleteRecipe = (name) => run('recipes', 'readwrite', (s) => s.delete(name))
