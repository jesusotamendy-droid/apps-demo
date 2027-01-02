window.verificarYQuemarClave = async function(claveRaw, appKey, soloConsultar = false) {
  const clean = (claveRaw || "").replace(/[\s"'“”\u200B-\u200D\uFEFF]/g, "").toUpperCase();
  if (!clean) return false;
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(clean));
  const huella = Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
  const storeKey = appKey + "_burned_keys_v1";
  const lista = JSON.parse(localStorage.getItem(storeKey) || "[]");
  if (lista.includes(huella)) return false;
  if (!soloConsultar) {
    lista.push(huella);
    localStorage.setItem(storeKey, JSON.stringify(lista));
  }
  return true;
};
window.abrirWhatsAppNativo = function(tel, texto) {
  const enc = encodeURIComponent(texto);
  const webUrl = "https:/" + "/wa.me/" + (tel ? tel + "?text=" : "?text=") + enc;
  const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(navigator.userAgent);
  if (isIOS) {
    window.location.assign(webUrl);
  } else if (isAndroid) {
    const appUrl = "whatsapp:/" + "/send?" + (tel ? "phone=" + tel + "&" : "") + "text=" + enc;
    window.location.href = appUrl;
    setTimeout(() => { if (!document.hidden) window.location.assign(webUrl); }, 1000);
  } else {
    window.open(webUrl, "_blank", "noopener");
  }
};

// === VERIFICADOR ECDSA P-256 SINCRONIZADO CON PANEL MULTIPLE ===

const ECDSA_PUB_JWK = {"kty":"EC","crv":"P-256","x":"YBdA5ZRCbVw64xceiCq8bqvxZ_9RF2VtS526ucuZpK0","y":"DDLfrIvDxvdos0fesW_dVzBVbnCJWd4GJb1zMAad1do"};
window.salirApp = function() {
  if (window.AndroidApp && typeof window.AndroidApp.cerrar === "function") window.AndroidApp.cerrar();
  else window.location.href = "https://jesusotamendy-droid.github.io/apps-demo/";
};
window.getEstiloDevId = function() {
  let id = localStorage.getItem("geoshield_dev_id_v1");
  if (!id) {
    const a = new Uint8Array(4); crypto.getRandomValues(a);
    id = "DEV-" + Array.from(a).map(b => b.toString(16).padStart(2, "0")).join("").toUpperCase();
    localStorage.setItem("geoshield_dev_id_v1", id);
  }
  return id;
};
window.checkClockAntiRollback = function() {
  const ahora = Date.now();
  const maxVisto = Number(localStorage.getItem("geoshield_max_clock_v1") || 0);
  if (maxVisto > 0 && ahora + 3600000 < maxVisto) return false;
  if (ahora > maxVisto) localStorage.setItem("geoshield_max_clock_v1", String(ahora));
  return true;
};
window.verificarFirmaECDSA = async function(licStr) {
  try {
    const parts = String(licStr || "").trim().split(".");
    if (parts.length !== 2) return null;
    const payload = parts[0];
    const sigB64 = parts[1];
    const campos = payload.split("|");
    if (campos.length !== 4 || campos[0] !== "GS1") return null;
    const b64 = sigB64.replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(b64 + "=".repeat((4 - b64.length % 4) % 4));
    const sigBytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) sigBytes[i] = bin.charCodeAt(i);
    const k = await crypto.subtle.importKey("jwk", ECDSA_PUB_JWK, {name:"ECDSA",namedCurve:"P-256"}, false, ["verify"]);
    const ok = await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"}, k, sigBytes, new TextEncoder().encode(payload));
    return ok ? {devId:campos[1], dias:Number(campos[2]), exp:Number(campos[3])} : null;
  } catch (e) { return null; }
};
window.estadoLicenciaGeoShield = function() {
  if (!window.checkClockAntiRollback()) return {ok:false, texto:"Reloj alterado"};
  const devId = window.getEstiloDevId();
  const lic = localStorage.getItem("geoshield_licencia_v1") || "";
  const campos = (lic.split(".")[0] || "").split("|");
  if (campos.length === 4 && campos[0] === "GS1" && campos[1] === devId && localStorage.getItem("geoshield_lic_ok_v1") === "1") {
    const rest = Math.ceil((Number(campos[3]) - Date.now()) / 86400000);
    if (rest > 0) return {ok:true, activa:true, texto:"Plan Activo (" + rest + "d)"};
  }
  const k = "geoshield_trial_start_v1";
  let ini = Number(localStorage.getItem(k) || 0);
  if (!ini) { ini = Date.now(); localStorage.setItem(k, String(ini)); }
  const dias = Math.max(0, 5 - Math.floor((Date.now() - ini) / 86400000));
  return {ok:dias > 0, activa:false, texto:dias > 0 ? "Prueba: " + dias + " dia(s)" : "Prueba vencida"};
};
window.activarLicenciaGeoShield = async function(raw) {
  const val = String(raw || "").trim();
  const data = await window.verificarFirmaECDSA(val);
  if (!data) { alert("❌ Firma ECDSA P-256 invalida."); return false; }
  if (data.devId !== window.getEstiloDevId()) { alert("❌ Clave corresponde a otro dispositivo."); return false; }
  if (Date.now() > data.exp) { alert("❌ Clave vencida."); return false; }
  localStorage.setItem("geoshield_licencia_v1", val);
  localStorage.setItem("geoshield_lic_ok_v1", "1");
  window.actualizarBadgeGeoShield();
  alert("✅ Licencia GeoShield activada por " + data.dias + " dias.");
  return true;
};
window.pedirClaveWhatsApp = function(plan) {
  const dev = window.getEstiloDevId();
  const texto = "Hola! Quiero activar mi licencia de *GeoShield Salon & Belleza* (100% Offline + Actualizaciones).\n• ID Dispositivo: *" + dev + "*\n• Plan elegido: *" + plan + "*";
  window.location.href = "https://" + "wa.me/584148484882?text=" + encodeURIComponent(texto);
};
window.sugerirMejoraWhatsApp = function() {
  const dev = window.getEstiloDevId();
  const texto = "Hola! Uso *GeoShield Salon & Belleza* (ID: *" + dev + "*) y me gustaria sugerir una mejora para mi salon:";
  window.location.href = "https://" + "wa.me/584148484882?text=" + encodeURIComponent(texto);
};
window.actualizarBadgeGeoShield = function() {


  const el = document.getElementById("trialBadge");
  if (el) el.textContent = window.estadoLicenciaGeoShield().texto;
};
window.verSaludGeoShield = async function() {
  const reg = window.EstiloDB ? await window.EstiloDB.countAll() : 0;
  alert("🩺 SALUD DEL SISTEMA - ESTILOPRO SALON & BELLEZA\n\n• Turnos y fichas en IndexedDB: " + reg + "\n• Agenda: 07:00 a 20:30 hs (28 bloques)\n• ID Dispositivo: " + window.getEstiloDevId() + "\n• Motor Offline: 100% Operativo");
};
window.addEventListener("DOMContentLoaded", window.actualizarBadgeGeoShield);


