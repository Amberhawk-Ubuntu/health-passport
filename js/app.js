/**
 * app.js
 * Main application logic: screen navigation, form section stepping,
 * repeatable field management, data collection, and output generation.
 */

(function () {
  'use strict';

  // ===== Screens =====
  const screens = {
    landing: document.getElementById('landing'),
    form: document.getElementById('form-screen'),
    output: document.getElementById('output-screen')
  };

  function showScreen(name) {
    Object.values(screens).forEach(s => s.classList.remove('active'));
    screens[name].classList.add('active');
    window.scrollTo(0, 0);
  }

  // ===== Section Navigation =====
  const form = document.getElementById('passport-form');
  const sections = form.querySelectorAll('.form-section');
  const totalSections = sections.length;
  let currentSection = 0;
  const visitedSections = new Set([0]);

  const btnPrev = document.getElementById('btn-prev');
  const btnNext = document.getElementById('btn-next');
  const btnGenerate = document.getElementById('btn-generate');
  const progressFill = document.getElementById('progress-fill');
  const sectionTabs = document.querySelectorAll('.section-tab');

  function updateSection() {
    sections.forEach((s, i) => {
      s.classList.toggle('active', i === currentSection);
    });

    visitedSections.add(currentSection);

    btnPrev.disabled = currentSection === 0;

    const isLast = currentSection === totalSections - 1;
    btnNext.style.display = isLast ? 'none' : '';
    btnGenerate.style.display = isLast ? '' : 'none';

    const pct = ((currentSection + 1) / totalSections) * 100;
    progressFill.style.width = pct + '%';

    // Update section tabs
    sectionTabs.forEach((tab, i) => {
      tab.classList.toggle('active', i === currentSection);
      tab.classList.toggle('visited', i !== currentSection && visitedSections.has(i));
    });

    window.scrollTo(0, 0);
  }

  // Clickable section tabs
  sectionTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const target = parseInt(tab.dataset.goto, 10);
      if (target === currentSection) return;
      currentSection = target;
      updateSection();
    });
  });

  function validateCurrentSection() {
    const section = sections[currentSection];
    const requiredFields = section.querySelectorAll('[required]');
    let valid = true;

    // Clear previous errors
    section.querySelectorAll('.field-error').forEach(el => el.classList.remove('field-error'));
    section.querySelectorAll('.error-message').forEach(el => el.remove());

    requiredFields.forEach(field => {
      if (!field.value.trim()) {
        valid = false;
        const group = field.closest('.field-group');
        if (group) {
          group.classList.add('field-error');
          const msg = document.createElement('div');
          msg.className = 'error-message';
          msg.textContent = 'This field is required';
          group.appendChild(msg);
        }
      }
    });

    return valid;
  }

  btnNext.addEventListener('click', () => {
    if (!validateCurrentSection()) return;
    if (currentSection < totalSections - 1) {
      currentSection++;
      updateSection();
    }
  });

  btnPrev.addEventListener('click', () => {
    if (currentSection > 0) {
      currentSection--;
      updateSection();
    }
  });

  // ===== Save / Load =====
  const btnSaveProgress = document.getElementById('btn-save-progress');
  const btnSaveAsNew = document.getElementById('btn-save-as-new');
  const btnLoadFile = document.getElementById('btn-load-file');
  const autosaveBanner = document.getElementById('autosave-banner');
  const saveFilenameInput = document.getElementById('save-filename');
  const saveStatus = document.getElementById('save-status');

  function updateSaveStatus(result) {
    if (!result || !result.ok) return;
    saveStatus.textContent = result.fallback
      ? `Downloaded as "${result.fileName}". Your browser can't save in place, so each Save downloads a new copy -- use "Save As New File" for a second person's passport.`
      : `Saved to "${result.fileName}".`;
  }

  async function handleSave(forceNew) {
    if (forceNew) {
      SaveLoad.fileHandle = null;
      SaveLoad.currentFileName = null;
    }
    const typedName = saveFilenameInput.value.trim();
    let result;
    try {
      result = await SaveLoad.saveToFile({ filename: typedName, forceNew });
    } catch (err) {
      alert('Could not save file: ' + err.message);
      return;
    }
    if (!result || result.cancelled) return;

    saveFilenameInput.value = result.fileName.replace(/\.json$/i, '');
    updateSaveStatus(result);
    btnSaveProgress.textContent = 'Saved!';
    btnSaveProgress.classList.add('saved');
    setTimeout(() => {
      btnSaveProgress.textContent = 'Save';
      btnSaveProgress.classList.remove('saved');
    }, 2000);
  }

  btnSaveProgress.addEventListener('click', () => handleSave(false));
  btnSaveAsNew.addEventListener('click', () => handleSave(true));

  btnLoadFile.addEventListener('click', async () => {
    const ok = await SaveLoad.importFromFile();
    if (ok) {
      if (SaveLoad.currentFileName) {
        saveFilenameInput.value = SaveLoad.currentFileName.replace(/\.json$/i, '');
        saveStatus.textContent = `Loaded from "${SaveLoad.currentFileName}". Saving will update this file.`;
      }
      showScreen('form');
      currentSection = 0;
      updateSection();
    }
  });

  document.getElementById('btn-resume-autosave').addEventListener('click', () => {
    const state = SaveLoad.loadAutoSave();
    if (state) {
      SaveLoad.restoreFormState(state);
      autosaveBanner.style.display = 'none';
      showScreen('form');
      currentSection = 0;
      updateSection();
    }
  });

  document.getElementById('btn-dismiss-autosave').addEventListener('click', () => {
    SaveLoad.clearAutoSave();
    autosaveBanner.style.display = 'none';
  });

  // Suggest a save file name from the patient's name, but only while the user
  // hasn't typed one in themselves (and hasn't already saved/loaded a real file).
  const patientNameInput = document.getElementById('patient-name');
  patientNameInput.addEventListener('input', () => {
    if (SaveLoad.currentFileName) return;
    if (saveFilenameInput.value.trim()) return;
    if (patientNameInput.value.trim()) {
      saveFilenameInput.value = patientNameInput.value.trim();
    }
  });

  // Auto-save on field changes (debounced)
  let autoSaveTimer = null;
  form.addEventListener('input', () => {
    clearTimeout(autoSaveTimer);
    autoSaveTimer = setTimeout(() => SaveLoad.autoSave(), 1000);
  });
  form.addEventListener('change', () => {
    clearTimeout(autoSaveTimer);
    autoSaveTimer = setTimeout(() => SaveLoad.autoSave(), 500);
  });

  // Show autosave banner on landing if there's saved progress
  if (SaveLoad.hasAutoSave()) {
    autosaveBanner.style.display = '';
  }

  // ===== Pathway Selection =====
  document.getElementById('btn-emergency').addEventListener('click', () => {
    showScreen('form');
    currentSection = 0;
    updateSection();
  });

  document.getElementById('btn-back-landing').addEventListener('click', () => {
    showScreen('landing');
  });

  // ===== Repeatable Items =====
  document.querySelectorAll('.btn-add-item').forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.target;
      const container = document.getElementById(targetId);
      const type = btn.dataset.type || 'generic';
      const newIndex = container.children.length;

      let html = '';
      if (type === 'medication') {
        html = medicationTemplate(newIndex);
      } else if (type === 'allergy') {
        html = allergyTemplate(newIndex);
      } else if (type === 'contact') {
        html = contactTemplate(newIndex);
      } else if (type === 'doctor') {
        html = doctorTemplate(newIndex);
      } else {
        const label = btn.dataset.label || 'Item';
        html = genericTemplate(newIndex, label);
      }

      const wrapper = document.createElement('div');
      wrapper.innerHTML = html;
      const newItem = wrapper.firstElementChild;
      container.appendChild(newItem);
      attachRemoveHandler(newItem);

      // Focus the first input in the new item
      const firstInput = newItem.querySelector('input, textarea');
      if (firstInput) firstInput.focus();
    });
  });

  function genericTemplate(index, label) {
    return `
      <div class="repeatable-item" data-index="${index}">
        <div class="field-group">
          <label>${label} #${index + 1}</label>
          <textarea name="safetyItems[]" rows="3" placeholder="e.g., DO NOT use blood pressure cuff on right arm - dialysis access present, could cause permanent damage"></textarea>
        </div>
        <button type="button" class="btn-remove-item" aria-label="Remove this item" title="Remove">&times;</button>
      </div>`;
  }

  function medicationTemplate(index) {
    return `
      <div class="repeatable-item medication-item" data-index="${index}">
        <div class="field-row">
          <div class="field-group flex-2">
            <label>Medication Name</label>
            <input type="text" name="medName[]" placeholder="e.g., Gabapentin">
          </div>
          <div class="field-group flex-1">
            <label>Dose</label>
            <input type="text" name="medDose[]" placeholder="e.g., 300mg">
          </div>
          <div class="field-group flex-1">
            <label>Frequency</label>
            <input type="text" name="medFrequency[]" placeholder="e.g., 3x daily">
          </div>
        </div>
        <div class="field-row">
          <div class="field-group flex-2">
            <label>Purpose / Category</label>
            <input type="text" name="medPurpose[]" placeholder="e.g., Pain Management">
          </div>
          <div class="field-group flex-2">
            <label>Prescriber</label>
            <input type="text" name="medPrescriber[]" placeholder="e.g., Dr. Smith">
          </div>
        </div>
        <button type="button" class="btn-remove-item" aria-label="Remove this medication" title="Remove">&times;</button>
      </div>`;
  }

  function allergyTemplate(index) {
    return `
      <div class="repeatable-item allergy-item" data-index="${index}">
        <div class="field-row">
          <div class="field-group flex-2">
            <label>Allergen</label>
            <input type="text" name="allergyName[]" placeholder="e.g., Penicillin">
          </div>
          <div class="field-group flex-1">
            <label>Reaction Type</label>
            <select name="allergyReaction[]">
              <option value="">Select...</option>
              <option value="anaphylaxis">Anaphylaxis</option>
              <option value="rash">Rash / Hives</option>
              <option value="swelling">Swelling</option>
              <option value="breathing">Breathing Difficulty</option>
              <option value="nausea">Nausea / GI</option>
              <option value="other">Other</option>
            </select>
          </div>
        </div>
        <div class="field-group">
          <label>Notes / Special Circumstances</label>
          <input type="text" name="allergyNotes[]" placeholder="e.g., Documented 1995, carries EpiPen">
        </div>
        <button type="button" class="btn-remove-item" aria-label="Remove this allergy" title="Remove">&times;</button>
      </div>`;
  }

  function contactTemplate(index) {
    return `
      <div class="repeatable-item contact-item" data-index="${index}">
        <div class="field-row">
          <div class="field-group flex-2">
            <label>Name</label>
            <input type="text" name="contactName[]" placeholder="Full name">
          </div>
          <div class="field-group flex-1">
            <label>Phone</label>
            <input type="tel" name="contactPhone[]" placeholder="(555) 555-5555">
          </div>
          <div class="field-group flex-1">
            <label>Relationship</label>
            <input type="text" name="contactRelationship[]" placeholder="e.g., Sibling, Friend">
          </div>
        </div>
        <button type="button" class="btn-remove-item" aria-label="Remove this contact" title="Remove">&times;</button>
      </div>`;
  }

  function doctorTemplate(index) {
    return `
      <div class="repeatable-item doctor-item" data-index="${index}">
        <div class="field-row">
          <div class="field-group flex-2">
            <label>Doctor Name</label>
            <input type="text" name="doctorName[]" placeholder="Dr. Name">
          </div>
          <div class="field-group flex-1">
            <label>Specialty</label>
            <input type="text" name="doctorSpecialty[]" placeholder="e.g., Cardiologist">
          </div>
          <div class="field-group flex-1">
            <label>Phone</label>
            <input type="tel" name="doctorPhone[]" placeholder="(555) 555-5555">
          </div>
        </div>
        <button type="button" class="btn-remove-item" aria-label="Remove this doctor" title="Remove">&times;</button>
      </div>`;
  }

  function attachRemoveHandler(item) {
    const btn = item.querySelector('.btn-remove-item');
    if (btn) {
      btn.addEventListener('click', () => {
        const container = item.parentElement;
        item.remove();
        // Ensure at least one item remains
        if (container.children.length === 0) {
          const addBtn = container.nextElementSibling;
          if (addBtn && addBtn.classList.contains('btn-add-item')) {
            addBtn.click();
          }
        }
      });
    }
  }

  // Attach to existing remove buttons
  document.querySelectorAll('.repeatable-item').forEach(attachRemoveHandler);

  // ===== Data Collection =====
  function collectData() {
    const data = {};

    // Patient info
    data.patientName = val('patient-name');
    data.patientDob = val('patient-dob');
    data.patientPronouns = val('patient-pronouns');
    data.patientPcp = val('patient-pcp');
    data.patientSituation = val('patient-situation');

    // Safety items
    data.noSafetyItems = document.getElementById('no-safety-items').checked;
    data.safetyItems = collectArray('safetyItems[]', 'textarea').filter(Boolean);

    // Medications
    data.noMedications = document.getElementById('no-medications').checked;
    data.medications = [];
    document.querySelectorAll('.medication-item').forEach(item => {
      const name = item.querySelector('[name="medName[]"]').value.trim();
      if (!name) return;
      data.medications.push({
        name: name,
        dose: item.querySelector('[name="medDose[]"]').value.trim(),
        frequency: item.querySelector('[name="medFrequency[]"]').value.trim(),
        purpose: item.querySelector('[name="medPurpose[]"]').value.trim(),
        prescriber: item.querySelector('[name="medPrescriber[]"]').value.trim()
      });
    });

    // Allergies
    data.noAllergies = document.getElementById('no-allergies').checked;
    data.allergies = [];
    document.querySelectorAll('.allergy-item').forEach(item => {
      const name = item.querySelector('[name="allergyName[]"]').value.trim();
      if (!name) return;
      data.allergies.push({
        name: name,
        reaction: item.querySelector('[name="allergyReaction[]"]').value,
        notes: item.querySelector('[name="allergyNotes[]"]').value.trim()
      });
    });

    // Contacts (repeatable)
    data.contacts = [];
    document.querySelectorAll('.contact-item').forEach(item => {
      const name = item.querySelector('[name="contactName[]"]').value.trim();
      if (!name) return;
      data.contacts.push({
        name: name,
        phone: item.querySelector('[name="contactPhone[]"]').value.trim(),
        relationship: item.querySelector('[name="contactRelationship[]"]').value.trim()
      });
    });

    // Doctors
    data.doctors = [];
    document.querySelectorAll('.doctor-item').forEach(item => {
      const name = item.querySelector('[name="doctorName[]"]').value.trim();
      if (!name) return;
      data.doctors.push({
        name: name,
        specialty: item.querySelector('[name="doctorSpecialty[]"]').value.trim(),
        phone: item.querySelector('[name="doctorPhone[]"]').value.trim()
      });
    });

    // One Key Thing
    data.oneKeyCategory = val('one-key-category');
    data.oneKeyText = val('one-key-text');
    data.passportAuthor = val('passport-author');

    return data;
  }

  function val(id) {
    const el = document.getElementById(id);
    return el ? el.value.trim() : '';
  }

  function collectArray(name, tag) {
    return Array.from(form.querySelectorAll(`${tag}[name="${name}"]`))
      .map(el => el.value.trim());
  }

  // ===== Generate Output =====
  btnGenerate.addEventListener('click', () => {
    if (!validateCurrentSection()) return;

    const data = collectData();
    const html = HtmlGenerator.generate(data);
    document.getElementById('passport-preview').innerHTML = html;

    // Store data for DOCX generation
    screens.output._passportData = data;

    showScreen('output');
  });

  // DOCX download
  async function downloadDocx() {
    const data = screens.output._passportData;
    if (!data) return;
    try {
      await DocxGenerator.generate(data);
    } catch (err) {
      console.error('DOCX generation failed:', err);
      alert('DOCX generation failed: ' + err.message + '\n\nTry using Print / Save as PDF instead.');
    }
  }
  document.getElementById('btn-download-docx').addEventListener('click', downloadDocx);
  document.getElementById('btn-download-docx-2').addEventListener('click', downloadDocx);

  // Print
  function printPassport() {
    window.print();
  }
  document.getElementById('btn-print-html').addEventListener('click', printPassport);
  document.getElementById('btn-print-html-2').addEventListener('click', printPassport);

  // Back to form (preserves data, lets user edit any section)
  document.getElementById('btn-back-form').addEventListener('click', () => {
    showScreen('form');
    updateSection();
  });

  // Start over
  document.getElementById('btn-start-over').addEventListener('click', () => {
    if (confirm('Start over? All entered data will be cleared.')) {
      form.reset();
      SaveLoad.clearAutoSave();
      currentSection = 0;
      visitedSections.clear();
      visitedSections.add(0);
      updateSection();
      showScreen('landing');
    }
  });

  // ===== Checkbox toggles for "none" options =====
  function setupNoneToggle(checkboxId, containerId) {
    const checkbox = document.getElementById(checkboxId);
    const container = document.getElementById(containerId);
    if (!checkbox || !container) return;

    checkbox.addEventListener('change', () => {
      const items = container.querySelectorAll('input, textarea, select');
      items.forEach(el => {
        el.disabled = checkbox.checked;
      });
      container.style.opacity = checkbox.checked ? '0.4' : '1';
    });
  }

  setupNoneToggle('no-safety-items', 'safety-items');
  setupNoneToggle('no-medications', 'medication-items');
  setupNoneToggle('no-allergies', 'allergy-items');

  // ===== Keyboard Navigation =====
  document.addEventListener('keydown', (e) => {
    // Only in form screen
    if (!screens.form.classList.contains('active')) return;

    if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') {
      e.preventDefault();
      if (currentSection < totalSections - 1) {
        btnNext.click();
      } else {
        btnGenerate.click();
      }
    }
  });

  // ===== Init =====
  updateSection();

})();
