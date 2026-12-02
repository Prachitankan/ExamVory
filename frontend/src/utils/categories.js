// Multi-Exam Categories Configuration & Helper Utilities
// Supports All Major Indian Competitive Exams: DSSSB, SSC, Railways (RRB), Banking, & Sectional Drills

export const DSSSB_EXAM_CATEGORIES = [
  {
    id: "aso",
    slug: "aso",
    group: "DSSSB",
    name: "Assistant Section Officer (ASO)",
    shortName: "ASO",
    department: "Delhi Secretariat / Services Dept",
    postCodes: "Post Code 801/24 & 802/23",
    cadre: "Group B Non-Gazetted",
    description: "Delhi Secretariat administrative and executive officer posts. 200/100 Marks CBT exam with General Awareness, Reasoning, Quant, Hindi, and English.",
    accentColor: "#818cf8", // Indigo
    badgeColor: "rgba(99, 102, 241, 0.2)",
    icon: "ShieldCheck",
    totalVacancies: "1,200+ Posts"
  },
  {
    id: "dass-ldc",
    slug: "dass-ldc",
    group: "DSSSB",
    name: "DASS Grade II / IV (LDC / Jr. Assistant)",
    shortName: "DASS Gr-II/IV",
    department: "Services Department, Govt. of NCT Delhi",
    postCodes: "Post Code 802/23 & 804/24",
    cadre: "Ministerial Cadre",
    description: "Executive clerical & ministerial positions across Delhi Govt departments. High-speed typing and CBT paper simulation.",
    accentColor: "#38bdf8", // Sky Blue
    badgeColor: "rgba(56, 189, 248, 0.2)",
    icon: "FileSpreadsheet",
    totalVacancies: "2,354 Posts"
  },
  {
    id: "tgt",
    slug: "tgt",
    group: "DSSSB",
    name: "TGT (Trained Graduate Teacher)",
    shortName: "TGT",
    department: "Directorate of Education (DoE) & NDMC",
    postCodes: "Post Code 803/24 - 811/24",
    cadre: "Teaching Cadre (Secondary)",
    description: "Trained Graduate Teacher for Natural Science, Maths, Social Science, Hindi, English, and Sanskrit.",
    accentColor: "#34d399", // Emerald
    badgeColor: "rgba(52, 211, 153, 0.2)",
    icon: "GraduationCap",
    totalVacancies: "5,118 Posts"
  },
  {
    id: "pgt",
    slug: "pgt",
    group: "DSSSB",
    name: "PGT (Post Graduate Teacher)",
    shortName: "PGT",
    department: "Directorate of Education, Delhi",
    postCodes: "Post Code 804/23 & 805/23",
    cadre: "Teaching Cadre (Senior Secondary)",
    description: "Post Graduate Teachers for Class 11-12 across humanities, commerce, and science streams with 300 marks CBT syllabus.",
    accentColor: "#a855f7", // Purple
    badgeColor: "rgba(168, 85, 247, 0.2)",
    icon: "BookOpenCheck",
    totalVacancies: "297 Posts"
  },
  {
    id: "prt-nursery",
    slug: "prt-nursery",
    group: "DSSSB",
    name: "PRT / Nursery Teacher (Primary)",
    shortName: "PRT / Nursery",
    department: "MCD, DoE & NDMC Schools",
    postCodes: "Post Code 817/23 & 818/23",
    cadre: "Primary Teaching Cadre",
    description: "Primary Assistant Teacher and Assistant Teacher (Nursery) with Child Development, Pedagogy, and Subject Competencies.",
    accentColor: "#f472b6", // Pink/Rose
    badgeColor: "rgba(244, 114, 182, 0.2)",
    icon: "Baby",
    totalVacancies: "1,455 Posts"
  },
  {
    id: "special-education",
    slug: "special-education",
    group: "DSSSB",
    name: "Special Education Teacher",
    shortName: "Special Edu",
    department: "Inclusive Education Branch, DoE",
    postCodes: "Post Code 810/23 & 811/23",
    cadre: "Special Education Cadre",
    description: "Specialized educators for differently-abled and inclusive classroom instruction across Delhi government schools.",
    accentColor: "#fbbf24", // Amber
    badgeColor: "rgba(251, 191, 36, 0.2)",
    icon: "HeartHandshake",
    totalVacancies: "587 Posts"
  },
  {
    id: "warder-matron",
    slug: "warder-matron",
    group: "DSSSB",
    name: "Warder / Matron (Prisons)",
    shortName: "Warder / Matron",
    department: "Delhi Prisons Dept (Tihar, Rohini, Mandoli)",
    postCodes: "Post Code 113/23 & 114/23",
    cadre: "Uniformed Force",
    description: "Security and custodial staff for Delhi high-security prison complexes. Physical fitness test followed by CBT test.",
    accentColor: "#f97316", // Orange
    badgeColor: "rgba(249, 115, 22, 0.2)",
    icon: "ShieldAlert",
    totalVacancies: "671 Posts"
  },
  {
    id: "statistical-assistant",
    slug: "statistical-assistant",
    group: "DSSSB",
    name: "Statistical Assistant",
    shortName: "Stat Assistant",
    department: "Planning Department, Govt. of NCT Delhi",
    postCodes: "Post Code 60/23",
    cadre: "Statistical & Planning Cadre",
    description: "Statistical analysis, surveys, census data compiling, and data modeling for Delhi state economic planning.",
    accentColor: "#22d3ee", // Cyan
    badgeColor: "rgba(34, 211, 238, 0.2)",
    icon: "BarChart3",
    totalVacancies: "244 Posts"
  },
  {
    id: "welfare-officer",
    slug: "welfare-officer",
    group: "DSSSB",
    name: "Welfare Officer / Probation Officer",
    shortName: "Welfare Officer",
    department: "Dept of Social Welfare & Women and Child Development",
    postCodes: "Post Code 801/23",
    cadre: "Social & Child Welfare",
    description: "Superintendence of children homes, probation monitoring, family counseling, and prisoner rehabilitation programs.",
    accentColor: "#10b981", // Teal/Emerald
    badgeColor: "rgba(16, 185, 129, 0.2)",
    icon: "Users2",
    totalVacancies: "80 Posts"
  },
  {
    id: "patwari-head-clerk",
    slug: "patwari-head-clerk",
    group: "DSSSB",
    name: "Patwari / Head Clerk",
    shortName: "Patwari / Clerk",
    department: "Delhi Urban Shelter Improvement Board (DUSIB)",
    postCodes: "Post Code 48/21 & 46/21",
    cadre: "Revenue & Administration",
    description: "Revenue land records, municipal records maintenance, and senior administrative clerical coordination in Delhi.",
    accentColor: "#eab308", // Yellow
    badgeColor: "rgba(234, 179, 8, 0.2)",
    icon: "Landmark",
    totalVacancies: "115 Posts"
  },
  {
    id: "nursing-pharmacist",
    slug: "nursing-pharmacist",
    group: "DSSSB",
    name: "Nursing Officer / Pharmacist",
    shortName: "Nursing / Pharma",
    department: "Health & Family Welfare Dept, Delhi Govt Hospitals",
    postCodes: "Post Code 02/24 & 03/24",
    cadre: "Healthcare Cadre",
    description: "Staff Nurse, Nursing Officer, and Pharmacist dispensing roles across Delhi major hospitals (LNJP, GTB, DDU).",
    accentColor: "#ec4899", // Rose
    badgeColor: "rgba(236, 72, 153, 0.2)",
    icon: "Activity",
    totalVacancies: "1,896 Posts"
  },
  {
    id: "mts",
    slug: "mts",
    group: "DSSSB",
    name: "Multi Tasking Staff (MTS)",
    shortName: "MTS",
    department: "Various Delhi Govt Departments & Autonomous Bodies",
    postCodes: "Post Code 812/24",
    cadre: "General Support Staff",
    description: "General administrative assistance, dispatch, record keeping, and office maintenance across all Delhi directorates.",
    accentColor: "#6366f1", // Electric Indigo
    badgeColor: "rgba(99, 102, 241, 0.2)",
    icon: "Briefcase",
    totalVacancies: "567 Posts"
  }
];

