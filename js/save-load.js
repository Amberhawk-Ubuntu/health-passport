/**
 * save-load.js
 * Handles saving form state to JSON files (export) and loading from JSON files (import).
 * Also auto-saves to localStorage on every field change as a safety net.
 */

const SaveLoad = {
  STORAGE_KEY: 'healthPassport_autosave',

  // Live handle to the file currently being saved to (File System Access API only).
  // Letting a save reuse this handle is what makes "Save" overwrite in place instead
  // of creating a new download each time.
  fileHandle: null,
  currentFileName: null,

  // app.js assigns this once at init: () => ({ pathway, selectedSections }).
  // Kept as an injected getter (rather than a parameter threaded through every
  // save/autoSave call) since pathway/picker state lives in app.js, not the DOM.
  getPathwayState: null,

  // Set after a successful importFromFile()/autoSave load, so app.js can read
  // back the pathway/selectedSections that came with the loaded state.
  lastLoadedState: null,

  // Simple fields collected/restored by DOM id. Shared with Emergency at the
  // top; everything from 'blood-draw-avoid' down is Comprehensive-only, but
  // it's harmless to always collect/restore them since the elements always
  // exist in the DOM (just hidden when their pathway/section isn't active).
  SIMPLE_FIELDS: [
    'patient-name', 'patient-dob', 'patient-pronouns', 'patient-pcp',
    'patient-situation', 'one-key-category', 'one-key-text', 'passport-author',
    'blood-draw-avoid', 'blood-draw-preferred', 'blood-draw-attempts', 'blood-draw-communication',
    'pain-neurodivergence', 'pain-medication-notes',
    'pain-localized-interventions', 'pain-escalating-interventions', 'pain-comfort-items',
    'pain-repositioning-protocol', 'pain-key-insight',
    'mcs-fragrances', 'mcs-cleaning-avoid', 'mcs-cleaning-safe', 'mcs-other', 'mcs-reactions',
    'sensory-light', 'sensory-sound', 'sensory-touch', 'sensory-movement',
    'sensory-what-helps', 'sensory-what-worsens',
    'comm-abilities', 'comm-under-stress', 'comm-processing-style', 'comm-watch-for',
    'comm-backup-method', 'comm-decisions',
    'care-team-intro', 'care-team-matters-most',
    'who-personality', 'who-key-insight',
    'topic-what-might-help',
    'eating-preferences', 'eating-dental', 'eating-current-situation',
    'hearing-aid-details', 'hearing-nontypical-patterns', 'hearing-engagement-comfort',
    'passport-author-comp',
    'vision-hearing-details-text',
    'safe-food-will-eat', 'safe-food-wont-eat', 'safe-food-preparation',
    'mobility-devices-text', 'mobility-support-level', 'mobility-fall-risk', 'mobility-transfer-protocol'
  ],

  CHECKBOX_FIELDS: [
    'no-safety-items', 'no-medications', 'no-allergies',
    'no-blood-draw-restrictions', 'no-mcs', 'no-sensory-needs',
    'no-eating-needs', 'no-hearing-engagement-needs'
  ],

  // Repeatable groups with a single named field per item (textarea or text input).
  SIMPLE_LISTS: [
    { container: 'safety-items', name: 'safetyItems[]' },
    { container: 'pain-processing-items', name: 'painProcessingItems[]' },
    { container: 'pain-signs-items', name: 'painSignItems[]' },
    { container: 'sensory-overwhelm-items', name: 'sensoryOverwhelmItems[]' },
    { container: 'comm-strategy-items', name: 'commStrategyItems[]' },
    { container: 'care-team-translation-items', name: 'careTeamTranslationItems[]' },
    { container: 'care-team-strategy-items', name: 'careTeamStrategyItems[]' },
    { container: 'agitation-meaning-items', name: 'agitationMeaningItems[]' },
    { container: 'cooperation-strategy-items', name: 'cooperationStrategyItems[]' },
    { container: 'topic-interest-items', name: 'topicInterestItems[]' },
    { container: 'topic-story-items', name: 'topicStoryItems[]' },
    { container: 'surgical-history-items', name: 'surgicalHistoryItems[]' }
  ],

  collectFormState() {
    const state = {};

    this.SIMPLE_FIELDS.forEach(id => {
      const el = document.getElementById(id);
      if (el) state[id] = el.value;
    });

    this.CHECKBOX_FIELDS.forEach(id => {
      const el = document.getElementById(id);
      if (el) state[id] = el.checked;
    });

    this.SIMPLE_LISTS.forEach(({ container, name }) => {
      state[name] = Array.from(document.querySelectorAll(`#${container} [name="${CSS.escape(name)}"]`))
        .map(el => el.value);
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

    // Medical conditions
    state.conditions = [];
    document.querySelectorAll('.condition-item').forEach(item => {
      state.conditions.push({
        name: item.querySelector('[name="conditionName[]"]').value,
        notes: item.querySelector('[name="conditionNotes[]"]').value
      });
    });

    // Pathway + section-picker selections (app.js-level state, not DOM state)
    if (typeof this.getPathwayState === 'function') {
      Object.assign(state, this.getPathwayState());
    }

    state._savedAt = new Date().toISOString();
    state._version = 2;

    return state;
  },

  restoreFormState(state) {
    if (!state || !state._version) return false;

    this.SIMPLE_FIELDS.forEach(id => {
      const el = document.getElementById(id);
      if (el && state[id] !== undefined) el.value = state[id];
    });

    this.CHECKBOX_FIELDS.forEach(id => {
      const el = document.getElementById(id);
      if (el && state[id] !== undefined) {
        el.checked = state[id];
        el.dispatchEvent(new Event('change'));
      }
    });

    this.SIMPLE_LISTS.forEach(({ container, name }) => {
      if (state[name]) {
        this._rebuildRepeatable(container, state[name], (item, data) => {
          const field = item.querySelector(`[name="${CSS.escape(name)}"]`);
          if (field) field.value = data;
        });
      }
    });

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

    if (state.conditions) {
      this._rebuildRepeatable('condition-items', state.conditions, (item, data) => {
        item.querySelector('[name="conditionName[]"]').value = data.name || '';
        item.querySelector('[name="conditionNotes[]"]').value = data.notes || '';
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

  _defaultFileName(state) {
    return state['patient-name']
      ? `health_passport_${state['patient-name'].replace(/\s+/g, '_')}.json`
      : 'health_passport_save.json';
  },

  _ensureJsonExt(name) {
    return /\.json$/i.test(name) ? name : `${name}.json`;
  },

  _supportsFileSystemAccess() {
    return typeof window.showSaveFilePicker === 'function';
  },

  /**
   * Save the current form state to a file.
   * - filename: name the user typed in; falls back to the current/default name.
   * - forceNew: always target a brand-new file (new picker / new handle) instead of
   *   overwriting whatever was last saved to -- used for "Save As New File" so a
   *   caregiver can keep separate files for themselves and a family member.
   * Returns { ok, fileName, fallback, cancelled }.
   */
  async saveToFile({ filename, forceNew = false } = {}) {
    const state = this.collectFormState();
    const json = JSON.stringify(state, null, 2);
    const desiredName = filename
      ? this._ensureJsonExt(filename)
      : (this.currentFileName || this._defaultFileName(state));

    if (this._supportsFileSystemAccess()) {
      try {
        const needsNewHandle = forceNew || !this.fileHandle || this.currentFileName !== desiredName;
        if (needsNewHandle) {
          this.fileHandle = await window.showSaveFilePicker({
            suggestedName: desiredName,
            types: [{ description: 'Health Passport Save File', accept: { 'application/json': ['.json'] } }]
          });
        }
        const writable = await this.fileHandle.createWritable();
        await writable.write(json);
        await writable.close();
        this.currentFileName = this.fileHandle.name;
        return { ok: true, fileName: this.currentFileName };
      } catch (err) {
        if (err && err.name === 'AbortError') return { ok: false, cancelled: true };
        throw err;
      }
    }

    // Fallback for browsers without the File System Access API: every save is a
    // plain download using the chosen name. Whether that overwrites the previous
    // copy on disk depends on the browser's own download settings, not this app.
    const blob = new Blob([json], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = desiredName;
    a.click();
    URL.revokeObjectURL(a.href);
    this.currentFileName = desiredName;
    return { ok: true, fileName: desiredName, fallback: true };
  },

  async importFromFile() {
    if (this._supportsFileSystemAccess() && typeof window.showOpenFilePicker === 'function') {
      try {
        const [handle] = await window.showOpenFilePicker({
          types: [{ description: 'Health Passport Save File', accept: { 'application/json': ['.json'] } }],
          multiple: false
        });
        const file = await handle.getFile();
        const text = await file.text();
        const state = JSON.parse(text);
        if (!state._version) {
          alert('This file does not appear to be a Health Passport save file.');
          return false;
        }
        const ok = this.restoreFormState(state);
        if (ok) {
          this.fileHandle = handle;
          this.currentFileName = handle.name;
          this.lastLoadedState = state;
        }
        return ok;
      } catch (err) {
        if (err && err.name === 'AbortError') return false;
        // Fall through to the legacy file input below for any other failure.
      }
    }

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
            if (ok) {
              this.fileHandle = null;
              this.currentFileName = file.name;
              this.lastLoadedState = state;
            }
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
