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

    let frontMatterHtml = '';
    const parts = [];

    if (data.pathway === 'comprehensive') {
      frontMatterHtml = `<div class="passport-section quick-reference-page">${buildFrontMatter(data)}</div>`;
      parts.push(
        buildCareIntroEpigraph(data),
        buildMedicalConditions(data),
        buildMedications(data),
        buildAllergies(data),
        buildSurgicalHistory(data),
        buildVisionHearing(data),
        buildPain(data),
        buildMcs(data),
        buildCommunication(data),
        buildUnderstandingApproachingCare(data),
        buildWhoTheyAre(data),
        buildTopicsEngage(data),
        buildEatingSwallowing(data),
        buildSafeFood(data),
        buildHearingEngagement(data),
        buildMobility(data),
        buildContacts(data),
        buildFooter(today, data.passportAuthorComp)
      );
    } else {
      // Emergency pathway: original order, unchanged.
      parts.push(
        buildHeader(data),
        buildSafety(data),
        buildMedications(data),
        buildAllergies(data),
        buildContacts(data),
        buildOneKeyThing(data),
        buildFooter(today, data.passportAuthor)
      );
    }

    const wrapped = parts.filter(Boolean).map(s => `<div class="passport-section">${s}</div>`).join('');
    return `<div class="passport-doc">${frontMatterHtml}${wrapped}</div>`;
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

// Combined front page for Comprehensive: bio header, then a "Quick Reference"
// label, then the full (not abbreviated) Critical Safety and Blood Draws
// sections -- both physical-harm-prevention content that deserves full
// detail up front, not just a summary line -- followed by the rest of the
// at-a-glance summary (allergies, communication, primary contact, one key
// thing). No table of contents -- this page replaces that need.
function buildFrontMatter(data) {
  let html = buildHeader(data);
  html += '<h2>Quick Reference</h2>';
  html += buildSafety(data);
  html += buildBloodDraws(data);

  let summary = '';
  if (!data.noAllergies && data.allergies && data.allergies.length > 0) {
    const names = data.allergies.map(a => a.name).filter(Boolean);
    if (names.length > 0) summary += `<p><strong>Allergies:</strong> ${names.map(esc).join(', ')}</p>`;
  }

  const commLine = data.commAbilities || data.commNonspeaking;
  if (commLine) {
    summary += `<p><strong>Communication:</strong> ${esc(commLine)}</p>`;
  }

  if (data.contacts && data.contacts.length > 0) {
    const c = data.contacts[0];
    const rel = c.relationship ? ` (${esc(c.relationship)})` : '';
    summary += `<p><strong>Primary Contact:</strong> ${esc(c.name)}${rel} - ${esc(c.phone || '')}</p>`;
  }

  const oneKeyLine = data.careTeamMattersMost || data.whoKeyInsight;
  if (oneKeyLine) {
    summary += `<div class="one-key-box"><p><strong>One key thing:</strong> ${esc(oneKeyLine)}</p></div>`;
  }

  html += summary;
  return html;
}

// Unheaded opening statement for the full detail document (page 2 onward):
// whatever the caregiver wrote as context, plus a fixed closing line of
// gratitude. The rest of "Understanding & Approaching Care" (translations,
// strategies, what matters most) lives further down, grouped with the other
// Communication & Identity sections -- see buildUnderstandingApproachingCare().
function buildCareIntroEpigraph(data) {
  const translations = data.careTeamTranslationItems || [];
  const strategies = data.careTeamStrategyItems || [];
  const hasAny = data.careTeamIntro || translations.length > 0 || strategies.length > 0 || data.careTeamMattersMost;
  if (!hasAny) return '';
  let html = '';
  if (data.careTeamIntro) html += `<p>${esc(data.careTeamIntro)}</p>`;
  html += '<p><em>Thank you for taking the time to understand who I am and what I need.</em></p>';
  return html;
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
  if (data.noBloodDrawRestrictions) return '';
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
  if (data.noMedications || !data.medications || data.medications.length === 0) return '';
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
}