export const SSC_EXAM_CATEGORIES = [
  {
    id: "ssc-cgl",
    slug: "ssc-cgl",
    group: "SSC",
    name: "SSC CGL (Combined Graduate Level)",
    shortName: "SSC CGL",
    department: "Staff Selection Commission, Govt. of India",
    postCodes: "Tier 1 & Tier 2 CBT",
    cadre: "Group B & C Central Ministries",
    description: "Inspector (Central Excise), Income Tax, ASO in MEA, CSS, CBI, and CAG Auditors. 100 Qs Tier 1 CBT simulation.",
    accentColor: "#4f46e5",
    badgeColor: "rgba(79, 70, 229, 0.2)",
    icon: "ShieldCheck",
    totalVacancies: "17,727+ Posts"
  },
  {
    id: "ssc-chsl",
    slug: "ssc-chsl",
    group: "SSC",
    name: "SSC CHSL (10+2 Combined Higher Secondary)",
    shortName: "SSC CHSL",
    department: "Staff Selection Commission",
    postCodes: "LDC / JSA / DEO Posts",
    cadre: "Group C Ministerial",
    description: "Lower Division Clerk, Junior Secretariat Assistant, and Data Entry Operator positions in central departments.",
    accentColor: "#0284c7",
    badgeColor: "rgba(2, 132, 199, 0.2)",
    icon: "FileSpreadsheet",
    totalVacancies: "3,712 Posts"
  },
  {
    id: "ssc-mts",
    slug: "ssc-mts",
    group: "SSC",
    name: "SSC MTS & Havaldar",
    shortName: "SSC MTS",
    department: "Central Govt Ministries & CBIC/CBN",
    postCodes: "General Support & Havaldar",
    cadre: "General Central Service",
    description: "Multi Tasking Staff and Havaldar in Customs & Narcotics. Real CBT simulation with Session 1 & 2 exam pattern.",
    accentColor: "#059669",
    badgeColor: "rgba(5, 150, 105, 0.2)",
    icon: "Briefcase",
    totalVacancies: "9,583 Posts"
  },
  {
    id: "ssc-cpo",
    slug: "ssc-cpo",
    group: "SSC",
    name: "SSC CPO (Sub-Inspector in DP & CAPF)",
    shortName: "SSC CPO",
    department: "Delhi Police, BSF, CISF, CRPF, ITBP, SSB",
    postCodes: "Paper 1 & Paper 2",
    cadre: "Executive Police Cadre",
    description: "Sub-Inspector executive posts across paramilitary forces and Delhi Police. 200 questions comprehensive CBT paper.",
    accentColor: "#ea580c",
    badgeColor: "rgba(234, 88, 12, 0.2)",
    icon: "ShieldAlert",
    totalVacancies: "4,187 Posts"
  },
  {
    id: "ssc-gd",
    slug: "ssc-gd",
    group: "SSC",
    name: "SSC GD Constable",
    shortName: "SSC GD",
    department: "CAPFs, SSF, Rifleman in Assam Rifles",
    postCodes: "Constable (General Duty)",
    cadre: "Uniformed Force",
    description: "General Duty Constable online examination covering Reasoning, GK, Elementary Mathematics, and Hindi/English.",
    accentColor: "#dc2626",
    badgeColor: "rgba(220, 38, 38, 0.2)",
    icon: "Award",
    totalVacancies: "26,146 Posts"
  }
];

