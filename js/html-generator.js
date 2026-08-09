/**
 * html-generator.js
 * Generates an HTML preview of the Health Passport from form data.
 * Used both for on-screen preview and print/PDF fallback.
 */

const HtmlGenerator = {
  /**
   * Build the full HTML string for the passport document.
   * @param {Object} data - Collected form data
   * @returns {string} HTML markup
   */
  generate(data) {
    const today = new Date().toLocaleDateString('en-US', {
      year: 'numeric', month: 'long', day: 'numeric'
    });

    const parts = [
      buildHeader(data)
    ];

    if (data.pathway === 'comprehensive') {
      parts.push(
        buildSafety(data),
        buildBloodDraws(data),
        buildAllergies(data),
        buildNotesForCareTeam(data),
        buildMedicalConditions(data),
        buildMedications(data),
        buildPainProcessing(data),
        buildPainManagement(data),
        buildMcs(data),
        buildSensory(data),
        buildCommunication(data),
        buildEatingSwallowing(data),
        buildHearingEngagement(data),
        buildWhoTheyAre(data),
        buildTopicsEngage(data),
        buildContacts(data),
        buildSurgicalHistory(data),
        buildVisionHearing(data),
        buildSafeFood(data),
        buildMobility(data),
        buildFooter(today, data.passportAuthorComp)
      );
    } else {
      // Emergency pathway: original order, unchanged.
      parts.push(
        buildSafety(data),
        buildMedications(data),
        buildAllergies(data),
        buildContacts(data),
        buildOneKeyThing(data),
        buildFooter(today, data.passportAuthor)
      );
    }

    const wrapped = parts.filter(Boolean).map(s => `<div class="passport-section">${s}</div>`).join('');
    return `<div class="passport-doc">${wrapped}</div>`;
  }
};

/* ===== Section builders ===== */

function buildHeader(data) {
  const pronounLabel = data.patientPronouns || '';
  const badge = data.pathway === 'comprehensive'
    ? '<p class="passport-pathway-badge">Comprehensive Health Passport</p>' : '';
  return `
    ${badge}
    <h1>${esc(data.patientName)}</h1>
    <div class="passport-meta">
      ${data.patientDob ? `<strong>DOB:</strong> ${formatDate(data.patientDob)}` : ''}
      ${pronounLabel ? ` &nbsp;|&nbsp; <strong>Pronouns:</strong> ${esc(pronounLabel)}` : ''}
      ${data.patientPcp ? `<br><strong>Primary Care:</strong> ${esc(data.patientPcp)}` : ''}
      ${data.patientSituation ? `<br><strong>Current Situation:</strong> ${esc(data.patientSituation)}` : ''}
    </div>
  `;
}

function buildSafety(data) {
  if (data.noSafetyItems || !data.safetyItems || data.safetyItems.length === 0) return '';
  let html = '<h2 class="safety-heading">&#9888; CRITICAL SAFETY INFORMATION</h2>';
  data.safetyItems.forEach(item => {
    html += `<div class="safety-box"><p>${esc(item)}</p></div>`;
  });
  return html;
}

function buildBloodDraws(data) {
  if (data.noBloodDrawRestrictions) {
    return '<h2>Blood Draws &amp; IV Placement</h2><p>Standard blood draw / IV access is fine - no restrictions.</p>';
  }
  const fields = [data.bloodDrawAvoid, data.bloodDrawPreferred, data.bloodDrawAttempts, data.bloodDrawCommunication];
  if (!fields.some(Boolean)) return '';
  let html = '<h2>Blood Draws &amp; IV Placement</h2><ul>';
  if (data.bloodDrawAvoid) html += `<li><strong>Cannot use:</strong> ${esc(data.bloodDrawAvoid)}</li>`;
  if (data.bloodDrawPreferred) html += `<li><strong>Preferred sites / characteristics:</strong> ${esc(data.bloodDrawPreferred)}</li>`;
  if (data.bloodDrawAttempts) html += `<li><strong>Attempt limit:</strong> ${esc(data.bloodDrawAttempts)}</li>`;
  if (data.bloodDrawCommunication) html += `<li><strong>Communication needs:</strong> ${esc(data.bloodDrawCommunication)}</li>`;
  html += '</ul>';
  return html;
}

