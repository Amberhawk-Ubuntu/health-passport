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

    const pronounLabel = data.patientPronouns || '';
    const sections = [];

    // ---- Header ----
    sections.push(`
      <h1>${esc(data.patientName)}</h1>
      <div class="passport-meta">
        ${data.patientDob ? `<strong>DOB:</strong> ${formatDate(data.patientDob)}` : ''}
        ${pronounLabel ? ` &nbsp;|&nbsp; <strong>Pronouns:</strong> ${esc(pronounLabel)}` : ''}
        ${data.patientPcp ? `<br><strong>Primary Care:</strong> ${esc(data.patientPcp)}` : ''}
        ${data.patientSituation ? `<br><strong>Current Situation:</strong> ${esc(data.patientSituation)}` : ''}
      </div>
    `);

    // ---- Critical Safety ----
    if (!data.noSafetyItems && data.safetyItems.length > 0) {
      let safetyHtml = '<h2 class="safety-heading">&#9888; CRITICAL SAFETY INFORMATION</h2>';
      data.safetyItems.forEach(item => {
        safetyHtml += `<div class="safety-box"><p>${esc(item)}</p></div>`;
      });
      sections.push(safetyHtml);
    }

    // ---- Medications ----
    if (!data.noMedications && data.medications.length > 0) {
      let medHtml = '<h2>Current Medications</h2>';
      // Group by purpose
      const groups = groupBy(data.medications, 'purpose');
      for (const [group, meds] of Object.entries(groups)) {
        const label = group || 'General';
        const prescriber = meds[0].prescriber ? ` (${esc(meds[0].prescriber)})` : '';
        medHtml += `<h3>${esc(label)}${prescriber}</h3><ul>`;
        meds.forEach(m => {
          let line = esc(m.name);
          if (m.dose) line += ` ${esc(m.dose)}`;
          if (m.frequency) line += ` - ${esc(m.frequency)}`;
          medHtml += `<li>${line}</li>`;
        });
        medHtml += '</ul>';
      }
      sections.push(medHtml);
    } else if (data.noMedications) {
      sections.push('<h2>Current Medications</h2><p>No current medications.</p>');
    }

    // ---- Allergies ----
    if (!data.noAllergies && data.allergies.length > 0) {
      let allergyHtml = '<h2>Known Allergies</h2><ul>';
      data.allergies.forEach(a => {
        let line = `<strong>${esc(a.name)}</strong>`;
        if (a.reaction) line += ` - ${esc(formatReaction(a.reaction))}`;
        if (a.notes) line += ` (${esc(a.notes)})`;
        allergyHtml += `<li>${line}</li>`;
      });
      allergyHtml += '</ul>';
      sections.push(allergyHtml);
    } else if (data.noAllergies) {
      sections.push('<h2>Known Allergies</h2><p>No known drug allergies (NKDA).</p>');
    }

    // ---- Emergency Contacts ----
    let contactHtml = '<h2>Important Contacts</h2>';
    contactHtml += '<table class="contacts-table"><thead><tr><th>Role</th><th>Name</th><th>Phone</th></tr></thead><tbody>';

    if (data.contacts && data.contacts.length > 0) {
      data.contacts.forEach((c, i) => {
        const label = i === 0 ? '<strong>Primary Contact</strong>' : 'Contact';
        const rel = c.relationship ? ` (${esc(c.relationship)})` : '';
        contactHtml += `<tr><td>${label}</td><td>${esc(c.name)}${rel}</td><td>${esc(c.phone || '')}</td></tr>`;
      });
    }
    if (data.doctors && data.doctors.length > 0) {
      data.doctors.forEach(d => {
        const spec = d.specialty ? esc(d.specialty) : 'Doctor';
        contactHtml += `<tr><td>${spec}</td><td>${esc(d.name)}</td><td>${esc(d.phone || '')}</td></tr>`;
      });
    }
    contactHtml += '</tbody></table>';
    sections.push(contactHtml);

    // ---- One Key Thing ----
    if (data.oneKeyText) {
      const catLabel = data.oneKeyCategory ? formatCategory(data.oneKeyCategory) : '';
      let keyHtml = '<h2>One Key Thing</h2>';
      if (catLabel) {
        keyHtml += `<p><em>${esc(catLabel)}</em></p>`;
      }
      keyHtml += `<div class="one-key-box"><p>${esc(data.oneKeyText)}</p></div>`;
      sections.push(keyHtml);
    }

    // ---- Footer ----
    sections.push(`
      <div class="passport-footer">
        <p><strong>Last updated:</strong> ${today}
        ${data.passportAuthor ? ` &nbsp;|&nbsp; <strong>By:</strong> ${esc(data.passportAuthor)}` : ''}</p>
        <div class="footer-credit">
          <img src="assets/logo-new-butterfly-color.png" alt="" class="footer-logo">
          <p><em>Created with the Health Passport tool by The Ubuntu Journey &mdash; theubuntujourney.substack.com</em></p>
        </div>
      </div>
    `);

    const wrapped = sections.map(s => `<div class="passport-section">${s}</div>`).join('');
    return `<div class="passport-doc">${wrapped}</div>`;
  }
};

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