export const RAILWAYS_EXAM_CATEGORIES = [
  {
    id: "rrb-ntpc",
    slug: "rrb-ntpc",
    group: "RAILWAYS",
    name: "RRB NTPC (Non-Technical Popular Categories)",
    shortName: "RRB NTPC",
    department: "Ministry of Railways, Govt. of India",
    postCodes: "Graduate & Undergraduate Levels",
    cadre: "Commercial, Traffic & Clerical",
    description: "Station Master, Goods Train Manager, Junior Accounts Assistant, and Senior Clerk CBT-1 and CBT-2 shift papers.",
    accentColor: "#7c3aed",
    badgeColor: "rgba(124, 58, 237, 0.2)",
    icon: "Landmark",
    totalVacancies: "11,558 Posts"
  },
  {
    id: "rrb-group-d",
    slug: "rrb-group-d",
    group: "RAILWAYS",
    name: "RRB Group D (RRC Level-1)",
    shortName: "RRB Group D",
    department: "Railway Recruitment Cells (RRC)",
    postCodes: "Level 1 7th CPC Pay Matrix",
    cadre: "Track Maintainer & Operations",
    description: "General Science, Mathematics, General Intelligence & Reasoning, and Current Affairs 100 questions CBT.",
    accentColor: "#d97706",
    badgeColor: "rgba(217, 119, 6, 0.2)",
    icon: "Layers",
    totalVacancies: "103,769 Posts"
  },
  {
    id: "rrb-alp",
    slug: "rrb-alp",
    group: "RAILWAYS",
    name: "RRB ALP & Technician",
    shortName: "RRB ALP",
    department: "Indian Railways Locomotive & Mechanical",
    postCodes: "Assistant Loco Pilot (ALP)",
    cadre: "Technical & Locomotive Driving",
    description: "First Stage CBT for Assistant Loco Pilot and Technical Trades. Basic Science & Engineering with Math and Reasoning.",
    accentColor: "#0284c7",
    badgeColor: "rgba(2, 132, 199, 0.2)",
    icon: "Zap",
    totalVacancies: "18,799 Posts"
  },
  {
    id: "rrb-je",
    slug: "rrb-je",
    group: "RAILWAYS",
    name: "RRB JE (Junior Engineer)",
    shortName: "RRB JE",
    department: "Civil, Electrical, Mechanical & S&T",
    postCodes: "Junior Engineer & Depot Material",
    cadre: "Engineering Cadre",
    description: "CBT-1 Non-Technical stage and CBT-2 Technical disciplines mock papers for Indian Railways engineering wings.",
    accentColor: "#059669",
    badgeColor: "rgba(5, 150, 105, 0.2)",
    icon: "Cpu",
    totalVacancies: "7,951 Posts"
  }
];

