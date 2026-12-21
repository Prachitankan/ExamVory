import crypto from 'crypto';
import { createSlotKey, extractQuestionSignatures } from './deduplication.js';
import { deriveExamGroup } from './pdfParser.js';

/**
 * Checks readiness of the Question Bank against an Exam Pattern
 * Evaluates whether enough validated questions exist across all required subjects
 */
export function checkPatternReadiness(pattern, questionBank) {
  const sections = pattern.sections || [];
  let isFullMockReady = true;
  let maxPossibleFullMocks = 9999;

  const sectionStatus = sections.map(sec => {
    const matchingQuestions = questionBank.filter(
      q => q.subject === sec.subject && q.isValidated !== false
    );

    const available = matchingQuestions.length;
    const unused = matchingQuestions.filter(q => !q.usedInMockIds || q.usedInMockIds.length === 0).length;
    const required = sec.questionCount;
    const deficit = Math.max(0, required - available);
    const possibleMocksForSection = Math.floor(available / required);

    if (deficit > 0) {
      isFullMockReady = false;
    }
    if (possibleMocksForSection < maxPossibleFullMocks) {
      maxPossibleFullMocks = possibleMocksForSection;
    }

    return {
      sectionName: sec.name,
      subject: sec.subject,
      requiredPerMock: required,
      totalAvailable: available,
      unusedAvailable: unused,
      deficit,
      isSufficient: deficit === 0,
      possibleSectionalTests: Math.floor(available / (sec.questionCount > 20 ? 20 : sec.questionCount))
    };
  });

  if (sections.length === 0 || maxPossibleFullMocks === 9999) {
    maxPossibleFullMocks = 0;
    isFullMockReady = false;
  }

  return {
    patternId: pattern.id,
    patternName: pattern.name,
    totalRequiredQuestions: pattern.totalQuestions,
    isFullMockReady,
    maxPossibleFullMocks,
    sections: sectionStatus
  };
}

/**
 * Selects questions prioritizing unused ones, with optional controlled reuse
 */
export function selectQuestionsForSection(questionsPool, count, allowReuse = false) {
  // 1. Separate into unused vs used
  const unused = questionsPool.filter(q => !q.usedInMockIds || q.usedInMockIds.length === 0);
  const used = questionsPool.filter(q => q.usedInMockIds && q.usedInMockIds.length > 0);

  // Sort used by least-used first
  used.sort((a, b) => (a.usedInMockIds?.length || 0) - (b.usedInMockIds?.length || 0));

  let selected = [];

  if (unused.length >= count) {
    // We have enough completely unused questions
    selected = unused.slice(0, count);
  } else if (allowReuse) {
    // Take all unused, and fill remainder from least-used
    selected = [...unused];
    const needed = count - selected.length;
    selected.push(...used.slice(0, needed));
  } else {
    // Not enough unused and reuse not allowed
    selected = unused.slice(0, count);
  }

  return selected;
}

/**
 * Intelligent Mock Test Generator from Question Bank
 * Can generate multiple non-overlapping Full Mocks and Sectional Drills
 */
