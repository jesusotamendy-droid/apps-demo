const SECRET_KEY = "COTIZABCV_SECRET_2026";
const VENDEDOR_WA = "584148484882";
let tasa = parseFloat(localStorage.getItem("bcv_tasa")) || 935.48;
let fuenteTasa = localStorage.getItem("bcv_fuente") || "BCV Caché";
let carrito = JSON.parse(localStorage.getItem("carrito_compras")) || [];

function obtenerDeviceId() {
  let id = localStorage.getItem("device_unique_id");
  if (!id) {
    const rand = Math.random().toString(36).substring(2, 8).toUpperCase();
    id = "DEV-" + rand;
    localStorage.setItem("device_unique_id", id);
  }
  return id;
}

function pedirActivacionWhatsApp() {
  const devId = obtenerDeviceId();
  const texto = "Hola, quiero activar mi suscripcion mensual de Verificador compras de $ a BCV. Mi ID de dispositivo es: " + devId;
  const base = "https:" + "//api." + "whatsapp" + ".com/send?phone=" + VENDEDOR_WA + "&text=";
  window.location.href = base + encodeURIComponent(texto);
}

async function verificarLicencia() {
  const saved = localStorage.getItem("licencia_activa");
  if (!saved) return false;
  const parts = saved.split("-");
  if (parts.length < 4) return false;
  const hash = parts.pop();
  const exp = parseInt(parts.pop(), 10);
  const devId = parts.join("-");
  if (devId !== obtenerDeviceId()) { alert("⚠️ Esta clave pertenece a otro dispositivo."); localStorage.removeItem("licencia_activa"); return false; }
  if (Date.now() > exp) { alert("Tu suscripción ha vencido."); localStorage.removeItem("licencia_activa"); return false; }
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(SECRET_KEY), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(`${devId}:${exp}`));
  const expected = Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, "0")).join("").slice(0, 16).toUpperCase();
  return hash === expected;
}

async function activarLicencia() {
  const val = document.getElementById("licenseInput").value.replace(/[\s"'“”\u200B-\u200D\uFEFF]/g, "").toUpperCase();
  localStorage.setItem("licencia_activa", val);
  if (await verificarLicencia()) {
    document.getElementById("lockScreen").classList.add("hidden");
    alert("✅ ¡Suscripción activada para este dispositivo!");
  } else {
    localStorage.removeItem("licencia_activa");
    alert("❌ Clave inválida, vencida o pertenece a otro teléfono.");
  }
}

async function actualizarTasaBCV() {
  try {
    const res = await fetch("https:/" + "/https://dolarapi.com");
    const data = await res.json();
    if (data && data.promedio) {
      tasa = parseFloat(data.promedio);
      fuenteTasa = "BCV Oficial (" + new Date().toLocaleDateString("es-VE") + ")";
      localStorage.setItem("bcv_tasa", tasa);
      localStorage.setItem("bcv_fuente", fuenteTasa);
      render();
    }
  } catch (e) { render(); }
}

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
    totalUsd += sub;
    totalUds += p.cant;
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
  let txt = `🧾 *ESTADO DE CUENTA - Verificador compras de $ a BCV*\n📅 ${new Date().toLocaleString("es-VE")}\n\n`;
  carrito.forEach(p => {
    const sub = p.precio * p.cant;
    totalUsd += sub; totalUds += p.cant;
    txt += `• ${p.nombre} (${p.cant} uds x $${p.precio.toFixed(2)}) = $${sub.toFixed(2)}\n`;
  });
  txt += `\n📦 Resumen: ${carrito.length} renglones · ${totalUds} uds\n💱 ${fuenteTasa}: Bs. ${tasa.toFixed(2)}\n💵 *TOTAL USD: $${totalUsd.toFixed(2)}*\n🇻🇪 *TOTAL BS: Bs. ${(totalUsd * tasa).toLocaleString("es-VE", {minimumFractionDigits:2, maximumFractionDigits:2})}*`;
  navigator.clipboard.writeText(txt);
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
  } else if (rest > 0) {
    document.getElementById("lockScreen").classList.add("hidden");
    const bar = document.createElement("div");
    bar.style.cssText = "background:#0284c7;color:#fff;padding:6px 12px;font-size:12px;display:flex;justify-content:space-between;align-items:center;";
    bar.innerHTML = `<span>🎁 Prueba gratis: <strong>${rest} día(s)</strong></span><button onclick="document.getElementById('lockScreen').classList.remove('hidden')" style="background:#fde047;color:#0f172a;border:none;border-radius:6px;padding:3px 8px;font-weight:700;cursor:pointer;">🔑 Activar</button>`;
    document.body.insertBefore(bar, document.querySelector(".sticky-bar"));
  }
  render();
  actualizarTasaBCV();
})();