function buildMedications(data) {
  if (!data.noMedications && data.medications && data.medications.length > 0) {
    let html = '<h2>Current Medications</h2>';
    const groups = groupBy(data.medications, 'purpose');
    for (const [group, meds] of Object.entries(groups)) {
      const label = group || 'General';
      const prescriber = meds[0].prescriber ? ` (${esc(meds[0].prescriber)})` : '';
      html += `<h3>${esc(label)}${prescriber}</h3><ul>`;
      meds.forEach(m => {
        let line = esc(m.name);
        if (m.dose) line += ` ${esc(m.dose)}`;
        if (m.frequency) line += ` - ${esc(m.frequency)}`;
        html += `<li>${line}</li>`;
      });
      html += '</ul>';
    }
    return html;
  } else if (data.noMedications) {
    return '<h2>Current Medications</h2><p>No current medications.</p>';
  }
  return '';
}

function buildAllergies(data) {
  if (!data.noAllergies && data.allergies && data.allergies.length > 0) {
    let html = '<h2>Known Allergies</h2><ul>';
    data.allergies.forEach(a => {
      let line = `<strong>${esc(a.name)}</strong>`;
      if (a.reaction) line += ` - ${esc(formatReaction(a.reaction))}`;
      if (a.notes) line += ` (${esc(a.notes)})`;
      html += `<li>${line}</li>`;
    });
    html += '</ul>';
    return html;
  } else if (data.noAllergies) {
    return '<h2>Known Allergies</h2><p>No known drug allergies (NKDA).</p>';
  }
  return '';
}

function buildMedicalConditions(data) {
  if (!data.conditions || data.conditions.length === 0) return '';
  let html = '<h2>Medical Conditions</h2><ul>';
  data.conditions.forEach(c => {
    let line = `<strong>${esc(c.name)}</strong>`;
    if (c.notes) line += ` - ${esc(c.notes)}`;
    html += `<li>${line}</li>`;
  });
  html += '</ul>';
  return html;
}

function buildPainProcessing(data) {
  const items = data.painProcessingItems || [];
  if (items.length === 0 && !data.painNeurodivergence && !data.painMedicationNotes) return '';
  let html = '<h2>Understanding Their Pain: Pain Processing</h2>';
  if (data.painNeurodivergence) html += `<p>${esc(data.painNeurodivergence)}</p>`;
  if (items.length > 0) {
    html += '<ul>';
    items.forEach(i => { html += `<li>${esc(i)}</li>`; });
    html += '</ul>';
  }
  if (data.painMedicationNotes) html += `<p><strong>How pain medication works for them:</strong> ${esc(data.painMedicationNotes)}</p>`;
  return html;
}

function buildPainManagement(data) {
  const signItems = data.painSignItems || [];
  const fields = [data.painLocalizedInterventions, data.painEscalatingInterventions, data.painComfortItems, data.painRepositioningProtocol, data.painKeyInsight];
  if (signItems.length === 0 && !fields.some(Boolean)) return '';
  let html = '<h2>Pain Management - Practical Guidance</h2>';
  if (signItems.length > 0) {
    html += '<p><strong>Watch for these signs:</strong></p><ul>';
    signItems.forEach(i => { html += `<li>${esc(i)}</li>`; });
    html += '</ul>';
  }
  if (data.painLocalizedInterventions) html += `<p><strong>For localized pain:</strong> ${esc(data.painLocalizedInterventions)}</p>`;
  if (data.painEscalatingInterventions) html += `<p><strong>For overall pain elevation:</strong> ${esc(data.painEscalatingInterventions)}</p>`;
  if (data.painComfortItems) html += `<p>${esc(data.painComfortItems)}</p>`;
  if (data.painRepositioningProtocol) html += `<div class="safety-box"><p><strong>CRITICAL - after any repositioning or adding supports:</strong> ${esc(data.painRepositioningProtocol)}</p></div>`;
  if (data.painKeyInsight) html += `<p><em>${esc(data.painKeyInsight)}</em></p>`;
  return html;
}

function buildMcs(data) {
  if (data.noMcs) {
    return '<h2>Multiple Chemical Sensitivity (MCS)</h2><p>No known chemical or environmental sensitivities.</p>';
  }
  const fields = [data.mcsFragrances, data.mcsCleaningAvoid, data.mcsCleaningSafe, data.mcsOther, data.mcsReactions];
  if (!fields.some(Boolean)) return '';
  let html = '<h2>Multiple Chemical Sensitivity (MCS)</h2><ul>';
  if (data.mcsFragrances) html += `<li><strong>No fragrances:</strong> ${esc(data.mcsFragrances)}</li>`;
  if (data.mcsCleaningAvoid || data.mcsCleaningSafe) {
    html += `<li><strong>Cleaning products:</strong> ${data.mcsCleaningAvoid ? `AVOID ${esc(data.mcsCleaningAvoid)}` : ''}${data.mcsCleaningAvoid && data.mcsCleaningSafe ? ' | ' : ''}${data.mcsCleaningSafe ? `USE ${esc(data.mcsCleaningSafe)}` : ''}</li>`;
  }
  if (data.mcsOther) html += `<li><strong>Other sensitivities:</strong> ${esc(data.mcsOther)}</li>`;
  if (data.mcsReactions) html += `<li><strong>Reactions:</strong> ${esc(data.mcsReactions)}</li>`;
  html += '</ul>';
  return html;
}

