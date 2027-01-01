const PetCrypto = {
  async sha256(message) {
    const msgBuffer = new TextEncoder().encode(String(message));
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  },

  generateSalt(length = 16) {
    const arr = new Uint8Array(length);
    crypto.getRandomValues(arr);
    return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
  },

  async createAppointmentHash(cita) {
    const salt = this.generateSalt(8);
    const payload = `${cita.cliente}|${cita.telefono}|${cita.mascota}|${cita.especie}|${cita.servicio}|${cita.fecha}|${cita.hora}|${salt}`;
    const fullHash = await this.sha256(payload);
    return {
      hash_sha256: fullHash,
      codigo_corto: fullHash.substring(0, 12).toUpperCase(),
      salt
    };
  },

  async hashPin(pin, salt) {
    return await this.sha256(`${salt}:${pin}`);
  },

  async signBackup(jsonString, userSalt) {
    return await this.sha256(`${userSalt}::${jsonString}`);
  }
};
