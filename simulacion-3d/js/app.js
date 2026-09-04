// Orquestador de la aplicación: une Store (estado), Sim (motor), SceneBuilder
// (3D) y UI (paneles 2D) en un único loop de render.
'use strict';

(function App() {
  const canvas = document.getElementById('glcanvas');
  const lineScene = new SceneBuilder.LineScene(canvas);
  const runner = new Sim.LineRunner(Store.activeConfig());

  let lastSig = null;
  let clock = { last: performance.now() };

  const hudContainer = document.getElementById('hudOverlay');
  const kpiStrip = document.getElementById('kpiStrip');
  const stationList = document.getElementById('stationList');
  const demandForm = {
    inDemand: document.getElementById('inDemand'),
    inShifts: document.getElementById('inShifts'),
    inShiftHours: document.getElementById('inShiftHours'),
    inBreak: document.getElementById('inBreak')
  };
  const taktResult = document.getElementById('taktResult');
  const taktChart = document.getElementById('taktChart');
  const whatifChart = document.getElementById('whatifChart');
  const whatifCompareTable = document.getElementById('whatifCompareTable');
  const whatifBadge = document.getElementById('whatifBadge');
  const whatifApplyRow = document.getElementById('whatifApplyRow');
  const btnWhatIfEnter = document.getElementById('btnWhatIfEnter');
  const balanceSummary = document.getElementById('balanceSummary');
  const simTimeLabel = document.getElementById('simTimeLabel');
  const unitsLabel = document.getElementById('unitsLabel');

  function stationSignature(cfg) { return cfg.stations.map(s => s.id).join('|'); }

  // ------------------------------------------------------------- render 2D UI
  function renderAll() {
    const s = Store.state;
    const cfg = Store.activeConfig();
    const metrics = Sim.computeMetrics(cfg);

    UI.renderKpiStrip(kpiStrip, metrics);
    UI.renderStationList(stationList, cfg, {
      patch: Store.patchStation,
      move: Store.moveStation,
      remove: Store.removeStation
    });
    UI.fillDemandForm(demandForm, cfg);
    UI.renderTaktResult(taktResult, metrics);
    UI.drawTaktChart(taktChart, metrics.rows, metrics.takt);

    whatifBadge.hidden = !s.whatIfActive;
    document.body.classList.toggle('whatif-mode', s.whatIfActive);
    btnWhatIfEnter.textContent = s.whatIfActive ? '🧪 Editando escenario What-If…' : '🧪 Activar modo What-If';
    btnWhatIfEnter.disabled = s.whatIfActive;
    whatifApplyRow.hidden = !s.whatIfActive;

    if (s.whatIfActive && s.whatIf) {
      const baseMetrics = Sim.computeMetrics(s.config);
      const wifMetrics = Sim.computeMetrics(s.whatIf);
      UI.drawTaktChart(whatifChart, baseMetrics.rows, baseMetrics.takt, wifMetrics.rows);
      UI.renderCompareTable(whatifCompareTable, baseMetrics, wifMetrics);
    } else {
      UI.drawTaktChart(whatifChart, metrics.rows, metrics.takt);
      whatifCompareTable.innerHTML = '<p class="hint-text">Activa el modo What-If para comparar escenarios.</p>';
    }

    document.getElementById('inFixedHeadcount').value =
      document.getElementById('inFixedHeadcount').value || metrics.totalOperators;

    syncSceneIfNeeded(cfg);
  }

  function syncSceneIfNeeded(cfg) {
    const sig = stationSignature(cfg);
    if (sig !== lastSig) {
      lastSig = sig;
      lineScene.build(cfg.stations);
      runner.configure(cfg);
    } else {
      runner.updateParams(cfg.stations);
      cfg.stations.forEach((st, i) => lineScene.refreshStationFigures(i, st));
    }
  }

  // ------------------------------------------------------------- tabs & panel
  document.getElementById('panelTabs').addEventListener('click', e => {
    const btn = e.target.closest('.tab-btn');
    if (!btn) return;
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.tab-pane').forEach(p => p.classList.toggle('active', p.id === 'tab-' + btn.dataset.tab));
    panel.classList.add('open');
    requestAnimationFrame(renderAll); // el canvas recién visible ahora tiene ancho > 0
  });

  const panel = document.getElementById('panel');
  document.getElementById('panelToggle').addEventListener('click', () => {
    panel.classList.toggle('open');
    requestAnimationFrame(renderAll);
  });
  document.getElementById('panelHandle').addEventListener('click', () => panel.classList.remove('open'));

  // ------------------------------------------------------------- estaciones
  document.getElementById('btnAddStation').addEventListener('click', () => Store.addStation());

  // ------------------------------------------------------------- demanda
  function bindNum(input, key) {
    input.addEventListener('change', () => {
      const v = parseFloat(input.value);
      if (!isNaN(v) && v > 0) Store.patchDemand({ [key]: v });
    });
  }
  bindNum(demandForm.inDemand, 'dailyDemand');
  bindNum(demandForm.inShifts, 'shifts');
  bindNum(demandForm.inShiftHours, 'shiftHours');
  demandForm.inBreak.addEventListener('change', () => {
    const v = parseFloat(demandForm.inBreak.value);
    if (!isNaN(v) && v >= 0) Store.patchDemand({ breakMinutes: v });
  });

  // ------------------------------------------------------------- what-if
  btnWhatIfEnter.addEventListener('click', () => Store.enterWhatIf());
  document.getElementById('btnWhatIfApply').addEventListener('click', () => Store.exitWhatIf(true));
  document.getElementById('btnWhatIfDiscard').addEventListener('click', () => Store.exitWhatIf(false));
  document.getElementById('btnWhatIf').addEventListener('click', () => {
    document.querySelector('.tab-btn[data-tab="whatif"]').click();
    panel.classList.add('open');
    if (!Store.state.whatIfActive) Store.enterWhatIf();
  });

  // ------------------------------------------------------------- balanceo
  document.getElementById('btnBalanceTakt').addEventListener('click', () => {
    const cfg = Store.activeConfig();
    const before = cfg.stations.reduce((a, s) => a + s.employees, 0);
    const suggested = Sim.balanceToTakt(cfg);
    const after = suggested.reduce((a, v) => a + v, 0);
    UI.renderBalanceSummary(balanceSummary, before, after, suggested, cfg.stations);
    document.getElementById('btnApplyBalance').addEventListener('click', () => Store.setStationsEmployees(suggested));
  });
  document.getElementById('btnBalanceFixed').addEventListener('click', () => {
    const cfg = Store.activeConfig();
    const total = parseInt(document.getElementById('inFixedHeadcount').value, 10) || cfg.stations.length;
    const before = cfg.stations.reduce((a, s) => a + s.employees, 0);
    const suggested = Sim.balanceFixedHeadcount(cfg, total);
    const after = suggested.reduce((a, v) => a + v, 0);
    UI.renderBalanceSummary(balanceSummary, before, after, suggested, cfg.stations);
    document.getElementById('btnApplyBalance').addEventListener('click', () => Store.setStationsEmployees(suggested));
  });

  // ------------------------------------------------------------- play / velocidad / reset
  const btnPlay = document.getElementById('btnPlay');
  btnPlay.addEventListener('click', () => {
    Store.setPlaying(!Store.state.playing);
  });
  document.querySelectorAll('.speed-btn').forEach(b => {
    b.addEventListener('click', () => {
      document.querySelectorAll('.speed-btn').forEach(x => x.classList.toggle('active', x === b));
      Store.setSimSpeed(parseFloat(b.dataset.speed));
    });
  });
  document.getElementById('btnReset').addEventListener('click', () => {
    runner.reset();
  });

  // ------------------------------------------------------------- install hint (iOS)
  const installHint = document.getElementById('installHint');
  if (UI.detectInstallHint()) installHint.hidden = false;
  document.getElementById('installHintClose').addEventListener('click', () => {
    installHint.hidden = true;
    localStorage.setItem('lineSim3D.installHintDismissed', '1');
  });

  Store.subscribe(renderAll);
  renderAll();

  // ------------------------------------------------------------- render loop
  function frame(now) {
    requestAnimationFrame(frame);
    const realDt = Math.min(0.05, (now - clock.last) / 1000);
    clock.last = now;

    const s = Store.state;
    btnPlay.textContent = s.playing ? '⏸' : '▶';
    btnPlay.setAttribute('aria-label', s.playing ? 'Pausar' : 'Reproducir');

    if (s.playing) {
      let remaining = realDt * s.simSpeed;
      let guard = 0;
      while (remaining > 0 && guard < 400) {
        const step = Math.min(0.2, remaining);
        runner.tick(step);
        remaining -= step;
        guard++;
      }
    }

    const cfg = Store.activeConfig();
    const metrics = Sim.computeMetrics(cfg);

    updateSceneAnimation(cfg, metrics, realDt);
    updateHud(cfg, metrics);

    simTimeLabel.textContent = UI.fmtTime(runner.simTime);
    unitsLabel.textContent = `${runner.finishedGoods} uds · ${cfg.stations.length} estaciones`;

    lineScene.render(runner.simTime);
  }
  requestAnimationFrame(frame);

  function updateSceneAnimation(cfg, metrics, realDt) {
    lineScene.stationGroups.forEach((sg, i) => {
      const busy = runner.working[i];
      const cyc = runner.effCycle[i] || 1;
      sg.figures.forEach(h => Humanoid.animateWork(h, runner.simTime, cyc, busy));

      if (!sg._basePartY) sg._basePartY = sg.part.position.y;
      if (!sg._bounce) sg._bounce = 0;
      if (runner.justCompleted[i]) sg._bounce = 1;
      sg._bounce = Math.max(0, sg._bounce - realDt * 4.5);
      sg.part.position.y = sg._basePartY + sg._bounce * 0.16;
      sg.part.rotation.y += realDt * (busy ? 1.2 : 0.15);

      const isBottleneck = metrics.bottleneck && metrics.bottleneck.id === cfg.stations[i].id;
      const targetOpacity = isBottleneck ? 0.85 : 0;
      sg.bottleneckHalo.material.opacity += (targetOpacity - sg.bottleneckHalo.material.opacity) * 0.1;
    });

    lineScene.wipGroups.forEach((pile, i) => lineScene.setPileCount(pile, runner.wip[i] || 0));
    lineScene.setPileCount(lineScene.shipPileGroup, runner.finishedGoods);
  }

  function updateHud(cfg, metrics) {
    const nodes = UI.ensureHudNodes(hudContainer, lineScene.stationGroups.length);
    lineScene.stationGroups.forEach((sg, i) => {
      const worldPos = new THREE.Vector3(sg.group.position.x, 1.55, 0);
      const proj = lineScene.projectToScreen(worldPos);
      const wipAfter = i < runner.n - 1 ? runner.wip[i] : null;
      UI.updateHudStation(nodes[i], {
        visible: proj.visible,
        x: proj.x, y: proj.y,
        progressFrac: runner.stationProgressFrac(i),
        busy: runner.working[i],
        overTakt: metrics.rows[i] ? metrics.rows[i].overTakt : false,
        name: cfg.stations[i].name,
        wipAfter
      });
    });
  }
})();
