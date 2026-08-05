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
      HeadingLevel, AlignmentType, WidthType, BorderStyle, ImageRun,
      ShadingType
    } = docx;

    // The Ubuntu Journey brand palette (docx hex colors, no leading '#')
    const UJ_TERRACOTTA = 'C1552D';
    const UJ_GOLDEN_ORANGE = 'F4A942';
    const UJ_CHARCOAL = '2C2C2C';
    const UJ_GRAY_LINE = 'E5E5E5';
    const UJ_TEAL = '1A7B7B';
    const UJ_TERRACOTTA_TINT = 'FBEEE8';
    const UJ_GOLDEN_TINT = 'FEF6E6';
    const UJ_PAPER = 'F9F9F9';
    const BRAND_FONT = 'Arial';

    const NO_BORDER = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };

    const today = new Date().toLocaleDateString('en-US', {
      year: 'numeric', month: 'long', day: 'numeric'
    });

    const children = [];

    // ---- Helper functions ----
    function heading(text, level) {
      return new Paragraph({
        children: [new TextRun({ text: text, bold: true, size: 22, color: UJ_CHARCOAL, font: BRAND_FONT })],
        heading: level,
        spacing: { before: 480, after: 200, line: 300, lineRule: 'auto' },
        contextualSpacing: false,
        // Mirrors html-generator's `.passport-doc h2 { page-break-after: avoid }` --
        // keeps the heading glued to whatever comes right after it instead of
        // being stranded alone at the bottom of a page.
        keepNext: true
      });
    }

    function para(text, opts = {}) {
      const runs = [];
      if (opts.bold) {
        runs.push(new TextRun({ text: text, bold: true, size: opts.size || 22, font: BRAND_FONT }));
      } else {
        runs.push(new TextRun({ text: text, size: opts.size || 22, font: BRAND_FONT }));
      }
      return new Paragraph({
        children: runs,
        spacing: { after: opts.spacingAfter != null ? opts.spacingAfter : 200, line: 300, lineRule: 'auto' },
        contextualSpacing: false,
        ...(opts.alignment ? { alignment: opts.alignment } : {})
      });
    }

    function bullet(text, opts = {}) {
      const runs = [];
      if (opts.boldPrefix) {
        runs.push(new TextRun({ text: opts.boldPrefix, bold: true, size: 22, font: BRAND_FONT }));
        runs.push(new TextRun({ text: text, size: 22, font: BRAND_FONT }));
      } else {
        runs.push(new TextRun({ text: text, size: 22, font: BRAND_FONT }));
      }
      return new Paragraph({
        children: runs,
        bullet: { level: 0 },
        spacing: { after: 120, line: 300, lineRule: 'auto' },
        contextualSpacing: false
      });
    }

    function warningBox(text) {
      return new Paragraph({
        children: [
          new TextRun({ text: text, bold: true, size: 22, color: UJ_TERRACOTTA, font: BRAND_FONT })
        ],
        spacing: { before: 160, after: 220, line: 300, lineRule: 'auto' },
        contextualSpacing: false,
        shading: { type: ShadingType.CLEAR, color: 'auto', fill: UJ_TERRACOTTA_TINT },
        border: {
          top: { style: BorderStyle.SINGLE, size: 2, color: UJ_TERRACOTTA },
          bottom: { style: BorderStyle.SINGLE, size: 2, color: UJ_TERRACOTTA },
          left: { style: BorderStyle.SINGLE, size: 2, color: UJ_TERRACOTTA },
          right: { style: BorderStyle.SINGLE, size: 2, color: UJ_TERRACOTTA }
        },
        // Mirrors html-generator's `.safety-box { break-inside: avoid }` --
        // keeps a multi-line warning from splitting across a page break.
        keepLines: true
      });
    }

    // ---- Title & Meta ----
    children.push(new Paragraph({
      children: [new TextRun({ text: data.patientName, bold: true, size: 40, color: UJ_CHARCOAL, font: BRAND_FONT })],
      spacing: { after: 160 },
      contextualSpacing: false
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
        children: [new TextRun({ text: '\u26A0 CRITICAL SAFETY INFORMATION', bold: true, size: 28, color: UJ_TERRACOTTA, font: BRAND_FONT })],
        spacing: { before: 480, after: 200 },
        contextualSpacing: false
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
    const cellMargins = { top: 60, bottom: 60, left: 80, right: 80 };
    const rowDivider = { style: BorderStyle.DASHED, size: 2, color: UJ_GRAY_LINE };
    const headerDivider = { style: BorderStyle.SINGLE, size: 8, color: UJ_TEAL };

    // Header row
    contactRows.push(new TableRow({
      tableHeader: true,
      // Row-level equivalent of the html-generator's page-break handling --
      // stops Word from splitting a single row's content across a page break
      // (e.g. cutting a name or phone number in half mid-row).
      cantSplit: true,
      children: ['Role', 'Name', 'Phone'].map(h =>
        new TableCell({
          children: [new Paragraph({ children: [new TextRun({ text: h, bold: true, size: 18, color: UJ_CHARCOAL, font: BRAND_FONT })] })],
          shading: { type: ShadingType.CLEAR, color: 'auto', fill: UJ_PAPER },
          margins: cellMargins,
          borders: { top: NO_BORDER, left: NO_BORDER, right: NO_BORDER, bottom: headerDivider },
          width: { size: 33, type: WidthType.PERCENTAGE }
        })
      )
    }));

    function contactRow(role, name, phone) {
      const cellBorders = { top: NO_BORDER, left: NO_BORDER, right: NO_BORDER, bottom: rowDivider };
      return new TableRow({
        cantSplit: true,
        children: [
          new TableCell({ children: [para(role, { size: 20, spacingAfter: 0 })], margins: cellMargins, borders: cellBorders, width: { size: 33, type: WidthType.PERCENTAGE } }),
          new TableCell({ children: [para(name, { size: 20, spacingAfter: 0 })], margins: cellMargins, borders: cellBorders, width: { size: 33, type: WidthType.PERCENTAGE } }),
          new TableCell({ children: [para(phone, { size: 20, spacingAfter: 0 })], margins: cellMargins, borders: cellBorders, width: { size: 33, type: WidthType.PERCENTAGE } })
        ]
      });
    }

    if (data.contacts && data.contacts.length > 0) {
      data.contacts.forEach((c, i) => {
        const label = i === 0 ? 'Primary Contact' : 'Contact';
        const rel = c.relationship ? ` (${c.relationship})` : '';
        contactRows.push(contactRow(label, `${c.name}${rel}`, c.phone || ''));
      });
    }
    if (data.doctors) {
      data.doctors.forEach(d => {
        const spec = d.specialty || 'Doctor';
        contactRows.push(contactRow(spec, d.name, d.phone || ''));
      });
    }

    if (contactRows.length > 1) {
      children.push(new Table({
        rows: contactRows,
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: {
          top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER,
          insideHorizontal: NO_BORDER, insideVertical: NO_BORDER
        }
      }));
    }

    // ---- One Key Thing ----
    if (data.oneKeyText) {
      children.push(heading('One Key Thing', HeadingLevel.HEADING_2));
      if (data.oneKeyCategory) {
        children.push(para(formatCategoryLabel(data.oneKeyCategory), { bold: true, size: 20 }));
      }
      children.push(new Paragraph({
        children: [new TextRun({ text: data.oneKeyText, size: 22, font: BRAND_FONT })],
        spacing: { before: 120, after: 220, line: 300, lineRule: 'auto' },
        contextualSpacing: false,
        shading: { type: ShadingType.CLEAR, color: 'auto', fill: UJ_GOLDEN_TINT },
        border: {
          left: { style: BorderStyle.SINGLE, size: 12, color: UJ_GOLDEN_ORANGE }
        },
        indent: { left: 120 },
        // Mirrors html-generator's `.one-key-box { break-inside: avoid }`.
        keepLines: true
      }));
    }

    // ---- Footer ----
    children.push(new Paragraph({ text: '', spacing: { before: 400 } }));
    const footerParts = [`Last updated: ${today}`];
    if (data.passportAuthor) footerParts.push(`By: ${data.passportAuthor}`);
    children.push(para(footerParts.join('  |  '), { size: 18, spacingAfter: 80 }));

    const creditRuns = [];
    if (typeof LOGO_BASE64 !== 'undefined' && LOGO_BASE64) {
      creditRuns.push(new ImageRun({
        type: 'png',
        data: LOGO_BASE64,
        // Source image is 504x455 (not square) -- scale to preserve its aspect
        // ratio rather than squashing it into a 20x20 box.
        transformation: { width: 22, height: 20 },
        altText: { title: 'The Ubuntu Journey', description: 'The Ubuntu Journey logo', name: 'logo' }
      }));
      creditRuns.push(new TextRun({ text: '  ', font: BRAND_FONT, size: 18 }));
    }
    creditRuns.push(new TextRun({
      text: 'Created with the Health Passport tool by The Ubuntu Journey — theubuntujourney.substack.com',
      italics: true, size: 18, font: BRAND_FONT
    }));
    children.push(new Paragraph({
      children: creditRuns,
      spacing: { after: 120, line: 300, lineRule: 'auto' },
      contextualSpacing: false
    }));

    // ---- Build document ----
    const doc = new Document({
      styles: {
        default: {
          document: {
            run: { font: BRAND_FONT, size: 22 },
            paragraph: { spacing: { line: 300, lineRule: 'auto' } }
          }
        }
      },
      sections: [{
        properties: {
          page: {
            margin: { top: 1080, bottom: 1080, left: 1080, right: 1080 }
          }
        },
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
