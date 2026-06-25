import express from 'express';
import { allQuery, getQuery, runQuery } from '../database.js';

const router = express.Router();

// Middleware to check authentication
function requireAuth(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  next();
}

function requireAdmin(req, res, next) {
  if (!req.session.user || req.session.user.role !== 'Administrador') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
}

// Get all BUs
router.get('/', requireAuth, async (req, res) => {
  try {
    const bus = await allQuery(`
      SELECT b.*, u.username as supervisor_name FROM business_units b
      LEFT JOIN users u ON b.supervisor_id = u.id
      ORDER BY b.name
    `);
    res.json(bus);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get single BU
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const bu = await getQuery(`
      SELECT b.*, u.username as supervisor_name FROM business_units b
      LEFT JOIN users u ON b.supervisor_id = u.id
      WHERE b.id = ?
    `, [req.params.id]);
    if (!bu) return res.status(404).json({ error: 'BU not found' });
    res.json(bu);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create BU
router.post('/', requireAdmin, async (req, res) => {
  try {
    const { name, efficiency_target, supervisor_id, shift } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'BU name required' });
    }

    if (efficiency_target < 0 || efficiency_target > 150) {
      return res.status(400).json({ error: 'Efficiency target must be between 0-150%' });
    }

    const result = await runQuery(
      `INSERT INTO business_units (name, efficiency_target, supervisor_id, shift, active, created_by)
       VALUES (?, ?, ?, ?, 1, ?)`,
      [name, efficiency_target || 95, supervisor_id || null, shift || 'All', req.session.user.username]
    );

    res.json({ success: true, id: result.lastID, message: 'BU created' });
  } catch (error) {
    if (error.message.includes('UNIQUE')) {
      res.status(400).json({ error: 'BU name already exists' });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
});

// Update BU
router.put('/:id', requireAdmin, async (req, res) => {
  try {
    const { name, efficiency_target, supervisor_id, shift, active } = req.body;

    if (efficiency_target < 0 || efficiency_target > 150) {
      return res.status(400).json({ error: 'Efficiency target must be between 0-150%' });
    }

    await runQuery(
      `UPDATE business_units SET name = ?, efficiency_target = ?, supervisor_id = ?, 
       shift = ?, active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      [name, efficiency_target, supervisor_id, shift, active ? 1 : 0, req.params.id]
    );

    res.json({ success: true, message: 'BU updated' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete BU
router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    await runQuery('UPDATE business_units SET active = 0 WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'BU deactivated' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
