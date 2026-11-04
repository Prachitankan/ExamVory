import { db } from '../models/db.js';

export const getStories = async (req, res) => {
  try {
    const stories = await db.getStories();
    return res.json({ stories });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch success stories', details: err.message });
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
    return res.status(500).json({ error: 'Failed to create story', details: err.message });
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
    return res.status(500).json({ error: 'Failed to delete story', details: err.message });
  }
};
