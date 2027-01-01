const PetDB = {
  dbName: 'PetShopMultiserviciosDB',
  version: 1,
  db: null,

  init() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.version);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains('citas')) {
          const store = db.createObjectStore('citas', { keyPath: 'cita_id' });
          store.createIndex('fecha', 'fecha', { unique: false });
          store.createIndex('fecha_hora', ['fecha', 'hora'], { unique: false });
          store.createIndex('especie', 'especie', { unique: false });
          store.createIndex('telefono', 'telefono', { unique: false });
          store.createIndex('createdAt', 'createdAt', { unique: false });
        }
      };

      request.onsuccess = (event) => {
        this.db = event.target.result;
        resolve(this.db);
      };

      request.onerror = (event) => reject(event.target.error);
    });
  },

  async saveCita(cita) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(['citas'], 'readwrite');
      const store = tx.objectStore('citas');
      const req = store.put(cita);
      req.onsuccess = () => resolve(cita);
      req.onerror = () => reject(req.error);
    });
  },

  async deleteCita(cita_id) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(['citas'], 'readwrite');
      const store = tx.objectStore('citas');
      const req = store.delete(cita_id);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  },

  async getByDate(fecha) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(['citas'], 'readonly');
      const index = tx.objectStore('citas').index('fecha');
      const req = index.getAll(IDBKeyRange.only(fecha));
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  },

  async getByMonth(yearMonth) {
    const start = `${yearMonth}-01`;
    const end = `${yearMonth}-31`;
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(['citas'], 'readonly');
      const index = tx.objectStore('citas').index('fecha');
      const req = index.getAll(IDBKeyRange.bound(start, end));
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  },

  async queryPaginated({ especie = 'TODOS', search = '', offset = 0, limit = 30 }) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(['citas'], 'readonly');
      const store = tx.objectStore('citas');
      const req = store.openCursor(null, 'prev');
      const results = [];
      let matchedCount = 0;
      const term = search.trim().toLowerCase();

      req.onsuccess = (event) => {
        const cursor = event.target.result;
        if (!cursor) {
          resolve({ items: results, total: matchedCount });
          return;
        }
        const item = cursor.value;
        const matchEspecie = especie === 'TODOS' || item.especie === especie;
        const matchSearch =
          !term ||
          (item.cliente && item.cliente.toLowerCase().includes(term)) ||
          (item.mascota && item.mascota.toLowerCase().includes(term)) ||
          (item.telefono && item.telefono.includes(term)) ||
          (item.codigo_corto && item.codigo_corto.toLowerCase().includes(term));

        if (matchEspecie && matchSearch) {
          if (matchedCount >= offset && results.length < limit) {
            results.push(item);
          }
          matchedCount++;
        }
        cursor.continue();
      };
      req.onerror = () => reject(req.error);
    });
  },

  async countAll() {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(['citas'], 'readonly');
      const req = tx.objectStore('citas').count();
      req.onsuccess = () => resolve(req.result || 0);
      req.onerror = () => reject(req.error);
    });
  },

  async exportAll() {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(['citas'], 'readonly');
      const req = tx.objectStore('citas').getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  },

  async bulkImport(items) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(['citas'], 'readwrite');
      const store = tx.objectStore('citas');
      items.forEach((item) => {
        if (item && item.cita_id) store.put(item);
      });
      tx.oncomplete = () => resolve(items.length);
      tx.onerror = () => reject(tx.error);
    });
  },

  compressImage(file, maxWidth = 320, quality = 0.72) {
    return new Promise((resolve) => {
      if (!file) return resolve(null);
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const scale = Math.min(1, maxWidth / img.width);
          canvas.width = img.width * scale;
          canvas.height = img.height * scale;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    });
  }
};
