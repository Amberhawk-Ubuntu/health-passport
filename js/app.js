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
    picker: document.getElementById('picker-screen'),
    form: document.getElementById('form-screen'),
    output: document.getElementById('output-screen')
  };

  function showScreen(name) {
    Object.values(screens).forEach(s => s.classList.remove('active'));
    screens[name].classList.add('active');
    window.scrollTo(0, 0);
  }

  // ===== Pathway + Section Picker =====
  // 'emergency' shows the original fixed 6-section flow, untouched: every
  // data-pathway="both" section plus the data-pathway="emergency" one,
  // unconditionally, no picker involved.
  // 'comprehensive' gates EVERY section -- both the ones shared with
  // Emergency (data-pathway="both") and the comprehensive-only ones -- by
  // the picker's selectedSectionKeys, except fieldsets marked
  // data-required="true" (currently just Patient Information), which are
  // always included so there's always at least a name on the passport.
  let currentPathway = 'emergency';
  let selectedSectionKeys = new Set();

  // save-load.js reads this back whenever it collects state, so pathway/picker
  // choices travel with saved files and autosave without threading them
  // through every save call site.
  SaveLoad.getPathwayState = () => ({ pathway: currentPathway, selectedSections: Array.from(selectedSectionKeys) });

  const CHAPTER_LABELS = {
    basics: 'Basics',
    medical: 'Medical',
    'pain-sensory': 'Pain & Sensory',
    'communication-identity': 'Communication & Identity',
    'daily-care': 'Daily Care',
    contacts: 'Contacts'
  };

  function computeActiveSections() {
    return Array.from(form.querySelectorAll('.form-section')).filter(s => {
      const pathway = s.dataset.pathway;
      if (pathway === 'emergency') return currentPathway === 'emergency';
      if (pathway === 'both' || pathway === 'comprehensive') {
        if (currentPathway === 'emergency') return pathway === 'both';
        if (s.dataset.required === 'true') return true;
        const key = s.dataset.sectionKey;
        return !key || selectedSectionKeys.has(key);
      }
      return true;
    });
  }

  function refreshSections() {
    form.querySelectorAll('.form-section.active').forEach(s => s.classList.remove('active'));
    sections = computeActiveSections();
    totalSections = sections.length;
  }

  function applyPathwayChrome() {
    const formTitle = document.getElementById('form-title');
    const btnBackLanding = document.getElementById('btn-back-landing');
    if (currentPathway === 'comprehensive') {
      formTitle.textContent = 'Comprehensive Health Passport';
      sectionNav.style.display = 'none';
      sectionSidebar.style.display = '';
      // Comprehensive's "Back" actually returns to the section picker (see
      // the btn-back-landing handler below), so say so instead of implying
      // it leaves the form entirely.
      btnBackLanding.textContent = '← Back to Section Choices';
      btnBackLanding.setAttribute('aria-label', 'Back to section choices');
    } else {
      formTitle.textContent = 'Emergency Health Passport';
      sectionNav.style.display = '';
      sectionSidebar.style.display = 'none';
      btnBackLanding.textContent = '← Back';
      btnBackLanding.setAttribute('aria-label', 'Back to start');
    }
  }

  // Builds (and keeps in sync) the vertical sidebar: one heading per chapter,
  // one clickable link per section within it, so the whole outline is visible
  // at once instead of only being discoverable by clicking Next repeatedly.
  function updateSidebar() {
    const chaptersPresent = [];
    sections.forEach(s => {
      const ch = s.dataset.chapter;
      if (ch && !chaptersPresent.includes(ch)) chaptersPresent.push(ch);
    });

    const signature = sections.map(s => s.dataset.chapter + '|' + (s.querySelector('legend') || {}).textContent).join(',');
    if (sidebarList.dataset.signature !== signature) {
      sidebarList.dataset.signature = signature;
      sidebarList.innerHTML = '';
      chaptersPresent.forEach(ch => {
        const group = document.createElement('div');
        group.className = 'sidebar-chapter';
        group.dataset.chapter = ch;

        // Chapter header: click to collapse/expand; shows a +/- indicator.
        const header = document.createElement('button');
        header.type = 'button';
        header.className = 'sidebar-chapter-header';
        const title = document.createElement('span');
        title.className = 'sidebar-chapter-title';
        title.textContent = CHAPTER_LABELS[ch] || ch;
        const toggle = document.createElement('span');
        toggle.className = 'sidebar-chapter-toggle';
        toggle.textContent = '−';
        toggle.setAttribute('aria-hidden', 'true');
        header.appendChild(title);
        header.appendChild(toggle);
        header.addEventListener('click', () => {
          const collapsed = group.classList.toggle('collapsed');
          toggle.textContent = collapsed ? '+' : '−';
        });
        group.appendChild(header);

        const sectionsWrap = document.createElement('div');
        sectionsWrap.className = 'sidebar-chapter-sections';
        sections.forEach((s, i) => {
          if (s.dataset.chapter !== ch) return;
          const legendEl = s.querySelector('legend');
          const link = document.createElement('button');
          link.type = 'button';
          link.className = 'sidebar-section-link';
          link.dataset.index = i;
          link.textContent = legendEl ? legendEl.textContent.trim() : `Section ${i + 1}`;
          link.addEventListener('click', () => {
            currentSection = i;
            updateSection();
            collapseSidebarOnMobile();
          });
          sectionsWrap.appendChild(link);
        });
        group.appendChild(sectionsWrap);

        sidebarList.appendChild(group);
      });
    }

    const currentFieldset = sections[currentSection];
    const currentChapter = currentFieldset ? currentFieldset.dataset.chapter : null;

    // Stepping into a section via Next/Previous should never leave it hidden
    // inside a chapter the caregiver collapsed earlier -- auto-expand it.
    Array.from(sidebarList.children).forEach(group => {
      if (group.dataset.chapter === currentChapter && group.classList.contains('collapsed')) {
        group.classList.remove('collapsed');
        const toggle = group.querySelector('.sidebar-chapter-toggle');
        if (toggle) toggle.textContent = '−';
      }
    });

    Array.from(sidebarList.querySelectorAll('.sidebar-section-link')).forEach(link => {
      const i = parseInt(link.dataset.index, 10);
      link.classList.toggle('active', i === currentSection);
    });

    // Keep the active link in view without yanking the pane's scroll position
    // back to the top -- scrollIntoView({block:'nearest'}) is a no-op if it's
    // already visible.
    const activeLink = sidebarList.querySelector('.sidebar-section-link.active');
    if (activeLink) activeLink.scrollIntoView({ block: 'nearest' });
  }

  function collapseSidebarOnMobile() {
    if (window.innerWidth <= 860) {
      sidebarList.classList.remove('expanded');
    }
  }

  // ===== Section Navigation =====
  const form = document.getElementById('passport-form');
  let sections = [];
  let totalSections = 0;
  let currentSection = 0;
  const visitedSections = new Set([0]);

  const btnPrev = document.getElementById('btn-prev');
  const btnNext = document.getElementById('btn-next');
  const btnGenerate = document.getElementById('btn-generate');
  const progressFill = document.getElementById('progress-fill');
  const sectionTabs = document.querySelectorAll('.section-tab');
  const sectionNav = document.getElementById('section-nav');
  const sectionSidebar = document.getElementById('section-sidebar');
  const sidebarList = document.getElementById('sidebar-list');
  const sidebarToggle = document.getElementById('sidebar-toggle');

  sidebarToggle.addEventListener('click', () => {
    sidebarList.classList.toggle('expanded');
  });

  function updateSection() {
    sections.forEach((s, i) => {
      s.classList.toggle('active', i === currentSection);
    });

    visitedSections.add(currentSection);

    btnPrev.disabled = currentSection === 0;

    const isLast = currentSection === totalSections - 1;
    btnNext.style.display = isLast ? 'none' : '';
    btnGenerate.style.display = isLast ? '' : 'none';

    const pct = totalSections ? ((currentSection + 1) / totalSections) * 100 : 0;
    progressFill.style.width = pct + '%';

    if (currentPathway === 'comprehensive') {
      updateSidebar();
    } else {
      // Flat section tabs (Emergency pathway, unchanged behavior)
      sectionTabs.forEach((tab, i) => {
        tab.classList.toggle('active', i === currentSection);
        tab.classList.toggle('visited', i !== currentSection && visitedSections.has(i));
      });
    }

    window.scrollTo(0, 0);
  }

  // Clickable section tabs (Emergency's flat nav)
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

  function enterFormForLoadedState(state) {
    currentPathway = state && state.pathway === 'comprehensive' ? 'comprehensive' : 'emergency';
    selectedSectionKeys = new Set((state && state.selectedSections) || []);
    // Reflect the restored picker choices back onto the picker checkboxes so
    // "Back" from the form shows what's actually selected.
    document.querySelectorAll('#picker-form input[type="checkbox"]').forEach(cb => {
      cb.checked = selectedSectionKeys.has(cb.dataset.sectionKey);
    });
    refreshSections();
    applyPathwayChrome();
    syncPronounOtherVisibility();
    showScreen('form');
    currentSection = 0;
    visitedSections.clear();
    visitedSections.add(0);
    updateSection();
  }

  btnLoadFile.addEventListener('click', async () => {
    const ok = await SaveLoad.importFromFile();
    if (ok) {
      if (SaveLoad.currentFileName) {
        saveFilenameInput.value = SaveLoad.currentFileName.replace(/\.json$/i, '');
        saveStatus.textContent = `Loaded from "${SaveLoad.currentFileName}". Saving will update this file.`;
      }
      enterFormForLoadedState(SaveLoad.lastLoadedState);
    }
  });

  document.getElementById('btn-resume-autosave').addEventListener('click', () => {
    const state = SaveLoad.loadAutoSave();
    if (state) {
      SaveLoad.restoreFormState(state);
      autosaveBanner.style.display = 'none';
      enterFormForLoadedState(state);
    }
  });

  document.getElementById('btn-dismiss-autosave').addEventListener('click', () => {
    SaveLoad.clearAutoSave();
    autosaveBanner.style.display = 'none';
  });

  // Suggest a save file name from the patient's first name, kept in sync as
  // they keep typing -- but only while the user hasn't overridden the
  // suggestion themselves (and hasn't already saved/loaded a real file).
  // Comparing against lastSuggestedName (rather than "is it empty") is what
  // lets the suggestion keep updating on every keystroke instead of freezing
  // after the first character, since by then the field is no longer empty.
  const patientNameInput = document.getElementById('patient-name');
  let lastSuggestedFilename = '';
  patientNameInput.addEventListener('input', () => {
    if (SaveLoad.currentFileName) return;
    const current = saveFilenameInput.value.trim();
    if (current && current !== lastSuggestedFilename) return;

    const firstName = patientNameInput.value.trim().split(/\s+/)[0] || '';
    const suggestion = firstName ? `Health Passport for ${firstName}` : '';
    saveFilenameInput.value = suggestion;
    lastSuggestedFilename = suggestion;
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
    currentPathway = 'emergency';
    selectedSectionKeys.clear();
    refreshSections();
    applyPathwayChrome();
    currentSection = 0;
    visitedSections.clear();
    visitedSections.add(0);
    showScreen('form');
    updateSection();
  });

  document.getElementById('btn-comprehensive').addEventListener('click', () => {
    // Fresh visit to the picker from the landing screen, not a mid-form
    // edit -- make sure a stale position from an earlier form session
    // doesn't leak into this one (see btn-picker-continue below).
    sectionElementBeforePickerEdit = null;
    showScreen('picker');
  });

  document.getElementById('btn-back-landing-picker').addEventListener('click', () => {
    showScreen('landing');
  });

  // Remembers which section fieldset was on-screen when the caregiver used
  // "Back to Section Choices" mid-form, so btn-picker-continue below can
  // return them to it instead of always resetting to section 0 -- editing
  // one checkbox shouldn't cost their place in a long Comprehensive form.
  // Holds an actual DOM element (stable across screens) rather than an
  // index/key, since section order/count can shift with the new selection.
  let sectionElementBeforePickerEdit = null;

  document.getElementById('btn-picker-continue').addEventListener('click', () => {
    currentPathway = 'comprehensive';
    selectedSectionKeys = new Set(
      Array.from(document.querySelectorAll('#picker-form input[type="checkbox"]:checked'))
        .map(cb => cb.dataset.sectionKey)
        .filter(Boolean)
    );
    refreshSections();
    applyPathwayChrome();

    // Only worth losing position over if the section that was active is no
    // longer part of the new selection -- otherwise land back on it.
    const preservedIndex = sectionElementBeforePickerEdit
      ? sections.indexOf(sectionElementBeforePickerEdit)
      : -1;
    if (preservedIndex !== -1) {
      currentSection = preservedIndex;
      visitedSections.add(preservedIndex);
    } else {
      currentSection = 0;
      visitedSections.clear();
      visitedSections.add(0);
    }
    sectionElementBeforePickerEdit = null;

    showScreen('form');
    updateSection();
  });

  document.getElementById('btn-back-landing').addEventListener('click', () => {
    if (currentPathway === 'comprehensive') {
      sectionElementBeforePickerEdit = sections[currentSection] || null;
      showScreen('picker');
    } else {
      showScreen('landing');
    }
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
      } else if (type === 'condition') {
        html = conditionTemplate(newIndex);
      } else {
        const label = btn.dataset.label || 'Item';
        const name = btn.dataset.name || 'genericItems[]';
        const placeholder = btn.dataset.placeholder || '';
        const field = btn.dataset.field || 'textarea';
        html = genericTemplate(newIndex, { label, name, placeholder, field });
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

  function genericTemplate(index, opts) {
    const label = opts.label || 'Item';
    const name = opts.name || 'genericItems[]';
    const placeholder = opts.placeholder || '';
    const inputHtml = opts.field === 'text'
      ? `<input type="text" name="${name}" placeholder="${placeholder}">`
      : `<textarea name="${name}" rows="2" placeholder="${placeholder}"></textarea>`;
    return `
      <div class="repeatable-item" data-index="${index}">
        <div class="field-group">
          <label>${label} #${index + 1}</label>
          ${inputHtml}
        </div>
        <button type="button" class="btn-remove-item" aria-label="Remove this item" title="Remove">&times;</button>
      </div>`;
  }

  function conditionTemplate(index) {
    return `
      <div class="repeatable-item condition-item" data-index="${index}">
        <div class="field-group">
          <label>Condition</label>
          <input type="text" name="conditionName[]" placeholder="e.g., Ehlers-Danlos Syndrome (hypermobile type)">
        </div>
        <div class="field-group">
          <label>Notes / Implications for care</label>
          <textarea name="conditionNotes[]" rows="2" placeholder="e.g., Joints dislocate easily, standard positioning may cause injury"></textarea>
        </div>
        <button type="button" class="btn-remove-item" aria-label="Remove this condition" title="Remove">&times;</button>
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
    if (data.patientPronouns === 'other') {
      data.patientPronouns = val('patient-pronouns-other').trim() || 'Other';
    }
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

    // One Key Thing (Emergency only)
    data.oneKeyCategory = val('one-key-category');
    data.oneKeyText = val('one-key-text');
    data.passportAuthor = val('passport-author');

    data.pathway = currentPathway;

    if (currentPathway === 'comprehensive') {
      // Each block below only runs if its section's picker checkbox is
      // currently selected. This has to be checked here, not just at the
      // fieldset-visibility level (computeActiveSections) -- unchecking a
      // section on the picker after it was once filled in doesn't clear the
      // now-hidden fieldset's DOM values, so reading by id unconditionally
      // would leak that stale, invisible-to-the-user data into the generated
      // passport. See CLAUDE.md's "Pathway-gating" section.
      const isSelected = key => selectedSectionKeys.has(key);

      // Blood Draws & IV Placement
      if (isSelected('blood-draws')) {
        data.noBloodDrawRestrictions = document.getElementById('no-blood-draw-restrictions').checked;
        data.bloodDrawAvoid = val('blood-draw-avoid');
        data.bloodDrawPreferred = val('blood-draw-preferred');
        data.bloodDrawAttempts = val('blood-draw-attempts');
        data.bloodDrawCommunication = val('blood-draw-communication');
      }

      // Medical Conditions
      if (isSelected('medical-conditions')) {
        data.conditions = [];
        document.querySelectorAll('.condition-item').forEach(item => {
          const name = item.querySelector('[name="conditionName[]"]').value.trim();
          if (!name) return;
          data.conditions.push({
            name: name,
            notes: item.querySelector('[name="conditionNotes[]"]').value.trim()
          });
        });
      }

      // Pain Processing & Management (one fieldset, one section key)
      if (isSelected('pain-processing')) {
        data.painProcessingItems = collectArray('painProcessingItems[]', 'textarea').filter(Boolean);
        data.painNeurodivergence = val('pain-neurodivergence');
        data.painMedicationNotes = val('pain-medication-notes');

        data.painSignItems = collectArray('painSignItems[]', 'textarea').filter(Boolean);
        data.painLocalizedInterventions = val('pain-localized-interventions');
        data.painEscalatingInterventions = val('pain-escalating-interventions');
        data.painComfortItems = val('pain-comfort-items');
        data.painRepositioningProtocol = val('pain-repositioning-protocol');
        data.painKeyInsight = val('pain-key-insight');
      }

      // Multiple Chemical Sensitivity
      if (isSelected('mcs')) {
        data.noMcs = document.getElementById('no-mcs').checked;
        data.mcsFragrances = val('mcs-fragrances');
        data.mcsCleaningAvoid = val('mcs-cleaning-avoid');
        data.mcsCleaningSafe = val('mcs-cleaning-safe');
        data.mcsOther = val('mcs-other');
        data.mcsReactions = val('mcs-reactions');
      }

      // Communication
      if (isSelected('communication')) {
        data.commAbilities = val('comm-abilities');
        data.commNotAssume = val('comm-not-assume');
        data.commNonspeaking = val('comm-nonspeaking');
        data.commStrategyItems = collectArray('commStrategyItems[]', 'textarea').filter(Boolean);
      }

      // Notes for Care Team (Understanding & Approaching Care)
      if (isSelected('notes-care-team')) {
        data.careTeamIntro = val('care-team-intro');
        data.careTeamTranslationItems = collectArray('careTeamTranslationItems[]', 'textarea').filter(Boolean);
        data.careTeamStrategyItems = collectArray('careTeamStrategyItems[]', 'textarea').filter(Boolean);
        data.careTeamMattersMost = val('care-team-matters-most');
      }

      // Who They Are
      if (isSelected('who-they-are')) {
        data.whoPersonality = val('who-personality');
        data.agitationMeaningItems = collectArray('agitationMeaningItems[]', 'textarea').filter(Boolean);
        data.cooperationStrategyItems = collectArray('cooperationStrategyItems[]', 'textarea').filter(Boolean);
        data.whoKeyInsight = val('who-key-insight');
      }

      // Topics That Engage Them
      if (isSelected('topics-engage')) {
        data.topicInterestItems = collectArray('topicInterestItems[]', 'input').filter(Boolean);
        data.topicStoryItems = collectArray('topicStoryItems[]', 'input').filter(Boolean);
        data.topicWhatMightHelp = val('topic-what-might-help');
      }

      // Eating & Swallowing
      if (isSelected('eating-swallowing')) {
        data.noEatingNeeds = document.getElementById('no-eating-needs').checked;
        data.eatingPreferences = val('eating-preferences');
        data.eatingDental = val('eating-dental');
        data.eatingCurrentSituation = val('eating-current-situation');
      }

      // Hearing & Engagement
      if (isSelected('hearing-engagement')) {
        data.noHearingEngagementNeeds = document.getElementById('no-hearing-engagement-needs').checked;
        data.hearingAidDetails = val('hearing-aid-details');
        data.hearingNontypicalPatterns = val('hearing-nontypical-patterns');
        data.hearingEngagementComfort = val('hearing-engagement-comfort');
      }

      // Passport Details (Comprehensive's own prepared-by field)
      if (isSelected('passport-details')) {
        data.passportAuthorComp = val('passport-author-comp');
      }

      // Surgical History
      if (isSelected('surgical-history')) {
        data.surgicalHistoryItems = collectArray('surgicalHistoryItems[]', 'textarea').filter(Boolean);
      }

      // Vision/Hearing Details
      if (isSelected('vision-hearing-details')) {
        data.visionHearingDetails = val('vision-hearing-details-text');
      }

      // Safe Food Choices
      if (isSelected('safe-food-choices')) {
        data.safeFoodWillEat = val('safe-food-will-eat');
        data.safeFoodWontEat = val('safe-food-wont-eat');
        data.safeFoodPreparation = val('safe-food-preparation');
      }

      // Mobility & Assistive Devices
      if (isSelected('mobility-devices')) {
        data.mobilityDevices = val('mobility-devices-text');
        data.mobilitySupportLevel = val('mobility-support-level');
        data.mobilityFallRisk = val('mobility-fall-risk');
        data.mobilityTransferProtocol = val('mobility-transfer-protocol');
      }
    }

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
      currentPathway = 'emergency';
      selectedSectionKeys.clear();
      refreshSections();
      applyPathwayChrome();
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

  // ===== "Other" pronouns text field =====
  // Shown only when "Other" is picked, so the passport can carry the actual
  // pronouns instead of the word "other" -- and re-synced after a save/load
  // restore, since restoreFormState() sets the select's value directly
  // without firing a change event.
  const pronounSelect = document.getElementById('patient-pronouns');
  const pronounOtherGroup = document.getElementById('patient-pronouns-other-group');
  function syncPronounOtherVisibility() {
    pronounOtherGroup.style.display = pronounSelect.value === 'other' ? '' : 'none';
  }
  pronounSelect.addEventListener('change', syncPronounOtherVisibility);
  syncPronounOtherVisibility();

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
  refreshSections();
  updateSection();

})();
