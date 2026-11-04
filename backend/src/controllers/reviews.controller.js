import { db } from '../models/db.js';

let cachedUpstreamReviews = null;
let lastFetchTime = 0;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes cache

// Helper to fetch live reviews from freemockmaster.com
async function fetchUpstreamReviews() {
  const now = Date.now();
  if (cachedUpstreamReviews && now - lastFetchTime < CACHE_TTL) {
    return cachedUpstreamReviews;
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4000); // 4s timeout

    const res = await fetch('https://www.freemockmaster.com/url-extractor/site-reviews.php?limit=100', {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) FreeMockMaster-Client'
      }
    });
    clearTimeout(timeoutId);

    if (res.ok) {
      const data = await res.json();
      if (data && Array.isArray(data.reviews)) {
        // ONLY keep genuine reviews that have non-empty text written by real candidates!
        const realTextReviews = data.reviews
          .filter((r) => r.text && r.text.trim().length > 0)
          .map((r) => {
            let role = 'DSSSB Aspirant';
            const lowerName = (r.name || '').toLowerCase();
            const lowerText = (r.text || '').toLowerCase();
            if (lowerName.includes('tgt') || lowerText.includes('tgt')) role = 'DSSSB TGT Aspirant';
            else if (lowerName.includes('aso') || lowerText.includes('aso')) role = 'DSSSB ASO Aspirant';
            else if (lowerName.includes('ldc') || lowerName.includes('dass')) role = 'DASS / LDC Candidate';
            else if (lowerText.includes('pyq') || lowerText.includes('selected')) role = 'Selected Candidate';

            return {
              id: `upstream_${r.id}`,
              userName: r.name?.trim() || 'Aspirant',
              userRole: role,
              rating: Number(r.rating) || 5,
              comment: r.text.trim(),
              createdAt: r.date ? new Date(r.date).toISOString() : new Date().toISOString(),
              dateFormatted: r.date || '27 Oct 2026',
              examCategory: 'DSSSB Combined',
              isRealFeedback: true
            };
          });

        cachedUpstreamReviews = realTextReviews;
        lastFetchTime = now;
        return realTextReviews;
      }
    }
  } catch (err) {
    console.warn('Could not fetch live reviews from upstream freemockmaster:', err.message);
  }

  return cachedUpstreamReviews || [];
}

export const getReviews = async (req, res) => {
  try {
    const { sort = 'newest', rating } = req.query;

    // Filter out dummy seeded reviews (rev_1, rev_2, rev_3, rev_4) from db
    const localData = await db.getReviews({ sort });
    const localReal = (localData.reviews || []).filter(
      (r) => !['rev_1', 'rev_2', 'rev_3', 'rev_4'].includes(r.id)
    );

    const upstream = await fetchUpstreamReviews();

    // Merge: candidate submissions first (newest), then real upstream candidate reviews
    let allReviews = [...localReal, ...upstream];

    // Deduplicate
    const seen = new Set();
    allReviews = allReviews.filter((r) => {
      const key = `${r.userName.toLowerCase()}_${r.comment.toLowerCase().slice(0, 25)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    // Compute star breakdown across all real reviews
    const breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    allReviews.forEach((r) => {
      const star = Math.min(5, Math.max(1, Math.round(r.rating || 5)));
      breakdown[star] = (breakdown[star] || 0) + 1;
    });

    const totalCount = allReviews.length;
    const ratingSum = allReviews.reduce((acc, r) => acc + (r.rating || 5), 0);
    const avg = totalCount > 0 ? (ratingSum / totalCount).toFixed(1) : '5.0';

    // Filter by specific rating if requested
    if (rating && !isNaN(Number(rating))) {
      const targetStar = Number(rating);
      allReviews = allReviews.filter((r) => Math.round(r.rating) === targetStar);
    }

    // Sort
    if (sort === 'rating_desc') {
      allReviews.sort((a, b) => b.rating - a.rating);
    } else if (sort === 'oldest') {
      allReviews.sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
    } else {
      // Newest first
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
    return res.status(500).json({ error: 'Failed to fetch reviews', details: err.message });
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

    if (comment.length > 600) {
      return res.status(400).json({ error: 'Comment exceeds 600 character limit.' });
    }

    const newReview = await db.createReview({
      rating: Number(rating),
      comment: comment.trim(),
      userName: userName?.trim() || 'Aspirant',
      userRole: userRole?.trim() || 'DSSSB Aspirant',
      examCategory: examCategory?.trim() || 'DSSSB Combined'
    });

    return res.status(201).json({
      message: 'Thank you! Your review has been posted.',
      review: newReview
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to submit review', details: err.message });
  }
};
