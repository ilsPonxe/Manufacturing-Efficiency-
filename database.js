import sqlite3 from 'sqlite3';
import bcrypt from 'bcrypt';

const DB_PATH = './manufacturing.db';
let db = null;

export function getDB() {
  if (!db) {
    db = new sqlite3.Database(DB_PATH, (err) => {
      if (err) console.error('Database connection error:', err);
      else console.log('Connected to SQLite database');
    });
  }
  return db;
}

export function initializeDatabase() {
  const database = getDB();
  
  database.serialize(() => {
    // Roles
    database.run(`
      CREATE TABLE IF NOT EXISTS roles (
        id INTEGER PRIMARY KEY,
        name TEXT UNIQUE NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Users
    database.run(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        email TEXT,
        role_id INTEGER,
        bu_id INTEGER,
        active INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        created_by TEXT,
        FOREIGN KEY(role_id) REFERENCES roles(id),
        FOREIGN KEY(bu_id) REFERENCES business_units(id)
      )
    `);

    // Business Units
    database.run(`
      CREATE TABLE IF NOT EXISTS business_units (
        id INTEGER PRIMARY KEY,
        name TEXT UNIQUE NOT NULL,
        efficiency_target REAL DEFAULT 95.0,
        absorption_per_unit REAL,
        supervisor_id INTEGER,
        shift TEXT,
        active INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        created_by TEXT,
        FOREIGN KEY(supervisor_id) REFERENCES users(id)
      )
    `);

    // Products
    database.run(`
      CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY,
        bu_id INTEGER NOT NULL,
        name TEXT NOT NULL,
        standard_hours REAL NOT NULL,
        daily_requirement REAL,
        absorption_per_unit REAL,
        efficiency_target REAL,
        active INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        created_by TEXT,
        FOREIGN KEY(bu_id) REFERENCES business_units(id)
      )
    `);

    // Calendar Months
    database.run(`
      CREATE TABLE IF NOT EXISTS calendar_months (
        id INTEGER PRIMARY KEY,
        month INTEGER NOT NULL,
        year INTEGER NOT NULL,
        working_days INTEGER DEFAULT 22,
        holidays TEXT,
        active INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(month, year)
      )
    `);

    // Production Reports
    database.run(`
      CREATE TABLE IF NOT EXISTS production_reports (
        id INTEGER PRIMARY KEY,
        report_date TEXT NOT NULL,
        month INTEGER,
        bu_id INTEGER NOT NULL,
        product_id INTEGER NOT NULL,
        shift TEXT,
        user_id INTEGER,
        units_produced REAL,
        hours_worked REAL,
        overtime REAL,
        headcount INTEGER,
        comments TEXT,
        variation_reason TEXT,
        standard_hours_gained REAL,
        daily_efficiency REAL,
        absorption_real REAL,
        gap_production REAL,
        gap_efficiency REAL,
        gap_absorption REAL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        created_by TEXT,
        FOREIGN KEY(bu_id) REFERENCES business_units(id),
        FOREIGN KEY(product_id) REFERENCES products(id),
        FOREIGN KEY(user_id) REFERENCES users(id)
      )
    `);

    // Efficiency Targets
    database.run(`
      CREATE TABLE IF NOT EXISTS efficiency_targets (
        id INTEGER PRIMARY KEY,
        bu_id INTEGER,
        product_id INTEGER,
        target_percentage REAL,
        month INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(bu_id) REFERENCES business_units(id),
        FOREIGN KEY(product_id) REFERENCES products(id)
      )
    `);

    // Audit Log
    database.run(`
      CREATE TABLE IF NOT EXISTS audit_log (
        id INTEGER PRIMARY KEY,
        action TEXT NOT NULL,
        table_name TEXT,
        record_id INTEGER,
        user_id INTEGER,
        old_values TEXT,
        new_values TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Insert demo data if empty
    database.get("SELECT COUNT(*) as count FROM users", (err, row) => {
      if (!err && row.count === 0) {
        insertDemoData();
      }
    });
  });
}

function insertDemoData() {
  const database = getDB();

  database.serialize(async () => {
    // Insert roles
    database.run("INSERT INTO roles (name) VALUES (?)", ["Administrador"]);
    database.run("INSERT INTO roles (name) VALUES (?)", ["Supervisor"]);
    database.run("INSERT INTO roles (name) VALUES (?)", ["Viewer"]);

    // Hash passwords
    const adminPassword = await bcrypt.hash('Admin123!', 10);
    const supervisorPassword = await bcrypt.hash('Supervisor123!', 10);
    const viewerPassword = await bcrypt.hash('Viewer123!', 10);

    // Insert users
    database.run("INSERT INTO users (username, password, role_id, email, active, created_by) VALUES (?, ?, ?, ?, ?, ?)",
      ["admin", adminPassword, 1, "admin@company.com", 1, "system"]);
    database.run("INSERT INTO users (username, password, role_id, email, active, created_by) VALUES (?, ?, ?, ?, ?, ?)",
      ["supervisor", supervisorPassword, 2, "supervisor@company.com", 1, "system"]);
    database.run("INSERT INTO users (username, password, role_id, email, active, created_by) VALUES (?, ?, ?, ?, ?, ?)",
      ["viewer", viewerPassword, 3, "viewer@company.com", 1, "system"]);

    // Insert BUs
    database.run("INSERT INTO business_units (name, efficiency_target, supervisor_id, active, created_by) VALUES (?, ?, ?, ?, ?)",
      ["Sport Medicine", 95.0, 2, 1, "system"]);
    database.run("INSERT INTO business_units (name, efficiency_target, supervisor_id, active, created_by) VALUES (?, ?, ?, ?, ?)",
      ["Endoscopy", 95.0, 2, 1, "system"]);
    database.run("INSERT INTO business_units (name, efficiency_target, supervisor_id, active, created_by) VALUES (?, ?, ?, ?, ?)",
      ["Packaging", 92.0, 2, 1, "system"]);

    // Insert Products
    database.run("INSERT INTO products (bu_id, name, standard_hours, daily_requirement, efficiency_target, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [1, "Iconix", 0.45, 100, 95, 1, "system"]);
    database.run("INSERT INTO products (bu_id, name, standard_hours, daily_requirement, efficiency_target, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [1, "Pearl", 0.38, 120, 95, 1, "system"]);
    database.run("INSERT INTO products (bu_id, name, standard_hours, daily_requirement, efficiency_target, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [2, "Desert", 0.52, 80, 95, 1, "system"]);
    database.run("INSERT INTO products (bu_id, name, standard_hours, daily_requirement, efficiency_target, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [3, "Product A", 0.41, 150, 92, 1, "system"]);
    database.run("INSERT INTO products (bu_id, name, standard_hours, daily_requirement, efficiency_target, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [3, "Product B", 0.33, 180, 92, 1, "system"]);

    // Insert calendar months
    const months = [22, 20, 21, 21, 22, 22, 23, 21, 21, 22, 22, 21];
    const currentYear = new Date().getFullYear();
    months.forEach((days, index) => {
      const active = (index + 1) === new Date().getMonth() + 1 ? 1 : 0;
      database.run("INSERT INTO calendar_months (month, year, working_days, active) VALUES (?, ?, ?, ?)",
        [index + 1, currentYear, days, active]);
    });

    console.log('Demo data inserted successfully');
  });
}

export function runQuery(sql, params = []) {
  return new Promise((resolve, reject) => {
    const database = getDB();
    database.run(sql, params, function(err) {
      if (err) reject(err);
      else resolve(this);
    });
  });
}

export function getQuery(sql, params = []) {
  return new Promise((resolve, reject) => {
    const database = getDB();
    database.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

export function allQuery(sql, params = []) {
  return new Promise((resolve, reject) => {
    const database = getDB();
    database.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows || []);
    });
  });
}
