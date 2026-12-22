import { db } from '../models/db.js';
import { sendServerError } from '../config/security.js';

export const getReviews = async (req, res) => {
  try {
    const { sort = 'newest', rating } = req.query;

    const localData = await db.getReviews({ sort });
    let allReviews = Array.isArray(localData.reviews) ? [...localData.reviews] : [];

    // Deduplicate
    const seen = new Set();
    allReviews = allReviews.filter((r) => {
      const key = `${(r.userName || '').toLowerCase()}_${(r.comment || '').toLowerCase().slice(0, 25)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    // Compute star breakdown across authentic reviews
    const breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    allReviews.forEach((r) => {
      const star = Math.min(5, Math.max(1, Math.round(r.rating || 5)));
      breakdown[star] = (breakdown[star] || 0) + 1;
    });

    const totalCount = allReviews.length;
    const ratingSum = allReviews.reduce((acc, r) => acc + (r.rating || 0), 0);
    const avg = totalCount > 0 ? (ratingSum / totalCount).toFixed(1) : '0';

    // Filter by specific rating if requested
    if (rating && !isNaN(Number(rating))) {
      const targetStar = Number(rating);
      allReviews = allReviews.filter((r) => Math.round(r.rating) === targetStar);
    }

    if (sort === 'rating_desc') {
      allReviews.sort((a, b) => b.rating - a.rating);
    } else if (sort === 'oldest') {
      allReviews.sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
    } else {
      allReviews.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    }

    return res.json({
      reviews: allReviews,
      metrics: {
        totalReviews: totalCount,
        averageRating: Number(avg),
        breakdown
      }
    });
  } catch (err) {
    return sendServerError(res, 'Failed to fetch reviews', err);
  }
};

export const createReview = async (req, res) => {
  try {
    const { rating, comment, userName, examCategory, userRole } = req.body;

    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Rating must be a number between 1 and 5.' });
    }

    if (!comment || comment.trim().length === 0) {
      return res.status(400).json({ error: 'Review comment cannot be empty.' });
    }

    if (comment.trim().length > 600) {
      return res.status(400).json({ error: 'Comment exceeds 600 character limit.' });
    }

    const newReview = await db.createReview({
      rating: Number(rating),
      comment: comment.trim(),
      userName: req.user?.name || userName?.trim() || 'Aspirant',
      userRole: userRole?.trim() || req.user?.targetExam || 'Exam Aspirant',
      examCategory: examCategory?.trim() || req.user?.targetExam || 'Government Exams'
    });

    return res.status(201).json({
      message: 'Thank you! Your review has been posted.',
      review: newReview
    });
  } catch (err) {
    return sendServerError(res, 'Failed to submit review', err);
  }
};