export const BANKING_EXAM_CATEGORIES = [
  {
    id: "ibps-po",
    slug: "ibps-po",
    group: "BANKING",
    name: "IBPS PO / Management Trainee",
    shortName: "IBPS PO",
    department: "Institute of Banking Personnel Selection",
    postCodes: "Public Sector Banks Across India",
    cadre: "Officer Scale I",
    description: "Quantitative Aptitude, Reasoning Ability, and English Language Prelims & Mains examination pattern.",
    accentColor: "#2563eb",
    badgeColor: "rgba(37, 99, 235, 0.2)",
    icon: "Landmark",
    totalVacancies: "3,955 Posts"
  },
  {
    id: "ibps-clerk",
    slug: "ibps-clerk",
    group: "BANKING",
    name: "IBPS Clerk (Clerical Cadre)",
    shortName: "IBPS Clerk",
    department: "Participating Public Sector Banks",
    postCodes: "Customer Service Associate (CSA)",
    cadre: "Clerical Staff",
    description: "High-speed 100 questions 60-minute Prelims exam with strict 20-minute sectional timers.",
    accentColor: "#0891b2",
    badgeColor: "rgba(8, 145, 178, 0.2)",
    icon: "FileSpreadsheet",
    totalVacancies: "6,128 Posts"
  },
  {
    id: "sbi-po",
    slug: "sbi-po",
    group: "BANKING",
    name: "SBI PO (State Bank of India)",
    shortName: "SBI PO",
    department: "State Bank of India",
    postCodes: "Probationary Officer (Scale I)",
    cadre: "Premier Banking Officer",
    description: "Advanced Data Interpretation, Puzzles, and Critical Reasoning for State Bank of India officer recruitment.",
    accentColor: "#1d4ed8",
    badgeColor: "rgba(29, 78, 216, 0.2)",
    icon: "ShieldCheck",
    totalVacancies: "2,000+ Posts"
  },
  {
    id: "sbi-clerk",
    slug: "sbi-clerk",
    group: "BANKING",
    name: "SBI Clerk (Junior Associate)",
    shortName: "SBI Clerk",
    department: "State Bank of India Branches",
    postCodes: "Customer Support & Sales",
    cadre: "Junior Associate",
    description: "Speed drill test with Numerical Ability, Reasoning Ability, and English Language with official marking scheme.",
    accentColor: "#047857",
    badgeColor: "rgba(4, 120, 87, 0.2)",
    icon: "Briefcase",
    totalVacancies: "8,773 Posts"
  }
];

