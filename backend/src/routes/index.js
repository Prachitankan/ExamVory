import { Router } from 'express';
import multer from 'multer';
import { isMongoConnected } from '../config/db.js';
import * as authController from '../controllers/auth.controller.js';
import * as dashboardController from '../controllers/dashboard.controller.js';
import * as adminController from '../controllers/admin.controller.js';
import * as mocksController from '../controllers/mocks.controller.js';
import * as calculatorController from '../controllers/calculator.controller.js';
import * as reviewsController from '../controllers/reviews.controller.js';
import * as storiesController from '../controllers/stories.controller.js';
import * as submissionsController from '../controllers/submissions.controller.js';
import { authenticateUser, requireAdmin } from '../middleware/auth.middleware.js';
import { submissionRateLimiter } from '../middleware/security.middleware.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 } // 50MB
});

const submissionUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: submissionsController.MAX_SUBMISSION_PDF_BYTES },
  fileFilter: (req, file, cb) => {
    const name = String(file.originalname || '').toLowerCase();
    const mimeOk = !file.mimetype || file.mimetype === 'application/pdf' || file.mimetype === 'application/octet-stream';
    if (!name.endsWith('.pdf') || !mimeOk) {
      const err = new Error('Only PDF files (.pdf) are allowed.');
      err.status = 400;
      return cb(err);
    }
    cb(null, true);
  }
});

function handleSubmissionUpload(req, res, next) {
  const contentType = String(req.headers['content-type'] || '');
  if (!contentType.includes('multipart/form-data')) {
    return next();
  }
  submissionUpload.single('pdf')(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({
        error: 'PDF file is too large. Please upload a PDF smaller than 25 MB.',
        referenceId: req.id
      });
    }
    return res.status(err.status || 400).json({
      error: err.message || 'Invalid file upload. Please upload a valid PDF file.',
      referenceId: req.id
    });
  });
}

// ==========================================
// 1. Health & Service Status
// ==========================================
router.get('/health', (req, res) => {
  const ready = isMongoConnected();
  return res.status(ready ? 200 : 503).json({
    status: ready ? 'ok' : 'degraded',
    ready,
    service: 'Examvory API',
    timestamp: new Date().toISOString()
  });
});

// ==========================================
// 2. Authentication & Verification
// ==========================================
router.post('/auth/register', authController.register);
router.get('/auth/verify-email', authController.verifyEmail);
router.post('/auth/verify-email', authController.verifyEmail);
router.post('/auth/resend-verification', authController.resendVerificationLink);
router.post('/auth/login', authController.login);
router.get('/auth/me', authenticateUser, authController.getCurrentUser);

// ==========================================
// 3. Candidate Dashboard & Test Series Progress
// ==========================================
router.get('/user/dashboard', authenticateUser, dashboardController.getUserDashboard);
router.get('/user/attempts', authenticateUser, dashboardController.getUserAttempts);
router.get('/user/attempts/:attemptId', authenticateUser, dashboardController.getAttemptResult);
router.patch('/user/profile', authenticateUser, dashboardController.updateUserProfile);

// ==========================================
// 4. Admin Panel & Management (Admin Protected)
// ==========================================
router.get('/admin/overview', authenticateUser, requireAdmin, adminController.getAdminOverview);
router.get('/admin/users', authenticateUser, requireAdmin, adminController.getUsers);
router.get('/admin/users/export/csv', authenticateUser, requireAdmin, adminController.exportUsersLoginCsv);
router.get('/admin/users/:id', authenticateUser, requireAdmin, adminController.getUserById);
router.patch('/admin/users/:id', authenticateUser, requireAdmin, adminController.updateUserByAdmin);
router.get('/admin/mocks', authenticateUser, requireAdmin, adminController.getAdminMocks);
router.post('/admin/mocks/upload-pdf', authenticateUser, requireAdmin, upload.single('pdf'), adminController.parseMockPdfFile);
router.post('/admin/mocks/analyze-pdf', authenticateUser, requireAdmin, upload.single('pdf'), adminController.analyzeMockPdfAndQuestionBank);
router.post('/admin/mocks/confirm-generation', authenticateUser, requireAdmin, adminController.confirmMockGeneration);
router.post('/admin/mocks/discard-batch', authenticateUser, requireAdmin, adminController.discardMockBatch);
router.post('/admin/mocks/parse-url', authenticateUser, requireAdmin, adminController.parseMockFromUrl);
router.post('/admin/mocks/publish-from-pdf', authenticateUser, requireAdmin, adminController.publishMocksFromPdf);
router.post('/admin/mocks/approve-bulk', authenticateUser, requireAdmin, adminController.approveBulkMocks);
router.delete('/admin/mocks/clear-all', authenticateUser, requireAdmin, adminController.clearAllMocks);
router.post('/admin/mocks/clear-all', authenticateUser, requireAdmin, adminController.clearAllMocks);
router.get('/admin/mocks/:id/review', authenticateUser, requireAdmin, adminController.getMockForReview);
router.patch('/admin/mocks/:id', authenticateUser, requireAdmin, adminController.updateMockMetadata);
router.post('/admin/mocks/:id/approve', authenticateUser, requireAdmin, adminController.approveAndPublishMock);
router.post('/admin/mocks/:id/unpublish', authenticateUser, requireAdmin, adminController.unpublishMock);
router.patch('/admin/mocks/:id/questions/:questionId', authenticateUser, requireAdmin, adminController.updateQuestionInMock);
router.delete('/admin/mocks/:id/questions/:questionId', authenticateUser, requireAdmin, adminController.deleteQuestionFromMock);
router.delete('/admin/mocks/:id', authenticateUser, requireAdmin, adminController.deleteMock);

