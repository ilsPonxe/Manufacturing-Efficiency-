// Motor de simulación de línea de producción.
// Sin dependencias externas: cálculo de takt time, balanceo y
// simulación por "ticks" de acumulación de WIP (Work In Process).
'use strict';

const Sim = (() => {

  /** Tiempo de ciclo efectivo de una estación, dado su personal asignado. */
  function effectiveCycle(station) {
    const emp = Math.max(1, station.employees | 0);
    return station.cycleTimeSec / emp;
  }

  /** Segundos disponibles de producción por día. */
  function availableSeconds(config) {
    const perShift = Math.max(0, config.shiftHours * 3600 - config.breakMinutes * 60);
    return perShift * Math.max(1, config.shifts);
  }

  /** Takt time = tiempo disponible / demanda diaria (seg/unidad). */
  function taktTime(config) {
    if (!config.dailyDemand || config.dailyDemand <= 0) return 0;
    return availableSeconds(config) / config.dailyDemand;
  }

  /** Métricas derivadas de una lista de estaciones + config de demanda. */
  function computeMetrics(config) {
    const stations = config.stations;
    const takt = taktTime(config);
    const avail = availableSeconds(config);
    let bottleneck = null;
    let totalOperators = 0;
    const rows = stations.map(st => {
      const cyc = effectiveCycle(st);
      totalOperators += Math.max(1, st.employees | 0);
      if (!bottleneck || cyc > bottleneck.cyc) bottleneck = { id: st.id, name: st.name, cyc };
      return { id: st.id, name: st.name, cyc, overTakt: takt > 0 ? cyc > takt : false };
    });
    const lineCycle = bottleneck ? bottleneck.cyc : 0;
    const dailyCapacity = lineCycle > 0 ? Math.floor(avail / lineCycle) : 0;
    const efficiencyVsDemand = config.dailyDemand > 0
      ? Math.min(999, (dailyCapacity / config.dailyDemand) * 100)
      : 0;
    // balance ratio clásico: suma tiempos de ciclo / (N estaciones * tiempo ciclo cuello de botella)
    const sumCyc = rows.reduce((a, r) => a + r.cyc, 0);
    const balanceEfficiency = (rows.length && lineCycle > 0)
      ? Math.min(100, (sumCyc / (rows.length * lineCycle)) * 100)
      : 0;
    return {
      takt, avail, rows, bottleneck, lineCycle, dailyCapacity,
      efficiencyVsDemand, totalOperators, balanceEfficiency
    };
  }

  /**
   * Auto-balanceo "a Takt Time": asigna a cada estación el mínimo de
   * operadores para que su tiempo de ciclo efectivo no supere el takt time.
   * Devuelve nuevo arreglo de employees (no muta el original).
   */
  function balanceToTakt(config) {
    const takt = taktTime(config);
    return config.stations.map(st => {
      if (takt <= 0) return st.employees;
      return Math.max(1, Math.ceil(st.cycleTimeSec / takt));
    });
  }

  /**
   * Distribuye un número fijo de operadores entre las estaciones para
   * minimizar el cuello de botella (heurística greedy: siempre refuerza
   * la estación con mayor tiempo de ciclo efectivo actual).
   */
  function balanceFixedHeadcount(config, totalOperators) {
    const n = config.stations.length;
    const employees = new Array(n).fill(1);
    let remaining = Math.max(n, totalOperators | 0) - n;
    const cycleBase = config.stations.map(st => st.cycleTimeSec);
    while (remaining > 0) {
      let worst = 0, worstVal = -1;
      for (let i = 0; i < n; i++) {
        const val = cycleBase[i] / employees[i];
        if (val > worstVal) { worstVal = val; worst = i; }
      }
      employees[worst]++;
      remaining--;
    }
    return employees;
  }

  /**
   * Motor de estado con "ticks": simula el flujo de unidades estación a
   * estación con buffers de WIP entre cada par de estaciones consecutivas.
   * Estación 0 tiene suministro infinito de materia prima.
   */
  class LineRunner {
    constructor(config) {
      this.configure(config);
    }

    configure(config) {
      this.stations = config.stations.map(s => ({ ...s }));
      this.n = this.stations.length;
      this.effCycle = this.stations.map(effectiveCycle);
      this.reset();
    }

    /** Actualiza parámetros (tiempos de ciclo / empleados) sin resetear WIP ni el reloj simulado. */
    updateParams(stations) {
      this.stations = stations.map(s => ({ ...s }));
      this.effCycle = this.stations.map(effectiveCycle);
    }

    reset() {
      this.wip = new Array(Math.max(0, this.n - 1)).fill(0);
      this.finishedGoods = 0;
      this.simTime = 0;
      this.working = new Array(this.n).fill(false);
      this.progress = new Array(this.n).fill(0);
      this.justCompleted = new Array(this.n).fill(false);
      this.starved = new Array(this.n).fill(false);
      this.totalIdleTime = new Array(this.n).fill(0);
      this.totalBusyTime = new Array(this.n).fill(0);
    }

    /** Avanza la simulación `dt` segundos (tiempo simulado). */
    tick(dt) {
      if (dt <= 0) return;
      this.simTime += dt;
      for (let i = 0; i < this.n; i++) this.justCompleted[i] = false;

      for (let i = 0; i < this.n; i++) {
        const hasInput = i === 0 ? true : this.wip[i - 1] > 0;
        if (!this.working[i]) {
          if (hasInput) {
            if (i > 0) this.wip[i - 1] -= 1;
            this.working[i] = true;
            this.progress[i] = 0;
            this.starved[i] = false;
          } else {
            this.starved[i] = true;
            this.totalIdleTime[i] += dt;
            continue;
          }
        }
        this.progress[i] += dt;
        this.totalBusyTime[i] += dt;
        const cyc = this.effCycle[i] || 0.0001;
        if (this.progress[i] >= cyc) {
          this.working[i] = false;
          this.progress[i] = 0;
          this.justCompleted[i] = true;
          if (i < this.n - 1) this.wip[i] += 1;
          else this.finishedGoods += 1;
        }
      }
    }

    stationProgressFrac(i) {
      const cyc = this.effCycle[i] || 0.0001;
      return Math.min(1, this.progress[i] / cyc);
    }
  }

  return {
    effectiveCycle, availableSeconds, taktTime, computeMetrics,
    balanceToTakt, balanceFixedHeadcount, LineRunner
  };
})();