function buildAllergies(data) {
  if (data.noAllergies || !data.allergies || data.allergies.length === 0) return '';
  let html = '<h2>Known Allergies</h2><ul>';
  data.allergies.forEach(a => {
    let line = `<strong>${esc(a.name)}</strong>`;
    if (a.reaction) line += ` - ${esc(formatReaction(a.reaction))}`;
    if (a.notes) line += ` (${esc(a.notes)})`;
    html += `<li>${line}</li>`;
  });
  html += '</ul>';
  return html;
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

// Merged Pain Processing + Pain Management: one section, two labeled parts --
// "How Pain Presents" (the explanation) and "What To Do" (the watch-for
// signs and interventions) -- so it doesn't read as two sections saying the
// same thing.
function buildPain(data) {
  const processingItems = data.painProcessingItems || [];
  const signItems = data.painSignItems || [];
  const presentFields = [data.painNeurodivergence, data.painMedicationNotes];
  const doFields = [data.painLocalizedInterventions, data.painEscalatingInterventions, data.painComfortItems, data.painRepositioningProtocol, data.painKeyInsight];
  const hasPresent = processingItems.length > 0 || presentFields.some(Boolean);
  const hasDo = signItems.length > 0 || doFields.some(Boolean);
  if (!hasPresent && !hasDo) return '';

  let html = '<h2>Pain Processing &amp; Management</h2>';

  if (hasPresent) {
    html += '<h3>How Pain Presents</h3>';
    if (data.painNeurodivergence) html += `<p>${esc(data.painNeurodivergence)}</p>`;
    if (processingItems.length > 0) {
      html += '<ul>';
      processingItems.forEach(i => { html += `<li>${esc(i)}</li>`; });
      html += '</ul>';
    }
    if (data.painMedicationNotes) html += `<p><strong>How pain medication works for me:</strong> ${esc(data.painMedicationNotes)}</p>`;
  }

  if (hasDo) {
    html += '<h3>What To Do</h3>';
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
  }

  return html;
}

function buildMcs(data) {
  if (data.noMcs) return '';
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

// Three parts: how I communicate day-to-day, what to do if I go nonspeaking,
// and the direct practical dos/don'ts for talking with me.
function buildCommunication(data) {
  const strategyItems = data.commStrategyItems || [];
  const hasAbilities = Boolean(data.commAbilities || data.commNotAssume);
  const hasNonspeaking = Boolean(data.commNonspeaking);
  if (!hasAbilities && !hasNonspeaking && strategyItems.length === 0) return '';

  let html = '<h2>Communication</h2>';

  if (hasAbilities) {
    html += '<h3>How I Communicate</h3>';
    if (data.commAbilities) html += `<p>${esc(data.commAbilities)}</p>`;
    if (data.commNotAssume) html += `<p><strong>What NOT to assume:</strong> ${esc(data.commNotAssume)}</p>`;
  }

  if (hasNonspeaking) {
    html += '<h3>If I’m Nonspeaking</h3>';
    html += `<p>${esc(data.commNonspeaking)}</p>`;
  }

  if (strategyItems.length > 0) {
    html += '<h3>How To Talk With Me</h3><ul>';
    strategyItems.forEach(i => { html += `<li>${esc(i)}</li>`; });
    html += '</ul>';
  }

  return html;
}

// Title + the rest of Understanding & Approaching Care (translations,
// strategies, what matters most) -- the intro sentence and closing gratitude
// line live up front instead, as the opening epigraph of the full document.
// This is where the section actually sits in the form (Communication &
// Identity chapter); it's grouped here in the output too, not up near
// Allergies where it used to render.
function buildUnderstandingApproachingCare(data) {
  const translations = data.careTeamTranslationItems || [];
  const strategies = data.careTeamStrategyItems || [];
  if (translations.length === 0 && strategies.length === 0 && !data.careTeamMattersMost) return '';
  let html = '<h2>Understanding &amp; Approaching Care</h2>';
  if (translations.length > 0) {
    html += '<p><strong>What might look like "being difficult" is usually:</strong></p><ul>';
    translations.forEach(i => { html += `<li>${esc(i)}</li>`; });
    html += '</ul>';
  }
  if (strategies.length > 0) {
    html += '<p><strong>I will work well with you if you:</strong></p><ul>';
    strategies.forEach(i => { html += `<li>${esc(i)}</li>`; });
    html += '</ul>';
  }
  if (data.careTeamMattersMost) html += `<p>${esc(data.careTeamMattersMost)}</p>`;
  return html;
}

function buildEatingSwallowing(data) {
  if (data.noEatingNeeds) return '';
  const fields = [data.eatingPreferences, data.eatingDental, data.eatingCurrentSituation];
  if (!fields.some(Boolean)) return '';
  let html = '<h2>Eating &amp; Swallowing</h2>';
  if (data.eatingPreferences) html += `<p><strong>Preferences:</strong> ${esc(data.eatingPreferences)}</p>`;
  if (data.eatingDental) html += `<p><strong>Dental:</strong> ${esc(data.eatingDental)}</p>`;
  if (data.eatingCurrentSituation) html += `<p><strong>Current situation:</strong> ${esc(data.eatingCurrentSituation)}</p>`;
  return html;
}

function buildHearingEngagement(data) {
  if (data.noHearingEngagementNeeds) return '';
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
  let html = '<h2>Who I Am</h2>';
  if (data.whoPersonality) html += `<p>${esc(data.whoPersonality)}</p>`;
  if (agitation.length > 0) {
    html += '<p><strong>If I become agitated during a procedure, it might mean:</strong></p><ul>';
    agitation.forEach(i => { html += `<li>${esc(i)}</li>`; });
    html += '</ul>';
  }
  if (cooperation.length > 0) {
    html += '<p><strong>How to gain my cooperation:</strong></p><ul>';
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
  let html = '<h2>Topics That Engage Me</h2>';
  if (interests.length > 0) {
    html += `<p><strong>What I love:</strong> ${interests.map(esc).join(', ')}</p>`;
  }
  if (stories.length > 0) {
    html += `<p><strong>Stories I love to tell:</strong> ${stories.map(esc).join(', ')}</p>`;
  }
  if (data.topicWhatMightHelp) html += `<p><strong>What might help:</strong> ${esc(data.topicWhatMightHelp)}</p>`;
  return html;
}

function buildContacts(data) {
  const hasContacts = data.contacts && data.contacts.length > 0;
  const hasDoctors = data.doctors && data.doctors.length > 0;
  if (!hasContacts && !hasDoctors) return '';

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

function groupBy(arr, key) {
  return arr.reduce((acc, item) => {
    const k = item[key] || '';
    (acc[k] = acc[k] || []).push(item);
    return acc;
  }, {});
}
