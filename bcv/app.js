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
function bcvTrialVigente() {
  if (localStorage.getItem("licencia_activa")) return true;
  let ini = parseInt(localStorage.getItem("bcv_trial_start_v1") || "0", 10);
  if (!ini) { ini = Date.now(); localStorage.setItem("bcv_trial_start_v1", String(ini)); }
  return Math.floor((Date.now() - ini) / 86400000) < 5;
}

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

async function pegarClaveBCV() {
  try { document.getElementById("licenseInput").value = await navigator.clipboard.readText(); }
  catch (e) { const inp = document.getElementById("licenseInput"); if(inp) inp.focus(); alert("Toca el cuadro azul y selecciona Pegar."); }
}
const SECRET_KEY = "COTIZABCV_SECRET_2026";
const VENDEDOR_WA = "584148484882";
let tasa = parseFloat(localStorage.getItem("bcv_tasa")) || 935.48;
let fuenteTasa = localStorage.getItem("bcv_fuente") || "BCV Caché";
let carrito = JSON.parse(localStorage.getItem("carrito_compras")) || [];

function obtenerDeviceId() {
  let id = localStorage.getItem("device_unique_id");
  if (!id) {
    id = "DEV-" + Math.random().toString(36).substring(2, 8).toUpperCase();
    localStorage.setItem("device_unique_id", id);
  }
  return id;
}

function pedirActivacionWhatsApp() {
  const texto = "Hola, quiero activar mi suscripcion de Monitor BCV Pro. Mi ID de dispositivo es: " + obtenerDeviceId();
  window.abrirWhatsAppNativo(VENDEDOR_WA, texto);
}

async function verificarLicencia() {
  const saved = localStorage.getItem("licencia_activa");
  if (!saved) return false;
  const parts = saved.split("-");
  if (parts.length < 4) return false;
  const hash = parts.pop();
  const exp = parseInt(parts.pop(), 10);
  const devId = parts.join("-");
  if (devId !== obtenerDeviceId() || Date.now() > exp) {
    localStorage.removeItem("licencia_activa");
    return false;
  }
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(SECRET_KEY), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(`${devId}:${exp}`));
  const expected = Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, "0")).join("").slice(0, 16).toUpperCase();
  return hash === expected;
}

