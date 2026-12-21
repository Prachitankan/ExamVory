// Shared helpers to resolve live Exam Patterns onto Home cards, Category Format cards, and Mock Details pages

export function resolvePatternForCategory(category, patterns = []) {
  if (!category || !Array.isArray(patterns) || patterns.length === 0) return null;

  const catNameLow = String(category.name || '').trim().toLowerCase();
  const catShortLow = String(category.shortName || '').trim().toLowerCase();
  const catGroupUp = String(category.group || '').trim().toUpperCase();

  // 1. Exact targetCategories match (highest priority)
  const exactTarget = patterns.find((p) =>
    Array.isArray(p.targetCategories) &&
    p.targetCategories.some((tc) => {
      const tcLow = String(tc || '').trim().toLowerCase();
      return tcLow && (tcLow === catNameLow || tcLow === catShortLow);
    })
  );
  if (exactTarget) return exactTarget;

  // 2. Match by examType / group (e.g. SSC, DSSSB, BANKING, RAILWAYS)
  if (catGroupUp && catGroupUp !== 'OTHER' && catGroupUp !== 'DRILLS') {
    const byGroup = patterns.find(
      (p) => String(p.examType || '').trim().toUpperCase() === catGroupUp
    );
    if (byGroup) return byGroup;
  }

  // 3. Fallback to default pattern or first pattern
  return patterns.find((p) => p.isDefault) || patterns[0] || null;
}

export function formatDurationLabel(minutes) {
  const m = Math.max(1, Math.round(Number(minutes) || 0));
  if (m >= 60 && m % 60 === 0) {
    const hrs = m / 60;
    return `${m} Min (${hrs} ${hrs === 1 ? 'Hour' : 'Hours'})`;
  }
  return `${m} Min`;
}

export function formatDurationShort(minutes) {
  const m = Math.max(1, Math.round(Number(minutes) || 0));
  if (m >= 60 && m % 60 === 0) return `${m / 60}h`;
  return `${m}m`;
}

export function getPatternSummary(pattern, category = null) {
  const group = String(pattern?.examType || category?.group || 'DSSSB').toUpperCase();
  const sections = Array.isArray(pattern?.sections) ? pattern.sections : [];
  const fullSectionsCount =
    sections.length > 0
      ? sections.length
      : group === 'BANKING'
      ? 3
      : group === 'SSC'
      ? 4
      : 5;

  const fullDurationMinutes = Math.max(
    1,
    Number(pattern?.durationMinutes) || (group === 'SSC' || group === 'BANKING' ? 60 : 120)
  );
  const fullTotalQuestions = Math.max(
    1,
    Number(pattern?.totalQuestions) ||
      (sections.length > 0
        ? sections.reduce((acc, s) => acc + Number(s.questionCount || 0), 0)
        : group === 'DSSSB'
        ? 200
        : 100)
  );
  const fullCorrectMarks =
    pattern?.correctMarks !== undefined
      ? Number(pattern.correctMarks)
      : group === 'SSC'
      ? 2
      : 1;
  const fullNegativeMarks =
    pattern?.negativeMarking !== undefined
      ? Math.abs(Number(pattern.negativeMarking))
      : group === 'SSC'
      ? 0.5
      : 0.25;
  const fullTotalMarks =
    pattern?.totalMarks !== undefined
      ? Number(pattern.totalMarks)
      : Number((fullTotalQuestions * fullCorrectMarks).toFixed(2));
  const fullTimerType =
    pattern?.timerType === 'SECTIONAL' || pattern?.rules?.sectionalTimer
      ? 'SECTIONAL'
      : 'COLLECTIVE';
  const fullSectionalDuration = Number(
    pattern?.rules?.sectionalDurationMinutes ||
      (fullTimerType === 'SECTIONAL' ? Math.round(fullDurationMinutes / fullSectionsCount) : 0)
  );
  const fullNoSectionSwitch =
    pattern?.rules?.noSectionSwitch !== undefined
      ? Boolean(pattern.rules.noSectionSwitch)
      : true;
  const fullSubsectionsPerSubject = Math.max(
    1,
    Number(pattern?.rules?.subsectionsPerSubject || (group === 'DSSSB' ? 2 : 1))
  );

  // Sectional Pattern (explicitly configured or safely derived)
  const sp = pattern?.sectionalPattern || {};
  const sectionalDurationMinutes = Math.max(
    1,
    Number(sp.durationMinutes) ||
      (fullTimerType === 'SECTIONAL' && fullSectionalDuration > 0
        ? fullSectionalDuration
        : group === 'DSSSB'
        ? 24
        : Math.max(10, Math.round(fullDurationMinutes / fullSectionsCount)))
  );
  const sectionalQuestionsPerTest = Math.max(
    1,
    Number(sp.questionsPerTest) ||
      (sections[0]?.questionCount ? Number(sections[0].questionCount) : group === 'DSSSB' ? 40 : 25)
  );
  const sectionalSubsections = Math.max(
    1,
    Number(sp.subsections) || (group === 'DSSSB' ? 2 : 1)
  );
  const sectionalCorrectMarks =
    sp.correctMarks !== undefined ? Number(sp.correctMarks) : fullCorrectMarks;
  const sectionalNegativeMarks =
    sp.negativeMarking !== undefined ? Math.abs(Number(sp.negativeMarking)) : fullNegativeMarks;
  const sectionalTimerType =
    sp.timerType === 'SECTIONAL'
      ? 'SECTIONAL'
      : sp.timerType === 'COLLECTIVE'
      ? 'COLLECTIVE'
      : fullTimerType;
  const sectionalNoSectionSwitch =
    sp.noSectionSwitch !== undefined ? Boolean(sp.noSectionSwitch) : fullNoSectionSwitch;

  const qPerPart = Math.round(sectionalQuestionsPerTest / sectionalSubsections);
  const sectionalPartLabel =
    sectionalSubsections > 1
      ? `${sectionalSubsections} Parts (${qPerPart} + ${sectionalQuestionsPerTest - qPerPart * (sectionalSubsections - 1)} Qs)`
      : `${sectionalQuestionsPerTest} Qs (Single Section)`;

  return {
    patternName: pattern?.name || `${group} Exam Pattern`,
    examType: group,
    fullDurationMinutes,
    fullTotalQuestions,
    fullSectionsCount,
    fullTotalMarks,
    fullCorrectMarks,
    fullNegativeMarks,
    fullTimerType,
    fullSectionalDuration,
    fullNoSectionSwitch,
    fullSubsectionsPerSubject,
    sectionalDurationMinutes,
    sectionalQuestionsPerTest,
    sectionalSubsections,
    sectionalPartLabel,
    sectionalCorrectMarks,
    sectionalNegativeMarks,
    sectionalTimerType,
    sectionalNoSectionSwitch
  };
}
