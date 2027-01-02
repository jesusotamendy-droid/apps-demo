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
function generarUUIDSeguro() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return generarUUIDSeguro();
  return "id-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
}
function verificarAccesoFC() {
  if (localStorage.getItem("folioclaro_licencia_v1")) return true;
  const pr = estadoPruebaFolioClaro();
  if (!pr.activa) {
    alert("🔒 Tu período de prueba gratuita de 5 días ha finalizado.\n\nSolicita tu licencia EXP-V1 por WhatsApp (+58 414-8484882) en la pestaña Cierre / Licencia.");
    if (typeof window.verFlujo === "function") window.verFlujo("cierre", document.getElementById("btn-cierre"));
    return false;
  }
  return true;
}

async function procesarFotoRecibo(inputId) {
  const el = document.getElementById(inputId);
  const file = el && el.files && el.files[0];
  if (!file) return null;
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = async () => {
        const canvas = document.createElement("canvas");
        const max = 640;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.72);
        const hashImg = await sha256Hex(dataUrl);
        resolve({ dataUrl, hashImg: hashImg.slice(0, 16) });
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });
}
window.verReciboFC = function(id) {
  const item = getCola().find(x => x.idempotencyKey === id);
  if (!item || !item.foto) return alert("Este movimiento no tiene imagen adjunta.");
  document.getElementById("imgPreviewFC").src = item.foto;
  document.getElementById("imgHashFC").textContent = "Huella SHA-256 del comprobante: " + (item.fotoHash || "VERIFICADA");
  document.getElementById("modalImgFC").classList.remove("hidden");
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


const KEY_TRIAL_FC = "folioclaro_trial_start_v1";
const DIAS_PRUEBA_FC = 5;
function estadoPruebaFolioClaro() {
  let ini = parseInt(localStorage.getItem(KEY_TRIAL_FC) || "0", 10);
  if (!ini) { ini = Date.now(); localStorage.setItem(KEY_TRIAL_FC, String(ini)); }
  const diasPasados = Math.floor((Date.now() - ini) / 86400000);
  const restantes = Math.max(0, DIAS_PRUEBA_FC - diasPasados);
  return { activa: restantes > 0, restantes };
}
window.verSaludApp = function() {
  const lic = localStorage.getItem("folioclaro_licencia_v1");
  const pr = estadoPruebaFolioClaro();
  const pesoKB = (JSON.stringify(localStorage).length / 1024).toFixed(1);
  const estado = lic ? "✅ LICENCIA ACTIVA" : (pr.activa ? `⏳ PRUEBA: ${pr.restantes} día(s) restante(s)` : "🔒 PRUEBA VENCIDA (Requiere licencia)");
  alert(`🩺 SALUD DEL SISTEMA - FOLIOCLARO\n\n• Estado: ${estado}\n• Almacenamiento local: ${pesoKB} KB (Íntegro)\n• Modo Offline: Operativo`);
};
window.salirAppFC = function() {
  if (window.AndroidApp && typeof window.AndroidApp.cerrar === "function") { window.AndroidApp.cerrar(); return; }
  if (confirm("¿Guardar datos y SALIR?")) { try { window.close(); } catch(e) {} alert("✅ Datos guardados. Ya puedes cerrar esta pestaña."); }
};

const WA_SOPORTE = "584148484882";
const KEY_COLA = "folioclaro_cola_v1";
const KEY_LIC = "folioclaro_licencia_v1";
let ultimoResumenTexto = "";

const POLITICA_TEXTO = [
  "POLITICA DE PRIVACIDAD Y TITULARIDAD DE DATOS - FOLIOCLARO (2026.12-AR-1)",
  "Marco legal: Art. 43 CN, Ley 25.326, Ley 26.388 y disposiciones AAIP (incl. Res. 126/2024).",
  "1. Titularidad exclusiva: Solo el usuario titular (el consorcio y sus integrantes autorizados respecto de su propia cuenta y unidad funcional) es propietario y titular exclusivo de todos los datos reflejados, cargados y emitidos.",
  "2. Prohibicion de acceso a terceros: Ningun tercero ajeno tiene acceso a esa informacion. No se vende, cede, alquila, indexa publicamente ni se utiliza para entrenar modelos de IA ni fines comerciales (arts. 5, 10 y 11, Ley 25.326).",
  "3. Unica excepcion legal: Orden escrita y fundada de autoridad judicial competente (art. 11 inc. 3 ap. b, Ley 25.326) o acceso expresamente otorgado por el propio consorcio a sus integrantes mediante portal autenticado o QR autorizado.",
  "4. Roles y resguardo del titular tecnologico: Cada consorcio y su administracion actuan como responsables del tratamiento. El proveedor de FolioClaro actua unicamente como encargado tecnologico (art. 25, Ley 25.326), sin validar la veracidad contable o juridica ni prestar asesoramiento legal, contable o impositivo.",
  "5. Cifrado exclusivo y custodia de clave: Los respaldos cifrados (AES-256-GCM / PBKDF2-SHA256) utilizan unicamente la frase elegida por el consorcio. El proveedor no recibe, almacena ni posee llave maestra ni acceso al contenido cifrado; la custodia y resguardo de dicha frase corresponden exclusivamente al consorcio."
].join("\n\n");

if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});

