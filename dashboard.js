import express from 'express';
import { allQuery, getQuery } from '../database.js';

const router = express.Router();

function requireAuth(req, res, next) {
  if (!req.session.user) return res.status(401).json({ error: 'Not authenticated' });
  next();
}

// Get dashboard summary
router.get('/summary', requireAuth, async (req, res) => {
  try {
    const { month, bu_id, product_id } = req.query;
    const currentDate = new Date();
    const currentMonth = month || (currentDate.getMonth() + 1);
    const currentYear = currentDate.getFullYear();

    // Get all reports for the month
    let sql = `
      SELECT pr.*, p.standard_hours, p.daily_requirement, p.absorption_per_unit,
             b.efficiency_target as bu_target
      FROM production_reports pr
      LEFT JOIN products p ON pr.product_id = p.id
      LEFT JOIN business_units b ON pr.bu_id = b.id
      WHERE strftime('%m', pr.report_date) = ? AND strftime('%Y', pr.report_date) = ?
    `;
    const params = [String(currentMonth).padStart(2, '0'), String(currentYear)];

    if (bu_id) {
      sql += ' AND pr.bu_id = ?';
      params.push(bu_id);
    }

    if (product_id) {
      sql += ' AND pr.product_id = ?';
      params.push(product_id);
    }

    const reports = await allQuery(sql, params);

    // Calculate MTD totals
    const mtdTotals = {
      units_produced: 0,
      hours_worked: 0,
      standard_hours_gained: 0,
      absorption_real: 0,
      efficiency_mtd: 0,
      daily_count: reports.length
    };

    const byBU = {};
    const byProduct = {};
    const daysByDate = {};

    reports.forEach(r => {
      mtdTotals.units_produced += r.units_produced || 0;
      mtdTotals.hours_worked += r.hours_worked || 0;
      mtdTotals.standard_hours_gained += r.standard_hours_gained || 0;
      mtdTotals.absorption_real += r.absorption_real || 0;

      // By BU
      if (!byBU[r.bu_id]) {
        byBU[r.bu_id] = {
          bu_id: r.bu_id,
          units_produced: 0,
          hours_worked: 0,
          standard_hours_gained: 0,
          absorption_real: 0
        };
      }
      byBU[r.bu_id].units_produced += r.units_produced || 0;
      byBU[r.bu_id].hours_worked += r.hours_worked || 0;
      byBU[r.bu_id].standard_hours_gained += r.standard_hours_gained || 0;
      byBU[r.bu_id].absorption_real += r.absorption_real || 0;

      // By Product
      if (!byProduct[r.product_id]) {
        byProduct[r.product_id] = {
          product_id: r.product_id,
          units_produced: 0,
          hours_worked: 0,
          standard_hours_gained: 0
        };
      }
      byProduct[r.product_id].units_produced += r.units_produced || 0;
      byProduct[r.product_id].hours_worked += r.hours_worked || 0;
      byProduct[r.product_id].standard_hours_gained += r.standard_hours_gained || 0;

      // By date
      if (!daysByDate[r.report_date]) {
        daysByDate[r.report_date] = {
          date: r.report_date,
          units: 0,
          hours: 0,
          std_hrs: 0,
          efficiency: 0
        };
      }
      daysByDate[r.report_date].units += r.units_produced || 0;
      daysByDate[r.report_date].hours += r.hours_worked || 0;
      daysByDate[r.report_date].std_hrs += r.standard_hours_gained || 0;
    });

    // Calculate MTD efficiency
    if (mtdTotals.hours_worked > 0) {
      mtdTotals.efficiency_mtd = (mtdTotals.standard_hours_gained / mtdTotals.hours_worked) * 100;
    }

    // Calculate daily efficiency
    Object.keys(daysByDate).forEach(date => {
      const day = daysByDate[date];
      if (day.hours > 0) {
        day.efficiency = (day.std_hrs / day.hours) * 100;
      }
    });

    // Get calendar working days
    const calendarMonth = await getQuery(
      'SELECT working_days FROM calendar_months WHERE month = ? AND year = ?',
      [currentMonth, currentYear]
    );

    const workingDays = calendarMonth ? calendarMonth.working_days : 22;

    // Get product requirements
    const products = await allQuery('SELECT * FROM products WHERE active = 1');
    
    const recommendations = [];
    
    // Generate recommendations
    if (mtdTotals.efficiency_mtd < 95) {
      const hoursNeeded = mtdTotals.standard_hours_gained / 0.95;
      const hoursToReduce = mtdTotals.hours_worked - hoursNeeded;
      const stdHrsNeeded = mtdTotals.hours_worked * 0.95 - mtdTotals.standard_hours_gained;
      
      recommendations.push({
        priority: 'high',
        title: 'Eficiencia por debajo de meta',
        message: `Necesitas reducir ${hoursToReduce.toFixed(1)} horas trabajadas o generar ${stdHrsNeeded.toFixed(1)} horas estándar adicionales`,
        type: 'efficiency'
      });
    }

    res.json({
      mtdTotals: {
        ...mtdTotals,
        efficiency_mtd: parseFloat(mtdTotals.efficiency_mtd.toFixed(2))
      },
      byBU: Object.values(byBU),
      byProduct: Object.values(byProduct),
      byDate: Object.values(daysByDate),
      workingDays,
      currentMonth,
      currentYear,
      recommendations
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get daily summary
router.get('/daily', requireAuth, async (req, res) => {
  try {
    const { report_date } = req.query;
    const date = report_date || new Date().toISOString().split('T')[0];

    const reports = await allQuery(`
      SELECT pr.*, b.name as bu_name, p.name as product_name, u.username as reported_by
      FROM production_reports pr
      LEFT JOIN business_units b ON pr.bu_id = b.id
      LEFT JOIN products p ON pr.product_id = p.id
      LEFT JOIN users u ON pr.user_id = u.id
      WHERE pr.report_date = ?
      ORDER BY b.name, p.name
    `, [date]);

    // Calculate daily totals
    const totals = {
      units_produced: 0,
      hours_worked: 0,
      standard_hours_gained: 0,
      efficiency: 0,
      absorption_real: 0,
      overtime: 0
    };

    const byBU = {};

    reports.forEach(r => {
      totals.units_produced += r.units_produced || 0;
      totals.hours_worked += r.hours_worked || 0;
      totals.standard_hours_gained += r.standard_hours_gained || 0;
      totals.absorption_real += r.absorption_real || 0;
      totals.overtime += r.overtime || 0;

      if (!byBU[r.bu_id]) {
        byBU[r.bu_id] = {
          bu_name: r.bu_name,
          units: 0,
          hours: 0,
          std_hrs: 0,
          efficiency: 0
        };
      }
      byBU[r.bu_id].units += r.units_produced || 0;
      byBU[r.bu_id].hours += r.hours_worked || 0;
      byBU[r.bu_id].std_hrs += r.standard_hours_gained || 0;
    });

    if (totals.hours_worked > 0) {
      totals.efficiency = (totals.standard_hours_gained / totals.hours_worked) * 100;
    }

    Object.keys(byBU).forEach(buId => {
      const bu = byBU[buId];
      if (bu.hours > 0) {
        bu.efficiency = (bu.std_hrs / bu.hours) * 100;
      }
    });

    res.json({
      date,
      reports,
      totals: {
        ...totals,
        efficiency: parseFloat(totals.efficiency.toFixed(2))
      },
      byBU: Object.values(byBU)
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
