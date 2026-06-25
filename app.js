// State
let appState = {
  user: null,
  bus: [],
  products: [],
  reports: [],
  months: [],
  charts: {}
};

// Initialize app
document.addEventListener('DOMContentLoaded', async () => {
  await checkAuth();
  if (appState.user) {
    await initApp();
  }
});

// Check authentication
async function checkAuth() {
  try {
    const response = await fetch('/api/auth/me');
    if (response.ok) {
      const data = await response.json();
      appState.user = data.user;
      document.getElementById('username').textContent = `👤 ${data.user.username}`;
      document.getElementById('userRole').textContent = data.user.role;

      // Show admin menu if admin
      if (data.user.role === 'Administrador') {
        document.getElementById('adminMenu').style.display = 'block';
      }
    } else {
      window.location.href = '/public/login.html';
    }
  } catch (error) {
    window.location.href = '/public/login.html';
  }
}

// Initialize application
async function initApp() {
  await loadBUs();
  await loadProducts();
  await loadMonths();
  await loadDashboard();
  
  // Set today's date in report form
  document.getElementById('report_date').valueAsDate = new Date();
}

// Load Business Units
async function loadBUs() {
  try {
    const response = await fetch('/api/bu');
    appState.bus = await response.json();
    
    // Populate selects
    const buSelect = document.getElementById('report_bu');
    const dashBU = document.getElementById('dashBU');
    const productBU = document.getElementById('product_bu');
    
    buSelect.innerHTML = '<option value="">Seleccionar BU...</option>';
    dashBU.innerHTML = '<option value="">Todas las BU</option>';
    productBU.innerHTML = '';
    
    appState.bus.forEach(bu => {
      buSelect.innerHTML += `<option value="${bu.id}">${bu.name}</option>`;
      dashBU.innerHTML += `<option value="${bu.id}">${bu.name}</option>`;
      productBU.innerHTML += `<option value="${bu.id}">${bu.name}</option>`;
    });
  } catch (error) {
    console.error('Error loading BUs:', error);
  }
}

// Load Products
async function loadProducts() {
  try {
    const response = await fetch('/api/products');
    appState.products = await response.json();
  } catch (error) {
    console.error('Error loading products:', error);
  }
}

// Load months
async function loadMonths() {
  try {
    const year = new Date().getFullYear();
    const response = await fetch(`/api/calendar/months?year=${year}`);
    appState.months = await response.json();
    
    const monthSelect = document.getElementById('report_month');
    const dashMonth = document.getElementById('dashMonth');
    
    monthSelect.innerHTML = '';
    dashMonth.innerHTML = '<option value="">Mes actual</option>';
    
    appState.months.forEach(month => {
      const monthName = new Date(2024, month.month - 1).toLocaleString('es', { month: 'long' });
      monthSelect.innerHTML += `<option value="${month.month}">${monthName}</option>`;
      dashMonth.innerHTML += `<option value="${month.month}">${monthName}</option>`;
    });
  } catch (error) {
    console.error('Error loading months:', error);
  }
}

// Load report products
function loadReportProducts() {
  const buId = document.getElementById('report_bu').value;
  const productSelect = document.getElementById('report_product');
  
  productSelect.innerHTML = '<option value="">Seleccionar Producto...</option>';
  
  const buProducts = appState.products.filter(p => p.bu_id == buId && p.active);
  buProducts.forEach(p => {
    productSelect.innerHTML += `<option value="${p.id}">${p.name}</option>`;
  });
}

// Load Dashboard
async function loadDashboard() {
  try {
    const month = document.getElementById('dashMonth').value || '';
    const buId = document.getElementById('dashBU').value || '';
    
    let url = '/api/dashboard/summary?';
    if (month) url += `month=${month}&`;
    if (buId) url += `bu_id=${buId}&`;
    
    const response = await fetch(url);
    const data = await response.json();
    
    // Render KPIs
    renderKPIs(data.mtdTotals, data.workingDays);
    
    // Render charts
    renderCharts(data.byDate, data.byBU);
    
    // Render tables
    renderTables(data);
  } catch (error) {
    console.error('Error loading dashboard:', error);
  }
}

// Render KPIs
function renderKPIs(totals, workingDays) {
  const kpiGrid = document.getElementById('kpiGrid');
  
  const getStatus = (efficiency) => {
    if (efficiency >= 95) return 'green';
    if (efficiency >= 90) return 'yellow';
    return 'red';
  };
  
  const kpis = [
    { label: 'Eficiencia MTD', value: totals.efficiency_mtd.toFixed(1) + '%', status: getStatus(totals.efficiency_mtd) },
    { label: 'Unidades Producidas', value: Math.floor(totals.units_produced), status: 'green' },
    { label: 'Horas Trabajadas', value: totals.hours_worked.toFixed(1), status: 'green' },
    { label: 'Horas Estándar', value: totals.standard_hours_gained.toFixed(1), status: 'green' },
    { label: 'Absorción Real', value: totals.absorption_real.toFixed(1), status: 'green' },
    { label: 'Reportes', value: totals.daily_count, status: 'green' }
  ];
  
  kpiGrid.innerHTML = kpis.map(kpi => `
    <div class="kpi-card ${kpi.status}">
      <div class="kpi-label">${kpi.label}</div>
      <div class="kpi-value">${kpi.value}</div>
      <div class="kpi-sub">${kpi.status === 'green' ? '✓' : (kpi.status === 'yellow' ? '⚠️' : '❌')}</div>
    </div>
  `).join('');
}