function buildSensory(data) {
  if (data.noSensoryNeeds) {
    return '<h2>Sensory &amp; Environmental Needs</h2><p>No specific sensory or environmental needs.</p>';
  }
  const overwhelmItems = data.sensoryOverwhelmItems || [];
  const fields = [data.sensoryLight, data.sensorySound, data.sensoryTouch, data.sensoryMovement, data.sensoryWhatHelps, data.sensoryWhatWorsens];
  if (overwhelmItems.length === 0 && !fields.some(Boolean)) return '';
  let html = '<h2>Sensory &amp; Environmental Needs</h2><ul>';
  if (data.sensoryLight) html += `<li><strong>Light:</strong> ${esc(data.sensoryLight)}</li>`;
  if (data.sensorySound) html += `<li><strong>Sound:</strong> ${esc(data.sensorySound)}</li>`;
  if (data.sensoryTouch) html += `<li><strong>Touch / texture:</strong> ${esc(data.sensoryTouch)}</li>`;
  if (data.sensoryMovement) html += `<li><strong>Movement / self-regulation:</strong> ${esc(data.sensoryMovement)}</li>`;
  html += '</ul>';
  if (overwhelmItems.length > 0) {
    html += '<p><strong>Signs of overwhelm:</strong></p><ul>';
    overwhelmItems.forEach(i => { html += `<li>${esc(i)}</li>`; });
    html += '</ul>';
  }
  if (data.sensoryWhatHelps) html += `<p><strong>What helps:</strong> ${esc(data.sensoryWhatHelps)}</p>`;
  if (data.sensoryWhatWorsens) html += `<p><strong>What makes it worse:</strong> ${esc(data.sensoryWhatWorsens)}</p>`;
  return html;
}

function buildCommunication(data) {
  const strategyItems = data.commStrategyItems || [];
  const fields = [data.commAbilities, data.commUnderStress, data.commProcessingStyle, data.commWatchFor, data.commBackupMethod, data.commDecisions];
  if (strategyItems.length === 0 && !fields.some(Boolean)) return '';
  let html = '<h2>Communication</h2>';
  if (data.commAbilities) html += `<p>${esc(data.commAbilities)}</p>`;
  if (data.commUnderStress) html += `<p><strong>Under stress:</strong> ${esc(data.commUnderStress)}</p>`;
  if (data.commProcessingStyle) html += `<p><strong>How they process information:</strong> ${esc(data.commProcessingStyle)}</p>`;
  if (data.commWatchFor) html += `<p><strong>What to watch for / what not to assume:</strong> ${esc(data.commWatchFor)}</p>`;
  if (data.commBackupMethod) html += `<p><strong>Backup communication method:</strong> ${esc(data.commBackupMethod)}</p>`;
  if (strategyItems.length > 0) {
    html += '<p><strong>How to communicate with them:</strong></p><ul>';
    strategyItems.forEach(i => { html += `<li>${esc(i)}</li>`; });
    html += '</ul>';
  }
  if (data.commDecisions) html += `<p><strong>Including them in care decisions:</strong> ${esc(data.commDecisions)}</p>`;
  return html;
}

function buildNotesForCareTeam(data) {
  const translations = data.careTeamTranslationItems || [];
  const strategies = data.careTeamStrategyItems || [];
  if (!data.careTeamIntro && translations.length === 0 && strategies.length === 0 && !data.careTeamMattersMost) return '';
  const pn = pronounForms(data);
  let html = '<h2>Understanding &amp; Approaching Care</h2>';
  if (data.careTeamIntro) html += `<p>${esc(data.careTeamIntro)}</p>`;
  if (translations.length > 0) {
    html += '<p><strong>What might look like "being difficult" is usually:</strong></p><ul>';
    translations.forEach(i => { html += `<li>${esc(i)}</li>`; });
    html += '</ul>';
  }
  if (strategies.length > 0) {
    html += `<p><strong>${capitalize(pn.subj)} will work well with you if you:</strong></p><ul>`;
    strategies.forEach(i => { html += `<li>${esc(i)}</li>`; });
    html += '</ul>';
  }
  if (data.careTeamMattersMost) html += `<p>${esc(data.careTeamMattersMost)}</p>`;
  html += `<p><em>Thank you for taking the time to understand who ${pn.subj} ${pn.plural ? 'are' : 'is'} and what ${pn.subj} ${pn.plural ? 'need' : 'needs'}.</em></p>`;
  return html;
}

