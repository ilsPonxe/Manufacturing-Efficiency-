// Renderizado de toda la interfaz 2D: paneles, formularios, gráficas y HUD.
'use strict';

const UI = (() => {

  function fmtTime(totalSec) {
    const s = Math.max(0, Math.floor(totalSec));
    const h = String(Math.floor(s / 3600)).padStart(2, '0');
    const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
    const sec = String(s % 60).padStart(2, '0');
    return `${h}:${m}:${sec}`;
  }

  function fmtSec(v) {
    if (v >= 60) return (v / 60).toFixed(1) + ' min';
    return v.toFixed(1) + ' s';
  }

  function el(tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  // ---------------------------------------------------------------- KPI strip
  function renderKpiStrip(container, metrics) {
    const bottleneckName = metrics.bottleneck ? metrics.bottleneck.name : '—';
    const chips = [
      { label: 'Takt Time', value: metrics.takt > 0 ? fmtSec(metrics.takt) : '—', accent: 'blue' },
      { label: 'Cuello de botella', value: bottleneckName, sub: fmtSec(metrics.lineCycle), accent: 'red' },
      { label: 'Capacidad/día', value: metrics.dailyCapacity + ' uds', accent: 'green' },
      { label: 'Eficiencia vs demanda', value: metrics.efficiencyVsDemand.toFixed(0) + '%', accent: metrics.efficiencyVsDemand >= 100 ? 'green' : 'amber' },
      { label: 'Balance de línea', value: metrics.balanceEfficiency.toFixed(0) + '%', accent: 'purple' },
      { label: 'Operadores', value: String(metrics.totalOperators), accent: 'teal' }
    ];
    container.innerHTML = chips.map(c => `
      <div class="kpi-chip accent-${c.accent}">
        <span class="kpi-label">${c.label}</span>
        <span class="kpi-value">${c.value}</span>
        ${c.sub ? `<span class="kpi-sub">${c.sub}</span>` : ''}
      </div>`).join('');
  }

  // ---------------------------------------------------------------- Estaciones
  function renderStationList(container, cfg, handlers) {
    container.innerHTML = '';
    cfg.stations.forEach((st, i) => {
      const card = el('div', 'station-card');
      card.innerHTML = `
        <div class="station-card-head">
          <span class="station-index">${i + 1}</span>
          <input class="station-name" type="text" value="${escapeAttr(st.name)}" />
          <div class="station-move">
            <button class="btn-icon-tiny" data-act="up" ${i === 0 ? 'disabled' : ''}>↑</button>
            <button class="btn-icon-tiny" data-act="down" ${i === cfg.stations.length - 1 ? 'disabled' : ''}>↓</button>
            <button class="btn-icon-tiny danger" data-act="del">✕</button>
          </div>
        </div>
        <div class="station-card-body">
          <label class="mini-field">
            Tiempo de ciclo (seg/ud)
            <input class="station-cycle" type="number" min="1" step="0.5" value="${st.cycleTimeSec}">
          </label>
          <label class="mini-field">
            Empleados
            <div class="stepper">
              <button class="btn-icon-tiny" data-act="emp-dec">−</button>
              <span class="stepper-val">${st.employees}</span>
              <button class="btn-icon-tiny" data-act="emp-inc">+</button>
            </div>
          </label>
          <div class="mini-field">
            Postura
            <div class="segmented" data-field="posture">
              <button class="seg-btn ${st.posture === 'parado' ? 'active' : ''}" data-val="parado">🧍 Parado</button>
              <button class="seg-btn ${st.posture === 'sentado' ? 'active' : ''}" data-val="sentado">🪑 Sentado</button>
            </div>
          </div>
        </div>`;

      card.querySelector('.station-name').addEventListener('change', e => handlers.patch(st.id, { name: e.target.value || st.name }));
      card.querySelector('.station-cycle').addEventListener('change', e => {
        const v = Math.max(0.5, parseFloat(e.target.value) || st.cycleTimeSec);
        handlers.patch(st.id, { cycleTimeSec: v });
      });
      card.querySelectorAll('.seg-btn').forEach(b => b.addEventListener('click', () => handlers.patch(st.id, { posture: b.dataset.val })));
      card.querySelector('[data-act="emp-inc"]').addEventListener('click', () => handlers.patch(st.id, { employees: st.employees + 1 }));
      card.querySelector('[data-act="emp-dec"]').addEventListener('click', () => handlers.patch(st.id, { employees: Math.max(1, st.employees - 1) }));
      card.querySelector('[data-act="up"]').addEventListener('click', () => handlers.move(st.id, -1));
      card.querySelector('[data-act="down"]').addEventListener('click', () => handlers.move(st.id, 1));
      card.querySelector('[data-act="del"]').addEventListener('click', () => {
        if (cfg.stations.length <= 1) { alert('Debe existir al menos una estación.'); return; }
        handlers.remove(st.id);
      });

      container.appendChild(card);
    });
  }

  function escapeAttr(s) { return String(s).replace(/"/g, '&quot;'); }

  // ---------------------------------------------------------------- Demanda
  function fillDemandForm(form, cfg) {
    form.inDemand.value = cfg.dailyDemand;
    form.inShifts.value = cfg.shifts;
    form.inShiftHours.value = cfg.shiftHours;
    form.inBreak.value = cfg.breakMinutes;
  }

  function renderTaktResult(container, metrics) {
    container.innerHTML = `
      <div class="takt-big">
        <div class="takt-num">${metrics.takt > 0 ? fmtSec(metrics.takt) : '—'}</div>
        <div class="takt-caption">Takt Time necesario por unidad</div>
      </div>
      <div class="takt-sub-grid">
        <div><strong>${fmtSec(metrics.avail)}</strong><span>tiempo disponible/día</span></div>
        <div><strong>${metrics.dailyCapacity}</strong><span>uds/día (capacidad real)</span></div>
        <div><strong>${metrics.efficiencyVsDemand.toFixed(0)}%</strong><span>vs demanda objetivo</span></div>
      </div>`;
  }

  // ---------------------------------------------------------------- Gráfica de barras (canvas 2D)
  function drawTaktChart(canvas, rowsA, taktA, rowsB) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || canvas.parentElement.clientWidth;
    const h = canvas.clientHeight || parseInt(canvas.getAttribute('height') || '180', 10);
    if (w < 20 || h < 20) return; // panel/pestaña aún no visible (ancho 0): posponer dibujo
    canvas.width = w * dpr; canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const rows = rowsA;
    if (!rows.length) return;
    const padL = 8, padR = 8, padT = 10, padB = 26;
    const chartW = w - padL - padR, chartH = h - padT - padB;
    const allVals = rows.map(r => r.cyc).concat(rowsB ? rowsB.map(r => r.cyc) : []).concat([taktA || 0]);
    const maxVal = Math.max(1, ...allVals) * 1.15;

    const groupCount = rows.length;
    const groupW = chartW / groupCount;
    const barW = rowsB ? Math.min(26, groupW * 0.3) : Math.min(40, groupW * 0.5);

    // takt line
    if (taktA > 0) {
      const y = padT + chartH - (taktA / maxVal) * chartH;
      ctx.strokeStyle = '#6ee7ff';
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
      ctx.setLineDash([]);
    }

    rows.forEach((r, i) => {
      const gx = padL + i * groupW + groupW / 2;
      const bh = (r.cyc / maxVal) * chartH;
      const bx = rowsB ? gx - barW - 3 : gx - barW / 2;
      const by = padT + chartH - bh;
      ctx.fillStyle = r.overTakt ? '#ff5d5d' : '#34d399';
      roundRect(ctx, bx, by, barW, bh, 5);
      ctx.fill();

      if (rowsB && rowsB[i]) {
        const r2 = rowsB[i];
        const bh2 = (r2.cyc / maxVal) * chartH;
        const bx2 = gx + 3;
        const by2 = padT + chartH - bh2;
        ctx.fillStyle = r2.overTakt ? '#ffb020' : '#8b5cf6';
        roundRect(ctx, bx2, by2, barW, bh2, 5);
        ctx.fill();
      }

      ctx.fillStyle = '#9aa3b8';
      ctx.font = '10px -apple-system, system-ui, sans-serif';
      ctx.textAlign = 'center';
      const label = r.name.length > 9 ? r.name.slice(0, 8) + '…' : r.name;
      ctx.fillText(label, gx, h - 10);
    });
  }

  function roundRect(ctx, x, y, w, h, r) {
    h = Math.max(1, h);
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // ---------------------------------------------------------------- What-If compare
  function renderCompareTable(container, base, whatIf) {
    if (!whatIf) { container.innerHTML = ''; return; }
    const rows = [
      ['Cuello de botella', fmtSec(base.lineCycle), fmtSec(whatIf.lineCycle)],
      ['Capacidad/día', base.dailyCapacity + ' uds', whatIf.dailyCapacity + ' uds'],
      ['Eficiencia vs demanda', base.efficiencyVsDemand.toFixed(0) + '%', whatIf.efficiencyVsDemand.toFixed(0) + '%'],
      ['Balance de línea', base.balanceEfficiency.toFixed(0) + '%', whatIf.balanceEfficiency.toFixed(0) + '%'],
      ['Operadores totales', String(base.totalOperators), String(whatIf.totalOperators)]
    ];
    container.innerHTML = `
      <table class="cmp-table">
        <thead><tr><th></th><th>Real</th><th>What-If</th></tr></thead>
        <tbody>
          ${rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td class="cmp-highlight">${r[2]}</td></tr>`).join('')}
        </tbody>
      </table>`;
  }

  // ---------------------------------------------------------------- Balance summary
  function renderBalanceSummary(container, before, after, employeesArr, stations) {
    const rows = stations.map((st, i) => `<tr><td>${st.name}</td><td>${st.employees}</td><td class="cmp-highlight">${employeesArr[i]}</td></tr>`).join('');
    container.innerHTML = `
      <table class="cmp-table">
        <thead><tr><th>Estación</th><th>Actual</th><th>Sugerido</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="balance-note">Total operadores: <strong>${before}</strong> → <strong>${after}</strong></div>
      <button id="btnApplyBalance" class="btn-primary btn-block" style="margin-top:10px">Aplicar distribución sugerida</button>`;
  }

  // ---------------------------------------------------------------- HUD overlay (por estación)
  function ensureHudNodes(container, count) {
    while (container.children.length < count) {
      const node = el('div', 'hud-station');
      node.innerHTML = `
        <div class="hud-ring"><div class="hud-ring-inner"></div></div>
        <div class="hud-label">
          <div class="hud-name"></div>
          <div class="hud-wip"></div>
        </div>`;
      container.appendChild(node);
    }
    while (container.children.length > count) {
      container.removeChild(container.lastChild);
    }
    return Array.from(container.children);
  }

  function updateHudStation(node, data) {
    if (!data.visible) { node.style.display = 'none'; return; }
    node.style.display = 'flex';
    node.style.left = data.x + 'px';
    node.style.top = data.y + 'px';
    node.classList.toggle('over-takt', !!data.overTakt);
    node.classList.toggle('idle', !data.busy);
    const deg = Math.round(data.progressFrac * 360);
    const ring = node.querySelector('.hud-ring');
    const color = data.overTakt ? '#ff5d5d' : '#34d399';
    ring.style.background = `conic-gradient(${color} ${deg}deg, rgba(255,255,255,0.12) ${deg}deg)`;
    node.querySelector('.hud-name').textContent = data.name;
    node.querySelector('.hud-wip').textContent = data.wipAfter != null ? `WIP: ${data.wipAfter}` : '';
  }

  // ---------------------------------------------------------------- misc
  function detectInstallHint() {
    const isIOS = /iP(ad|hone|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const standalone = window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
    const dismissed = localStorage.getItem('lineSim3D.installHintDismissed') === '1';
    return isIOS && !standalone && !dismissed;
  }

  return {
    fmtTime, fmtSec, renderKpiStrip, renderStationList, fillDemandForm, renderTaktResult,
    drawTaktChart, renderCompareTable, renderBalanceSummary, ensureHudNodes, updateHudStation,
    detectInstallHint
  };
})();