// Question Bank Endpoints
router.get('/admin/question-bank', authenticateUser, requireAdmin, adminController.getQuestionBank);
router.post('/admin/question-bank/ingest', authenticateUser, requireAdmin, upload.single('pdf'), adminController.ingestToQuestionBank);
router.delete('/admin/question-bank/clear', authenticateUser, requireAdmin, adminController.clearEntireQuestionBank);
router.post('/admin/question-bank/clear', authenticateUser, requireAdmin, adminController.clearEntireQuestionBank);
router.patch('/admin/question-bank/:id', authenticateUser, requireAdmin, adminController.updateQuestionInBank);
router.delete('/admin/question-bank/:id', authenticateUser, requireAdmin, adminController.deleteQuestionFromBank);

// Exam Patterns & Test Generator Endpoints
router.get('/exam-patterns', adminController.getExamPatterns);
router.get('/admin/exam-patterns', authenticateUser, requireAdmin, adminController.getExamPatterns);
router.post('/admin/exam-patterns', authenticateUser, requireAdmin, adminController.saveExamPattern);
router.patch('/admin/exam-patterns/:id', authenticateUser, requireAdmin, adminController.updateExamPattern);
router.put('/admin/exam-patterns/:id', authenticateUser, requireAdmin, adminController.updateExamPattern);
router.delete('/admin/exam-patterns/:id', authenticateUser, requireAdmin, adminController.deleteExamPattern);
router.post('/admin/generate-tests/check-readiness', authenticateUser, requireAdmin, adminController.checkTestGenerationReadiness);
router.post('/admin/generate-tests', authenticateUser, requireAdmin, adminController.generateTestsFromBankEndpoint);

// ==========================================
// 5. Mock Tests & Attempt Engine
// ==========================================
router.get('/mocks', mocksController.getMocks);
router.get('/mocks/:id', authenticateUser, mocksController.getMockById);
router.post('/mocks/:id/attempt', authenticateUser, mocksController.submitAttempt);
router.post('/mocks', authenticateUser, requireAdmin, mocksController.createMock);

// ==========================================
// 6. Rank & Marks Calculator
// ==========================================
router.post('/calculator/rank', authenticateUser, calculatorController.calculateRank);

// ==========================================
// 7. Community Reviews & Testimonials
// ==========================================
router.get('/reviews', reviewsController.getReviews);
router.post('/reviews', authenticateUser, reviewsController.createReview);

// ==========================================
// 8. Success Stories
// ==========================================
router.get('/stories', storiesController.getStories);
router.post('/stories', authenticateUser, storiesController.createStory);
router.delete('/stories/:id', authenticateUser, requireAdmin, storiesController.deleteStory);

// ==========================================
// 9. Missing Mock Key Submission
// ==========================================
router.get('/submissions', authenticateUser, requireAdmin, submissionsController.getSubmissions);
router.post('/submissions', authenticateUser, submissionRateLimiter, handleSubmissionUpload, submissionsController.createSubmission);
router.get('/submissions/:id', authenticateUser, requireAdmin, submissionsController.getSubmissionById);
router.get('/submissions/:id/file', authenticateUser, requireAdmin, submissionsController.downloadSubmissionFile);
router.get('/submissions/:id/preview', authenticateUser, requireAdmin, submissionsController.previewSubmission);
router.patch('/submissions/:id/questions/:editKey', authenticateUser, requireAdmin, submissionsController.updateSubmissionQuestion);
router.post('/submissions/:id/approve', authenticateUser, requireAdmin, submissionsController.approveSubmission);
router.post('/submissions/:id/reject', authenticateUser, requireAdmin, submissionsController.rejectSubmission);
router.delete('/submissions/:id', authenticateUser, requireAdmin, submissionsController.deleteSubmission);
router.patch('/submissions/:id', authenticateUser, requireAdmin, submissionsController.updateSubmissionStatus);

export default router;