export const GENERAL_PRACTICE_CATEGORIES = [
  {
    id: "maths-drills",
    slug: "maths-drills",
    group: "DRILLS",
    name: "Mathematics Special Sectional Drills",
    shortName: "Maths Drills",
    department: "Subject-Wise Speed & Accuracy Builder",
    postCodes: "All India Sectional Series",
    cadre: "Practice Drills",
    description: "Arithmetic, Percentage, Profit & Loss, SI/CI, Time & Work, Algebra, Geometry, and Mensuration 25-Q speed tests.",
    accentColor: "#d97706",
    badgeColor: "rgba(217, 119, 6, 0.2)",
    icon: "Calculator",
    totalVacancies: "Unlimited Attempts"
  },
  {
    id: "reasoning-drills",
    slug: "reasoning-drills",
    group: "DRILLS",
    name: "Reasoning & General Intelligence Drills",
    shortName: "Reasoning Drills",
    department: "Analytical & Logical Reasoning",
    postCodes: "Puzzles & Series Sets",
    cadre: "Practice Drills",
    description: "Puzzles, Seating Arrangement, Syllogism, Blood Relations, Coding-Decoding, and Analogy targeted practice tests.",
    accentColor: "#9333ea",
    badgeColor: "rgba(147, 51, 234, 0.2)",
    icon: "Zap",
    totalVacancies: "Unlimited Attempts"
  },
  {
    id: "gk-drills",
    slug: "gk-drills",
    group: "DRILLS",
    name: "General Awareness & Static GK Drills",
    shortName: "GK Drills",
    department: "Polity, History, Geography & Current Affairs",
    postCodes: "Static & Monthly GK",
    cadre: "Practice Drills",
    description: "Indian Constitution, Ancient/Modern History, Geography, Economy, Awards, and Current Affairs high-yield questions.",
    accentColor: "#059669",
    badgeColor: "rgba(5, 150, 105, 0.2)",
    icon: "BookOpen",
    totalVacancies: "Unlimited Attempts"
  },
  {
    id: "english-drills",
    slug: "english-drills",
    group: "DRILLS",
    name: "English Language & Comprehension Drills",
    shortName: "English Drills",
    department: "Grammar, Vocab & Reading Comprehension",
    postCodes: "Error Spotting & Cloze Test",
    cadre: "Practice Drills",
    description: "Reading Comprehension passages, Synonyms/Antonyms, Idioms & Phrases, One Word Substitution, and Sentence Improvement.",
    accentColor: "#2563eb",
    badgeColor: "rgba(37, 99, 235, 0.2)",
    icon: "FileText",
    totalVacancies: "Unlimited Attempts"
  },
  {
    id: "hindi-drills",
    slug: "hindi-drills",
    group: "DRILLS",
    name: "Hindi Language & Grammar Drills",
    shortName: "Hindi Drills",
    department: "हिन्दी व्याकरण एवं अपठित गद्यांश",
    postCodes: "पर्यायवाची, विलोम व मुहावरे",
    cadre: "Practice Drills",
    description: "संधि, समास, पर्यायवाची, विलोम शब्द, मुहावरे, लोकोक्तियाँ एवं अपठित गद्यांश पर आधारित विशेष टेस्ट सीरीज।",
    accentColor: "#dc2626",
    badgeColor: "rgba(220, 38, 38, 0.2)",
    icon: "BookOpenCheck",
    totalVacancies: "Unlimited Attempts"
  }
];

// All Predefined Categories Combined
export const ALL_EXAM_CATEGORIES = [
  ...DSSSB_EXAM_CATEGORIES,
  ...SSC_EXAM_CATEGORIES,
  ...RAILWAYS_EXAM_CATEGORIES,
  ...BANKING_EXAM_CATEGORIES,
  ...GENERAL_PRACTICE_CATEGORIES
];

export const ALL_EXAM_GROUPS = [
  { key: 'ALL', label: 'All Exams' },
  { key: 'DSSSB', label: 'DSSSB Delhi' },
  { key: 'SSC', label: 'SSC CGL / CHSL' },
  { key: 'RAILWAYS', label: 'Railways RRB' },
  { key: 'BANKING', label: 'Banking IBPS/SBI' },
  { key: 'DRILLS', label: 'Sectional Drills' }
];

/**
 * Helper to look up a category by slug, name, or database mocks
 * Dynamically constructs valid metadata so NO category EVER gives "Category Not Found"!
 */