function buildEatingSwallowing(data) {
  if (data.noEatingNeeds) {
    return '<h2>Eating &amp; Swallowing</h2><p>No special food needs or restrictions.</p>';
  }
  const fields = [data.eatingPreferences, data.eatingDental, data.eatingCurrentSituation];
  if (!fields.some(Boolean)) return '';
  let html = '<h2>Eating &amp; Swallowing</h2>';
  if (data.eatingPreferences) html += `<p><strong>Preferences:</strong> ${esc(data.eatingPreferences)}</p>`;
  if (data.eatingDental) html += `<p><strong>Dental:</strong> ${esc(data.eatingDental)}</p>`;
  if (data.eatingCurrentSituation) html += `<p><strong>Current situation:</strong> ${esc(data.eatingCurrentSituation)}</p>`;
  return html;
}

function buildHearingEngagement(data) {
  if (data.noHearingEngagementNeeds) {
    return '<h2>Hearing &amp; Engagement</h2><p>No assistive devices or specific engagement patterns.</p>';
  }
  const fields = [data.hearingAidDetails, data.hearingNontypicalPatterns, data.hearingEngagementComfort];
  if (!fields.some(Boolean)) return '';
  let html = '<h2>Hearing &amp; Engagement</h2>';
  if (data.hearingAidDetails) html += `<p><strong>Hearing aids / devices:</strong> ${esc(data.hearingAidDetails)}</p>`;
  if (data.hearingNontypicalPatterns) html += `<p><strong>Non-typical patterns:</strong> ${esc(data.hearingNontypicalPatterns)}</p>`;
  if (data.hearingEngagementComfort) html += `<p><strong>What brings comfort / engagement:</strong> ${esc(data.hearingEngagementComfort)}</p>`;
  return html;
}

function buildWhoTheyAre(data) {
  const agitation = data.agitationMeaningItems || [];
  const cooperation = data.cooperationStrategyItems || [];
  if (!data.whoPersonality && agitation.length === 0 && cooperation.length === 0 && !data.whoKeyInsight) return '';
  let html = '<h2>Who They Are - Working With Them</h2>';
  if (data.whoPersonality) html += `<p>${esc(data.whoPersonality)}</p>`;
  if (agitation.length > 0) {
    html += '<p><strong>If they become agitated during a procedure, it might mean:</strong></p><ul>';
    agitation.forEach(i => { html += `<li>${esc(i)}</li>`; });
    html += '</ul>';
  }
  if (cooperation.length > 0) {
    html += '<p><strong>How to gain cooperation:</strong></p><ul>';
    cooperation.forEach(i => { html += `<li>${esc(i)}</li>`; });
    html += '</ul>';
  }
  if (data.whoKeyInsight) html += `<p><em>${esc(data.whoKeyInsight)}</em></p>`;
  return html;
}

function buildTopicsEngage(data) {
  const interests = data.topicInterestItems || [];
  const stories = data.topicStoryItems || [];
  if (interests.length === 0 && stories.length === 0 && !data.topicWhatMightHelp) return '';
  let html = '<h2>Topics That Engage Them</h2>';
  if (interests.length > 0) {
    html += `<p><strong>What they love:</strong> ${interests.map(esc).join(', ')}</p>`;
  }
  if (stories.length > 0) {
    html += `<p><strong>Stories they love to tell:</strong> ${stories.map(esc).join(', ')}</p>`;
  }
  if (data.topicWhatMightHelp) html += `<p><strong>What might help:</strong> ${esc(data.topicWhatMightHelp)}</p>`;
  return html;
}

function buildContacts(data) {
  let html = '<h2>Important Contacts</h2>';
  html += '<table class="contacts-table"><thead><tr><th>Role</th><th>Name</th><th>Phone</th></tr></thead><tbody>';

  if (data.contacts && data.contacts.length > 0) {
    data.contacts.forEach((c, i) => {
      const label = i === 0 ? '<strong>Primary Contact</strong>' : 'Contact';
      const rel = c.relationship ? ` (${esc(c.relationship)})` : '';
      html += `<tr><td>${label}</td><td>${esc(c.name)}${rel}</td><td>${esc(c.phone || '')}</td></tr>`;
    });
  }
  if (data.doctors && data.doctors.length > 0) {
    data.doctors.forEach(d => {
      const spec = d.specialty ? esc(d.specialty) : 'Doctor';
      html += `<tr><td>${spec}</td><td>${esc(d.name)}</td><td>${esc(d.phone || '')}</td></tr>`;
    });
  }
  html += '</tbody></table>';
  return html;
}

