const CATALOGO = {
  Cabello: [
    { nombre: 'Corte Dama + Lavado', precio: 0, dur: '45 min' },
    { nombre: 'Corte Caballero (Clasico / Fade / Tijera)', precio: 0, dur: '30 min' },
    { nombre: 'Peinado / Brushing / Planchado', precio: 0, dur: '60 min' },
    { nombre: 'Alisado / Keratina / Cirugia Capilar', precio: 0, dur: '150 min' },
    { nombre: 'Tratamiento Hidratacion Profunda', precio: 0, dur: '45 min' }
  ],
  Color: [
    { nombre: 'Colorimetria / Tinte Completo', precio: 30, dur: '90 min' },
    { nombre: 'Retoque de Raiz', precio: 20, dur: '60 min' },
    { nombre: 'Mechas / Balayage / Iluminaciones', precio: 55, dur: '180 min' }
  ],
  Unas: [
    { nombre: 'Manicura y Pedicura Tradicional', precio: 14, dur: '60 min' },
    { nombre: 'Esmaltado Semipermanente', precio: 15, dur: '60 min' },
    { nombre: 'Unas Acrilicas / Gel / Soft Gel', precio: 25, dur: '90 min' },
    { nombre: 'Nail Art / Serigrafia y Estampado', precio: 18, dur: '60 min' }
  ],
  Barberia: [
    { nombre: 'Corte Caballero Clasico / Fade', precio: 10, dur: '30 min' },
    { nombre: 'Barberia / Ritual de Barba y Toalla', precio: 8, dur: '30 min' },
    { nombre: 'Combo Corte + Barba + Cejas', precio: 15, dur: '60 min' }
  ]
};

