window.EstiloDB = {
  db: null,
  init() {
    return new Promise((resolve, reject) => {
      if (this.db) return resolve(this.db);
      const req = indexedDB.open('estilopro_salon_db', 1);
      req.onupgradeneeded = (e) => {
        const d = e.target.result;
        if (!d.objectStoreNames.contains('citas')) {
          const st = d.createObjectStore('citas', { keyPath: 'cita_id' });
          st.createIndex('fecha', 'fecha', { unique: false });
        }
      };
      req.onsuccess = (e) => { this.db = e.target.result; resolve(this.db); };
      req.onerror = (e) => reject(e.target.error);
    });
  },
  async saveCita(cita) {
    await this.init();
    return new Promise((res, rej) => {
      const tx = this.db.transaction('citas', 'readwrite');
      tx.objectStore('citas').put(cita);
      tx.oncomplete = () => res(cita);
      tx.onerror = (e) => rej(e.target.error);
    });
  },
  async deleteCita(id) {
    await this.init();
    return new Promise((res, rej) => {
      const tx = this.db.transaction('citas', 'readwrite');
      tx.objectStore('citas').delete(id);
      tx.oncomplete = () => res(true);
      tx.onerror = (e) => rej(e.target.error);
    });
  },
  async exportAll() {
    await this.init();
    return new Promise((res, rej) => {
      const tx = this.db.transaction('citas', 'readonly');
      const req = tx.objectStore('citas').getAll();
      req.onsuccess = () => {
        const arr = req.result || [];
        arr.sort((a, b) => (b.fecha + b.hora).localeCompare(a.fecha + a.hora));
        res(arr);
      };
      req.onerror = (e) => rej(e.target.error);
    });
  },
  async getByDate(fecha) {
    const all = await this.exportAll();
    return all.filter(c => c.fecha === fecha).sort((a, b) => a.hora.localeCompare(b.hora));
  },
  async countAll() {
    return (await this.exportAll()).length;
  },
  async sha256Short(txt) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt));
    return Array.from(new Uint8Array(buf)).slice(0, 6).map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  },
  compressImage(file) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const max = 480;
          const scale = Math.min(1, max / Math.max(img.width, img.height));
          canvas.width = img.width * scale;
          canvas.height = img.height * scale;
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.72));
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }
};
