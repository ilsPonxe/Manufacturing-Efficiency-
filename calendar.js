import express from 'express';
import { allQuery, getQuery, runQuery } from '../database.js';

const router = express.Router();

function requireAdmin(req, res, next) {
  if (!req.session.user || req.session.user.role !== 'Administrador') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
}

// Get all months
router.get('/months', async (req, res) => {
  try {
    const year = req.query.year || new Date().getFullYear();
    const months = await allQuery(
      'SELECT * FROM calendar_months WHERE year = ? ORDER BY month',
      [year]
    );

    res.json(months);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get single month
router.get('/months/:id', async (req, res) => {
  try {
    const month = await getQuery('SELECT * FROM calendar_months WHERE id = ?', [req.params.id]);
    if (!month) return res.status(404).json({ error: 'Month not found' });
    res.json(month);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update month
router.put('/months/:id', requireAdmin, async (req, res) => {
  try {
    const { working_days, holidays, active } = req.body;

    if (working_days < 0 || working_days > 31) {
      return res.status(400).json({ error: 'Working days must be between 0-31' });
    }

    // If setting as active, deactivate others for the same year
    if (active) {
      const month = await getQuery('SELECT year FROM calendar_months WHERE id = ?', [req.params.id]);
      await runQuery('UPDATE calendar_months SET active = 0 WHERE year = ?', [month.year]);
    }

    await runQuery(
      'UPDATE calendar_months SET working_days = ?, holidays = ?, active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [working_days, holidays || null, active ? 1 : 0, req.params.id]
    );

    res.json({ success: true, message: 'Month updated' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get active month
router.get('/active', async (req, res) => {
  try {
    const year = req.query.year || new Date().getFullYear();
    const month = await getQuery(
      'SELECT * FROM calendar_months WHERE year = ? AND active = 1',
      [year]
    );

    if (!month) {
      return res.status(404).json({ error: 'No active month for this year' });
    }

    res.json(month);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
