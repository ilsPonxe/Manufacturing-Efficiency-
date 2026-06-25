import express from 'express';
import { allQuery, getQuery, runQuery } from '../database.js';

const router = express.Router();

function requireAuth(req, res, next) {
  if (!req.session.user) return res.status(401).json({ error: 'Not authenticated' });
  next();
}

function requireAdmin(req, res, next) {
  if (!req.session.user || req.session.user.role !== 'Administrador') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
}

// Get all products
router.get('/', requireAuth, async (req, res) => {
  try {
    const buId = req.query.bu_id;
    let sql = `
      SELECT p.*, b.name as bu_name FROM products p
      LEFT JOIN business_units b ON p.bu_id = b.id
      WHERE p.active = 1
    `;
    const params = [];

    if (buId) {
      sql += ' AND p.bu_id = ?';
      params.push(buId);
    }

    sql += ' ORDER BY b.name, p.name';

    const products = await allQuery(sql, params);
    res.json(products);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get single product
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const product = await getQuery(`
      SELECT p.*, b.name as bu_name FROM products p
      LEFT JOIN business_units b ON p.bu_id = b.id
      WHERE p.id = ?
    `, [req.params.id]);

    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json(product);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create product
router.post('/', requireAdmin, async (req, res) => {
  try {
    const { bu_id, name, standard_hours, daily_requirement, absorption_per_unit, efficiency_target } = req.body;

    if (!bu_id || !name || !standard_hours) {
      return res.status(400).json({ error: 'BU, name, and standard hours required' });
    }

    if (standard_hours <= 0) {
      return res.status(400).json({ error: 'Standard hours must be greater than 0' });
    }

    if (daily_requirement && daily_requirement < 0) {
      return res.status(400).json({ error: 'Daily requirement cannot be negative' });
    }

    const result = await runQuery(
      `INSERT INTO products (bu_id, name, standard_hours, daily_requirement, absorption_per_unit, efficiency_target, active, created_by)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
      [bu_id, name, standard_hours, daily_requirement || 0, absorption_per_unit || 0, efficiency_target || 95, req.session.user.username]
    );

    res.json({ success: true, id: result.lastID, message: 'Product created' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update product
router.put('/:id', requireAdmin, async (req, res) => {
  try {
    const { name, standard_hours, daily_requirement, absorption_per_unit, efficiency_target, active } = req.body;

    if (standard_hours && standard_hours <= 0) {
      return res.status(400).json({ error: 'Standard hours must be greater than 0' });
    }

    if (daily_requirement && daily_requirement < 0) {
      return res.status(400).json({ error: 'Daily requirement cannot be negative' });
    }

    await runQuery(
      `UPDATE products SET name = ?, standard_hours = ?, daily_requirement = ?, 
       absorption_per_unit = ?, efficiency_target = ?, active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      [name, standard_hours, daily_requirement, absorption_per_unit, efficiency_target, active ? 1 : 0, req.params.id]
    );

    res.json({ success: true, message: 'Product updated' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete product
router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    await runQuery('UPDATE products SET active = 0 WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Product deactivated' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
