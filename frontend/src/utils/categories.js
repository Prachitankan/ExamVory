// DSSSB Target Exam Categories Configuration & Helper Utilities

export const DSSSB_EXAM_CATEGORIES = [
  {
    id: "aso",
    slug: "aso",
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

// Helper to look up a category by slug or name
export function getCategoryBySlug(slug) {
  if (!slug) return null;
  const cleanSlug = slug.toLowerCase().trim();
  return DSSSB_EXAM_CATEGORIES.find(
    (c) => c.slug === cleanSlug || c.id === cleanSlug || c.name.toLowerCase() === cleanSlug
  ) || null;
}

// Helper to match category string from backend to our category config
export function getCategoryByName(name) {
  if (!name) return null;
  const clean = name.toLowerCase().trim();
  return (
    DSSSB_EXAM_CATEGORIES.find(
      (c) => c.name.toLowerCase() === clean || c.name.toLowerCase().includes(clean) || clean.includes(c.shortName.toLowerCase())
    ) || null
  );
}
