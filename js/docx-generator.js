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
      ShadingType, PageBreak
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

    // Mirrors html-generator's <h3> subsection headings (e.g. "How Pain
    // Presents" / "What To Do" inside one merged section).
    function subheading(text) {
      return new Paragraph({
        children: [new TextRun({ text: text, bold: true, size: 20, color: UJ_CHARCOAL, font: BRAND_FONT })],
        heading: HeadingLevel.HEADING_3,
        spacing: { before: 240, after: 120, line: 300, lineRule: 'auto' },
        contextualSpacing: false,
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
        ...(opts.italics ? {} : {}),
        ...(opts.alignment ? { alignment: opts.alignment } : {})
      });
    }

    function italicPara(text, opts = {}) {
      return new Paragraph({
        children: [new TextRun({ text: text, italics: true, size: opts.size || 22, font: BRAND_FONT })],
        spacing: { after: opts.spacingAfter != null ? opts.spacingAfter : 200, line: 300, lineRule: 'auto' },
        contextualSpacing: false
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

    function goldBox(text) {
      return new Paragraph({
        children: [new TextRun({ text: text, size: 22, font: BRAND_FONT })],
        spacing: { before: 120, after: 220, line: 300, lineRule: 'auto' },
        contextualSpacing: false,
        shading: { type: ShadingType.CLEAR, color: 'auto', fill: UJ_GOLDEN_TINT },
        border: {
          left: { style: BorderStyle.SINGLE, size: 12, color: UJ_GOLDEN_ORANGE }
        },
        indent: { left: 120 },
        keepLines: true
      });
    }

    // ---- Section builders (each returns an array of docx nodes, or []) ----

    // Patient name + DOB/pronouns/PCP/situation. Shared by the Comprehensive
    // front page and the Emergency document (which has no separate front
    // matter -- this is just its top).
    function buildTitleMeta() {
      const out = [new Paragraph({
        children: [new TextRun({ text: data.patientName, bold: true, size: 40, color: UJ_CHARCOAL, font: BRAND_FONT })],
        spacing: { after: 160 },
        contextualSpacing: false
      })];

      let metaParts = [];
      if (data.patientDob) metaParts.push(`DOB: ${formatDate(data.patientDob)}`);
      if (data.patientPronouns) metaParts.push(`Pronouns: ${data.patientPronouns}`);
      if (metaParts.length) out.push(para(metaParts.join('  |  '), { size: 20 }));
      if (data.patientPcp) out.push(para(`Primary Care: ${data.patientPcp}`, { size: 20 }));
      if (data.patientSituation) out.push(para(`Current Situation: ${data.patientSituation}`, { size: 20 }));
      return out;
    }

    // Combined front page for Comprehensive: bio, then a "Quick Reference"
    // label, then the full (not abbreviated) Critical Safety and Blood Draws
    // sections -- both physical-harm-prevention content that deserves full
    // detail up front, not just a summary line -- followed by the rest of
    // the at-a-glance summary (allergies, communication, primary contact,
    // one key thing). No table of contents -- this page replaces that need.
    function buildFrontMatter() {
      const out = [...buildTitleMeta(), heading('Quick Reference', HeadingLevel.HEADING_2)];
      out.push(...buildSafety());
      out.push(...buildBloodDraws());

      if (!data.noAllergies && data.allergies && data.allergies.length > 0) {
        const names = data.allergies.map(a => a.name).filter(Boolean);
        if (names.length > 0) out.push(bullet(names.join(', '), { boldPrefix: 'Allergies: ' }));
      }

      const commLine = data.commAbilities || data.commNonspeaking;
      if (commLine) out.push(bullet(commLine, { boldPrefix: 'Communication: ' }));

      if (data.contacts && data.contacts.length > 0) {
        const c = data.contacts[0];
        const rel = c.relationship ? ` (${c.relationship})` : '';
        out.push(bullet(`${c.name}${rel} - ${c.phone || ''}`, { boldPrefix: 'Primary Contact: ' }));
      }

      const oneKeyLine = data.careTeamMattersMost || data.whoKeyInsight;
      if (oneKeyLine) out.push(goldBox(oneKeyLine));

      out.push(new Paragraph({ children: [new PageBreak()] }));
      return out;
    }

    // Unheaded opening statement for the full detail document (page 2
    // onward): whatever the caregiver wrote as context, plus a fixed closing
    // line of gratitude. The rest of "Understanding & Approaching Care"
    // (translations, strategies, what matters most) lives further down,
    // grouped with the other Communication & Identity sections -- see
    // buildUnderstandingApproachingCare().
    function buildCareIntroEpigraph() {
      const translations = data.careTeamTranslationItems || [];
      const strategies = data.careTeamStrategyItems || [];
      const hasAny = data.careTeamIntro || translations.length > 0 || strategies.length > 0 || data.careTeamMattersMost;
      if (!hasAny) return [];
      const out = [];
      if (data.careTeamIntro) out.push(para(data.careTeamIntro));
      out.push(italicPara('Thank you for taking the time to understand who I am and what I need.'));
      return out;
    }

    function buildSafety() {
      if (data.noSafetyItems || !data.safetyItems || data.safetyItems.length === 0) return [];
      const out = [new Paragraph({
        children: [new TextRun({ text: '⚠ CRITICAL SAFETY INFORMATION', bold: true, size: 28, color: UJ_TERRACOTTA, font: BRAND_FONT })],
        spacing: { before: 480, after: 200 },
        contextualSpacing: false
      })];
      data.safetyItems.forEach(item => out.push(warningBox(item)));
      return out;
    }

    function buildBloodDraws() {
      if (data.noBloodDrawRestrictions) return [];
      const fields = [data.bloodDrawAvoid, data.bloodDrawPreferred, data.bloodDrawAttempts, data.bloodDrawCommunication];
      if (!fields.some(Boolean)) return [];
      const out = [heading('Blood Draws & IV Placement', HeadingLevel.HEADING_2)];
      if (data.bloodDrawAvoid) out.push(bullet(data.bloodDrawAvoid, { boldPrefix: 'Cannot use: ' }));
      if (data.bloodDrawPreferred) out.push(bullet(data.bloodDrawPreferred, { boldPrefix: 'Preferred sites / characteristics: ' }));
      if (data.bloodDrawAttempts) out.push(bullet(data.bloodDrawAttempts, { boldPrefix: 'Attempt limit: ' }));
      if (data.bloodDrawCommunication) out.push(bullet(data.bloodDrawCommunication, { boldPrefix: 'Communication needs: ' }));
      return out;
    }

    function buildMedications() {
      if (data.noMedications || !data.medications || data.medications.length === 0) return [];
      const out = [heading('Current Medications', HeadingLevel.HEADING_2)];
      const groups = groupByKey(data.medications, 'purpose');
      for (const [group, meds] of Object.entries(groups)) {
        const label = group || 'General';
        const prescriber = meds[0].prescriber ? ` (${meds[0].prescriber})` : '';
        out.push(para(`${label}${prescriber}`, { bold: true, spacingAfter: 40 }));
        meds.forEach(m => {
          let line = m.name;
          if (m.dose) line += ` ${m.dose}`;
          if (m.frequency) line += ` - ${m.frequency}`;
          out.push(bullet(line));
        });
      }
      return out;
    }

    function buildAllergies() {
      if (data.noAllergies || !data.allergies || data.allergies.length === 0) return [];
      const out = [heading('Known Allergies', HeadingLevel.HEADING_2)];
      data.allergies.forEach(a => {
        let line = '';
        if (a.reaction) line += ` - ${formatReactionLabel(a.reaction)}`;
        if (a.notes) line += ` (${a.notes})`;
        out.push(bullet(line, { boldPrefix: a.name }));
      });
      return out;
    }

    function buildMedicalConditions() {
      if (!data.conditions || data.conditions.length === 0) return [];
      const out = [heading('Medical Conditions', HeadingLevel.HEADING_2)];
      data.conditions.forEach(c => {
        out.push(bullet(c.notes ? ` - ${c.notes}` : '', { boldPrefix: c.name }));
      });
      return out;
    }

    // Merged Pain Processing + Pain Management: one heading, two labeled
    // parts -- "How Pain Presents" (the explanation) and "What To Do" (the
    // watch-for signs and interventions).
    function buildPain() {
      const processingItems = data.painProcessingItems || [];
      const signItems = data.painSignItems || [];
      const presentFields = [data.painNeurodivergence, data.painMedicationNotes];
      const doFields = [data.painLocalizedInterventions, data.painEscalatingInterventions, data.painComfortItems, data.painRepositioningProtocol, data.painKeyInsight];
      const hasPresent = processingItems.length > 0 || presentFields.some(Boolean);
      const hasDo = signItems.length > 0 || doFields.some(Boolean);
      if (!hasPresent && !hasDo) return [];

      const out = [heading('Pain Processing & Management', HeadingLevel.HEADING_2)];

      if (hasPresent) {
        out.push(subheading('How Pain Presents'));
        if (data.painNeurodivergence) out.push(para(data.painNeurodivergence));
        processingItems.forEach(i => out.push(bullet(i)));
        if (data.painMedicationNotes) out.push(bullet(data.painMedicationNotes, { boldPrefix: 'How pain medication works for me: ' }));
      }

      if (hasDo) {
        out.push(subheading('What To Do'));
        if (signItems.length > 0) {
          out.push(para('Watch for these signs:', { bold: true, spacingAfter: 40 }));
          signItems.forEach(i => out.push(bullet(i)));
        }
        if (data.painLocalizedInterventions) out.push(bullet(data.painLocalizedInterventions, { boldPrefix: 'For localized pain: ' }));
        if (data.painEscalatingInterventions) out.push(bullet(data.painEscalatingInterventions, { boldPrefix: 'For overall pain elevation: ' }));
        if (data.painComfortItems) out.push(para(data.painComfortItems));
        if (data.painRepositioningProtocol) out.push(warningBox(`CRITICAL - after any repositioning or adding supports: ${data.painRepositioningProtocol}`));
        if (data.painKeyInsight) out.push(italicPara(data.painKeyInsight));
      }

      return out;
    }

    function buildMcs() {
      if (data.noMcs) return [];
      const fields = [data.mcsFragrances, data.mcsCleaningAvoid, data.mcsCleaningSafe, data.mcsOther, data.mcsReactions];
      if (!fields.some(Boolean)) return [];
      const out = [heading('Multiple Chemical Sensitivity (MCS)', HeadingLevel.HEADING_2)];
      if (data.mcsFragrances) out.push(bullet(data.mcsFragrances, { boldPrefix: 'No fragrances: ' }));
      if (data.mcsCleaningAvoid || data.mcsCleaningSafe) {
        const line = `${data.mcsCleaningAvoid ? `AVOID ${data.mcsCleaningAvoid}` : ''}${data.mcsCleaningAvoid && data.mcsCleaningSafe ? ' | ' : ''}${data.mcsCleaningSafe ? `USE ${data.mcsCleaningSafe}` : ''}`;
        out.push(bullet(line, { boldPrefix: 'Cleaning products: ' }));
      }
      if (data.mcsOther) out.push(bullet(data.mcsOther, { boldPrefix: 'Other sensitivities: ' }));
      if (data.mcsReactions) out.push(bullet(data.mcsReactions, { boldPrefix: 'Reactions: ' }));
      return out;
    }

    // Three parts: how I communicate day-to-day, what to do if I go
    // nonspeaking, and the direct practical dos/don'ts for talking with me.
    function buildCommunication() {
      const strategyItems = data.commStrategyItems || [];
      const hasAbilities = Boolean(data.commAbilities || data.commNotAssume);
      const hasNonspeaking = Boolean(data.commNonspeaking);
      if (!hasAbilities && !hasNonspeaking && strategyItems.length === 0) return [];

      const out = [heading('Communication', HeadingLevel.HEADING_2)];

      if (hasAbilities) {
        out.push(subheading('How I Communicate'));
        if (data.commAbilities) out.push(para(data.commAbilities));
        if (data.commNotAssume) out.push(bullet(data.commNotAssume, { boldPrefix: 'What NOT to assume: ' }));
      }

      if (hasNonspeaking) {
        out.push(subheading('If I’m Nonspeaking'));
        out.push(para(data.commNonspeaking));
      }

      if (strategyItems.length > 0) {
        out.push(subheading('How To Talk With Me'));
        strategyItems.forEach(i => out.push(bullet(i)));
      }

      return out;
    }

    function buildUnderstandingApproachingCare() {
      const translations = data.careTeamTranslationItems || [];
      const strategies = data.careTeamStrategyItems || [];
      if (translations.length === 0 && strategies.length === 0 && !data.careTeamMattersMost) return [];
      const out = [heading('Understanding & Approaching Care', HeadingLevel.HEADING_2)];
      if (translations.length > 0) {
        out.push(para('What might look like "being difficult" is usually:', { bold: true, spacingAfter: 40 }));
        translations.forEach(i => out.push(bullet(i)));
      }
      if (strategies.length > 0) {
        out.push(para('I will work well with you if you:', { bold: true, spacingAfter: 40 }));
        strategies.forEach(i => out.push(bullet(i)));
      }
      if (data.careTeamMattersMost) out.push(para(data.careTeamMattersMost));
      return out;
    }

    function buildEatingSwallowing() {
      if (data.noEatingNeeds) return [];
      const fields = [data.eatingPreferences, data.eatingDental, data.eatingCurrentSituation];
      if (!fields.some(Boolean)) return [];
      const out = [heading('Eating & Swallowing', HeadingLevel.HEADING_2)];
      if (data.eatingPreferences) out.push(bullet(data.eatingPreferences, { boldPrefix: 'Preferences: ' }));
      if (data.eatingDental) out.push(bullet(data.eatingDental, { boldPrefix: 'Dental: ' }));
      if (data.eatingCurrentSituation) out.push(bullet(data.eatingCurrentSituation, { boldPrefix: 'Current situation: ' }));
      return out;
    }

    function buildHearingEngagement() {
      if (data.noHearingEngagementNeeds) return [];
      const fields = [data.hearingAidDetails, data.hearingNontypicalPatterns, data.hearingEngagementComfort];
      if (!fields.some(Boolean)) return [];
      const out = [heading('Hearing & Engagement', HeadingLevel.HEADING_2)];
      if (data.hearingAidDetails) out.push(bullet(data.hearingAidDetails, { boldPrefix: 'Hearing aids / devices: ' }));
      if (data.hearingNontypicalPatterns) out.push(bullet(data.hearingNontypicalPatterns, { boldPrefix: 'Non-typical patterns: ' }));
      if (data.hearingEngagementComfort) out.push(bullet(data.hearingEngagementComfort, { boldPrefix: 'What brings comfort / engagement: ' }));
      return out;
    }

    function buildWhoTheyAre() {
      const agitation = data.agitationMeaningItems || [];
      const cooperation = data.cooperationStrategyItems || [];
      if (!data.whoPersonality && agitation.length === 0 && cooperation.length === 0 && !data.whoKeyInsight) return [];
      const out = [heading('Who I Am', HeadingLevel.HEADING_2)];
      if (data.whoPersonality) out.push(para(data.whoPersonality));
      if (agitation.length > 0) {
        out.push(para('If I become agitated during a procedure, it might mean:', { bold: true, spacingAfter: 40 }));
        agitation.forEach(i => out.push(bullet(i)));
      }
      if (cooperation.length > 0) {
        out.push(para('How to gain my cooperation:', { bold: true, spacingAfter: 40 }));
        cooperation.forEach(i => out.push(bullet(i)));
      }
      if (data.whoKeyInsight) out.push(italicPara(data.whoKeyInsight));
      return out;
    }

    function buildTopicsEngage() {
      const interests = data.topicInterestItems || [];
      const stories = data.topicStoryItems || [];
      if (interests.length === 0 && stories.length === 0 && !data.topicWhatMightHelp) return [];
      const out = [heading('Topics That Engage Me', HeadingLevel.HEADING_2)];
      if (interests.length > 0) out.push(bullet(interests.join(', '), { boldPrefix: 'What I love: ' }));
      if (stories.length > 0) out.push(bullet(stories.join(', '), { boldPrefix: 'Stories I love to tell: ' }));
      if (data.topicWhatMightHelp) out.push(bullet(data.topicWhatMightHelp, { boldPrefix: 'What might help: ' }));
      return out;
    }

    function buildContacts() {
      const hasContacts = data.contacts && data.contacts.length > 0;
      const hasDoctors = data.doctors && data.doctors.length > 0;
      if (!hasContacts && !hasDoctors) return [];

      const out = [heading('Important Contacts', HeadingLevel.HEADING_2)];

      const contactRows = [];
      const cellMargins = { top: 60, bottom: 60, left: 80, right: 80 };
      const rowDivider = { style: BorderStyle.DASHED, size: 2, color: UJ_GRAY_LINE };
      const headerDivider = { style: BorderStyle.SINGLE, size: 8, color: UJ_TEAL };

      contactRows.push(new TableRow({
        tableHeader: true,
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
        out.push(new Table({
          rows: contactRows,
          width: { size: 100, type: WidthType.PERCENTAGE },
          borders: {
            top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER,
            insideHorizontal: NO_BORDER, insideVertical: NO_BORDER
          }
        }));
      }
      return out;
    }

    function buildSurgicalHistory() {
      const items = data.surgicalHistoryItems || [];
      if (items.length === 0) return [];
      const out = [heading('Surgical History', HeadingLevel.HEADING_2)];
      items.forEach(i => out.push(bullet(i)));
      return out;
    }

    function buildVisionHearing() {
      if (!data.visionHearingDetails) return [];
      return [heading('Vision/Hearing Details', HeadingLevel.HEADING_2), para(data.visionHearingDetails)];
    }

    function buildSafeFood() {
      const fields = [data.safeFoodWillEat, data.safeFoodWontEat, data.safeFoodPreparation];
      if (!fields.some(Boolean)) return [];
      const out = [heading('Safe Food Choices', HeadingLevel.HEADING_2)];
      if (data.safeFoodWillEat) out.push(bullet(data.safeFoodWillEat, { boldPrefix: 'Will eat: ' }));
      if (data.safeFoodWontEat) out.push(bullet(data.safeFoodWontEat, { boldPrefix: "Won't eat: " }));
      if (data.safeFoodPreparation) out.push(bullet(data.safeFoodPreparation, { boldPrefix: 'How to prepare: ' }));
      return out;
    }

    function buildMobility() {
      const fields = [data.mobilityDevices, data.mobilitySupportLevel, data.mobilityFallRisk, data.mobilityTransferProtocol];
      if (!fields.some(Boolean)) return [];
      const out = [heading('Mobility & Assistive Devices', HeadingLevel.HEADING_2)];
      if (data.mobilityDevices) out.push(bullet(data.mobilityDevices, { boldPrefix: 'Devices: ' }));
      if (data.mobilitySupportLevel) out.push(bullet(data.mobilitySupportLevel, { boldPrefix: 'Support level needed: ' }));
      if (data.mobilityFallRisk) out.push(bullet(data.mobilityFallRisk, { boldPrefix: 'Fall risk factors: ' }));
      if (data.mobilityTransferProtocol) out.push(bullet(data.mobilityTransferProtocol, { boldPrefix: 'Transfer protocol: ' }));
      return out;
    }

    function buildOneKeyThing() {
      if (!data.oneKeyText) return [];
      const out = [heading('One Key Thing', HeadingLevel.HEADING_2)];
      if (data.oneKeyCategory) out.push(para(formatCategoryLabel(data.oneKeyCategory), { bold: true, size: 20 }));
      out.push(goldBox(data.oneKeyText));
      return out;
    }

    function buildFooter(author) {
      const out = [new Paragraph({ text: '', spacing: { before: 400 } })];
      const footerParts = [`Last updated: ${today}`];
      if (author) footerParts.push(`By: ${author}`);
      out.push(para(footerParts.join('  |  '), { size: 18, spacingAfter: 80 }));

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
      out.push(new Paragraph({
        children: creditRuns,
        spacing: { after: 120, line: 300, lineRule: 'auto' },
        contextualSpacing: false
      }));
      return out;
    }

    // ---- Body ----
    if (data.pathway === 'comprehensive') {
      children.push(
        ...buildFrontMatter(),
        ...buildCareIntroEpigraph(),
        ...buildMedicalConditions(),
        ...buildMedications(),
        ...buildAllergies(),
        ...buildSurgicalHistory(),
        ...buildVisionHearing(),
        ...buildPain(),
        ...buildMcs(),
        ...buildCommunication(),
        ...buildUnderstandingApproachingCare(),
        ...buildWhoTheyAre(),
        ...buildTopicsEngage(),
        ...buildEatingSwallowing(),
        ...buildSafeFood(),
        ...buildHearingEngagement(),
        ...buildMobility(),
        ...buildContacts(),
        ...buildFooter(data.passportAuthorComp)
      );
    } else {
      // Emergency pathway: original order, unchanged.
      children.push(
        ...buildTitleMeta(),
        ...buildSafety(),
        ...buildMedications(),
        ...buildAllergies(),
        ...buildContacts(),
        ...buildOneKeyThing(),
        ...buildFooter(data.passportAuthor)
      );
    }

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

// formatDate() is a shared global defined in html-generator.js, which loads
// before this file (see index.html's script order).
