import { db } from '../models/db.js';
import { sendServerError } from '../config/security.js';
import { parsePaperFromUrl, buildMockModels } from '../utils/pdfParser.js';
import { normalizeCanonicalUrl } from '../utils/deduplication.js';

/**
 * Validates whether a string is a well-formed HTTP/HTTPS URL
 */
function isValidUrl(urlString) {
  if (!urlString || typeof urlString !== 'string') return false;
  try {
    const url = new URL(urlString.trim());
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * 1. GET /api/submissions
 * Fetch all candidate missing paper key submissions with optional filtering
 */
export const getSubmissions = async (req, res) => {
  try {
    const { status, search } = req.query || {};
    const submissions = await db.getSubmissions({ status, search });
    return res.json({
      count: submissions.length,
      submissions
    });
  } catch (err) {
    return sendServerError(res, 'Failed to fetch mock submissions', err);
  }
};

/**
 * 2. GET /api/submissions/:id
 * Retrieve a single submission details
 */
export const getSubmissionById = async (req, res) => {
  try {
    const { id } = req.params;
    const submission = await db.getSubmissionById(id);

    if (!submission) {
      return res.status(404).json({ error: `Submission with ID "${id}" was not found.` });
    }

    return res.json({ submission });
  } catch (err) {
    return sendServerError(res, 'Failed to fetch submission', err);
  }
};

/**
 * 3. POST /api/submissions
 * Submit a missing official question paper or response key link
 */
export const createSubmission = async (req, res) => {
  try {
    const { examTitle, paperUrl, category, submittedBy, notes } = req.body || {};

    const trimmedTitle = (examTitle || '').trim();
    const trimmedUrl = (paperUrl || '').trim();

    if (!trimmedTitle || trimmedTitle.length < 3) {
      return res.status(400).json({
        error: 'Please provide a valid Examination / Post Title (minimum 3 characters).'
      });
    }

    if (!trimmedUrl || !isValidUrl(trimmedUrl)) {
      return res.status(400).json({
        error: 'Please provide a valid official URL (must start with http:// or https://).'
      });
    }

    // 1. Check if paper URL is already digitized and live in the mocks catalog
    const alreadyLiveMock = await db.findMockBySourceUrl(trimmedUrl);
    if (alreadyLiveMock) {
      return res.status(409).json({
        error: `This exam paper has already been digitized and is live in our catalog as "${alreadyLiveMock.title}". You can attempt it right now!`,
        alreadyLive: true,
        mockId: alreadyLiveMock.id
      });
    }

    // 2. Canonical URL deduplication against existing pending submissions
    const canonicalSubmittedUrl = normalizeCanonicalUrl(trimmedUrl);
    const existing = await db.getSubmissions({ status: 'Pending Review' });
    const isDuplicate = existing.some(s => {
      if (!s.paperUrl) return false;
      return normalizeCanonicalUrl(s.paperUrl) === canonicalSubmittedUrl;
    });

    if (isDuplicate) {
      return res.status(409).json({
        error: 'This mock paper link has already been submitted and is currently pending review by our editorial team.'
      });
    }

    // 3. Save new submission cleanly with safe defaults (zero hardcoding, handles missing optional fields)
    const sub = await db.createSubmission({
      examTitle: trimmedTitle,
      paperUrl: trimmedUrl,
      category: category && typeof category === 'string' && category.trim() ? category.trim() : 'General DSSSB',
      submittedBy: submittedBy && typeof submittedBy === 'string' && submittedBy.trim() ? submittedBy.trim() : 'Anonymous Aspirant',
      notes: notes && typeof notes === 'string' ? notes.trim() : '',
      status: 'Pending Review'
    });

    return res.status(201).json({
      message: 'Mock paper URL submitted successfully! Our editorial team will verify and convert it into an interactive mock test.',
      submission: sub
    });
  } catch (err) {
    return sendServerError(res, 'Failed to submit mock URL', err);
  }
};

/**
 * 4. GET /api/submissions/:id/preview
 * Fetches and parses the paper from the link in preview mode for admin verification.
 * Extracts questions, sections, green-tick answers, and checks anti-redundancy rules.
 */
export const previewSubmission = async (req, res) => {
  try {
    const { id } = req.params;
    const sub = await db.getSubmissionById(id);

    if (!sub) {
      return res.status(404).json({ error: 'Submission not found' });
    }

    if (!sub.paperUrl || !isValidUrl(sub.paperUrl)) {
      return res.status(400).json({ error: 'Submission does not have a valid paper URL.' });
    }

    // Fetch and parse the live document directly from source (zero hardcoding)
    const parsedData = await parsePaperFromUrl(sub.paperUrl);

    if (!parsedData || !Array.isArray(parsedData.questions) || parsedData.questions.length === 0) {
      return res.status(422).json({
        error: 'Unable to extract questions from the provided link. Please ensure it is a valid TCS iON / DigiALM answer key or supported DSSSB PDF.'
      });
    }

    // Dynamic category and mock structure resolution via buildMockModels
    const { fullMock: previewFullMock } = buildMockModels(parsedData, { sourceUrl: sub.paperUrl });

    // Check redundancy against existing mocks in catalog (File Hash, URL, Slot Key, Question Fingerprints)
    const redundancy = await db.checkMockRedundancy(previewFullMock);

    const questionsList = parsedData.questions || [];

    return res.json({
      success: true,
      submission: sub,
      redundancy,
      preview: {
        examName: parsedData.examName || previewFullMock.title,
        examDate: parsedData.examDate,
        shift: parsedData.shift,
        shiftTiming: parsedData.shiftTiming,
        totalQuestions: parsedData.totalQuestions || questionsList.length,
        sectionsCount: (parsedData.sections || []).length,
        sections: parsedData.sections || [],
        subjectGroups: parsedData.subjectGroups || [],
        category: previewFullMock.category, // Dynamically inferred category
        comprehensionCount: questionsList.filter(q => q.passage).length,
        diagramCount: questionsList.filter(q => q.text && q.text.includes('<img')).length,
        sampleQuestions: questionsList.slice(0, 4)
      }
    });
  } catch (err) {
    return sendServerError(res, 'Failed to fetch or parse paper from the provided link.', err, 502);
  }
};

/**
 * 5. POST /api/submissions/:id/approve
 * Approves the submission:
 * - Parses the file from paperUrl (No hardcoded data)
 * - Automatically generates 1 Full Mock (120 mins) + 5 Sectional Mocks (24 mins)
 * - Dynamically categorizes according to the exam name (e.g. ASO or new exam category)
 * - Deduplication:
 *     - If exact pattern already exists and !allowOverwrite: cleanly links to existing mock
 *     - If allowOverwrite === true: safely updates/replaces existing mock with fresh data
 * - Persists mock tests to MongoDB
 * - Updates submission status to 'Approved'
 */
export const approveSubmission = async (req, res) => {
  try {
    const { id } = req.params;
    const sub = await db.getSubmissionById(id);

    if (!sub) {
      return res.status(404).json({ error: 'Submission not found' });
    }

    if (!sub.paperUrl || !isValidUrl(sub.paperUrl)) {
      return res.status(400).json({ error: 'Submission does not have a valid paper URL to parse.' });
    }

    const { allowOverwrite, category: customCategory, examTitle, examDate, shift } = req.body || {};

    // 1. Fetch & parse real data directly from the submitted paper link (zero hardcoding)
    const parsedData = await parsePaperFromUrl(sub.paperUrl);

    if (!parsedData || !Array.isArray(parsedData.questions) || parsedData.questions.length === 0) {
      return res.status(422).json({
        error: 'Unable to extract questions from the provided link. Please ensure it is a valid TCS iON / DigiALM answer key or supported DSSSB PDF.'
      });
    }

    // 2. Build 1 Full Mock (120 mins) + 5 Sectional Mocks (24 mins each) with dynamic category resolution
    const overrides = {
      sourceUrl: sub.paperUrl,
      ...(customCategory && typeof customCategory === 'string' ? { category: customCategory.trim() } : {}),
      ...(examTitle && typeof examTitle === 'string' ? { examName: examTitle.trim() } : {}),
      ...(examDate && typeof examDate === 'string' ? { examDate: examDate.trim() } : {}),
      ...(shift && typeof shift === 'string' ? { shift: shift.trim() } : {})
    };

    const { fullMock, sectionalMocks } = buildMockModels(parsedData, overrides);

    // 3. Multi-tier Redundancy Check
    const redundancy = await db.checkMockRedundancy(fullMock);

    if (redundancy.isDuplicate && !allowOverwrite) {
      // Avoid duplicate mock creation in catalog: link submission directly to existing live mock
      const existingMockId = redundancy.existingMock?.id || fullMock.id;
      const updatedSub = await db.updateSubmissionStatus(id, 'Approved', {
        approvedAt: new Date(),
        generatedMockIds: [existingMockId],
        examName: redundancy.existingMock?.title || fullMock.title,
        category: redundancy.existingMock?.category || fullMock.category,
        redundancyNote: redundancy.reason
      });

      return res.json({
        success: true,
        isDuplicateHandled: true,
        message: `Submission approved! Linked to existing live mock "${redundancy.existingMock?.title || fullMock.title}" (duplicate mock creation avoided).`,
        category: redundancy.existingMock?.category || fullMock.category,
        fullMock: redundancy.existingMock || fullMock,
        sectionalMocks: [],
        submission: updatedSub
      });
    }

    // 4. Save Full Mock to database (Explicitly approved by Admin from Submissions)
    const adminIdentity = req.user?.email || req.user?.name || 'Admin';
    await db.saveMock({
      ...fullMock,
      status: 'PUBLISHED',
      isPublished: true,
      isLive: true,
      verifiedAt: new Date(),
      verifiedBy: adminIdentity,
      sourceType: 'SUBMISSION'
    });

    // 5. Save all Sectional Mocks to database in parallel
    if (Array.isArray(sectionalMocks) && sectionalMocks.length > 0) {
      await Promise.all(
        sectionalMocks.map(secMock =>
          db.saveMock({
            ...secMock,
            status: 'PUBLISHED',
            isPublished: true,
            isLive: true,
            verifiedAt: new Date(),
            verifiedBy: adminIdentity,
            sourceType: 'SUBMISSION'
          })
        )
      );
    }

    // 6. Update submission status in database
    const allGeneratedIds = [fullMock.id, ...(sectionalMocks || []).map(s => s.id)];
    const updatedSub = await db.updateSubmissionStatus(id, 'Approved', {
      approvedAt: new Date(),
      generatedMockIds: allGeneratedIds,
      examName: fullMock.title,
      category: fullMock.category
    });

    return res.json({
      success: true,
      message: `Submission approved! Successfully generated 1 Full Mock (120 min, ${fullMock.totalQuestions} Qs) and ${sectionalMocks.length} Sectional Mocks (24 min each) under "${fullMock.category}".`,
      category: fullMock.category,
      fullMock: {
        id: fullMock.id,
        title: fullMock.title,
        durationMinutes: fullMock.durationMinutes,
        totalQuestions: fullMock.totalQuestions,
        category: fullMock.category
      },
      sectionalMocks: (sectionalMocks || []).map(s => ({
        id: s.id,
        title: s.title,
        durationMinutes: s.durationMinutes,
        totalQuestions: s.totalQuestions,
        category: s.category
      })),
      submission: updatedSub
    });
  } catch (err) {
    return sendServerError(res, 'Failed to approve and transform submission.', err);
  }
};

/**
 * 6. POST /api/submissions/:id/reject
 * If admin rejects, remove / delete the submission permanently from the database as requested
 */
export const rejectSubmission = async (req, res) => {
  try {
    const { id } = req.params;
    const sub = await db.getSubmissionById(id);

    if (!sub) {
      return res.status(404).json({ error: 'Submission not found' });
    }

    // Permanently remove the submission upon rejection as requested
    await db.deleteSubmission(id);

    return res.json({
      success: true,
      message: `Submission for "${sub.examTitle || sub.examName || 'Paper'}" was rejected and permanently removed.`,
      deletedId: id
    });
  } catch (err) {
    return sendServerError(res, 'Failed to reject submission', err);
  }
};

/**
 * 7. DELETE /api/submissions/:id
 * Delete submission directly
 */
export const deleteSubmission = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await db.deleteSubmission(id);

    if (!deleted) {
      return res.status(404).json({ error: 'Submission not found' });
    }

    return res.json({
      success: true,
      message: 'Submission deleted successfully.',
      id
    });
  } catch (err) {
    return sendServerError(res, 'Failed to delete submission', err);
  }
};

/**
 * 8. PATCH /api/submissions/:id
 * Update status with backward-compatibility for direct action routes
 */
export const updateSubmissionStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body || {};

    if (!status) {
      return res.status(400).json({ error: 'Status is required.' });
    }

    const normalizedStatus = String(status).toLowerCase();

    if (normalizedStatus === 'approved' || normalizedStatus === 'approve') {
      return approveSubmission(req, res);
    }

    if (normalizedStatus === 'rejected' || normalizedStatus === 'reject') {
      return rejectSubmission(req, res);
    }

    const sub = await db.updateSubmissionStatus(id, status);
    if (!sub) {
      return res.status(404).json({ error: 'Submission not found' });
    }

    return res.json({ message: 'Submission status updated', submission: sub });
  } catch (err) {
    return sendServerError(res, 'Failed to update submission status', err);
  }
};

export default {
  getSubmissions,
  getSubmissionById,
  createSubmission,
  previewSubmission,
  approveSubmission,
  rejectSubmission,
  deleteSubmission,
  updateSubmissionStatus
};
