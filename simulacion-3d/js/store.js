// Estado de la aplicación + persistencia local (localStorage) + pub/sub simple.
'use strict';

const Store = (() => {
  const STORAGE_KEY = 'lineSim3D.v1';

  function uid() {
    return 'st_' + Math.random().toString(36).slice(2, 9);
  }

  function defaultState() {
    return {
      config: {
        dailyDemand: 480,
        shiftHours: 8,
        shifts: 1,
        breakMinutes: 40,
        stations: [
          { id: uid(), name: 'Corte',        cycleTimeSec: 32, employees: 1, posture: 'parado' },
          { id: uid(), name: 'Ensamble 1',   cycleTimeSec: 55, employees: 2, posture: 'sentado' },
          { id: uid(), name: 'Ensamble 2',   cycleTimeSec: 40, employees: 1, posture: 'parado' },
          { id: uid(), name: 'Inspección',   cycleTimeSec: 28, employees: 1, posture: 'sentado' },
          { id: uid(), name: 'Empaque',      cycleTimeSec: 35, employees: 1, posture: 'parado' }
        ]
      },
      whatIf: null,        // copia de config cuando el modo what-if está activo
      whatIfActive: false,
      simSpeed: 1,
      playing: false
    };
  }

  let state = load() || defaultState();
  const listeners = new Set();

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.config || !Array.isArray(parsed.config.stations)) return null;
      parsed.playing = false;
      parsed.whatIfActive = false;
      return parsed;
    } catch (e) {
      console.warn('No se pudo cargar estado guardado', e);
      return null;
    }
  }

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) { /* almacenamiento lleno o no disponible: ignorar */ }
  }

  function emit() {
    persist();
    listeners.forEach(fn => fn(state));
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function activeConfig() {
    return state.whatIfActive && state.whatIf ? state.whatIf : state.config;
  }

  function update(mutator) {
    mutator(state);
    emit();
  }

  function addStation() {
    update(s => {
      const cfg = s.whatIfActive && s.whatIf ? s.whatIf : s.config;
      cfg.stations.push({
        id: uid(), name: 'Estación ' + (cfg.stations.length + 1),
        cycleTimeSec: 30, employees: 1, posture: 'parado'
      });
    });
  }

  function removeStation(id) {
    update(s => {
      const cfg = s.whatIfActive && s.whatIf ? s.whatIf : s.config;
      cfg.stations = cfg.stations.filter(st => st.id !== id);
    });
  }

  function moveStation(id, dir) {
    update(s => {
      const cfg = s.whatIfActive && s.whatIf ? s.whatIf : s.config;
      const idx = cfg.stations.findIndex(st => st.id === id);
      const j = idx + dir;
      if (idx < 0 || j < 0 || j >= cfg.stations.length) return;
      const tmp = cfg.stations[idx];
      cfg.stations[idx] = cfg.stations[j];
      cfg.stations[j] = tmp;
    });
  }

  function patchStation(id, patch) {
    update(s => {
      const cfg = s.whatIfActive && s.whatIf ? s.whatIf : s.config;
      const st = cfg.stations.find(x => x.id === id);
      if (st) Object.assign(st, patch);
    });
  }

  function patchDemand(patch) {
    update(s => {
      const cfg = s.whatIfActive && s.whatIf ? s.whatIf : s.config;
      Object.assign(cfg, patch);
    });
  }

  function enterWhatIf() {
    update(s => {
      s.whatIf = JSON.parse(JSON.stringify(s.config));
      s.whatIfActive = true;
    });
  }

  function exitWhatIf(apply) {
    update(s => {
      if (apply && s.whatIf) {
        s.config = s.whatIf;
      }
      s.whatIf = null;
      s.whatIfActive = false;
    });
  }

  function setStationsEmployees(employeesArr) {
    update(s => {
      const cfg = s.whatIfActive && s.whatIf ? s.whatIf : s.config;
      cfg.stations.forEach((st, i) => { st.employees = employeesArr[i]; });
    });
  }

  function setSimSpeed(v) { update(s => { s.simSpeed = v; }); }
  function setPlaying(v) { update(s => { s.playing = v; }); }

  function resetAll() {
    update(s => { Object.assign(s, defaultState()); });
  }

  return {
    get state() { return state; },
    activeConfig, subscribe, update,
    addStation, removeStation, moveStation, patchStation, patchDemand,
    enterWhatIf, exitWhatIf, setStationsEmployees,
    setSimSpeed, setPlaying, resetAll
  };
})();
