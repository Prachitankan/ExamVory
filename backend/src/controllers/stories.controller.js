import { db } from '../models/db.js';
import { sendServerError } from '../config/security.js';

export const getStories = async (req, res) => {
  try {
    const stories = await db.getStories();
    return res.json({ stories });
  } catch (err) {
    return sendServerError(res, 'Failed to fetch success stories', err);
  }
};

export const createStory = async (req, res) => {
  try {
    const { candidateName, examName, rank, score, year, strategy, keyAdvice } = req.body;

    if (!candidateName || !examName || !rank || !score) {
      return res.status(400).json({ error: 'Name, examName, rank, and score are required.' });
    }

    const story = await db.createStory({
      candidateName,
      examName,
      rank,
      score,
      year: year || '2025-2026',
      strategy: strategy || 'Practiced regular full-length mocks and analyzed error trends.',
      keyAdvice: Array.isArray(keyAdvice) ? keyAdvice : (keyAdvice ? [keyAdvice] : ['Consistent revision', 'Speed practice'])
    });

    return res.status(201).json({
      message: 'Success story published successfully',
      story
    });
  } catch (err) {
    return sendServerError(res, 'Failed to create story', err);
  }
};

export const deleteStory = async (req, res) => {
  try {
    const { id } = req.params;
    const removed = await db.deleteStory(id);
    if (!removed) {
      return res.status(404).json({ error: 'Story not found' });
    }
    return res.json({ message: 'Story deleted successfully', story: removed });
  } catch (err) {
    return sendServerError(res, 'Failed to delete story', err);
  }
};