// Render Charts
function renderCharts(byDate, byBU) {
  // Destroy old charts
  Object.values(appState.charts).forEach(chart => {
    if (chart) chart.destroy();
  });
  appState.charts = {};
  
  // Daily efficiency chart
  if (byDate && byDate.length > 0) {
    const ctx1 = document.getElementById('chart-daily-efficiency')?.getContext('2d');
    if (ctx1) {
      appState.charts.daily = new Chart(ctx1, {
        type: 'line',
        data: {
          labels: byDate.map(d => d.date),
          datasets: [{
            label: 'Eficiencia %',
            data: byDate.map(d => d.efficiency),
            borderColor: '#667eea',
            backgroundColor: 'rgba(102, 126, 234, 0.1)',
            borderWidth: 2,
            fill: true,
            tension: 0.3
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: { y: { min: 0, max: 120 } }
        }
      });
    }
  }
  
  // BU efficiency chart
  if (byBU && byBU.length > 0) {
    const ctx2 = document.getElementById('chart-mtd-efficiency')?.getContext('2d');
    if (ctx2) {
      appState.charts.bu = new Chart(ctx2, {
        type: 'bar',
        data: {
          labels: byBU.map(b => `BU ${b.bu_id}`),
          datasets: [{
            label: 'Eficiencia %',
            data: byBU.map(b => b.hours_worked > 0 ? (b.standard_hours_gained / b.hours_worked * 100) : 0),
            backgroundColor: '#667eea'
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: { y: { min: 0, max: 120 } }
        }
      });
    }
  }
}

// Render Tables
function renderTables(data) {
  // Will be implemented based on data structure
}

// Submit Report
async function submitReport(event) {
  event.preventDefault();
  
  const reportData = {
    report_date: document.getElementById('report_date').value,
    month: document.getElementById('report_month').value,
    bu_id: document.getElementById('report_bu').value,
    product_id: document.getElementById('report_product').value,
    shift: document.getElementById('report_shift').value,
    units_produced: parseFloat(document.getElementById('report_units').value),
    hours_worked: parseFloat(document.getElementById('report_hours').value),
    overtime: parseFloat(document.getElementById('report_overtime').value) || 0,
    headcount: parseInt(document.getElementById('report_headcount').value) || 0,
    comments: document.getElementById('report_comments').value,
    variation_reason: document.getElementById('report_variation').value
  };
  
  try {
    const response = await fetch('/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(reportData)
    });
    
    if (response.ok) {
      const result = await response.json();
      alert('Reporte guardado exitosamente');
      document.getElementById('reportForm').reset();
      document.getElementById('report_date').valueAsDate = new Date();
      await loadDashboard();
    } else {
      const error = await response.json();
      alert('Error: ' + error.error);
    }
  } catch (error) {
    alert('Error al guardar reporte: ' + error.message);
  }
}

// Add BU
async function addBU(event) {
  event.preventDefault();
  
  const buData = {
    name: document.getElementById('bu_name').value,
    efficiency_target: parseFloat(document.getElementById('bu_target').value)
  };
  
  try {
    const response = await fetch('/api/bu', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(buData)
    });
    
    if (response.ok) {
      alert('BU creada exitosamente');
      document.getElementById('bu_name').value = '';
      document.getElementById('bu_target').value = '95';
      await loadBUs();
    } else {
      const error = await response.json();
      alert('Error: ' + error.error);
    }
  } catch (error) {
    alert('Error al crear BU: ' + error.message);
  }
}

// Add Product
async function addProduct(event) {
  event.preventDefault();
  
  const productData = {
    bu_id: document.getElementById('product_bu').value,
    name: document.getElementById('product_name').value,
    standard_hours: parseFloat(document.getElementById('product_std_hrs').value),
    daily_requirement: parseFloat(document.getElementById('product_daily').value) || 0
  };
  
  try {
    const response = await fetch('/api/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(productData)
    });
    
    if (response.ok) {
      alert('Producto creado exitosamente');
      document.getElementById('product_name').value = '';
      document.getElementById('product_std_hrs').value = '';
      document.getElementById('product_daily').value = '';
      await loadProducts();
    } else {
      const error = await response.json();
      alert('Error: ' + error.error);
    }
  } catch (error) {
    alert('Error al crear producto: ' + error.message);
  }
}

// Add User (Admin)
async function addUser(event) {
  event.preventDefault();
  
  if (!appState.user || appState.user.role !== 'Administrador') {
    alert('Solo administradores pueden crear usuarios');
    return;
  }
  
  const userData = {
    username: document.getElementById('new_username').value,
    password: document.getElementById('new_password').value,
    email: document.getElementById('new_email').value,
    role_id: document.getElementById('new_role').value
  };
  
  try {
    const response = await fetch('/api/admin/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userData)
    });
    
    if (response.ok) {
      alert('Usuario creado exitosamente');
      document.getElementById('new_username').value = '';
      document.getElementById('new_password').value = '';
      document.getElementById('new_email').value = '';
    } else {
      const error = await response.json();
      alert('Error: ' + error.error);
    }
  } catch (error) {
    alert('Error al crear usuario: ' + error.message);
  }
}

// Navigation functions
function goTo(view) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById(view).classList.add('active');
  
  document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));
  event.target.classList.add('active');
  
  if (view === 'dashboard') loadDashboard();
}

function switchTab(tabId) {
  document.querySelectorAll('.tab-content').forEach(tab => tab.classList.remove('active'));
  document.getElementById(tabId).classList.add('active');
  
  document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
  event.target.classList.add('active');
}

// Logout
async function logout() {
  try {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/public/login.html';
  } catch (error) {
    console.error('Logout error:', error);
  }
}
