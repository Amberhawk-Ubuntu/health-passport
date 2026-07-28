/**
 * save-load.js
 * Handles saving form state to JSON files (export) and loading from JSON files (import).
 * Also auto-saves to localStorage on every field change as a safety net.
 */

const SaveLoad = {
  STORAGE_KEY: 'healthPassport_autosave',

  collectFormState() {
    const state = {};

    // Simple fields by ID
    const simpleFields = [
      'patient-name', 'patient-dob', 'patient-pronouns', 'patient-pcp',
      'patient-situation', 'one-key-category', 'one-key-text', 'passport-author'
    ];
    simpleFields.forEach(id => {
      const el = document.getElementById(id);
      if (el) state[id] = el.value;
    });

    // Checkboxes
    ['no-safety-items', 'no-medications', 'no-allergies'].forEach(id => {
      const el = document.getElementById(id);
      if (el) state[id] = el.checked;
    });

    // Safety items
    state.safetyItems = [];
    document.querySelectorAll('#safety-items .repeatable-item').forEach(item => {
      const textarea = item.querySelector('[name="safetyItems[]"]');
      if (textarea) state.safetyItems.push(textarea.value);
    });

    // Medications
    state.medications = [];
    document.querySelectorAll('.medication-item').forEach(item => {
      state.medications.push({
        name: item.querySelector('[name="medName[]"]').value,
        dose: item.querySelector('[name="medDose[]"]').value,
        frequency: item.querySelector('[name="medFrequency[]"]').value,
        purpose: item.querySelector('[name="medPurpose[]"]').value,
        prescriber: item.querySelector('[name="medPrescriber[]"]').value
      });
    });

    // Allergies
    state.allergies = [];
    document.querySelectorAll('.allergy-item').forEach(item => {
      state.allergies.push({
        name: item.querySelector('[name="allergyName[]"]').value,
        reaction: item.querySelector('[name="allergyReaction[]"]').value,
        notes: item.querySelector('[name="allergyNotes[]"]').value
      });
    });

    // Contacts
    state.contacts = [];
    document.querySelectorAll('.contact-item').forEach(item => {
      state.contacts.push({
        name: item.querySelector('[name="contactName[]"]').value,
        phone: item.querySelector('[name="contactPhone[]"]').value,
        relationship: item.querySelector('[name="contactRelationship[]"]').value
      });
    });

    // Doctors
    state.doctors = [];
    document.querySelectorAll('.doctor-item').forEach(item => {
      state.doctors.push({
        name: item.querySelector('[name="doctorName[]"]').value,
        specialty: item.querySelector('[name="doctorSpecialty[]"]').value,
        phone: item.querySelector('[name="doctorPhone[]"]').value
      });
    });

    state._savedAt = new Date().toISOString();
    state._version = 1;

    return state;
  },

  restoreFormState(state) {
    if (!state || !state._version) return false;

    // Simple fields
    const simpleFields = [
      'patient-name', 'patient-dob', 'patient-pronouns', 'patient-pcp',
      'patient-situation', 'one-key-category', 'one-key-text', 'passport-author'
    ];
    simpleFields.forEach(id => {
      const el = document.getElementById(id);
      if (el && state[id] !== undefined) el.value = state[id];
    });

    // Checkboxes
    ['no-safety-items', 'no-medications', 'no-allergies'].forEach(id => {
      const el = document.getElementById(id);
      if (el && state[id] !== undefined) {
        el.checked = state[id];
        el.dispatchEvent(new Event('change'));
      }
    });

    // Rebuild repeatable sections
    if (state.safetyItems) {
      this._rebuildRepeatable('safety-items', state.safetyItems, (item, data) => {
        item.querySelector('[name="safetyItems[]"]').value = data;
      });
    }

    if (state.medications) {
      this._rebuildRepeatable('medication-items', state.medications, (item, data) => {
        item.querySelector('[name="medName[]"]').value = data.name || '';
        item.querySelector('[name="medDose[]"]').value = data.dose || '';
        item.querySelector('[name="medFrequency[]"]').value = data.frequency || '';
        item.querySelector('[name="medPurpose[]"]').value = data.purpose || '';
        item.querySelector('[name="medPrescriber[]"]').value = data.prescriber || '';
      });
    }

    if (state.allergies) {
      this._rebuildRepeatable('allergy-items', state.allergies, (item, data) => {
        item.querySelector('[name="allergyName[]"]').value = data.name || '';
        item.querySelector('[name="allergyReaction[]"]').value = data.reaction || '';
        item.querySelector('[name="allergyNotes[]"]').value = data.notes || '';
      });
    }

    if (state.contacts) {
      this._rebuildRepeatable('contact-items', state.contacts, (item, data) => {
        item.querySelector('[name="contactName[]"]').value = data.name || '';
        item.querySelector('[name="contactPhone[]"]').value = data.phone || '';
        item.querySelector('[name="contactRelationship[]"]').value = data.relationship || '';
      });
    }

    if (state.doctors) {
      this._rebuildRepeatable('doctor-items', state.doctors, (item, data) => {
        item.querySelector('[name="doctorName[]"]').value = data.name || '';
        item.querySelector('[name="doctorSpecialty[]"]').value = data.specialty || '';
        item.querySelector('[name="doctorPhone[]"]').value = data.phone || '';
      });
    }

    return true;
  },

  _rebuildRepeatable(containerId, dataArray, fillFn) {
    const container = document.getElementById(containerId);
    if (!container || !dataArray.length) return;

    // Find the "add" button for this container
    const addBtn = container.nextElementSibling;
    while (addBtn && !addBtn.classList.contains('btn-add-item')) break;

    // Fill the first existing item
    const existingItems = container.querySelectorAll('.repeatable-item');
    if (existingItems.length > 0) {
      fillFn(existingItems[0], dataArray[0]);
    }

    // Add more items as needed
    for (let i = 1; i < dataArray.length; i++) {
      if (addBtn && addBtn.classList.contains('btn-add-item')) {
        addBtn.click();
      }
      const items = container.querySelectorAll('.repeatable-item');
      const newItem = items[items.length - 1];
      if (newItem) fillFn(newItem, dataArray[i]);
    }
  },

  exportToFile() {
    const state = this.collectFormState();
    const json = JSON.stringify(state, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const name = state['patient-name']
      ? `health_passport_${state['patient-name'].replace(/\s+/g, '_')}.json`
      : 'health_passport_save.json';

    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
  },

  importFromFile() {
    return new Promise((resolve, reject) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json';
      input.addEventListener('change', () => {
        const file = input.files[0];
        if (!file) { resolve(false); return; }

        const reader = new FileReader();
        reader.onload = (e) => {
          try {
            const state = JSON.parse(e.target.result);
            if (!state._version) {
              alert('This file does not appear to be a Health Passport save file.');
              resolve(false);
              return;
            }
            const ok = this.restoreFormState(state);
            resolve(ok);
          } catch (err) {
            alert('Could not read file: ' + err.message);
            resolve(false);
          }
        };
        reader.onerror = () => { reject(reader.error); };
        reader.readAsText(file);
      });
      input.click();
    });
  },

  autoSave() {
    try {
      const state = this.collectFormState();
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      // localStorage full or unavailable -- silent fail
    }
  },

  loadAutoSave() {
    try {
      const raw = localStorage.getItem(this.STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  },

  clearAutoSave() {
    try {
      localStorage.removeItem(this.STORAGE_KEY);
    } catch (e) {
      // silent
    }
  },

  hasAutoSave() {
    try {
      const raw = localStorage.getItem(this.STORAGE_KEY);
      if (!raw) return false;
      const state = JSON.parse(raw);
      return !!(state && state._version && state['patient-name']);
    } catch (e) {
      return false;
    }
  }
};
