(function() {
  const KEYS = [
    "estilopro_trial_start_v1",
    "petshop_trial_start_v1",
    "folioclaro_trial_start_v1",
    "geoshield_trial_start_v1",
    "bcv_trial_start_v1",
    "bcv_trial_start"
  ];
  const DB_NAME = "OfflineAppsShieldDB";
  const STORE = "trials";
  const CACHE_NAME = "offline-apps-shield-v1";

  function fpDispositivo() {
    const raw = [
      navigator.userAgent || "",
      screen.width + "x" + screen.height,
      Intl.DateTimeFormat().resolvedOptions().timeZone || "",
      navigator.hardwareConcurrency || "",
      navigator.language || ""
    ].join("|");
    let h = 2166136261;
    for (let i = 0; i < raw.length; i++) {
      h ^= raw.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return "DEV-" + (h >>> 0).toString(16).toUpperCase().padStart(8, "0");
  }

  window.getDeviceShieldId = function() {
    if (window.AndroidApp && typeof window.AndroidApp.obtenerIdHardware === "function") {
      try {
        const hw = window.AndroidApp.obtenerIdHardware();
        if (hw) return "AND-" + hw.toUpperCase();
      } catch (e) {}
    }
    return fpDispositivo();
  };

  function leerNativo(k) {
    if (window.AndroidApp && typeof window.AndroidApp.leerSelloPrueba === "function") {
      try {
        const v = parseInt(window.AndroidApp.leerSelloPrueba(k) || "0", 10);
        if (v > 0) return v;
      } catch (e) {}
    }
    return 0;
  }

  function guardarNativo(k, ts) {
    if (window.AndroidApp && typeof window.AndroidApp.guardarSelloPrueba === "function") {
      try { window.AndroidApp.guardarSelloPrueba(k, String(ts)); } catch (e) {}
    }
  }

  function abrirIDB() {
    return new Promise((resolve) => {
      if (!window.indexedDB) return resolve(null);
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    });
  }

  async function sincronizarClave(k) {
    const ahora = Date.now();
    let ls = parseInt(localStorage.getItem(k) || "0", 10);
    let nat = leerNativo(k);
    let idbVal = 0;
    let cacheVal = 0;

    const db = await abrirIDB();
    if (db) {
      idbVal = await new Promise((res) => {
        try {
          const tx = db.transaction(STORE, "readonly");
          const r = tx.objectStore(STORE).get(k);
          r.onsuccess = () => res(parseInt(r.result || "0", 10));
          r.onerror = () => res(0);
        } catch (e) { res(0); }
      });
    }

    if ("caches" in window) {
      try {
        const c = await caches.open(CACHE_NAME);
        const resp = await c.match("/__shield__/" + k);
        if (resp) cacheVal = parseInt(await resp.text() || "0", 10);
      } catch (e) {}
    }

    const candidatos = [ls, nat, idbVal, cacheVal].filter(v => v > 1700000000000 && v <= ahora + 60000);
    const origenReal = candidatos.length ? Math.min.apply(null, candidatos) : ahora;

    if (ls !== origenReal) localStorage.setItem(k, String(origenReal));
    if (nat !== origenReal) guardarNativo(k, origenReal);

    if (db && idbVal !== origenReal) {
      try {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).put(origenReal, k);
      } catch (e) {}
    }

    if ("caches" in window && cacheVal !== origenReal) {
      try {
        const c = await caches.open(CACHE_NAME);
        await c.put("/__shield__/" + k, new Response(String(origenReal)));
      } catch (e) {}
    }
  }

  KEYS.forEach(k => {
    const nat = leerNativo(k);
    const ls = parseInt(localStorage.getItem(k) || "0", 10);
    if (nat > 0 && (!ls || nat < ls)) localStorage.setItem(k, String(nat));
    sincronizarClave(k);
  });

  window.registrarClavePruebaBlindada = function(clavePersonalizada) {
    if (clavePersonalizada && !KEYS.includes(clavePersonalizada)) KEYS.push(clavePersonalizada);
    sincronizarClave(clavePersonalizada);
  };
})();
