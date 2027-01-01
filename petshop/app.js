const App = {
  view: 'dashboard',
  speciesFilter: 'TODOS',
  searchQuery: '',
  pageOffset: 0,
  pageLimit: 24,
  selectedDate: new Date().toISOString().split('T')[0],
  currentMonth: new Date().toISOString().slice(0, 7),
  hours: ['07:00', '07:30', '08:00', '08:30', '09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30', '13:00', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00', '17:30', '18:00', '18:30', '19:00', '19:30', '20:00'],
  isAdminUnlocked: false,

  async init() {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
    await PetDB.init();
    document.getElementById('f_hora').innerHTML = this.hours.map((h) => `<option value="${h}">${h}</option>`).join('');
    await this.render();
  },

  escapeHTML(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  },

  speciesIcon(e) { return e === 'Gato' ? '🐱' : e === 'Ave' ? '🦜' : e === 'Otro' ? '🐾' : '🐶'; },

  setView(v) {
    this.view = v;
    document.querySelectorAll('nav.bottom-nav button').forEach((b) => b.classList.remove('active'));
    const btn = document.getElementById(`nav-${v}`);
    if (btn) btn.classList.add('active');
    this.render();
  },

  async render() {
    const c = document.getElementById('content');
    if (this.view === 'dashboard') await this.renderDashboard(c);
    else if (this.view === 'agenda') await this.renderAgenda(c);
    else if (this.view === 'security') await this.renderSecurity(c);
  },

  async renderDashboard(container) {
    const totalDB = await PetDB.countAll();
    const todayCitas = await PetDB.getByDate(this.selectedDate);
    const ingresosHoy = todayCitas.reduce((acc, x) => acc + (Number(x.precio) || 0), 0);
    const cuposLibres = Math.max(0, this.hours.length - todayCitas.length);
    const { items, total } = await PetDB.queryPaginated({ especie: this.speciesFilter, search: this.searchQuery, offset: this.pageOffset, limit: this.pageLimit });

    container.innerHTML = `
      <div class="stats-grid">
        <div class="stat-card"><small>Total (+5K Cap)</small><strong>${totalDB}</strong></div>
        <div class="stat-card"><small>Citas (${this.selectedDate})</small><strong>${todayCitas.length}</strong></div>
        <div class="stat-card"><small>Cupos Libres</small><strong>${cuposLibres}/${this.hours.length}</strong></div>
        <div class="stat-card"><small>Ingresos Hoy</small><strong>$${ingresosHoy.toFixed(2)}</strong></div>
      </div>
      <div class="tabs-species">
        ${['TODOS', 'Perro', 'Gato', 'Ave', 'Otro'].map((sp) => `<button class="chip ${this.speciesFilter === sp ? 'active' : ''}" onclick="App.setSpecies('${sp}')">${sp === 'TODOS' ? '🐾 Todos' : `${this.speciesIcon(sp)} ${sp}s`}</button>`).join('')}
      </div>
      <div class="toolbar"><input type="search" placeholder="🔍 Buscar cliente, mascota, teléfono o hash..." value="${this.escapeHTML(this.searchQuery)}" oninput="App.onSearch(this.value)"></div>
      <div class="pet-grid">
        ${items.length === 0 ? '<p style="color:var(--muted);font-size:14px;">No hay citas registradas. Pulsa "+ Nueva Cita".</p>' : ''}
        ${items.map((c) => `
          <div class="pet-card">
            ${c.foto ? `<img src="${c.foto}" class="pet-avatar" alt="Mascota">` : `<div class="pet-avatar">${this.speciesIcon(c.especie)}</div>`}
            <div class="pet-info">
              <h3><span>${this.escapeHTML(c.mascota)} (${this.escapeHTML(c.especie)})</span><span class="hash-tag">#${this.escapeHTML(c.codigo_corto)}</span></h3>
              <div class="pet-meta">👤 ${this.escapeHTML(c.cliente)} · 📞 ${this.escapeHTML(c.telefono)}</div>
              <div class="pet-meta">✂️ <strong>${this.escapeHTML(c.servicio)}</strong> · 💵 $${Number(c.precio || 0).toFixed(2)}</div>
              <div class="pet-meta">📅 ${this.escapeHTML(c.fecha)} · ⏰ <strong>${this.escapeHTML(c.hora)}</strong></div>
              <div class="card-actions">
                <button class="btn btn-wa" onclick="App.sendWhatsApp('${c.cita_id}')">📲 WhatsApp JSON</button>
                <button class="btn btn-outline" onclick="App.editCita('${c.cita_id}')">✏️</button>
                <button class="btn btn-danger" onclick="App.removeCita('${c.cita_id}')">🗑️</button>
              </div>
            </div>
          </div>`).join('')}
      </div>
      ${total > this.pageLimit ? `<div style="display:flex;justify-content:space-between;margin-top:14px;"><button class="btn btn-outline" ${this.pageOffset === 0 ? 'disabled' : ''} onclick="App.changePage(-1)">← Ant</button><span>${this.pageOffset + 1}-${Math.min(this.pageOffset + this.pageLimit, total)} / ${total}</span><button class="btn btn-outline" ${this.pageOffset + this.pageLimit >= total ? 'disabled' : ''} onclick="App.changePage(1)">Sig →</button></div>` : ''}`;
  },
  async renderAgenda(container) {
    const monthCitas = await PetDB.getByMonth(this.currentMonth);
    const countByDay = {};
    monthCitas.forEach((c) => { countByDay[c.fecha] = (countByDay[c.fecha] || 0) + 1; });
    const [year, month] = this.currentMonth.split('-').map(Number);
    const firstDay = new Date(year, month - 1, 1).getDay();
    const daysInMonth = new Date(year, month, 0).getDate();
    let cells = '';
    for (let i = 0; i < firstDay; i++) cells += `<div></div>`;
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${this.currentMonth}-${String(d).padStart(2, '0')}`;
      const count = countByDay[dateStr] || 0;
      const dot = count === 0 ? 'dot-free' : count < 20 ? 'dot-med' : 'dot-full';
      cells += `<div class="day-cell ${this.selectedDate === dateStr ? 'selected' : ''}" onclick="App.selectDate('${dateStr}')"><strong style="font-size:13px;">${d}</strong><span style="font-size:10px;color:var(--muted);">${count}</span><div class="dot ${dot}"></div></div>`;
    }
    const dayCitas = await PetDB.getByDate(this.selectedDate);
    const byHour = {};
    dayCitas.forEach((c) => { byHour[c.hora] = c; });

    container.innerHTML = `
      <div class="calendar-header" style="flex-wrap:wrap;gap:8px;">
        <h3>📅 Mensual (${this.currentMonth})</h3>
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
          <button class="btn btn-primary" style="padding:6px 10px;font-size:12px;" onclick="App.jumpNextFree()">⚡ Próximo libre</button>
          <button class="btn btn-outline" style="padding:6px 10px;font-size:12px;" onclick="App.cleanPastCitas()">🧹 Limpiar pasados</button>
          <input type="month" style="width:auto;" value="${this.currentMonth}" onchange="App.changeMonth(this.value)">
        </div>
      </div>
      <div class="month-grid">${['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'].map((n)=>`<div class="day-name">${n}</div>`).join('')}${cells}</div>
      <h3 style="margin-bottom:10px;">⏰ Horarios: ${this.selectedDate}</h3>
      <div class="slots-list">
        ${this.hours.map((h) => {
          const it = byHour[h];
          return it
            ? `<div class="slot-card busy"><div style="display:flex;justify-content:space-between;"><strong>${h} · OCUPADO</strong><span class="hash-tag">#${this.escapeHTML(it.codigo_corto)}</span></div><div style="font-size:13px;">${this.speciesIcon(it.especie)} ${this.escapeHTML(it.mascota)}</div><div style="display:flex;gap:6px;margin-top:4px;">
                <button class="btn btn-wa" style="flex:1;padding:6px;font-size:12px;" onclick="App.sendWhatsApp('${it.cita_id}')">📲 WhatsApp</button>
                <button class="btn btn-danger" style="padding:6px 8px;font-size:12px;" onclick="App.releaseSlot('${it.cita_id}', '${h}')">❌ Liberar</button>
              </div></div>`
            : `<div class="slot-card free"><strong>${h} · LIBRE</strong><button class="btn btn-primary" style="padding:6px;font-size:12px;" onclick="App.openNewModal('${this.selectedDate}','${h}')">+ Agendar</button></div>`;
        }).join('')}
      </div>`;
  },

  async renderSecurity(container) {
    const savedHash = localStorage.getItem('petshop_admin_hash');
    if (!savedHash) {
      container.innerHTML = `<div class="stat-card" style="max-width:420px;margin:20px auto;"><h3 style="margin-bottom:8px;">🔐 Configurar PIN SHA-256</h3><div class="form-group"><input type="password" id="newPinInput" placeholder="PIN (mín. 4 dígitos)"></div><button class="btn btn-primary" style="width:100%;" onclick="App.setupAdminPin()">Guardar PIN Cifrado</button></div>`;
      return;
    }
    if (!this.isAdminUnlocked) {
      container.innerHTML = `<div class="stat-card" style="max-width:420px;margin:20px auto;"><h3 style="margin-bottom:8px;">🔒 Panel Protegido SHA-256</h3><div class="form-group"><input type="password" id="loginPinInput" placeholder="Ingresa tu PIN"></div><button class="btn btn-primary" style="width:100%;" onclick="App.unlockAdmin()">Verificar y Entrar</button></div>`;
      return;
    }
    const total = await PetDB.countAll();
    container.innerHTML = `<div class="stat-card"><h3 style="margin-bottom:10px;">🛡️ Respaldo Firmado SHA-256</h3><p style="font-size:13px;color:var(--muted);margin-bottom:14px;">Registros en IndexedDB: <strong>${total}</strong></p><div style="display:flex;flex-direction:column;gap:10px;"><button class="btn btn-primary" onclick="App.exportSignedBackup()">⬇️ Exportar JSON Firmado</button><label class="btn btn-outline" style="cursor:pointer;">⬆️ Importar JSON<input type="file" accept=".json" style="display:none;" onchange="App.importBackupFile(event)"></label><button class="btn btn-danger" onclick="App.isAdminUnlocked=false;App.render()">🔒 Bloquear</button></div></div><div class="stat-card" style="margin-top:14px;border-left:4px solid #38bdf8;"><h4 style="margin-bottom:6px;">⚖️ Política de Seguridad y Protección de Datos</h4><p style="font-size:12px;color:var(--muted);line-height:1.5;">De acuerdo con las leyes establecidas en materia de privacidad y protección de datos personales, esta plataforma opera estrictamente bajo arquitectura <strong>Offline-First (Local)</strong>: <strong>no manejamos, almacenamos en servidores externos ni transferimos datos ni información privada de los clientes ni usuarios</strong>. Todo registro se conserva exclusivamente en la memoria local IndexedDB de este equipo bajo firma criptográfica SHA-256.</p></div>`;
  },

  async setupAdminPin() {
    const pin = document.getElementById('newPinInput').value.trim();
    if (pin.length < 4) return alert('Mínimo 4 caracteres.');
    const salt = PetCrypto.generateSalt(16);
    localStorage.setItem('petshop_admin_salt', salt);
    localStorage.setItem('petshop_admin_hash', await PetCrypto.hashPin(pin, salt));
    this.isAdminUnlocked = true;
    this.render();
  },

  async unlockAdmin() {
    const pin = document.getElementById('loginPinInput').value.trim();
    const attempt = await PetCrypto.hashPin(pin, localStorage.getItem('petshop_admin_salt'));
    if (attempt === localStorage.getItem('petshop_admin_hash')) { this.isAdminUnlocked = true; this.render(); }
    else alert('❌ PIN incorrecto.');
  },
  setSpecies(sp) { this.speciesFilter = sp; this.pageOffset = 0; this.render(); },
  onSearch(val) { this.searchQuery = val; this.pageOffset = 0; this.render(); },
  changePage(dir) { this.pageOffset = Math.max(0, this.pageOffset + dir * this.pageLimit); this.render(); },
  selectDate(d) { this.selectedDate = d; this.render(); },
  changeMonth(ym) { this.currentMonth = ym; this.selectedDate = `${ym}-01`; this.render(); },

  openNewModal(fecha = this.selectedDate, hora = '09:00') {
    document.getElementById('citaForm').reset();
    document.getElementById('f_cita_id').value = '';
    document.getElementById('f_fecha').value = fecha;
    document.getElementById('f_hora').value = hora;
    document.getElementById('modalForm').classList.add('open');
  },
  openJsonModal() { document.getElementById('jsonInput').value = ''; document.getElementById('modalJson').classList.add('open'); },
  closeModals() { document.querySelectorAll('.modal-backdrop').forEach((m) => m.classList.remove('open')); },

  async editCita(id) {
    const c = (await PetDB.exportAll()).find((x) => x.cita_id === id);
    if (!c) return;
    document.getElementById('f_cita_id').value = c.cita_id;
    document.getElementById('f_cliente').value = c.cliente;
    document.getElementById('f_telefono').value = c.telefono;
    document.getElementById('f_mascota').value = c.mascota;
    document.getElementById('f_especie').value = c.especie;
    document.getElementById('f_servicio').value = c.servicio;
    document.getElementById('f_precio').value = c.precio || 15;
    document.getElementById('f_fecha').value = c.fecha;
    document.getElementById('f_hora').value = c.hora;
    document.getElementById('modalForm').classList.add('open');
  },

  async handleSaveCita(e) {
    e.preventDefault();
    const existingId = document.getElementById('f_cita_id').value;
    const fecha = document.getElementById('f_fecha').value;
    const hora = document.getElementById('f_hora').value;
    const conflict = (await PetDB.getByDate(fecha)).find((c) => c.hora === hora && c.cita_id !== existingId);
    if (conflict) return alert(`⚠️ Hora ${hora} ocupada por ${conflict.mascota}.`);
    const fotoFile = document.getElementById('f_foto').files[0];
    let foto = fotoFile ? await PetDB.compressImage(fotoFile) : null;
    if (!foto && existingId) {
      const prev = (await PetDB.exportAll()).find((x) => x.cita_id === existingId);
      if (prev) foto = prev.foto;
    }
    const cita = {
      cita_id: existingId || `CITA-${Date.now()}`,
      cliente: document.getElementById('f_cliente').value.trim(),
      telefono: document.getElementById('f_telefono').value.replace(/\D/g, ''),
      mascota: document.getElementById('f_mascota').value.trim(),
      especie: document.getElementById('f_especie').value,
      servicio: document.getElementById('f_servicio').value,
      precio: Number(document.getElementById('f_precio').value) || 0,
      fecha, hora,
      estado: existingId ? 'REPROGRAMADA' : 'CONFIRMADA',
      foto, createdAt: Date.now()
    };
    Object.assign(cita, await PetCrypto.createAppointmentHash(cita));
    await PetDB.saveCita(cita);
    this.closeModals();
    this.selectedDate = fecha;
    await this.render();
  },
  async removeCita(id) { if (confirm('¿Eliminar cita?')) { await PetDB.deleteCita(id); await this.render(); } },

  async sendWhatsApp(id) {
    const c = (await PetDB.exportAll()).find((x) => x.cita_id === id);
    if (!c) return;
    const payload = { cita_id: c.cita_id, hash_sha256: c.codigo_corto, cliente: c.cliente, mascota: c.mascota, especie: c.especie, servicio: c.servicio, fecha: c.fecha, hora: c.hora, estado: c.estado };
    const texto = `🐾 *PETSHOP CITAS*\nHola *${c.cliente}*, cita de *${c.mascota}* (${c.especie}): *${c.estado}*\n📅 ${c.fecha} ⏰ ${c.hora}\n✂️ ${c.servicio} ($${Number(c.precio||0).toFixed(2)})\n🔐 SHA-256: ${c.codigo_corto}\n\nJSON:\n${JSON.stringify(payload)}`;
    const tel = String(c.telefono || "").replace(/\D/g, ""); window.location.href = `https://` + `wa.me/${tel}?text=${encodeURIComponent(texto)}`;
  },

  async importJsonFromWhatsapp() {
    const match = document.getElementById('jsonInput').value.trim().match(/\{[\s\S]*\}/);
    if (!match) return alert('❌ No se encontró JSON válido.');
    try {
      const d = JSON.parse(match[0]);
      if (!d.cliente || !d.mascota || !d.fecha || !d.hora) return alert('⚠️ Faltan campos obligatorios.');
      const cita = { cita_id: d.cita_id || `CITA-${Date.now()}`, cliente: String(d.cliente).trim(), telefono: String(d.telefono || '').replace(/\D/g, ''), mascota: String(d.mascota).trim(), especie: ['Perro','Gato','Ave','Otro'].includes(d.especie) ? d.especie : 'Perro', servicio: d.servicio || 'Consulta Veterinaria', precio: Number(d.precio) || 15, fecha: d.fecha, hora: d.hora, estado: 'CONFIRMADA_WA', foto: null, createdAt: Date.now() };
      Object.assign(cita, await PetCrypto.createAppointmentHash(cita));
      await PetDB.saveCita(cita);
      this.closeModals();
      this.selectedDate = cita.fecha;
      await this.render();
      alert(`✅ Cita registrada: #${cita.codigo_corto}`);
    } catch (e) { alert('❌ JSON inválido: ' + e.message); }
  },

  async exportSignedBackup() {
    const registros = await PetDB.exportAll();
    const salt = localStorage.getItem('petshop_admin_salt') || PetCrypto.generateSalt();
    const firma = await PetCrypto.signBackup(JSON.stringify(registros), salt);
    const contenido = JSON.stringify({ app: 'PetShop Citas', exportedAt: new Date().toISOString(), firma_sha256: firma, registros }, null, 2);
    const nombre = `petshop-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
    if (window.AndroidApp && typeof window.AndroidApp.guardarRespaldo === "function") {
      const ruta = window.AndroidApp.guardarRespaldo(nombre, contenido);
      alert("✅ Respaldo guardado en Descargas:\n" + ruta);
      return;
    }
    const blob = new Blob([contenido], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = nombre;
    a.click();
  },

  async importBackupFile(e) {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const p = JSON.parse(await file.text());
      const list = Array.isArray(p) ? p : p.registros;
      const count = await PetDB.bulkImport(list);
      alert(`✅ Importados ${count} registros.`);
      this.render();
    } catch (err) { alert('❌ Error: ' + err.message); }
  }
};
window.addEventListener('DOMContentLoaded', () => App.init());