// === MOTOR GEOSHIELD GPS OFFLINE + SHA-256 ===
const GS_WA = "584148484882";
const KEY_GS_LOG = "geoshield_log_v1";
let watchId = null, map = null, marker = null;

function gsDeviceId() {
  return typeof window.getEstiloDevId === "function" ? window.getEstiloDevId() : (localStorage.getItem("geoshield_dev_id") || "DEV-000000");
}

async function gsSha256(texto) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("").toUpperCase();
}

function gsTieneAcceso() {
  if (localStorage.getItem("geoshield_lic_v1") || localStorage.getItem("geoshield_licencia")) return true;
  let ini = parseInt(localStorage.getItem("geoshield_trial_start_v1") || "0", 10);
  if (!ini) { ini = Date.now(); localStorage.setItem("geoshield_trial_start_v1", String(ini)); }
  const dias = Math.floor((Date.now() - ini) / 86400000);
  return dias < 5;
}

window.activarLicGS = async (val) => {
  const clean = (val || "").replace(/[\s"'“”\u200B-\u200D\uFEFF]/g, "");
  if (typeof window.activarLicenciaEstiloPro === "function") {
    const ok = await window.activarLicenciaEstiloPro(clean);
    if (ok) {
      if (!(await window.verificarYQuemarClave(clean, "geoshield", true))) { alert("🚫 Esta clave GS1 ya fue utilizada y quedó quemada."); return; }
      await window.verificarYQuemarClave(clean, "geoshield", false);
      document.getElementById("trialBadge").textContent = "✅ Licencia Activa";
      alert("✅ ¡GeoShield activado con firma ECDSA P-256!");
    } else {
      alert("❌ Clave GS1 inválida, vencida o de otro dispositivo.");
    }
  }
};

window.pedirLicGS = (plan) => {
  const msg = `Hola, solicito licencia *GeoShield GPS* (${plan}).\nID Dispositivo: *${gsDeviceId()}*`;
  window.abrirWhatsAppNativo(GS_WA, msg);
};

window.compartirApp = () => {
  const url = "https://github.io";
  if (navigator.share) navigator.share({ title: "GeoShield GPS Offline", url });
  else window.open("https://wa.me" + encodeURIComponent("Prueba GeoShield GPS Offline: " + url), "_blank");
};

window.verSaludGS = () => {
  const kb = (JSON.stringify(localStorage).length / 1024).toFixed(1);
  alert(`🩺 SALUD GEOSHIELD\n• ID: ${gsDeviceId()}\n• Memoria: ${kb} KB\n• GPS + ECDSA + SHA-256: Operativo`);
};

window.salirGS = () => {
  if (window.AndroidApp && typeof window.AndroidApp.cerrar === "function") { window.AndroidApp.cerrar(); return; }
  try { window.close(); } catch(e) {}
  window.location.href = "https://jesusotamendy-droid.github.io/apps-demo/";
};

function actualizarMapa(lat, lng, label) {
  const bar = document.getElementById("telemetry-bar");
  const gUrl = `geo:${lat},${lng}?q=${lat},${lng}(${encodeURIComponent(label)})`;
  if (bar) bar.innerHTML = `LAT: ${lat.toFixed(6)} | LNG: ${lng.toFixed(6)} · <a href="${gUrl}" style="color:#38bdf8;font-weight:bold;text-decoration:underline">🗺️ Abrir Mapa Externo</a>`;
  if (typeof L !== "undefined" && map) {
    map.invalidateSize();
    map.setView([lat, lng], 16);
    L.circle([lat, lng], { radius: 45, color: "#06b6d4", fillOpacity: 0.25 }).addTo(map);
    if (marker) marker.setLatLng([lat, lng]).bindPopup(label).openPopup();
    else marker = L.marker([lat, lng]).addTo(map).bindPopup(label).openPopup();
  }
}

function renderBitacora() {
  const list = document.getElementById("device-list");
  if (!list) return;
  const logs = JSON.parse(localStorage.getItem(KEY_GS_LOG) || "[]");
  list.innerHTML = logs.slice().reverse().map(x =>
    `<div class="item"><div><strong>${x.unidad}</strong> · ${x.lat.toFixed(5)}, ${x.lng.toFixed(5)}<br><small style="color:#06b6d4">SHA-256: ${x.hash.slice(0,16)}...</small></div><span>${x.hora}</span></div>`
  ).join("") || "<small style='color:#94a3b8'>Sin registros en bitácora.</small>";
}

async function registrarPosicion(pos) {
  if (!gsTieneAcceso()) {
    alert("🔒 Prueba de 5 días finalizada. Activa tu licencia GS1 en la pestaña Licencia.");
    return;
  }
  const unidad = (document.getElementById("device-key").value || "TRK-UNIDAD01").trim().toUpperCase();
  const lat = pos.coords.latitude, lng = pos.coords.longitude, ts = new Date().toISOString();
  const hash = await gsSha256(`${unidad}|${lat}|${lng}|${ts}`);
  const reg = { unidad, lat, lng, ts, hora: new Date().toLocaleTimeString(), hash };
  const logs = JSON.parse(localStorage.getItem(KEY_GS_LOG) || "[]");
  logs.push(reg);
  localStorage.setItem(KEY_GS_LOG, JSON.stringify(logs.slice(-100)));
  actualizarMapa(lat, lng, `${unidad} (${reg.hora})`);
  document.getElementById("user-status").textContent =
    `✅ Posición Sellada Offline\n• Unidad: ${unidad}\n• Coordenadas: ${lat.toFixed(6)}, ${lng.toFixed(6)}\n• Huella SHA-256: ${hash.slice(0, 24)}...`;
  renderBitacora();
}

window.addEventListener("DOMContentLoaded", () => {
  const devBox = document.getElementById("gsDevBox");
  if (devBox) devBox.textContent = gsDeviceId();
  if (typeof window.estadoLicenciaEstiloPro === "function") {
    const est = window.estadoLicenciaEstiloPro();
    const badge = document.getElementById("trialBadge");
    let iniG = parseInt(localStorage.getItem("geoshield_trial_start_v1") || "0", 10);
    if (!iniG) { iniG = Date.now(); localStorage.setItem("geoshield_trial_start_v1", String(iniG)); }
    const restG = Math.max(0, 5 - Math.floor((Date.now() - iniG) / 86400000));
    const actG = !!(localStorage.getItem("geoshield_lic_v1") || localStorage.getItem("geoshield_licencia"));
    if (badge) badge.textContent = actG ? "✅ Licencia Activa" : (restG > 0 ? `Prueba: ${restG} dia(s)` : "🔒 Prueba Vencida");
  }
  if (typeof L !== "undefined" && document.getElementById("map")) {
    map = L.map("map").setView([10.667, -63.25], 14);
    const OfflineGrid = L.GridLayer.extend({
      createTile: function(coords) {
        const t = document.createElement("canvas");
        const s = this.getTileSize();
        t.width = s.x; t.height = s.y;
        const ctx = t.getContext("2d");
        ctx.fillStyle = "#0b132b"; ctx.fillRect(0, 0, s.x, s.y);
        ctx.strokeStyle = "#1e293b"; ctx.lineWidth = 1;
        for (let i = 0; i < s.x; i += 32) {
          ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, s.y); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(s.x, i); ctx.stroke();
        }
        ctx.strokeStyle = "#06b6d4"; ctx.strokeRect(0, 0, s.x, s.y);
        ctx.fillStyle = "#64748b"; ctx.font = "10px monospace";
        ctx.fillText(`Z${coords.z} X:${coords.x} Y:${coords.y}`, 8, 16);
        return t;
      }
    });
    new OfflineGrid().addTo(map);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "OSM" }).addTo(map);
    setTimeout(() => map.invalidateSize(), 300);
  }
  const tabs = [["tab-user", "view-user"], ["tab-admin", "view-admin"], ["tab-lic", "view-lic"]];
  tabs.forEach(([tId, vId]) => {
    const btn = document.getElementById(tId);
    if (!btn) return;
    btn.addEventListener("click", () => {
      tabs.forEach(([ot, ov]) => {
        document.getElementById(ot)?.classList.remove("active");
        document.getElementById(ov)?.classList.add("hidden");
      });
      btn.classList.add("active");
      document.getElementById(vId)?.classList.remove("hidden");
      if (vId === "view-admin") renderBitacora();
    });
  });
  document.getElementById("btn-send-once")?.addEventListener("click", () => {
    if (!navigator.geolocation) return alert("GPS no soportado.");
    navigator.geolocation.getCurrentPosition(registrarPosicion, err => alert("Error GPS: " + err.message), { enableHighAccuracy: true });
  });
  document.getElementById("btn-live-toggle")?.addEventListener("click", (e) => {
    if (watchId !== null) {
      navigator.geolocation.clearWatch(watchId); watchId = null;
      e.target.textContent = "▶️ Iniciar Rastreo Vivo";
    } else {
      watchId = navigator.geolocation.watchPosition(registrarPosicion, err => alert("Error GPS: " + err.message), { enableHighAccuracy: true });
      e.target.textContent = "⏹ Detener Rastreo Vivo";
    }
  });
  document.getElementById("btn-wa-pos")?.addEventListener("click", () => {
    const logs = JSON.parse(localStorage.getItem(KEY_GS_LOG) || "[]");
    const last = logs[logs.length - 1];
    if (!last) return alert("Primero captura una ubicación.");
    const payload = JSON.stringify({ unidad: last.unidad, lat: last.lat, lng: last.lng, hash: last.hash.slice(0, 16) });
    window.location.href = "https:/" + "/wa.me/?text=" + encodeURIComponent("🛰️ Reporte GeoShield:\n" + payload);
  });
  document.getElementById("btn-gen-key")?.addEventListener("click", () => {
    const lbl = (document.getElementById("device-label").value || "UNIDAD").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    const clave = "TRK-" + lbl.slice(0, 8) + "-" + Math.random().toString(36).substring(2, 6).toUpperCase();
    document.getElementById("device-key").value = clave;
    alert("✅ Clave creada y asignada: " + clave);
  });
  document.getElementById("btn-import-json")?.addEventListener("click", () => {
    const raw = (document.getElementById("json-in").value || "").trim();
    if (!raw) return alert("⚠️ Pega primero el reporte recibido por WhatsApp.");
    try {
      const m = raw.match(/\{[\s\S]*\}/);
      if (m) {
        const d = JSON.parse(m[0]);
        if (!isNaN(Number(d.lat)) && !isNaN(Number(d.lng))) {
          actualizarMapa(Number(d.lat), Number(d.lng), d.unidad || "Unidad Remota");
          alert("✅ Unidad " + (d.unidad || "") + " ubicada en el mapa.");
          return;
        }
      }
      const c = raw.match(/(-?\d{1,3}\.\d+)\s*[,\s]+\s*(-?\d{1,3}\.\d+)/);
      if (c) { actualizarMapa(Number(c[1]), Number(c[2]), "Coordenada GPS"); alert("✅ Ubicado en mapa."); return; }
      alert("❌ Pega un reporte válido. Ej: {\"unidad\":\"TRK-01\",\"lat\":10.66,\"lng\":-63.25}");
    } catch (e) { alert("❌ Error leyendo reporte: " + e.message); }
  });
  document.getElementById("btn-export-gs")?.addEventListener("click", async () => {
    const logs = JSON.parse(localStorage.getItem(KEY_GS_LOG) || "[]");
    const fecha = new Date().toISOString();
    const base = { app: "GeoShield GPS", dispositivo: gsDeviceId(), fechaExportacion: fecha, totalPuntos: logs.length, bitacora: logs };
    const sello = await gsSha256(JSON.stringify(base));
    const contenido = JSON.stringify({ ...base, integridadSHA256: sello }, null, 2);
    const nombre = `Respaldo_GeoShield_${fecha.slice(0,10)}.json`;
    if (window.AndroidApp && typeof window.AndroidApp.guardarRespaldo === "function") {
      window.AndroidApp.guardarRespaldo(nombre, contenido);
    } else {
      const blob = new Blob([contenido], { type: "application/json" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nombre; a.click();
    }
    alert(`💾 Respaldo guardado: ${nombre}\n• Puntos GPS: ${logs.length}\n• Sello SHA-256: ${sello.slice(0, 20)}...`);
  });
  document.getElementById("btn-clear-gs")?.addEventListener("click", () => {
    if (confirm("¿Borrar historial local?")) { localStorage.removeItem(KEY_GS_LOG); renderBitacora(); }
  });
});
