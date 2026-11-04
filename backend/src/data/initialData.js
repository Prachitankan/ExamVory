export const initialUsers = [
  {
    id: "usr_admin_1",
    name: "Admin Officer",
    email: "admin@freemockmaster.com",
    mobile: "9876500001",
    role: "admin",
    passwordHash: "$2a$10$wT2HlP40lq918V5d06v8wOKfG7E7x4x0q8C9QfR10VbAcmM1VwJ3K", // admin123 or password123
    avatar: "AO",
    targetExam: "DSSSB Combined Administration",
    status: "active",
    isEmailVerified: true,
    isMobileVerified: true,
    loginCount: 15,
    lastLoginAt: new Date().toISOString(),
    createdAt: "2026-01-01T00:00:00.000Z"
  },
  {
    id: "usr_cand_1",
    name: "Pooja Sharma",
    email: "pooja@example.com",
    mobile: "9876500002",
    role: "candidate",
    passwordHash: "$2a$10$wT2HlP40lq918V5d06v8wOKfG7E7x4x0q8C9QfR10VbAcmM1VwJ3K", // password123
    avatar: "PS",
    targetExam: "Assistant Section Officer (ASO)",
    status: "active",
    isEmailVerified: true,
    isMobileVerified: true,
    loginCount: 8,
    lastLoginAt: new Date().toISOString(),
    createdAt: "2026-01-15T00:00:00.000Z"
  }
];

export const DSSSB_CATEGORIES = [
  "Assistant Section Officer (ASO)",
  "DASS Grade II / IV (LDC / Jr. Assistant)",
  "TGT (Trained Graduate Teacher)",
  "PGT (Post Graduate Teacher)",
  "PRT / Nursery Teacher (Primary)",
  "Special Education Teacher",
  "Warder / Matron (Prisons)",
  "Statistical Assistant",
  "Welfare Officer / Probation Officer",
  "Patwari / Head Clerk",
  "Nursing Officer / Pharmacist",
  "Multi Tasking Staff (MTS)"
];

export const initialMocks = [];

export const initialQuestions = {};

export const initialReviews = [
  {
    id: "rev_1",
    userName: "Rahul Verma",
    userRole: "DSSSB ASO Aspirant",
    rating: 5,
    comment: "The strict section locking is exactly like TCS iON exam hall! You have to submit Part 1 before Part 2 opens. Best free mock portal for Delhi aspirants.",
    createdAt: "2026-10-15T10:30:00.000Z",
    examCategory: "Assistant Section Officer (ASO)"
  },
  {
    id: "rev_2",
    userName: "Meenakshi Sundaram",
    userRole: "DSSSB TGT CS Aspirant",
    rating: 5,
    comment: "The bilingual toggle during the test is so smooth. High quality question set with 2-hour full length timer and 24-minute sectional drills.",
    createdAt: "2026-10-18T14:45:00.000Z",
    examCategory: "TGT (Trained Graduate Teacher)"
  },
  {
    id: "rev_3",
    userName: "Sumit Tokas",
    userRole: "DASS Grade IV Candidate",
    rating: 5,
    comment: "The Rank & Marks calculator saved me so much anxiety after the answer key release. Section-wise analysis in 2 seconds.",
    createdAt: "2026-10-21T18:10:00.000Z",
    examCategory: "DASS Grade II / IV (LDC / Jr. Assistant)"
  },
  {
    id: "rev_4",
    userName: "Kavita Meena",
    userRole: "DSSSB Patwari Aspirant",
    rating: 5,
    comment: "Great collection of shift papers with authentic negative marking (-0.25). Sectional tests help improve speed tremendously.",
    createdAt: "2026-10-23T11:05:00.000Z",
    examCategory: "Patwari / Head Clerk"
  }
];

export const initialStories = [
  {
    id: "story_1",
    candidateName: "Deepak Choudhary",
    examName: "DSSSB Assistant Section Officer (ASO)",
    rank: "AIR 14 (UR)",
    score: "164.50 / 200",
    year: "2025-2026",
    avatar: "DC",
    strategy: "I solved all previous year shift papers available here. Practicing with strict section locks gave me the exact exam temperament.",
    keyAdvice: [
      "Dedicate first 15 minutes to Hindi and English sections to secure quick marks.",
      "Never guess blindly when negative marking is 0.25 marks per mistake.",
      "Review every wrong answer explanation immediately after the test."
    ]
  },
  {
    id: "story_2",
    candidateName: "Priyanka Malik",
    examName: "DSSSB TGT Computer Science",
    rank: "AIR 3 (OBC)",
    score: "152.00 / 200",
    year: "2025",
    avatar: "PM",
    strategy: "Sectional mocks helped me master technical discipline and speed. The question palette and timer gave me genuine hall confidence.",
    keyAdvice: [
      "Give equal weightage to Section A (General) and Section B (Discipline).",
      "Attempt minimum 15 full length mock papers under strict timed conditions."
    ]
  },
  {
    id: "story_3",
    candidateName: "Vikas Tanwar",
    examName: "DSSSB Junior Clerk (Services)",
    rank: "AIR 29 (SC)",
    score: "148.75 / 200",
    year: "2025",
    avatar: "VT",
    strategy: "Mastered Math shortcuts and previous year vocabulary. Used 24-minute sectional drills daily to boost accuracy.",
    keyAdvice: [
      "Practice reading Hindi comprehension passages fast.",
      "Time management: 20 minutes per 40-question section."
    ]
  }
];

export const initialSubmissions = [
  {
    id: "sub_1",
    examTitle: "DSSSB Welfare Officer 2025 Shift 1",
    paperUrl: "https://dsssb.delhi.gov.in/answerkeys/welfare_officer_shift1.pdf",
    category: "Welfare Officer / Probation Officer",
    submittedBy: "aspirant_karan@gmail.com",
    submittedAt: "2026-10-24T16:00:00.000Z",
    status: "Reviewed",
    notes: "Response sheet for Welfare Officer exam held in Oct 2025."
  }
];