function buildSurgicalHistory(data) {
  const items = data.surgicalHistoryItems || [];
  if (items.length === 0) return '';
  let html = '<h2>Surgical History</h2><ul>';
  items.forEach(i => { html += `<li>${esc(i)}</li>`; });
  html += '</ul>';
  return html;
}

function buildVisionHearing(data) {
  if (!data.visionHearingDetails) return '';
  return `<h2>Vision/Hearing Details</h2><p>${esc(data.visionHearingDetails)}</p>`;
}

function buildSafeFood(data) {
  const fields = [data.safeFoodWillEat, data.safeFoodWontEat, data.safeFoodPreparation];
  if (!fields.some(Boolean)) return '';
  let html = '<h2>Safe Food Choices</h2>';
  if (data.safeFoodWillEat) html += `<p><strong>Will eat:</strong> ${esc(data.safeFoodWillEat)}</p>`;
  if (data.safeFoodWontEat) html += `<p><strong>Won't eat:</strong> ${esc(data.safeFoodWontEat)}</p>`;
  if (data.safeFoodPreparation) html += `<p><strong>How to prepare:</strong> ${esc(data.safeFoodPreparation)}</p>`;
  return html;
}

function buildMobility(data) {
  const fields = [data.mobilityDevices, data.mobilitySupportLevel, data.mobilityFallRisk, data.mobilityTransferProtocol];
  if (!fields.some(Boolean)) return '';
  let html = '<h2>Mobility &amp; Assistive Devices</h2>';
  if (data.mobilityDevices) html += `<p><strong>Devices:</strong> ${esc(data.mobilityDevices)}</p>`;
  if (data.mobilitySupportLevel) html += `<p><strong>Support level needed:</strong> ${esc(data.mobilitySupportLevel)}</p>`;
  if (data.mobilityFallRisk) html += `<p><strong>Fall risk factors:</strong> ${esc(data.mobilityFallRisk)}</p>`;
  if (data.mobilityTransferProtocol) html += `<p><strong>Transfer protocol:</strong> ${esc(data.mobilityTransferProtocol)}</p>`;
  return html;
}

function buildOneKeyThing(data) {
  if (!data.oneKeyText) return '';
  const catLabel = data.oneKeyCategory ? formatCategory(data.oneKeyCategory) : '';
  let html = '<h2>One Key Thing</h2>';
  if (catLabel) html += `<p><em>${esc(catLabel)}</em></p>`;
  html += `<div class="one-key-box"><p>${esc(data.oneKeyText)}</p></div>`;
  return html;
}

function buildFooter(today, author) {
  return `
    <div class="passport-footer">
      <p><strong>Last updated:</strong> ${today}
      ${author ? ` &nbsp;|&nbsp; <strong>By:</strong> ${esc(author)}` : ''}</p>
      <div class="footer-credit">
        <img src="assets/logo-new-butterfly-color.png" alt="" class="footer-logo">
        <p><em>Created with the Health Passport tool by The Ubuntu Journey &mdash; theubuntujourney.substack.com</em></p>
      </div>
    </div>
  `;
}

/* ===== Helpers ===== */

function esc(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function formatDate(isoDate) {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-');
  return `${m}/${d}/${y}`;
}

function formatReaction(value) {
  const map = {
    anaphylaxis: 'Anaphylaxis',
    rash: 'Rash / Hives',
    swelling: 'Swelling',
    breathing: 'Breathing Difficulty',
    nausea: 'Nausea / GI',
    other: 'Other'
  };
  return map[value] || value;
}

function formatCategory(value) {
  const map = {
    communication: 'Communication',
    behavior: 'Behavioral Response',
    pain: 'Pain Processing',
    sensory: 'Sensory Needs',
    cooperation: 'Cooperation & Trust',
    identity: 'Who They Are',
    other: 'Other'
  };
  return map[value] || value;
}

function pronounForms(data) {
  const p = data.patientPronouns;
  if (p === 'he/him') return { subj: 'he', plural: false };
  if (p === 'she/her') return { subj: 'she', plural: false };
  return { subj: 'they', plural: true };
}

function capitalize(str) {
  return str ? str.charAt(0).toUpperCase() + str.slice(1) : str;
}

function groupBy(arr, key) {
  return arr.reduce((acc, item) => {
    const k = item[key] || '';
    (acc[k] = acc[k] || []).push(item);
    return acc;
  }, {});
}
