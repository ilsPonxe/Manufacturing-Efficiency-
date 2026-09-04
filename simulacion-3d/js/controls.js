// Control de cámara órbita táctil/mouse, escrito a mano (sin dependencias
// externas) para funcionar de forma fiable con gestos de iPad/iPhone:
// 1 dedo = rotar, 2 dedos = pan + pinch-zoom. Mouse: drag = rotar,
// rueda = zoom, shift+drag / botón derecho = pan.
'use strict';

class TouchOrbitControls {
  constructor(camera, domElement, target) {
    this.camera = camera;
    this.dom = domElement;
    this.target = target || new THREE.Vector3(0, 0.9, 0);

    this.radius = 9;
    this.minRadius = 3;
    this.maxRadius = 60;
    this.theta = Math.PI * 0.28;   // acimut
    this.phi = Math.PI * 0.32;     // polar
    this.minPhi = 0.15;
    this.maxPhi = Math.PI / 2 - 0.02;

    this.damping = 0.12;
    this._theta = this.theta;
    this._phi = this.phi;
    this._radius = this.radius;

    this._pointers = new Map();
    this._lastDist = null;
    this._lastMid = null;
    this._panDelta = new THREE.Vector3();
    this._targetPan = new THREE.Vector3();

    this._bind();
    this._updateCameraPosition();
  }

  _bind() {
    const el = this.dom;
    el.style.touchAction = 'none';
    el.addEventListener('pointerdown', e => this._onDown(e));
    window.addEventListener('pointermove', e => this._onMove(e));
    window.addEventListener('pointerup', e => this._onUp(e));
    window.addEventListener('pointercancel', e => this._onUp(e));
    el.addEventListener('wheel', e => this._onWheel(e), { passive: false });
  }

  _onDown(e) {
    this.dom.setPointerCapture && this.dom.setPointerCapture(e.pointerId);
    this._pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, shift: e.shiftKey, button: e.button });
    this._lastDist = null;
    this._lastMid = null;
  }

  _onUp(e) {
    this._pointers.delete(e.pointerId);
    this._lastDist = null;
    this._lastMid = null;
  }

  _onMove(e) {
    if (!this._pointers.has(e.pointerId)) return;
    const prev = this._pointers.get(e.pointerId);
    const cur = { x: e.clientX, y: e.clientY, shift: e.shiftKey, button: prev.button };
    this._pointers.set(e.pointerId, cur);

    const pts = Array.from(this._pointers.values());
    if (pts.length === 1) {
      const dx = cur.x - prev.x, dy = cur.y - prev.y;
      const pan = cur.shift || cur.button === 2;
      if (pan) {
        this._panBy(dx, dy);
      } else {
        this.theta -= dx * 0.0055;
        this.phi -= dy * 0.0045;
        this.phi = Math.max(this.minPhi, Math.min(this.maxPhi, this.phi));
      }
    } else if (pts.length >= 2) {
      const [a, b] = pts;
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      if (this._lastDist != null) {
        this.radius *= 1 + (this._lastDist - dist) * 0.0025;
        this.radius = Math.max(this.minRadius, Math.min(this.maxRadius, this.radius));
      }
      if (this._lastMid != null) {
        this._panBy(mid.x - this._lastMid.x, mid.y - this._lastMid.y);
      }
      this._lastDist = dist;
      this._lastMid = mid;
    }
  }

  _onWheel(e) {
    e.preventDefault();
    this.radius *= 1 + e.deltaY * 0.001;
    this.radius = Math.max(this.minRadius, Math.min(this.maxRadius, this.radius));
  }

  _panBy(dx, dy) {
    const panSpeed = this.radius * 0.0016;
    const camDir = new THREE.Vector3();
    this.camera.getWorldDirection(camDir);
    const right = new THREE.Vector3().crossVectors(camDir, this.camera.up).normalize();
    const up = new THREE.Vector3(0, 1, 0);
    this._targetPan.addScaledVector(right, -dx * panSpeed);
    this._targetPan.addScaledVector(up, dy * panSpeed);
  }

  update() {
    this._theta += (this.theta - this._theta) * this.damping;
    this._phi += (this.phi - this._phi) * this.damping;
    this._radius += (this.radius - this._radius) * this.damping;
    this._panDelta.lerp(this._targetPan, this.damping);
    this._updateCameraPosition();
  }

  _updateCameraPosition() {
    const t = this.target.clone().add(this._panDelta);
    const sinPhi = Math.sin(this._phi);
    const x = t.x + this._radius * sinPhi * Math.sin(this._theta);
    const y = t.y + this._radius * Math.cos(this._phi);
    const z = t.z + this._radius * sinPhi * Math.cos(this._theta);
    this.camera.position.set(x, y, z);
    this.camera.lookAt(t);
  }

  focusOn(vec3, radius) {
    this._targetPan.copy(vec3).sub(this.target);
    this.target.copy(vec3);
    this._targetPan.set(0, 0, 0);
    this.target.copy(vec3);
    if (radius) this.radius = radius;
  }
}