const App = {
  view: 'dashboard',
  catFilter: 'TODOS',
  searchQuery: '',
  selectedDate: new Date().toISOString().slice(0, 10),
  staffFilter: 'TODOS',
  hours: ['07:00','07:30','08:00','08:30','09:00','09:30','10:00','10:30','11:00','11:30','12:00','12:30','13:00','13:30','14:00','14:30','15:00','15:30','16:00','16:30','17:00','17:30','18:00','18:30','19:00','19:30','20:00','20:30'],

  getStaff() {
    const raw = localStorage.getItem('estilopro_staff_v1');
    if (raw) return JSON.parse(raw);
    const def = [
      { nombre: 'Camila (Estilista Principal)', comision: 50 },
      { nombre: 'Valeria (Nail Artist / Unas)', comision: 50 },
      { nombre: 'Andres (Barbero)', comision: 50 }
    ];
    localStorage.setItem('estilopro_staff_v1', JSON.stringify(def));
    return def;
  },
  saveStaff(list) { localStorage.setItem('estilopro_staff_v1', JSON.stringify(list)); },
  esc(s) { return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); },
  catIcon(c) { return c === 'Color' ? '🎨' : c === 'Unas' ? '💅' : c === 'Barberia' ? '💈' : '💇'; },

  async init() {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
    await EstiloDB.init();
    document.getElementById('f_hora').innerHTML = this.hours.map(h => `<option value="${h}">${h}</option>`).join('');
    this.populateFormSelects();
    await this.render();
  },
  populateFormSelects() {
    const staff = this.getStaff();
    document.getElementById('f_especialista').innerHTML = staff.map(s => `<option value="${this.esc(s.nombre)}">${this.esc(s.nombre)}</option>`).join('');
    this.onCategoryChange();
  },
  onCategoryChange() {
    const cat = document.getElementById('f_categoria').value;
    const list = CATALOGO[cat] || CATALOGO.Cabello;
    document.getElementById('f_servicio').innerHTML = list.map(s => `<option value="${this.esc(s.nombre)}" data-precio="${s.precio}">${this.esc(s.nombre)} (${s.dur})</option>`).join('');
    this.onServiceChange();
  },
  onServiceChange() {
    const sel = document.getElementById('f_servicio');
    const opt = sel.options[sel.selectedIndex];
    const p = Number(opt && opt.dataset.precio); if (p > 0) document.getElementById('f_precio').value = p;
  },
  setView(v) {
    this.view = v;
    document.querySelectorAll('.bottom-nav button').forEach(b => b.classList.remove('active'));
    const btn = document.getElementById('nav-' + v);
    if (btn) btn.classList.add('active');
    this.render();
  },
  async render() {
    const c = document.getElementById('content');
    if (this.view === 'dashboard') await this.renderDashboard(c);
    else if (this.view === 'agenda') await this.renderAgenda(c);
    else if (this.view === 'staff') await this.renderStaff(c);
    else if (this.view === 'security') await this.renderSecurity(c);
  },
  async renderDashboard(c) {
    const all = await EstiloDB.exportAll();
    const hoy = all.filter(x => x.fecha === this.selectedDate);
    const ingresos = hoy.reduce((a, b) => a + (Number(b.precio) || 0), 0);
    const filtered = all.filter(x => {
      const okCat = this.catFilter === 'TODOS' || x.categoria === this.catFilter;
      const q = this.searchQuery.toLowerCase();
      return okCat && (!q || `${x.cliente} ${x.telefono} ${x.servicio} ${x.formula} ${x.codigo_corto}`.toLowerCase().includes(q));
    });
    c.innerHTML = `<div class="stats-grid"><div class="stat-card"><small>Turnos (${this.selectedDate})</small><strong>${hoy.length} / ${this.hours.length}</strong></div><div class="stat-card"><small>Ingresos del Dia</small><strong>$${ingresos.toFixed(2)}</strong></div><div class="stat-card"><small>Fichas Historicas</small><strong>${all.length}</strong></div><div class="stat-card"><small>Especialistas</small><strong>${this.getStaff().length}</strong></div></div>` +
      `<div class="chips">${['TODOS','Cabello','Color','Unas','Barberia'].map(cat => `<button class="chip ${this.catFilter === cat ? 'active' : ''}" onclick="App.catFilter='${cat}';App.render()">${cat === 'TODOS' ? '✨ Todos' : this.catIcon(cat) + ' ' + cat}</button>`).join('')}</div>` +
      `<div class="form-group"><input type="search" placeholder="🔍 Buscar clienta, formula tinte, diseno unas o #SHA..." value="${this.esc(this.searchQuery)}" oninput="App.searchQuery=this.value;App.render()"></div>` +
      `<div class="grid-cards">${filtered.length === 0 ? '<p style="color:var(--muted);font-size:13px;">No hay turnos registrados. Toca "+ Nuevo Turno" arriba.</p>' : ''}${filtered.map(it => `<div class="cita-card">${it.foto ? `<img src="${it.foto}" class="avatar" alt="Foto">` : `<div class="avatar">${this.catIcon(it.categoria)}</div>`}<div class="cita-body"><div class="cita-top"><strong>${this.esc(it.cliente)}</strong><span class="hash-tag">#${this.esc(it.codigo_corto)}</span></div><div class="meta">${this.catIcon(it.categoria)} <strong>${this.esc(it.servicio)}</strong> · 💵 $${Number(it.precio||0).toFixed(2)}</div><div class="meta">👩‍🎨 ${this.esc(it.especialista)} · 📅 ${this.esc(it.fecha)} ⏰ <strong>${this.esc(it.hora)}</strong></div>${(it.formula || it.alergias) ? `<div class="ficha-box">${it.formula ? `🧪 <strong>Formula/Diseno:</strong> ${this.esc(it.formula)}<br>` : ''}${it.alergias ? `⚠️ <strong>Nota/Alergia:</strong> ${this.esc(it.alergias)}` : ''}</div>` : ''}<div class="actions"><button class="btn btn-wa" onclick="App.sendWhatsApp('${it.cita_id}')">📲 Comprobante WA</button><button class="btn btn-outline" onclick="App.editCita('${it.cita_id}')">✏️</button><button class="btn btn-danger" onclick="App.deleteCita('${it.cita_id}')">🗑️</button></div></div></div>`).join('')}</div>`;
  },

  async renderAgenda(c) {
    const staff = this.getStaff();
    const dayAll = await EstiloDB.getByDate(this.selectedDate);
    const dayCitas = this.staffFilter === 'TODOS' ? dayAll : dayAll.filter(x => x.especialista === this.staffFilter);
    const byHour = {}; dayCitas.forEach(x => { byHour[x.hora] = x; });
    c.innerHTML = `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;"><input type="date" style="width:auto;flex:1" value="${this.selectedDate}" onchange="App.selectedDate=this.value;App.render()"><select style="width:auto;flex:1" onchange="App.staffFilter=this.value;App.render()"><option value="TODOS" ${this.staffFilter==='TODOS'?'selected':''}>👩‍🎨 Todos los puestos</option>${staff.map(s => `<option value="${this.esc(s.nombre)}" ${this.staffFilter===s.nombre?'selected':''}>${this.esc(s.nombre)}</option>`).join('')}</select></div>` +
      `<div style="display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap;"><button class="btn btn-emerald" onclick="App.jumpNextFree()">⚡ Proximo libre</button><button class="btn btn-outline" onclick="App.cleanPastCitas()">🧹 Limpiar pasados</button></div>` +
      `<div class="slots-grid">${this.hours.map(h => { const it = byHour[h]; return it ? `<div class="slot busy"><div style="display:flex;justify-content:space-between;"><strong>${h} · OCUPADO</strong><span class="hash-tag">#${this.esc(it.codigo_corto)}</span></div><div style="font-size:13px;margin:4px 0;"><strong>${this.esc(it.cliente)}</strong> · ${this.esc(it.servicio)}</div><div class="meta">👩‍🎨 ${this.esc(it.especialista)}</div><div class="actions"><button class="btn btn-wa" style="flex:1" onclick="App.sendWhatsApp('${it.cita_id}')">📲 WhatsApp</button><button class="btn btn-danger" onclick="App.deleteCita('${it.cita_id}')">❌ Liberar</button></div></div>` : `<div class="slot free"><strong>${h} · LIBRE</strong><button class="btn btn-emerald" onclick="App.openNewModal('${this.selectedDate}','${h}')">+ Agendar</button></div>`; }).join('')}</div>`;
  },

  async renderStaff(c) {
    const staff = this.getStaff();
    const hoy = await EstiloDB.getByDate(this.selectedDate);
    c.innerHTML = `<div class="stat-card" style="margin-bottom:12px;"><h3 style="color:var(--gold);margin-bottom:8px;">👩‍🎨 Especialistas y Comisiones (${this.selectedDate})</h3><div style="display:grid;grid-template-columns:2fr 1fr auto;gap:6px;align-items:end;"><div><label style="font-size:11px;color:var(--muted)">Nombre y Rol</label><input id="newStaffName" placeholder="Ej. Sofia (Estilista)"></div><div><label style="font-size:11px;color:var(--muted)">Comision %</label><input type="number" id="newStaffPct" value="50" min="1" max="100"></div><button class="btn btn-emerald" onclick="App.addStaff()">+ Agregar</button></div></div>` +
      `<div class="grid-cards">${staff.map((s, idx) => { const citasS = hoy.filter(x => x.especialista === s.nombre); const bruto = citasS.reduce((a, b) => a + (Number(b.precio) || 0), 0); const pago = bruto * (Number(s.comision) / 100); return `<div class="stat-card"><div style="display:flex;justify-content:space-between;align-items:center;"><strong>${this.esc(s.nombre)}</strong><button class="btn btn-danger" onclick="App.removeStaff(${idx})">🗑️</button></div><div class="meta" style="margin-top:6px;">Turnos hoy: <strong>${citasS.length}</strong> · Generado: <strong>$${bruto.toFixed(2)}</strong></div><div style="display:flex;align-items:center;gap:8px;margin-top:8px;"><span style="font-size:12px;color:var(--gold)">Comision (${s.comision}%): <strong>$${pago.toFixed(2)}</strong></span><input type="number" style="width:72px;padding:4px 8px;" value="${s.comision}" min="1" max="100" onchange="App.updateStaffPct(${idx}, this.value)"></div></div>`; }).join('')}</div>`;
  },

  addStaff() {
    const nombre = document.getElementById('newStaffName').value.trim();
    const comision = Math.min(100, Math.max(1, Number(document.getElementById('newStaffPct').value) || 50));
    if (!nombre) return alert('Escribe el nombre del especialista.');
    const list = this.getStaff(); list.push({ nombre, comision });
    this.saveStaff(list); this.populateFormSelects(); this.render();
  },
  updateStaffPct(idx, val) {
    const list = this.getStaff(); list[idx].comision = Math.min(100, Math.max(1, Number(val) || 50));
    this.saveStaff(list); this.render();
  },
  removeStaff(idx) {
    const list = this.getStaff(); if (list.length <= 1) return alert('Debe quedar al menos un especialista.');
    list.splice(idx, 1); this.saveStaff(list); this.populateFormSelects(); this.render();
  },
  async renderSecurity(c) {
    const devId = window.getEstiloDevId();
    const est = window.estadoLicenciaEstiloPro();
    const total = await EstiloDB.countAll();
    c.innerHTML = `<div class="lic-panel"><h3 style="color:var(--gold);margin-bottom:6px;">🔑 Activacion Comercial ECDSA P-256</h3><p class="meta">ID Unico: <strong style="color:#fff">${devId}</strong> · Estado: <strong style="color:var(--emerald)">${est.texto}</strong></p><div style="display:flex;gap:6px;margin:8px 0;"><input id="epLicInput" placeholder="Pega aqui tu clave firmada EP1|DEV-..."><button class="btn btn-emerald" onclick="window.activarLicenciaEstiloPro(document.getElementById('epLicInput').value).then(ok=>{if(ok)App.render();})">Activar</button></div><div style="display:flex;gap:6px;flex-wrap:wrap;"><button class="btn btn-gold" onclick="window.pedirClaveWhatsApp('Mensual (30 dias)')">📲 Mensual</button><button class="btn btn-gold" onclick="window.pedirClaveWhatsApp('Semestral (180 dias)')">📲 Semestral</button><button class="btn btn-gold" onclick="window.pedirClaveWhatsApp('Anual (365 dias)')">📲 Anual</button><button class="btn btn-outline" onclick="window.sugerirMejoraWhatsApp()">💡 Sugerir mejora</button></div></div>` +
      `<div class="stat-card"><h3 style="margin-bottom:8px;">🛡️ Respaldo Firmado SHA-256</h3><p class="meta">Fichas almacenadas localmente: <strong>${total}</strong></p><div style="display:flex;flex-direction:column;gap:8px;margin-top:10px;"><button class="btn btn-emerald" onclick="App.exportSignedBackup()">⬇️ Exportar Respaldo a Descargas</button><label class="btn btn-outline" style="cursor:pointer;">⬆️ Importar Respaldo JSON<input type="file" accept=".json" style="display:none" onchange="App.importBackupFile(event)"></label></div></div>`;
  },

  openNewModal(fecha = this.selectedDate, hora = '09:00') {
    document.getElementById('citaForm').reset();
    document.getElementById('f_cita_id').value = '';
    this.populateFormSelects();
    document.getElementById('f_fecha').value = fecha;
    document.getElementById('f_hora').value = hora;
    if (this.staffFilter !== 'TODOS') document.getElementById('f_especialista').value = this.staffFilter;
    document.getElementById('modalForm').classList.add('open');
  },
  openJsonModal() { document.getElementById('jsonInput').value = ''; document.getElementById('modalJson').classList.add('open'); },
  closeModals() { document.querySelectorAll('.modal').forEach(m => m.classList.remove('open')); },

  async editCita(id) {
    const c = (await EstiloDB.exportAll()).find(x => x.cita_id === id);
    if (!c) return;
    this.populateFormSelects();
    document.getElementById('f_cita_id').value = c.cita_id;
    document.getElementById('f_cliente').value = c.cliente;
    document.getElementById('f_telefono').value = c.telefono;
    document.getElementById('f_categoria').value = c.categoria;
    this.onCategoryChange();
    document.getElementById('f_servicio').value = c.servicio;
    document.getElementById('f_especialista').value = c.especialista;
    document.getElementById('f_precio').value = c.precio;
    document.getElementById('f_fecha').value = c.fecha;
    document.getElementById('f_hora').value = c.hora;
    document.getElementById('f_formula').value = c.formula || '';
    document.getElementById('f_alergias').value = c.alergias || '';
    document.getElementById('modalForm').classList.add('open');
  },

  async handleSaveCita(e) {
    e.preventDefault();
    const existingId = document.getElementById('f_cita_id').value;
    const fecha = document.getElementById('f_fecha').value;
    const hora = document.getElementById('f_hora').value;
    const especialista = document.getElementById('f_especialista').value;
    const conflict = (await EstiloDB.getByDate(fecha)).find(c => c.hora === hora && c.especialista === especialista && c.cita_id !== existingId);
    if (conflict) return alert(`⚠️ ${especialista} ya tiene ocupado las ${hora} con ${conflict.cliente}.`);
    const files = document.getElementById('f_foto').files;
    const fotoFile = files && files.length ? files.item(0) : null;
    let foto = fotoFile ? await EstiloDB.compressImage(fotoFile) : null;
    if (!foto && existingId) {
      const prev = (await EstiloDB.exportAll()).find(x => x.cita_id === existingId);
      if (prev) foto = prev.foto;
    }
    const cliente = document.getElementById('f_cliente').value.trim();
    const servicio = document.getElementById('f_servicio').value;
    const cita = {
      cita_id: existingId || 'EP-' + Date.now(),
      cliente,
      telefono: document.getElementById('f_telefono').value.replace(/\D/g, ''),
      categoria: document.getElementById('f_categoria').value,
      especialista,
      servicio,
      precio: Number(document.getElementById('f_precio').value) || 0,
      fecha,
      hora,
      formula: document.getElementById('f_formula').value.trim(),
      alergias: document.getElementById('f_alergias').value.trim(),
      foto,
      codigo_corto: await EstiloDB.sha256Short(`${cliente}|${servicio}|${fecha}|${hora}|${Date.now()}`)
    };
    await EstiloDB.saveCita(cita);
    this.closeModals();
    this.selectedDate = fecha;
    await this.render();
  },

  async deleteCita(id) { await EstiloDB.deleteCita(id); await this.render(); },

  async jumpNextFree() {
    const dayAll = await EstiloDB.getByDate(this.selectedDate);
    const list = this.staffFilter === 'TODOS' ? dayAll : dayAll.filter(x => x.especialista === this.staffFilter);
    const busy = new Set(list.map(x => x.hora));
    const free = this.hours.find(h => !busy.has(h));
    if (!free) return alert('No quedan bloques libres en esta fecha.');
    this.openNewModal(this.selectedDate, free);
  },

  async cleanPastCitas() {
    const hoy = new Date().toISOString().slice(0, 10);
    const all = await EstiloDB.exportAll();
    const pasados = all.filter(x => x.fecha < hoy);
    if (!pasados.length) return alert('No hay turnos de dias anteriores.');
    for (const p of pasados) await EstiloDB.deleteCita(p.cita_id);
    alert(`🧹 Eliminados ${pasados.length} turnos pasados.`);
    await this.render();
  },

  async sendWhatsApp(id) {
    const c = (await EstiloDB.exportAll()).find(x => x.cita_id === id);
    if (!c) return;
    const json = JSON.stringify({ cita_id: c.cita_id, cliente: c.cliente, telefono: c.telefono, categoria: c.categoria, especialista: c.especialista, servicio: c.servicio, precio: c.precio, fecha: c.fecha, hora: c.hora, formula: c.formula });
    const texto = `✂️ *ESTILOPRO SALON & BELLEZA*\nHola *${c.cliente}*, tu turno esta confirmado:\n📅 ${c.fecha} · ⏰ ${c.hora}\n💇 Servicio: *${c.servicio}*\n👩‍🎨 Especialista: ${c.especialista}\n💵 Total: *$${Number(c.precio||0).toFixed(2)}*\n${c.formula ? '🧪 Formula/Diseno: ' + c.formula + '\n' : ''}🔐 Sello SHA-256: *${c.codigo_corto}*\n\nJSON:\n${json}`;
    const tel = String(c.telefono || '').replace(/\D/g, '');
    window.location.href = 'https://' + `wa.me/${tel}?text=${encodeURIComponent(texto)}`;
  },

  async importJsonFromWhatsapp() {
    const match = document.getElementById('jsonInput').value.trim().match(/\{[\s\S]*\}/);
    if (!match) return alert('❌ No se encontro un bloque JSON valido.');
    try {
      const d = JSON.parse(match.item ? match.item(0) : match.at(0));
      if (!d.cliente || !d.fecha || !d.hora) return alert('⚠️ Faltan campos cliente, fecha u hora.');
      const staff = this.getStaff();
      const cita = {
        cita_id: d.cita_id || 'EP-' + Date.now(),
        cliente: String(d.cliente).trim(),
        telefono: String(d.telefono || '').replace(/\D/g, ''),
        categoria: CATALOGO[d.categoria] ? d.categoria : 'Cabello',
        especialista: d.especialista || (staff.length ? staff.at(0).nombre : 'Estilista'),
        servicio: d.servicio || 'Corte Dama + Lavado',
        precio: Number(d.precio) || 15,
        fecha: d.fecha,
        hora: d.hora,
        formula: d.formula || '',
        alergias: d.alergias || '',
        foto: null,
        codigo_corto: await EstiloDB.sha256Short(`${d.cliente}|${d.fecha}|${d.hora}|WA`)
      };
      await EstiloDB.saveCita(cita);
      this.closeModals();
      this.selectedDate = cita.fecha;
      await this.render();
      alert(`✅ Turno importado: #${cita.codigo_corto}`);
    } catch (e) { alert('❌ JSON invalido: ' + e.message); }
  },

  async exportSignedBackup() {
    const registros = await EstiloDB.exportAll();
    const firma = await EstiloDB.sha256Short(JSON.stringify(registros));
    const contenido = JSON.stringify({ app: 'EstiloPro Salon & Belleza', exportedAt: new Date().toISOString(), firma_sha256: firma, registros }, null, 2);
    const nombre = `estilopro-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
    if (window.AndroidApp && typeof window.AndroidApp.guardarRespaldo === 'function') {
      const ruta = window.AndroidApp.guardarRespaldo(nombre, contenido);
      alert('✅ Respaldo guardado en Descargas:\n' + ruta);
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([contenido], { type: 'application/json' }));
    a.download = nombre;
    a.click();
  },

  async importBackupFile(e) {
    const files = e.target.files;
    const file = files && files.length ? files.item(0) : null;
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const list = Array.isArray(parsed) ? parsed : (parsed.registros || new Array());
      for (const item of list) await EstiloDB.saveCita(item);
      alert(`✅ Importados ${list.length} registros.`);
      await this.render();
    } catch (err) { alert('❌ Error al importar: ' + err.message); }
  }
};
window.addEventListener('DOMContentLoaded', () => App.init());