export function generateTestsFromBank({
  pattern,
  questionBank,
  category,
  subCategories = [],
  examName = '',
  count = 1,
  testType = 'FULL', // 'FULL' | 'SECTIONAL'
  subject = '', // for SECTIONAL drills
  allowReuse = false,
  shift = 'Shift 1',
  shiftTiming = '',
  examDate = new Date().toLocaleDateString('en-GB'),
  isPYQ = false,
  examYear: customYear = null
}) {
  const generatedMocks = [];
  const modifiedQuestionIds = new Set();

  const finalExamName = examName || pattern.name || 'DSSSB Examination';
  const finalCategory = category || 'Assistant Section Officer (ASO)';
  const targetCategories = Array.isArray(subCategories) && subCategories.length > 0 ? subCategories : [finalCategory];
  
  const yearMatch = examDate.match(/[0-9]{4}/);
  const examYear = customYear || (yearMatch ? parseInt(yearMatch[0], 10) : new Date().getFullYear());

  const slug = (str) =>
    str
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

  const dateSlug = examDate.replace(/[\/\-]/g, '');

  const isSectionalTimer = Boolean(pattern.rules?.sectionalTimer || pattern.timerType === 'SECTIONAL');
  const sectionalDurationMinutes = pattern.rules?.sectionalDurationMinutes || (isSectionalTimer ? Math.round((pattern.durationMinutes || 60) / (pattern.sections?.length || 1)) : 0);
  const correctMarks = pattern.correctMarks || (pattern.examType === 'SSC' ? 2 : 1);
  const negativeMarks = pattern.negativeMarking !== undefined ? pattern.negativeMarking : (pattern.examType === 'SSC' ? 0.50 : 0.25);

  // -------------------------------------------------------------
  // Scenario 1: Generate FULL MOCK TESTS
  // -------------------------------------------------------------
  if (testType === 'FULL') {
    for (let testIdx = 1; testIdx <= count; testIdx++) {
      const mockQuestions = [];
      const mockSections = [];
      let globalQNum = 1;

      for (const secConfig of pattern.sections) {
        const pool = questionBank.filter(
          q => q.subject === secConfig.subject && q.isValidated !== false
        );

        const selected = selectQuestionsForSection(pool, secConfig.questionCount, allowReuse);

        if (selected.length < secConfig.questionCount) {
          throw new Error(
            `Insufficient questions for subject "${secConfig.subject}". Required: ${secConfig.questionCount}, Available: ${selected.length}. Full mock test #${testIdx} cannot be generated.`
          );
        }

        // Subdivide section if configured (e.g. 40 Qs into two 20-Q subsections for DSSSB)
        const subCount = secConfig.subsections || 1;
        const qPerSub = Math.ceil(secConfig.questionCount / subCount);

        for (let subIdx = 0; subIdx < subCount; subIdx++) {
          const subSlice = selected.slice(subIdx * qPerSub, (subIdx + 1) * qPerSub);
          const subName =
            subCount > 1
              ? `${secConfig.name || secConfig.subject} (Section ${subIdx + 1})`
              : (secConfig.name || secConfig.subject);

          mockSections.push(subName);

          subSlice.forEach((q, idx) => {
            const transformedQ = {
              id: q.id,
              questionNumber: globalQNum++,
              localQuestionNumber: idx + 1,
              section: subName,
              sectionNumber: subIdx + 1,
              subject: secConfig.subject,
              topic: q.topic || 'General',
              passage: q.passage || null,
              text: q.questionText,
              options: (q.options || []).map(o => o.text || o),
              correctOptionIndex: q.correctOptionIndex,
              correctOptionText: q.options?.[q.correctOptionIndex]?.text || '',
              marks: q.marks || correctMarks,
              negativeMarks: q.negativeMarks !== undefined ? q.negativeMarks : negativeMarks,
              en: {
                text: q.questionText,
                passage: q.passage || null,
                options: (q.options || []).map(o => o.text || o)
              },
              hi: {
                text: q.questionText,
                passage: q.passage || null,
                options: (q.options || []).map(o => o.text || o)
              }
            };

            mockQuestions.push(transformedQ);
            modifiedQuestionIds.add(q.id);
          });
        }
      }

      const mockId = `mock_${crypto.randomUUID()}`;
      const slotKey = createSlotKey(finalCategory, examDate, `${shift}-gen-${testIdx}`);

      const fullMock = {
        id: mockId,
        title: isPYQ
          ? `${finalExamName} Authentic PYQ Paper - ${examYear} (${shift})`
          : `${finalExamName} CBT Full Mock Paper - Test ${testIdx} (${shift})`,
        category: finalCategory,
        targetCategories,
        exam: deriveExamGroup(finalCategory),
        examYear,
        examDate,
        shift,
        shiftTiming: shiftTiming || (isSectionalTimer ? '60 Min CBT' : '09:00 AM - 11:00 AM'),
        slotKey,
        questionSignatures: extractQuestionSignatures(mockQuestions),
        mockType: 'FULL',
        durationMinutes: pattern.durationMinutes || 120,
        totalQuestions: mockQuestions.length,
        totalMarks: pattern.totalMarks || (mockQuestions.length * correctMarks),
        markingScheme: { correct: correctMarks, incorrect: -Math.abs(negativeMarks) },
        sections: mockSections,
        rules: {
          noSectionSwitch: pattern.rules?.noSectionSwitch !== false,
          sectionalTimer: isSectionalTimer,
          sectionalDurationMinutes,
          subsectionsPerSubject: Math.max(1, Number(pattern.rules?.subsectionsPerSubject || 1)),
          timerMinutes: pattern.durationMinutes || (isSectionalTimer ? 60 : 120)
        },
        isPYQ: Boolean(isPYQ),
        isSolved: true,
        status: 'PENDING_REVIEW',
        isPublished: false,
        isLive: false,
        questions: mockQuestions
      };

      generatedMocks.push(fullMock);
    }
  }

  // -------------------------------------------------------------
  // Scenario 2: Generate SECTIONAL TESTS
  // -------------------------------------------------------------
  else if (testType === 'SECTIONAL') {
    const targetSubject = subject || pattern.sections?.[0]?.subject || 'Arithmetical and Numerical Ability';
    const targetSecConfig = pattern.sections?.find(s => s.subject === targetSubject) || pattern.sections?.[0];
    
    const pool = questionBank.filter(
      q => q.subject === targetSubject && q.isValidated !== false
    );

    const secPat = pattern.sectionalPattern || {};
    const questionsPerTest = Math.max(1, Number(secPat.questionsPerTest || targetSecConfig?.questionCount || pattern.totalQuestions || 25));
    const secDuration = Math.max(1, Number(secPat.durationMinutes || targetSecConfig?.durationMinutes || sectionalDurationMinutes || 15));
    const secSubCount = Math.max(1, Number(secPat.subsections || targetSecConfig?.subsections || 1));
    const secCorrectMarks = Number(secPat.correctMarks ?? correctMarks);
    const secNegativeMarks = Math.abs(Number(secPat.negativeMarking ?? negativeMarks));
    const secIsSectionalTimer = secPat.timerType ? secPat.timerType === 'SECTIONAL' : true;
    const secNoSwitch = secPat.noSectionSwitch !== undefined ? Boolean(secPat.noSectionSwitch) : (pattern.rules?.noSectionSwitch !== false);

    for (let testIdx = 1; testIdx <= count; testIdx++) {
      const selected = selectQuestionsForSection(pool, questionsPerTest, allowReuse);

      if (selected.length < questionsPerTest) {
        throw new Error(
          `Insufficient questions for Sectional Test in "${targetSubject}". Required: ${questionsPerTest}, Available: ${selected.length}.`
        );
      }

      const secBaseName = targetSecConfig?.name || targetSubject;
      const secSections = [];
      const mockQuestions = [];
      const qPerSub = Math.ceil(selected.length / secSubCount);
      let globalIdx = 1;

      for (let subIdx = 0; subIdx < secSubCount; subIdx++) {
        const subSlice = selected.slice(subIdx * qPerSub, (subIdx + 1) * qPerSub);
        if (subSlice.length === 0) continue;
        const subName = secSubCount > 1 ? `${secBaseName} (Part ${subIdx + 1})` : secBaseName;
        secSections.push(subName);

        subSlice.forEach((q, idx) => {
          modifiedQuestionIds.add(q.id);
          mockQuestions.push({
            id: q.id,
            questionNumber: globalIdx++,
            localQuestionNumber: idx + 1,
            section: subName,
            sectionNumber: subIdx + 1,
            subject: targetSubject,
            topic: q.topic || 'General',
            passage: q.passage || null,
            text: q.questionText,
            options: (q.options || []).map(o => o.text || o),
            correctOptionIndex: q.correctOptionIndex,
            correctOptionText: q.options?.[q.correctOptionIndex]?.text || '',
            marks: secCorrectMarks,
            negativeMarks: secNegativeMarks,
            en: {
              text: q.questionText,
              passage: q.passage || null,
              options: (q.options || []).map(o => o.text || o)
            },
            hi: {
              text: q.questionText,
              passage: q.passage || null,
              options: (q.options || []).map(o => o.text || o)
            }
          });
        });
      }

      const mockId = `mock_${crypto.randomUUID()}`;
      const secMock = {
        id: mockId,
        title: `${finalExamName} - ${secBaseName} Sectional Test #${testIdx}`,
        category: finalCategory,
        targetCategories,
        exam: deriveExamGroup(finalCategory),
        examYear,
        examDate,
        shift,
        shiftTiming: `${secDuration} Min Sectional Drill`,
        mockType: 'SECTIONAL',
        durationMinutes: secDuration,
        totalQuestions: mockQuestions.length,
        totalMarks: Number((mockQuestions.length * secCorrectMarks).toFixed(2)),
        markingScheme: { correct: secCorrectMarks, incorrect: -secNegativeMarks },
        sections: secSections,
        rules: {
          noSectionSwitch: secNoSwitch,
          sectionalTimer: secIsSectionalTimer,
          sectionalDurationMinutes: secIsSectionalTimer ? secDuration : 0,
          subsectionsPerSubject: secSubCount,
          timerMinutes: secDuration
        },
        isPYQ: Boolean(isPYQ),
        isSolved: true,
        status: 'PENDING_REVIEW',
        isPublished: false,
        isLive: false,
        questions: mockQuestions
      };

      generatedMocks.push(secMock);
    }
  }

  return {
    mocks: generatedMocks,
    updatedQuestionIds: Array.from(modifiedQuestionIds)
  };
}

export default {
  checkPatternReadiness,
  selectQuestionsForSection,
  generateTestsFromBank
};
