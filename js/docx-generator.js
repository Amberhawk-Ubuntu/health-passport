/**
 * docx-generator.js
 * Generates a .docx file from the Health Passport form data using the docx library.
 */

const DocxGenerator = {
  /**
   * Generate and trigger download of the DOCX file.
   * @param {Object} data - Collected form data
   */
  async generate(data) {
    const {
      Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
      HeadingLevel, AlignmentType, WidthType, BorderStyle,
      ShadingType
    } = docx;

    const today = new Date().toLocaleDateString('en-US', {
      year: 'numeric', month: 'long', day: 'numeric'
    });

    const children = [];

    // ---- Helper functions ----
    function heading(text, level) {
      return new Paragraph({
        text: text,
        heading: level,
        spacing: { before: 300, after: 100 }
      });
    }

    function para(text, opts = {}) {
      const runs = [];
      if (opts.bold) {
        runs.push(new TextRun({ text: text, bold: true, size: opts.size || 22 }));
      } else {
        runs.push(new TextRun({ text: text, size: opts.size || 22 }));
      }
      return new Paragraph({
        children: runs,
        spacing: { after: opts.spacingAfter || 80 },
        ...(opts.alignment ? { alignment: opts.alignment } : {})
      });
    }

    function bullet(text, opts = {}) {
      const runs = [];
      if (opts.boldPrefix) {
        runs.push(new TextRun({ text: opts.boldPrefix, bold: true, size: 22 }));
        runs.push(new TextRun({ text: text, size: 22 }));
      } else {
        runs.push(new TextRun({ text: text, size: 22 }));
      }
      return new Paragraph({
        children: runs,
        bullet: { level: 0 },
        spacing: { after: 60 }
      });
    }

    function warningBox(text) {
      return new Paragraph({
        children: [
          new TextRun({ text: text, bold: true, size: 22, color: 'CC0000' })
        ],
        spacing: { before: 100, after: 100 },
        shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'FEF2F2' },
        border: {
          top: { style: BorderStyle.SINGLE, size: 1, color: 'FCA5A5' },
          bottom: { style: BorderStyle.SINGLE, size: 1, color: 'FCA5A5' },
          left: { style: BorderStyle.SINGLE, size: 1, color: 'FCA5A5' },
          right: { style: BorderStyle.SINGLE, size: 1, color: 'FCA5A5' }
        }
      });
    }

    // ---- Title & Meta ----
    children.push(new Paragraph({
      children: [new TextRun({ text: data.patientName, bold: true, size: 36 })],
      spacing: { after: 40 }
    }));

    let metaParts = [];
    if (data.patientDob) metaParts.push(`DOB: ${formatDate(data.patientDob)}`);
    if (data.patientPronouns) metaParts.push(`Pronouns: ${data.patientPronouns}`);
    if (metaParts.length) {
      children.push(para(metaParts.join('  |  '), { size: 20 }));
    }
    if (data.patientPcp) {
      children.push(para(`Primary Care: ${data.patientPcp}`, { size: 20 }));
    }
    if (data.patientSituation) {
      children.push(para(`Current Situation: ${data.patientSituation}`, { size: 20 }));
    }

    // ---- Critical Safety ----
    if (!data.noSafetyItems && data.safetyItems.length > 0) {
      children.push(new Paragraph({
        children: [new TextRun({ text: '\u26A0 CRITICAL SAFETY INFORMATION', bold: true, size: 28, color: 'CC0000' })],
        spacing: { before: 300, after: 120 },
        border: {
          bottom: { style: BorderStyle.SINGLE, size: 2, color: 'CC0000' }
        }
      }));
      data.safetyItems.forEach(item => {
        children.push(warningBox(item));
      });
    }

    // ---- Medications ----
    if (!data.noMedications && data.medications.length > 0) {
      children.push(heading('Current Medications', HeadingLevel.HEADING_2));
      const groups = groupByKey(data.medications, 'purpose');
      for (const [group, meds] of Object.entries(groups)) {
        const label = group || 'General';
        const prescriber = meds[0].prescriber ? ` (${meds[0].prescriber})` : '';
        children.push(para(`${label}${prescriber}`, { bold: true, spacingAfter: 40 }));
        meds.forEach(m => {
          let line = m.name;
          if (m.dose) line += ` ${m.dose}`;
          if (m.frequency) line += ` - ${m.frequency}`;
          children.push(bullet(line));
        });
      }
    } else if (data.noMedications) {
      children.push(heading('Current Medications', HeadingLevel.HEADING_2));
      children.push(para('No current medications.'));
    }

    // ---- Allergies ----
    if (!data.noAllergies && data.allergies.length > 0) {
      children.push(heading('Known Allergies', HeadingLevel.HEADING_2));
      data.allergies.forEach(a => {
        let line = '';
        if (a.reaction) line += ` - ${formatReactionLabel(a.reaction)}`;
        if (a.notes) line += ` (${a.notes})`;
        children.push(bullet(line, { boldPrefix: a.name }));
      });
    } else if (data.noAllergies) {
      children.push(heading('Known Allergies', HeadingLevel.HEADING_2));
      children.push(para('No known drug allergies (NKDA).'));
    }

    // ---- Emergency Contacts ----
    children.push(heading('Important Contacts', HeadingLevel.HEADING_2));

    const contactRows = [];

    // Header row
    contactRows.push(new TableRow({
      tableHeader: true,
      children: ['Role', 'Name', 'Phone'].map(h =>
        new TableCell({
          children: [new Paragraph({ children: [new TextRun({ text: h, bold: true, size: 20 })] })],
          shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F0F0F0' },
          width: { size: 33, type: WidthType.PERCENTAGE }
        })
      )
    }));

    function contactRow(role, name, phone) {
      return new TableRow({
        children: [
          new TableCell({ children: [para(role, { size: 20 })], width: { size: 33, type: WidthType.PERCENTAGE } }),
          new TableCell({ children: [para(name, { size: 20 })], width: { size: 33, type: WidthType.PERCENTAGE } }),
          new TableCell({ children: [para(phone, { size: 20 })], width: { size: 33, type: WidthType.PERCENTAGE } })
        ]
      });
    }

    if (data.contactPrimaryName) {
      const rel = data.contactPrimaryRelationship ? ` (${data.contactPrimaryRelationship})` : '';
      contactRows.push(contactRow('Primary Caregiver', `${data.contactPrimaryName}${rel}`, data.contactPrimaryPhone || ''));
    }
    if (data.contactAltName) {
      const rel = data.contactAltRelationship ? ` (${data.contactAltRelationship})` : '';
      contactRows.push(contactRow('Alternate', `${data.contactAltName}${rel}`, data.contactAltPhone || ''));
    }
    data.doctors.forEach(d => {
      const spec = d.specialty || 'Doctor';
      contactRows.push(contactRow(spec, d.name, d.phone || ''));
    });

    if (contactRows.length > 1) {
      children.push(new Table({
        rows: contactRows,
        width: { size: 100, type: WidthType.PERCENTAGE }
      }));
    }

    // ---- One Key Thing ----
    if (data.oneKeyText) {
      children.push(heading('One Key Thing', HeadingLevel.HEADING_2));
      if (data.oneKeyCategory) {
        children.push(para(formatCategoryLabel(data.oneKeyCategory), { bold: true, size: 20 }));
      }
      children.push(new Paragraph({
        children: [new TextRun({ text: data.oneKeyText, size: 22 })],
        spacing: { before: 80, after: 100 },
        shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'FFFBEB' },
        border: {
          top: { style: BorderStyle.SINGLE, size: 1, color: 'FCD34D' },
          bottom: { style: BorderStyle.SINGLE, size: 1, color: 'FCD34D' },
          left: { style: BorderStyle.SINGLE, size: 1, color: 'FCD34D' },
          right: { style: BorderStyle.SINGLE, size: 1, color: 'FCD34D' }
        }
      }));
    }

    // ---- Footer ----
    children.push(new Paragraph({ text: '', spacing: { before: 300 } }));
    const footerParts = [`Last updated: ${today}`];
    if (data.passportAuthor) footerParts.push(`By: ${data.passportAuthor}`);
    children.push(para(footerParts.join('  |  '), { size: 18 }));
    children.push(para('Created with the Health Passport tool by The Ubuntu Journey — theubuntujourney.substack.com', { size: 18 }));

    // ---- Build document ----
    const doc = new Document({
      sections: [{
        properties: {},
        children: children
      }]
    });

    const blob = await Packer.toBlob(doc);
    const fileName = `Health_Passport_${data.patientName.replace(/\s+/g, '_')}.docx`;
    saveAs(blob, fileName);
  }
};

/* ===== Helpers ===== */

function groupByKey(arr, key) {
  return arr.reduce((acc, item) => {
    const k = item[key] || '';
    (acc[k] = acc[k] || []).push(item);
    return acc;
  }, {});
}

function formatReactionLabel(value) {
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

function formatCategoryLabel(value) {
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
