// Construcción y animación de la escena 3D: piso, línea/banda, estaciones,
// operadores (humanoides) y pilas de WIP entre estaciones.
'use strict';

const SceneBuilder = (() => {

  const STATION_GAP = 3.6;
  const BENCH_DEPTH = 1.05;
  const MAX_FIGURES = 3;
  const MAX_WIP_VISUAL = 18;

  function makeBeltTexture() {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 32;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1b1e27';
    ctx.fillRect(0, 0, 128, 32);
    ctx.fillStyle = '#2a2f3d';
    for (let x = 0; x < 128; x += 16) ctx.fillRect(x, 0, 8, 32);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(20, 1);
    return tex;
  }

  class LineScene {
    constructor(canvas) {
      this.canvas = canvas;
      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
      this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x0b0d13);
      this.scene.fog = new THREE.Fog(0x0b0d13, 16, 34);

      this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
      this.controls = new TouchOrbitControls(this.camera, canvas, new THREE.Vector3(0, 0.9, 0));

      this._buildLights();
      this._buildFloor();

      this.stationGroups = [];
      this.wipGroups = [];
      this.beltMesh = null;
      this.beltTex = makeBeltTexture();
      this.rawPileGroup = null;
      this.shipPileGroup = null;
      this._raycastTargets = [];

      window.addEventListener('resize', () => this.resize());
      this.resize();
    }

    _buildLights() {
      const hemi = new THREE.HemisphereLight(0x9fb8ff, 0x14161c, 0.55);
      this.scene.add(hemi);
      const dir = new THREE.DirectionalLight(0xffffff, 1.35);
      dir.position.set(6, 10, 6);
      dir.castShadow = true;
      dir.shadow.mapSize.set(2048, 2048);
      dir.shadow.camera.left = -14; dir.shadow.camera.right = 14;
      dir.shadow.camera.top = 14; dir.shadow.camera.bottom = -14;
      dir.shadow.camera.far = 30;
      dir.shadow.bias = -0.0015;
      this.scene.add(dir);
      const fill = new THREE.DirectionalLight(0x5f7dff, 0.28);
      fill.position.set(-8, 5, -4);
      this.scene.add(fill);
      const accent = new THREE.PointLight(0x6ee7ff, 0.5, 14);
      accent.position.set(0, 3.4, -2);
      this.scene.add(accent);
    }

    _buildFloor() {
      const geo = new THREE.PlaneGeometry(80, 40);
      const mat = new THREE.MeshStandardMaterial({ color: 0x11131a, roughness: 0.95, metalness: 0.05 });
      const floor = new THREE.Mesh(geo, mat);
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      this.scene.add(floor);

      const grid = new THREE.GridHelper(80, 80, 0x232838, 0x171a22);
      grid.position.y = 0.001;
      this.scene.add(grid);
    }

    _lineWidth(n) { return Math.max(0, (n - 1)) * STATION_GAP; }

    /** Reconstruye toda la línea a partir de la config de estaciones. */
    build(stations) {
      this.stationGroups.forEach(g => this.scene.remove(g.group));
      this.wipGroups.forEach(g => this.scene.remove(g.group));
      if (this.beltMesh) this.scene.remove(this.beltMesh);
      if (this.rawPileGroup) this.scene.remove(this.rawPileGroup);
      if (this.shipPileGroup) this.scene.remove(this.shipPileGroup);
      this.stationGroups = [];
      this.wipGroups = [];
      this._raycastTargets = [];

      const n = stations.length;
      const totalWidth = this._lineWidth(n);
      const startX = -totalWidth / 2;

      // Banda transportadora
      const beltLen = totalWidth + STATION_GAP * 1.6;
      const beltGeo = new THREE.BoxGeometry(beltLen, 0.14, 0.9);
      const beltMat = new THREE.MeshStandardMaterial({ map: this.beltTex, roughness: 0.85, metalness: 0.1 });
      this.beltMesh = new THREE.Mesh(beltGeo, beltMat);
      this.beltMesh.position.set(0, 0.42, 0);
      this.beltMesh.receiveShadow = true;
      this.beltMesh.castShadow = true;
      this.scene.add(this.beltMesh);
      // patas de la banda
      for (let x = startX - STATION_GAP * 0.7; x <= startX + totalWidth + STATION_GAP * 0.7 + 0.01; x += 2.2) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.12), new THREE.MeshStandardMaterial({ color: 0x2a2f3d }));
        leg.position.set(x, 0.21, 0.35);
        leg.castShadow = true;
        this.scene.add(leg);
        const leg2 = leg.clone();
        leg2.position.z = -0.35;
        this.scene.add(leg2);
      }

      stations.forEach((st, i) => {
        const x = startX + i * STATION_GAP;
        const group = this._buildStation(st, i, x);
        this.stationGroups.push(group);
      });

      // pila de materia prima al inicio
      this.rawPileGroup = this._buildCratePile(new THREE.Vector3(startX - STATION_GAP * 0.85, 0.49, 0.9), 6, 0x3a4256, true);
      this.scene.add(this.rawPileGroup.group);

      // zona de producto terminado al final
      const shipX = startX + totalWidth + STATION_GAP * 0.85;
      this.shipPileGroup = this._buildCratePile(new THREE.Vector3(shipX, 0.49, 0.9), 0, 0x2fa86a, false);
      this.scene.add(this.shipPileGroup.group);

      // pilas de WIP entre estaciones consecutivas
      for (let i = 0; i < n - 1; i++) {
        const xGap = startX + i * STATION_GAP + STATION_GAP / 2;
        const wip = this._buildCratePile(new THREE.Vector3(xGap, 0.49, 0.9), 0, 0xe0a52f, false);
        this.scene.add(wip.group);
        this.wipGroups.push(wip);
      }

      const midX = startX + totalWidth / 2;
      const fitRadius = this._fitCamera(totalWidth, n);
      this.controls.focusOn(new THREE.Vector3(midX, 0.9, 0), fitRadius);
    }

    /**
     * Ajusta el FOV (más ancho con más estaciones) y calcula el radio de
     * cámara necesario para que toda la línea entre en cuadro, considerando
     * el aspect ratio real del canvas (clave en pantallas verticales de
     * iPhone/iPad). También re-ajusta el fog para que nada quede oculto.
     */
    _fitCamera(totalWidth, n) {
      const fovDeg = Math.min(62, 40 + Math.max(0, n - 4) * 3.2);
      this.camera.fov = fovDeg;
      this.camera.updateProjectionMatrix();

      const w = this.canvas.clientWidth || 800;
      const h = this.canvas.clientHeight || 600;
      const aspect = w / h;
      const vFov = THREE.MathUtils.degToRad(fovDeg);
      const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
      const halfWidth = totalWidth / 2 + STATION_GAP * 1.25;
      const radius = Math.max(8, Math.min(34, halfWidth / Math.tan(hFov / 2)));

      this.scene.fog.near = radius * 0.55;
      this.scene.fog.far = radius * 2.7;
      return radius;
    }

    _buildStation(st, index, x) {
      const group = new THREE.Group();
      group.position.x = x;

      // plataforma
      const platform = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 1.02, 0.12, 24),
        new THREE.MeshStandardMaterial({ color: 0x1a1d27, roughness: 0.8 })
      );
      platform.position.y = 0.06;
      platform.receiveShadow = true;
      platform.userData.stationIndex = index;
      group.add(platform);
      this._raycastTargets.push(platform);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.96, 1.02, 32),
        new THREE.MeshBasicMaterial({ color: Humanoid.PALETTE[index % Humanoid.PALETTE.length], side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.125;
      group.add(ring);

      // mesa de trabajo
      const bench = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 0.62, BENCH_DEPTH),
        new THREE.MeshStandardMaterial({ color: 0x3a4256, roughness: 0.7 })
      );
      bench.position.set(0, 0.31, -0.55);
      bench.castShadow = true; bench.receiveShadow = true;
      group.add(bench);
      const benchTop = new THREE.Mesh(
        new THREE.BoxGeometry(1.22, 0.05, BENCH_DEPTH + 0.06),
        new THREE.MeshStandardMaterial({ color: 0x232838, roughness: 0.5 })
      );
      benchTop.position.set(0, 0.63, -0.55);
      benchTop.castShadow = true;
      group.add(benchTop);

      // pieza en proceso sobre la mesa (rebota al completar ciclo)
      const part = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.12, 0.16),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0.2 })
      );
      part.position.set(0, 0.72, -0.55);
      part.castShadow = true;
      group.add(part);

      // figuras humanas (hasta MAX_FIGURES, arregladas en semicírculo frente a la mesa)
      const figures = [];
      const stools = [];
      const figCount = Math.min(MAX_FIGURES, Math.max(1, st.employees | 0));
      for (let k = 0; k < figCount; k++) {
        const human = Humanoid.build(Humanoid.PALETTE[index % Humanoid.PALETTE.length]);
        const spread = (figCount - 1) * 0.42;
        const fx = -spread / 2 + k * 0.42;
        human.position.set(fx, 0.12, 0.28);
        human.rotation.y = Math.PI;
        group.add(human);
        figures.push(human);

        const stool = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.12, 0.32, 12),
          new THREE.MeshStandardMaterial({ color: 0x14161c })
        );
        stool.position.set(fx, 0.28, 0.42);
        stool.visible = false;
        stool.castShadow = true;
        group.add(stool);
        stools.push(stool);
      }
      Humanoid.applyPosture(figures[0] ? figures[0] : null, st.posture);
      figures.forEach(h => Humanoid.applyPosture(h, st.posture));
      stools.forEach(s => { s.visible = st.posture === 'sentado'; });

      // halo de "cuello de botella" (oculto por defecto)
      const bottleneckHalo = new THREE.Mesh(
        new THREE.RingGeometry(1.05, 1.16, 32),
        new THREE.MeshBasicMaterial({ color: 0xff4d4d, transparent: true, opacity: 0.0, side: THREE.DoubleSide })
      );
      bottleneckHalo.rotation.x = -Math.PI / 2;
      bottleneckHalo.position.y = 0.03;
      group.add(bottleneckHalo);

      this.scene.add(group);
      return { group, figures, stools, part, ring, bottleneckHalo, index, posture: st.posture, figCount };
    }

    /** Reconstruye solo las figuras si cambió el número de empleados o la postura. */
    refreshStationFigures(index, st) {
      const sg = this.stationGroups[index];
      if (!sg) return;
      const desired = Math.min(MAX_FIGURES, Math.max(1, st.employees | 0));
      if (desired !== sg.figCount || sg.posture !== st.posture) {
        // Reconstrucción simple: reconstruir toda la estación en su lugar.
        const x = sg.group.position.x;
        this.scene.remove(sg.group);
        const built = this._buildStation(st, index, x);
        this.stationGroups[index] = built;
      }
    }

    _buildCratePile(basePos, count, color, infinite) {
      const group = new THREE.Group();
      group.position.copy(basePos);
      this.scene.add ? null : null;
      const crateGeo = new THREE.BoxGeometry(0.26, 0.22, 0.26);
      const crateMat = new THREE.MeshStandardMaterial({ color, roughness: 0.6 });
      const crates = [];
      const cols = 3;
      for (let i = 0; i < MAX_WIP_VISUAL; i++) {
        const m = new THREE.Mesh(crateGeo, crateMat.clone());
        const col = i % cols;
        const row = Math.floor(i / cols);
        m.position.set((col - 1) * 0.29, row * 0.235, 0);
        m.castShadow = true;
        m.visible = false;
        group.add(m);
        crates.push(m);
      }
      let infiniteMesh = null;
      if (infinite) {
        infiniteMesh = new THREE.Mesh(
          new THREE.ConeGeometry(0.32, 0.5, 4),
          new THREE.MeshStandardMaterial({ color: 0x565f78, roughness: 0.7 })
        );
        infiniteMesh.position.set(0, 0.9, 0);
        infiniteMesh.rotation.y = Math.PI / 4;
        infiniteMesh.castShadow = true;
        group.add(infiniteMesh);
      }
      return { group, crates, infiniteMesh, overflowCount: 0 };
    }

    setPileCount(pile, count) {
      const shown = Math.min(MAX_WIP_VISUAL, count);
      pile.crates.forEach((m, i) => { m.visible = i < shown; });
      pile.overflowCount = Math.max(0, count - MAX_WIP_VISUAL);
    }

    projectToScreen(vec3) {
      const v = vec3.clone().project(this.camera);
      const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
      return {
        x: (v.x * 0.5 + 0.5) * w,
        y: (-v.y * 0.5 + 0.5) * h,
        visible: v.z < 1
      };
    }

    resize() {
      const parent = this.canvas.parentElement;
      const w = parent.clientWidth, h = parent.clientHeight;
      this.renderer.setSize(w, h, false);
      // Fijar el tamaño CSS en píxeles explícitos: evita ambigüedad de
      // "replaced element sizing" del <canvas> (con solo % algunos motores
      // lo relacionan con su aspect-ratio intrínseco width/height y agrandan
      // el elemento más allá del contenedor real).
      this.canvas.style.width = w + 'px';
      this.canvas.style.height = h + 'px';
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }

    render(t) {
      this.beltTex.offset.x = (t * 0.18) % 1;
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    }
  }

  return { LineScene };
})();
