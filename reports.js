import express from 'express';
import { allQuery, getQuery, runQuery } from '../database.js';

const router = express.Router();

function requireAuth(req, res, next) {
  if (!req.session.user) return res.status(401).json({ error: 'Not authenticated' });
  next();
}

// Utility function to calculate metrics
async function calculateMetrics(report) {
  // Get product info
  const product = await getQuery('SELECT standard_hours, efficiency_target FROM products WHERE id = ?', [report.product_id]);
  
  // Get BU info
  const bu = await getQuery('SELECT efficiency_target FROM business_units WHERE id = ?', [report.bu_id]);

  // Calculate standard hours gained
  const standard_hours_gained = report.units_produced * product.standard_hours;

  // Calculate efficiency
  const daily_efficiency = report.hours_worked > 0 ? (standard_hours_gained / report.hours_worked) * 100 : 0;

  // Get daily requirement
  const daily_requirement = product.daily_requirement || 0;
  const gap_production = report.units_produced - daily_requirement;

  // Absorption
  const absorption_real = report.units_produced * (product.absorption_per_unit || 0);
  const absorption_required = daily_requirement * (product.absorption_per_unit || 0);
  const gap_absorption = absorption_real - absorption_required;

  // Efficiency gap
  const target = product.efficiency_target || bu.efficiency_target || 95;
  const gap_efficiency = daily_efficiency - target;

  return {
    standard_hours_gained: parseFloat(standard_hours_gained.toFixed(2)),
    daily_efficiency: parseFloat(daily_efficiency.toFixed(2)),
    gap_production: parseFloat(gap_production.toFixed(2)),
    absorption_real: parseFloat(absorption_real.toFixed(2)),
    gap_absorption: parseFloat(gap_absorption.toFixed(2)),
    gap_efficiency: parseFloat(gap_efficiency.toFixed(2))
  };
}

// Get all reports with filters
router.get('/', requireAuth, async (req, res) => {
  try {
    const { report_date, bu_id, product_id, month } = req.query;
    let sql = `
      SELECT pr.*, 
             b.name as bu_name, 
             p.name as product_name,
             u.username as reported_by
      FROM production_reports pr
      LEFT JOIN business_units b ON pr.bu_id = b.id
      LEFT JOIN products p ON pr.product_id = p.id
      LEFT JOIN users u ON pr.user_id = u.id
      WHERE 1=1
    `;
    const params = [];

    if (report_date) {
      sql += ' AND pr.report_date = ?';
      params.push(report_date);
    }

    if (bu_id) {
      sql += ' AND pr.bu_id = ?';
      params.push(bu_id);
    }

    if (product_id) {
      sql += ' AND pr.product_id = ?';
      params.push(product_id);
    }

    if (month) {
      sql += ' AND pr.month = ?';
      params.push(month);
    }

    sql += ' ORDER BY pr.report_date DESC, pr.created_at DESC';

    const reports = await allQuery(sql, params);
    res.json(reports);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create report
router.post('/', requireAuth, async (req, res) => {
  try {
    const { report_date, month, bu_id, product_id, shift, units_produced, hours_worked, overtime, headcount, comments, variation_reason } = req.body;

    if (!report_date || !bu_id || !product_id || units_produced === undefined || hours_worked === undefined) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    if (units_produced < 0) {
      return res.status(400).json({ error: 'Units produced cannot be negative' });
    }

    if (hours_worked <= 0 && units_produced > 0) {
      return res.status(400).json({ error: 'Hours worked required if units produced' });
    }

    // Calculate metrics
    const metrics = await calculateMetrics({
      product_id,
      bu_id,
      units_produced,
      hours_worked
    });

    const result = await runQuery(
      `INSERT INTO production_reports 
       (report_date, month, bu_id, product_id, shift, user_id, units_produced, hours_worked, overtime, headcount, comments, variation_reason,
        standard_hours_gained, daily_efficiency, absorption_real, gap_production, gap_efficiency, gap_absorption, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [report_date, month, bu_id, product_id, shift, req.session.user.id, units_produced, hours_worked, overtime || 0, headcount || 0, 
       comments, variation_reason, metrics.standard_hours_gained, metrics.daily_efficiency, metrics.absorption_real,
       metrics.gap_production, metrics.gap_efficiency, metrics.gap_absorption, req.session.user.username]
    );

    res.json({ success: true, id: result.lastID, metrics, message: 'Report created' });
  } catch (error) {
    console.error('Report creation error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Update report
router.put('/:id', requireAuth, async (req, res) => {
  try {
    const { units_produced, hours_worked, overtime, headcount, comments, variation_reason } = req.body;

    if (units_produced < 0) {
      return res.status(400).json({ error: 'Units produced cannot be negative' });
    }

    if (hours_worked <= 0 && units_produced > 0) {
      return res.status(400).json({ error: 'Hours worked required if units produced' });
    }

    // Get report for product_id and bu_id
    const report = await getQuery('SELECT product_id, bu_id FROM production_reports WHERE id = ?', [req.params.id]);

    // Calculate new metrics
    const metrics = await calculateMetrics({
      product_id: report.product_id,
      bu_id: report.bu_id,
      units_produced,
      hours_worked
    });

    await runQuery(
      `UPDATE production_reports SET units_produced = ?, hours_worked = ?, overtime = ?, headcount = ?, comments = ?, variation_reason = ?,
       standard_hours_gained = ?, daily_efficiency = ?, absorption_real = ?, gap_production = ?, gap_efficiency = ?, gap_absorption = ?,
       updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      [units_produced, hours_worked, overtime || 0, headcount || 0, comments, variation_reason,
       metrics.standard_hours_gained, metrics.daily_efficiency, metrics.absorption_real,
       metrics.gap_production, metrics.gap_efficiency, metrics.gap_absorption, req.params.id]
    );

    res.json({ success: true, metrics, message: 'Report updated' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete report
router.delete('/:id', requireAuth, async (req, res) => {
  try {
    // Check if user is admin or supervisor
    if (req.session.user.role === 'Viewer') {
      return res.status(403).json({ error: 'Cannot delete reports' });
    }

    await runQuery('DELETE FROM production_reports WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Report deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
