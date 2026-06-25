import express from 'express';
import bcrypt from 'bcrypt';
import { allQuery, getQuery, runQuery } from '../database.js';

const router = express.Router();

function requireAdmin(req, res, next) {
  if (!req.session.user || req.session.user.role !== 'Administrador') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
}

// Get all users
router.get('/users', requireAdmin, async (req, res) => {
  try {
    const users = await allQuery(`
      SELECT u.*, r.name as role_name, b.name as bu_name FROM users u
      LEFT JOIN roles r ON u.role_id = r.id
      LEFT JOIN business_units b ON u.bu_id = b.id
      ORDER BY u.username
    `);

    // Remove passwords from response
    const safe_users = users.map(u => {
      const { password, ...rest } = u;
      return rest;
    });

    res.json(safe_users);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create user
router.post('/users', requireAdmin, async (req, res) => {
  try {
    const { username, password, email, role_id, bu_id } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password required' });
    }

    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const result = await runQuery(
      `INSERT INTO users (username, password, email, role_id, bu_id, active, created_by)
       VALUES (?, ?, ?, ?, ?, 1, ?)`,
      [username, hashedPassword, email || null, role_id || 3, bu_id || null, req.session.user.username]
    );

    res.json({ success: true, id: result.lastID, message: 'User created' });
  } catch (error) {
    if (error.message.includes('UNIQUE')) {
      res.status(400).json({ error: 'Username already exists' });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
});

// Update user
router.put('/users/:id', requireAdmin, async (req, res) => {
  try {
    const { username, email, role_id, bu_id, active } = req.body;

    await runQuery(
      `UPDATE users SET username = ?, email = ?, role_id = ?, bu_id = ?, active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      [username, email, role_id, bu_id, active ? 1 : 0, req.params.id]
    );

    res.json({ success: true, message: 'User updated' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Reset user password
router.post('/users/:id/reset-password', requireAdmin, async (req, res) => {
  try {
    const newPassword = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await runQuery(
      'UPDATE users SET password = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [hashedPassword, req.params.id]
    );

    res.json({ success: true, newPassword, message: 'Password reset. Share with user.' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Deactivate user
router.post('/users/:id/deactivate', requireAdmin, async (req, res) => {
  try {
    await runQuery('UPDATE users SET active = 0 WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'User deactivated' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get audit log
router.get('/audit-log', requireAdmin, async (req, res) => {
  try {
    const logs = await allQuery(`
      SELECT a.*, u.username FROM audit_log a
      LEFT JOIN users u ON a.user_id = u.id
      ORDER BY a.created_at DESC
      LIMIT 100
    `);

    res.json(logs);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Clear demo data
router.post('/clear-demo-data', requireAdmin, async (req, res) => {
  try {
    await runQuery('DELETE FROM production_reports');
    await runQuery('DELETE FROM audit_log');
    
    res.json({ success: true, message: 'Demo production data cleared' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get system stats
router.get('/stats', requireAdmin, async (req, res) => {
  try {
    const userCount = await getQuery('SELECT COUNT(*) as count FROM users WHERE active = 1');
    const buCount = await getQuery('SELECT COUNT(*) as count FROM business_units WHERE active = 1');
    const productCount = await getQuery('SELECT COUNT(*) as count FROM products WHERE active = 1');
    const reportCount = await getQuery('SELECT COUNT(*) as count FROM production_reports');

    res.json({
      users: userCount.count,
      business_units: buCount.count,
      products: productCount.count,
      reports: reportCount.count
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