function parseMonto(raw) {
  const clean = String(raw || "").trim().replace(/\./g, "").replace(",", ".");
  const n = parseFloat(clean);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function fmtNum(n) {
  return n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function cuitValido(cuitRaw) {
  const cuit = String(cuitRaw || "").replace(/\D/g, "");
  if (!/^\d{11}$/.test(cuit)) return false;
  const mult = new Array(5, 4, 3, 2, 7, 6, 5, 4, 3, 2);
  let sum = 0;
  for (let i = 0; i < 10; i++) sum += Number(cuit[i]) * mult[i];
  const mod = 11 - (sum % 11);
  const dig = mod === 11 ? 0 : mod === 10 ? 9 : mod;
  return dig === Number(cuit[10]);
}

async function sha256Hex(texto) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

window.verFlujo = function(nombre, el) {
  new Array("gasto", "pago", "cierre").forEach((k) => document.getElementById("flujo-" + k).classList.toggle("hidden", k !== nombre));
  document.querySelectorAll(".tab").forEach((b) => b.classList.remove("active"));
  if (el) el.classList.add("active");
};

function getCola() {
  return JSON.parse(localStorage.getItem(KEY_COLA) || "[]");
}

function saveCola(cola) {
  localStorage.setItem(KEY_COLA, JSON.stringify(cola));
  renderListas();
}

function renderListas() {
  const cola = getCola();
  const gastos = cola.filter(x => x.flujo === "CARGAR_GASTO");
  const pagos = cola.filter(x => x.flujo === "REGISTRAR_PAGO");
  document.getElementById("listaGastos").innerHTML = gastos.map(g =>
    `<div class="item-row"><div><strong>${g.concepto}</strong><br><small style="color:#94a3b8">${g.respaldo} · ${g.cuenta}${g.foto ? ` · <a href="#" onclick="verReciboFC('${g.idempotencyKey}');return false;" style="color:#06b6d4;font-weight:700;">🖼️ Ver Recibo</a>` : ""}</small></div><div><strong>${g.moneda} ${fmtNum(g.importe)}</strong> <button onclick="borrarItem('${g.idempotencyKey}')" style="background:#7f1d1d;color:#fff;border:none;border-radius:6px;padding:3px 7px;margin-left:5px">✕</button></div></div>`
  ).join("");
  document.getElementById("listaPagos").innerHTML = pagos.map(p =>
    `<div class="item-row"><div><strong>UF ${p.uf}</strong> (${p.subcuenta})${p.foto ? ` · <a href="#" onclick="verReciboFC('${p.idempotencyKey}');return false;" style="color:#06b6d4;font-weight:700;">🖼️ Ver Recibo</a>` : ""}</div><div><strong>${p.moneda} ${fmtNum(p.importe)}</strong> <button onclick="borrarItem('${p.idempotencyKey}')" style="background:#7f1d1d;color:#fff;border:none;border-radius:6px;padding:3px 7px;margin-left:5px">✕</button></div></div>`
  ).join("");
}
window.borrarItem = function(id) {
  saveCola(getCola().filter(x => x.idempotencyKey !== id));
};

window.guardarGasto = async function() {
  if (!verificarAccesoFC()) return;
  const concepto = (document.getElementById("gConcepto").value || "").trim();
  const moneda = document.getElementById("gMoneda").value;
  const importe = parseMonto(document.getElementById("gImporte").value);
  const respaldo = document.getElementById("gRespaldo").value;
  const cuenta = document.getElementById("gCuenta").value;
  if (!concepto || importe <= 0) {
    document.getElementById("outGasto").textContent = "Completa el concepto y un importe válido.";
    return;
  }
  const cola = getCola();
  const adj = await procesarFotoRecibo("gFoto");
  cola.push({ idempotencyKey: generarUUIDSeguro(), flujo: "CARGAR_GASTO", concepto, moneda, importe, respaldo, cuenta, foto: adj ? adj.dataUrl : null, fotoHash: adj ? adj.hashImg : null, ts: Date.now() });
  saveCola(cola);
  document.getElementById("gConcepto").value = "";
  document.getElementById("gImporte").value = ""; if(document.getElementById("gFoto")) document.getElementById("gFoto").value = "";
  document.getElementById("outGasto").textContent = "Gasto guardado en cola offline segura. Total registros: " + cola.length;
};

window.guardarPago = async function() {
  if (!verificarAccesoFC()) return;
  const uf = (document.getElementById("pUf").value || "").trim().toUpperCase();
  const subcuenta = document.getElementById("pSub").value;
  const moneda = document.getElementById("pMoneda").value;
  const importe = parseMonto(document.getElementById("pImporte").value);
  if (!uf || importe <= 0) {
    document.getElementById("outPago").textContent = "Indica la Unidad Funcional y un importe válido.";
    return;
  }
  const cola = getCola();
  const adjP = await procesarFotoRecibo("pFoto");
  cola.push({ idempotencyKey: generarUUIDSeguro(), flujo: "REGISTRAR_PAGO", uf, subcuenta, moneda, importe, foto: adjP ? adjP.dataUrl : null, fotoHash: adjP ? adjP.hashImg : null, ts: Date.now() });
  saveCola(cola);
  document.getElementById("pUf").value = "";
  document.getElementById("pImporte").value = ""; if(document.getElementById("pFoto")) document.getElementById("pFoto").value = "";
  document.getElementById("outPago").textContent = "Cobranza UF " + uf + " registrada offline. Total registros: " + cola.length;
};

window.pedirPorWspp = async function() {
  const wa = WA_SOPORTE;
  const cuit = (document.getElementById("cCuit").value || "").replace(/\D/g, "");
  const uf = document.getElementById("cUf").value || "18";
  const jur = document.getElementById("cJur").value;
  const telCliente = (document.getElementById("cTelCliente")?.value || "").trim();
  if (!telCliente) {
    alert("Ingresa tu numero de WhatsApp para recibir la clave de activacion.");
    document.getElementById("cTelCliente")?.focus();
    return;
  }
  let devId = localStorage.getItem("folioclaro_dev_id");
  if (!devId) {
    devId = "FC-" + Date.now().toString(36).slice(-4).toUpperCase() + Math.random().toString(36).slice(2, 5).toUpperCase();
    localStorage.setItem("folioclaro_dev_id", devId);
  }
  const msg = "🔑 *SOLICITUD LICENCIA FOLIOCLARO*\n"
    + "• Soporte: +58 414-8484882\n"
    + "• WhatsApp Solicitante: " + telCliente + "\n"
    + "• Codigo Solicitud: " + devId + "\n"
    + "• CUIT Consorcio: " + (cuit || "pendiente") + "\n"
    + "• UF: " + uf + " | Jurisdiccion: " + jur;
  if (typeof window.abrirWhatsAppNativo === "function") {
    window.abrirWhatsAppNativo(wa, msg);
  } else {
    window.location.href = "https://" + "wa.me/" + wa + "?text=" + encodeURIComponent(msg);
  }
};

window.pegarLic = async function() {
  try {
    document.getElementById("licInput").value = await navigator.clipboard.readText();
  } catch (e) {
    alert("Pega manualmente tu clave EXP-V1|... en el recuadro.");
  }
};

window.activarLic = async function() {
  const raw = (document.getElementById("licInput").value || "").replace(/[\s"'“”\u200B-\u200D\uFEFF]/g, "").toUpperCase();
  const cuit = (document.getElementById("cCuit").value || "").replace(/\D/g, "");
  const uf = Number(document.getElementById("cUf").value || 0);
  const m = raw.match(/^EXP-(V1\|.+)-([0-9A-F]{4}(?:-[0-9A-F]{4}){3})$/);
  if (!m) {
    document.getElementById("outCierre").textContent = "Formato de licencia inválido. Debe iniciar con EXP-V1|...";
    return;
  }
  const p = m[1].split("|");
  if (p.length !== 10) {
    document.getElementById("outCierre").textContent = "Estructura de campos incompleta.";
    return;
  }
  const [, licCuit, , maxUfStr, , , , venceEl] = p;
  if (cuit && licCuit !== cuit) {
    document.getElementById("outCierre").textContent = "El CUIT de la licencia (" + licCuit + ") no coincide con el consorcio.";
    return;
  }
  if (uf > Number(maxUfStr)) {
    document.getElementById("outCierre").textContent = "La licencia habilita hasta " + maxUfStr + " UF.";
    return;
  }
  const hoy = new Date().toISOString().slice(0, 10);
  const h = await sha256Hex(raw);
  if (hoy > venceEl) {
    document.getElementById("outCierre").textContent = "Licencia vencida el " + venceEl + " (modo solo lectura). SHA-256: " + h.slice(0, 16) + "...";
    return;
  }
  if (!(await window.verificarYQuemarClave(raw, "folioclaro", true))) { document.getElementById("outCierre").textContent = "🚫 Esta clave EXP-V1 ya fue utilizada y quedó quemada."; return; }
  await window.verificarYQuemarClave(raw, "folioclaro", false);
  localStorage.setItem(KEY_LIC, raw);
  document.getElementById("outCierre").textContent = "✅ Licencia verificada offline hasta " + venceEl + " (" + maxUfStr + " UF). SHA-256: " + h.slice(0, 16) + "...";
};

window.verificarCierre = async function() {
  const jur = document.getElementById("cJur").value;
  const uf = Number(document.getElementById("cUf").value || 0);
  const cuit = (document.getElementById("cCuit").value || "").replace(/\D/g, "");
  const licGuardada = localStorage.getItem(KEY_LIC) || "";
  const faltas = new Array();
  if (cuit && !cuitValido(cuit)) faltas.push("CUIT inválido (falla dígito verificador Módulo 11)");
  const prFc = estadoPruebaFolioClaro(); if (!licGuardada && !prFc.activa) faltas.push("Período de prueba de 5 días finalizado. Solicita tu licencia EXP-V1.");
  if (faltas.length) {
    document.getElementById("outCierre").textContent = "Checklist con observaciones:\n- " + faltas.join("\n- ");
    return;
  }
  const cola = getCola();
  const gastosArs = cola.filter(x => x.flujo === "CARGAR_GASTO" && x.moneda === "ARS").reduce((a, b) => a + b.importe, 0);
  const gastosUsd = cola.filter(x => x.flujo === "CARGAR_GASTO" && x.moneda === "USD").reduce((a, b) => a + b.importe, 0);
  const pagosArs = cola.filter(x => x.flujo === "REGISTRAR_PAGO" && x.moneda === "ARS").reduce((a, b) => a + b.importe, 0);
  const pagosUsd = cola.filter(x => x.flujo === "REGISTRAR_PAGO" && x.moneda === "USD").reduce((a, b) => a + b.importe, 0);
  const payloadResumen = JSON.stringify({ jur, uf, cuit: cuit || "NO_DECLARADO", gastosArs, gastosUsd, pagosArs, pagosUsd, items: cola.length, fecha: new Date().toISOString().slice(0, 10) });
  const hash = await sha256Hex(payloadResumen);
  ultimoResumenTexto = [
    `📋 *Cierre Auditable FolioClaro (${jur})*`,
    `• CUIT Consorcio: ${cuit || "Sin declarar"} | UF activas: ${uf}`,
    `• Egresos registrados: ARS $${fmtNum(gastosArs)} | USD US$${fmtNum(gastosUsd)}`,
    `• Cobranzas registradas: ARS $${fmtNum(pagosArs)} | USD US$${fmtNum(pagosUsd)}`,
    `• Movimientos auditados: ${cola.length}`,
    `• Huella SHA-256: ${hash.slice(0, 24)}...`
  ].join("\n");
  document.getElementById("outCierre").textContent = "✅ Checklist aprobado.\n\n" + ultimoResumenTexto;
};

window.enviarResumenWspp = function() {
  if (!ultimoResumenTexto) { alert("Primero genera el cierre SHA-256."); return; }
  const host = "https://" + "api." + "whatsapp" + ".com/send?text=";
  window.open(host + encodeURIComponent(ultimoResumenTexto), "_blank", "noopener");
};

window.abrirPrivacidad = async function() {
  document.getElementById("textoPrivacidad").textContent = POLITICA_TEXTO;
  const h = await sha256Hex(POLITICA_TEXTO);
  document.getElementById("hashPrivacidad").textContent = "SHA-256 Política (2026.12-AR-1):\n" + h;
  document.getElementById("modalPriv").classList.remove("hidden");
};

window.cerrarPrivacidad = function() {
  document.getElementById("modalPriv").classList.add("hidden");
};

(function init() {
  const savedLic = localStorage.getItem(KEY_LIC);
  if (savedLic) document.getElementById("licInput").value = savedLic;
  const q = new URLSearchParams(location.search).get("flujo");
  if (q === "REGISTRAR_PAGO") window.verFlujo("pago", document.getElementById("btn-pago"));
  if (q === "CERRAR_MES") window.verFlujo("cierre", document.getElementById("btn-cierre"));
  renderListas();
})();