export function getCategoryBySlug(slug, allMocks = []) {
  if (!slug) return null;
  const cleanSlug = slug.toLowerCase().trim();

  // 1. Search all predefined categories
  const found = ALL_EXAM_CATEGORIES.find(
    (c) => c.slug === cleanSlug || c.id === cleanSlug || c.name.toLowerCase() === cleanSlug
  );
  if (found) return found;

  // 2. Search all active mocks loaded from backend
  if (allMocks && Array.isArray(allMocks) && allMocks.length > 0) {
    const matchingMock = allMocks.find((m) => {
      const mSlug = (m.category || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      return mSlug === cleanSlug || (m.category || '').toLowerCase() === cleanSlug;
    });

    if (matchingMock) {
      return {
        id: cleanSlug,
        slug: cleanSlug,
        group: matchingMock.exam || 'OTHER',
        name: matchingMock.category,
        shortName: matchingMock.category,
        department: `${matchingMock.exam || 'Competitive'} Examination Board`,
        postCodes: 'Standard CBT Exam Shift Papers',
        cadre: 'Official Mock Series',
        description: `Authentic full-length and sectional practice mock tests for ${matchingMock.category}. Real exam timer, negative marking, and detailed answer analysis.`,
        accentColor: '#4f46e5',
        badgeColor: 'rgba(79, 70, 229, 0.2)',
        icon: 'BookOpen',
        totalVacancies: 'Live Mock Catalog'
      };
    }
  }

  // 3. Dynamic Fallback: Construct human-readable category on the fly
  const title = cleanSlug
    .split('-')
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

  return {
    id: cleanSlug,
    slug: cleanSlug,
    group: 'OTHER',
    name: title,
    shortName: title,
    department: 'All India Competitive Examination',
    postCodes: 'PYQ Mock Series',
    cadre: 'General Mock Series',
    description: `Targeted preparation mock tests and sectional drills for ${title}.`,
    accentColor: '#4f46e5',
    badgeColor: 'rgba(79, 70, 229, 0.2)',
    icon: 'BookOpen',
    totalVacancies: 'Live Mock Catalog'
  };
}

/**
 * Helper to match category string from backend to our category config
 */
export function getCategoryByName(name, allMocks = []) {
  if (!name) return null;
  const clean = name.toLowerCase().trim();

  const found = ALL_EXAM_CATEGORIES.find(
    (c) =>
      c.name.toLowerCase() === clean ||
      c.slug === clean ||
      c.id === clean ||
      c.name.toLowerCase().includes(clean) ||
      clean.includes(c.shortName.toLowerCase())
  );
  if (found) return found;

  return getCategoryBySlug(name.replace(/[^a-z0-9]+/g, '-'), allMocks);
}

/**
 * Shared matching helper determining whether a published mock belongs to a category card.
 */
export function mockMatchesCategory(mock, cat) {
  if (!mock || !cat) return false;
  const slugify = (s) => (s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const catNameLow = (cat.name || '').toLowerCase().trim();
  const catSlugLow = (cat.slug || slugify(cat.name)).toLowerCase();
  const catShortLow = (cat.shortName || '').toLowerCase().trim();
  const mockCatLow = (mock.category || '').toLowerCase().trim();
  const mockCatSlug = slugify(mock.category);

  // 1. Exact category or slug match
  if (mockCatLow === catNameLow || mockCatSlug === catSlugLow) return true;

  // 2. Match inside targetCategories array
  if (Array.isArray(mock.targetCategories)) {
    const matchedTarget = mock.targetCategories.some(tc => {
      const tcLow = String(tc || '').toLowerCase().trim();
      return tcLow === catNameLow || slugify(tc) === catSlugLow;
    });
    if (matchedTarget) return true;
  }

  // 3. Group-guarded partial/shortName match (prevents cross-group bleed e.g. SSC MTS vs DSSSB MTS)
  const mockExam = (mock.exam || '').toUpperCase();
  const catGroup = (cat.group || '').toUpperCase();
  const sameGroup = !mockExam || !catGroup || catGroup === 'OTHER' || mockExam === 'OTHER' || mockExam === catGroup;
  if (!sameGroup) return false;

  if (catShortLow && (mockCatLow.includes(catShortLow) || catNameLow.includes(mockCatLow))) {
    return true;
  }
  return false;
}