async function activarLicencia() {
  const val = document.getElementById("licenseInput").value.replace(/[\s"'“”\u200B-\u200D\uFEFF]/g, "").toUpperCase();
  if (!(await window.verificarYQuemarClave(val, "bcv", true))) { alert("🚫 Esta clave ya fue utilizada y quedó quemada (un solo uso)."); return; }
  localStorage.setItem("licencia_activa", val);
  if (await verificarLicencia()) {
    document.getElementById("lockScreen").classList.add("hidden");
    const b = document.getElementById("btnOpenLicBCV"); if (b) { b.textContent = "✅ Activa"; b.style.background = "#10b981"; }
    await window.verificarYQuemarClave(val, "bcv", false);
    alert("✅ ¡Suscripción activada y vinculada a este dispositivo (uso único)!");
  } else {
    localStorage.removeItem("licencia_activa");
    alert("❌ Clave inválida, vencida o pertenece a otro teléfono.");
  }
}

async function actualizarTasaBCV(notificar = false) {
  const bar = document.getElementById("rateInfo");
  if (bar) bar.textContent = "⏳ Consultando tasa oficial BCV...";
  const fuentes = [
    {
      url: "https://" + "ve." + "dolarapi" + ".com/v1/dolares/oficial",
      extraer: d => parseFloat(d && (d.promedio || d.venta) ? (d.promedio || d.venta) : 0)
    },
    {
      url: "https://" + "pydolarve" + ".org/api/v2/dollar?monitor=bcv",
      extraer: d => parseFloat(d && d.price ? d.price : 0)
    },
    {
      url: "https://" + "open." + "er-api" + ".com/v6/latest/USD",
      extraer: d => parseFloat(d && d.rates && d.rates.VES ? d.rates.VES : 0)
    }
  ];

  for (const f of fuentes) {
    try {
      let data = null;
      if (window.AndroidApp && typeof window.AndroidApp.consultarUrlNativa === "function") {
        const raw = window.AndroidApp.consultarUrlNativa(f.url);
        if (raw) data = JSON.parse(raw);
      }
      if (!data) {
        const ctrl = new AbortController();
        const tid = setTimeout(() => ctrl.abort(), 6000);
        const res = await fetch(f.url, { cache: "no-store", signal: ctrl.signal });
        clearTimeout(tid);
        if (res.ok) data = await res.json();
      }
      const val = f.extraer(data);
      if (val > 0 && !isNaN(val)) {
        tasa = val;
        const ahora = Date.now();
        fuenteTasa = "BCV Oficial (" + new Date(ahora).toLocaleDateString("es-VE") + ")";
        localStorage.setItem("bcv_tasa", String(tasa));
        localStorage.setItem("bcv_fuente", fuenteTasa);
        localStorage.setItem("bcv_last_sync", String(ahora));
        render();
        if (notificar) alert("✅ Tasa BCV actualizada: Bs. " + tasa.toFixed(2));
        return;
      }
    } catch (e) {}
  }

  const lastSync = parseInt(localStorage.getItem("bcv_last_sync") || "0", 10);
  const horas = lastSync ? Math.floor((Date.now() - lastSync) / 3600000) : 999;
  if (horas >= 24 && !fuenteTasa.includes("Manual")) {
    fuenteTasa = "⚠️ Tasa +24h (Usa ✎ Manual)";
  }
  render();
  if (notificar) alert("⚠️ Sin conexión a servidores BCV. Se mantiene la última tasa guardada (puedes ajustarla con ✎ Tasa Manual).");
}
window.addEventListener("online", () => actualizarTasaBCV(false));
document.addEventListener("visibilitychange", () => { if (!document.hidden && navigator.onLine) actualizarTasaBCV(false); });
setInterval(() => { if (navigator.onLine) actualizarTasaBCV(false); }, 900000);

function tasaManual() {
  const nueva = prompt("Ingresa la tasa en Bolívares:", tasa);
  if (nueva && !isNaN(parseFloat(nueva))) {
    tasa = parseFloat(nueva);
    fuenteTasa = "Tasa Manual";
    localStorage.setItem("bcv_tasa", tasa);
    localStorage.setItem("bcv_fuente", fuenteTasa);
    render();
  }
}

function agregarProducto() {
  if (!bcvTrialVigente()) { document.getElementById("lockScreen").classList.remove("hidden"); return; }
  const nombre = document.getElementById("prodName").value.trim();
  const precio = parseFloat(document.getElementById("prodPrice").value);
  const cant = parseInt(document.getElementById("prodQty").value, 10) || 1;
  if (!nombre || isNaN(precio) || precio <= 0) return alert("Escribe el producto y su precio en USD");
  const idx = carrito.findIndex(p => p.nombre.toLowerCase() === nombre.toLowerCase() && p.precio === precio);
  if (idx >= 0) carrito[idx].cant += cant;
  else carrito.push({ nombre, precio, cant });
  document.getElementById("prodName").value = "";
  document.getElementById("prodPrice").value = "";
  document.getElementById("prodQty").value = "1";
  guardarYRender();
}

function cambiarCant(i, delta) {
  carrito[i].cant += delta;
  if (carrito[i].cant <= 0) carrito.splice(i, 1);
  guardarYRender();
}

function guardarYRender() {
  localStorage.setItem("carrito_compras", JSON.stringify(carrito));
  render();
}

function render() {
  let totalUsd = 0, totalUds = 0;
  const list = document.getElementById("cartList");
  list.innerHTML = carrito.length ? "" : "<p style='color:#94a3b8;font-size:0.9rem;'>Aún no has anexado productos.</p>";
  carrito.forEach((p, i) => {
    const sub = p.precio * p.cant;
    totalUsd += sub; totalUds += p.cant;
    list.innerHTML += `<div class="item">
      <div><strong>${p.nombre} · ${p.cant} ${p.cant === 1 ? 'ud' : 'uds'}</strong><br><small style="color:#94a3b8;">$${p.precio.toFixed(2)} c/u → $${sub.toFixed(2)} / Bs. ${(sub * tasa).toLocaleString("es-VE", {minimumFractionDigits:2, maximumFractionDigits:2})}</small></div>
      <div class="qty-controls">
        <button class="qty-btn" onclick="cambiarCant(${i}, -1)">-</button>
        <span>${p.cant}</span>
        <button class="qty-btn" onclick="cambiarCant(${i}, 1)">+</button>
      </div>
    </div>`;
  });
  document.getElementById("countBadge").textContent = `${carrito.length} renglones · ${totalUds} uds`;
  document.getElementById("totalUsd").textContent = `$${totalUsd.toFixed(2)}`;
  document.getElementById("totalVes").textContent = `Bs. ${(totalUsd * tasa).toLocaleString("es-VE", {minimumFractionDigits:2, maximumFractionDigits:2})}`;
  document.getElementById("rateInfo").textContent = `${fuenteTasa}: Bs. ${tasa.toFixed(2)}`;
}

function verEstadoCuenta() {
  if (!carrito.length) return alert("Agrega productos primero.");
  let totalUsd = 0, totalUds = 0;
  let txt = `🧾 *ESTADO DE CUENTA - Monitor BCV Pro*\n📅 ${new Date().toLocaleString("es-VE")}\n\n`;
  carrito.forEach(p => {
    const sub = p.precio * p.cant;
    totalUsd += sub; totalUds += p.cant;
    txt += `• ${p.nombre} (${p.cant} uds x $${p.precio.toFixed(2)}) = $${sub.toFixed(2)}\n`;
  });
  txt += `\n📦 Resumen: ${carrito.length} renglones · ${totalUds} uds\n💱 ${fuenteTasa}: Bs. ${tasa.toFixed(2)}\n💵 *TOTAL USD: $${totalUsd.toFixed(2)}*\n🇻🇪 *TOTAL BS: Bs. ${(totalUsd * tasa).toLocaleString("es-VE", {minimumFractionDigits:2, maximumFractionDigits:2})}*`;
  if (navigator.clipboard) navigator.clipboard.writeText(txt).catch(() => {});
  alert(txt + "\n\n✅ ¡Estado de cuenta copiado para pegar en WhatsApp!");
}

(async () => {
  document.getElementById("deviceIdDisplay").textContent = obtenerDeviceId();
  let ini = parseInt(localStorage.getItem("bcv_trial_start_v1") || "0", 10);
  if (!ini) { ini = Date.now(); localStorage.setItem("bcv_trial_start_v1", String(ini)); }
  const dias = Math.floor((Date.now() - ini) / 86400000);
  const rest = Math.max(0, 5 - dias);

  if (await verificarLicencia()) {
    document.getElementById("lockScreen").classList.add("hidden");
    const b = document.getElementById("btnOpenLicBCV"); if (b) { b.textContent = "✅ Activa"; b.style.background = "#10b981"; }
  } else if (rest > 0) {
    document.getElementById("lockScreen").classList.add("hidden");
    const rateBar = document.getElementById("rateControls");
    if (rateBar) {
      const tag = document.createElement("span");
      tag.className = "trial-pill";
      tag.textContent = `🎁 ${rest}d · 🔑 Activar`;
      tag.onclick = () => document.getElementById("lockScreen").classList.remove("hidden");
      rateBar.appendChild(tag);
    }
  }
  render();
  actualizarTasaBCV();
})();
