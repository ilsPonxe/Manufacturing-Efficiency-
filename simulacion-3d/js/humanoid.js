// Figura humana low-poly animada (operador de estación) construida con
// primitivas de Three.js. Sin modelos externos: 100% generado por código,
// para que la app sea totalmente autónoma / offline.
'use strict';

const Humanoid = (() => {

  function skinMat(hex) { return new THREE.MeshStandardMaterial({ color: hex, roughness: 0.65, metalness: 0.05 }); }

  const PALETTE = [0x2e64f0, 0xe0574c, 0x2fa86a, 0xe0a52f, 0x9a4fe0, 0x2fb8c8];

  /**
   * Crea una figura humana articulada.
   * @param {number} uniformColor color del uniforme (torso/piernas)
   */
  function build(uniformColor) {
    const group = new THREE.Group();
    group.name = 'humanoid';

    const skin = skinMat(0xe8b98c);
    const uniform = skinMat(uniformColor);
    const dark = skinMat(0x23262e);

    // --- Cadera / raíz del cuerpo (controla altura sentado/parado) ---
    const hips = new THREE.Group();
    hips.name = 'hips';
    hips.position.y = 0.92;
    group.add(hips);

    // Torso
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.34, 4, 8), uniform);
    torso.position.y = 0.34;
    torso.castShadow = true;
    hips.add(torso);

    // Cabeza + cuello
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.06, 8), skin);
    neck.position.y = 0.34 + 0.19;
    hips.add(neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), skin);
    head.position.y = 0.34 + 0.19 + 0.11;
    head.castShadow = true;
    hips.add(head);
    // gorra/casco simple
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), dark);
    cap.position.copy(head.position);
    hips.add(cap);

    // --- Brazos (hombro -> codo -> mano) ---
    function buildArm(sign) {
      const shoulder = new THREE.Group();
      shoulder.position.set(sign * 0.205, 0.46, 0);
      hips.add(shoulder);

      const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.22, 4, 6), uniform);
      upperArm.position.y = -0.13;
      upperArm.castShadow = true;
      shoulder.add(upperArm);

      const elbow = new THREE.Group();
      elbow.position.y = -0.24;
      shoulder.add(elbow);

      const lowerArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.20, 4, 6), skin);
      lowerArm.position.y = -0.11;
      lowerArm.castShadow = true;
      elbow.add(lowerArm);

      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), skin);
      hand.position.y = -0.24;
      hand.castShadow = true;
      elbow.add(hand);

      return { shoulder, elbow, hand };
    }
    const armL = buildArm(1);
    const armR = buildArm(-1);

    // --- Piernas (cadera -> rodilla -> pie) ---
    function buildLeg(sign) {
      const hip = new THREE.Group();
      hip.position.set(sign * 0.09, 0, 0);
      hips.add(hip);

      const upperLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.28, 4, 6), dark);
      upperLeg.position.y = -0.16;
      upperLeg.castShadow = true;
      hip.add(upperLeg);

      const knee = new THREE.Group();
      knee.position.y = -0.30;
      hip.add(knee);

      const lowerLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.28, 4, 6), dark);
      lowerLeg.position.y = -0.15;
      lowerLeg.castShadow = true;
      knee.add(lowerLeg);

      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.16), new THREE.MeshStandardMaterial({ color: 0x141519, roughness: 0.8 }));
      foot.position.set(0, -0.305, 0.03);
      foot.castShadow = true;
      knee.add(foot);

      return { hip, knee, foot };
    }
    const legL = buildLeg(1);
    const legR = buildLeg(-1);

    group.userData.parts = { hips, torso, head, armL, armR, legL, legR };
    group.userData.posture = 'parado';
    return group;
  }

  /** Ajusta la pose base según parado/sentado (una sola vez al cambiar). */
  function applyPosture(human, posture) {
    const p = human.userData.parts;
    human.userData.posture = posture;
    if (posture === 'sentado') {
      p.hips.position.y = 0.62;
      p.legL.hip.rotation.x = -Math.PI / 2 + 0.05;
      p.legR.hip.rotation.x = -Math.PI / 2 + 0.05;
      p.legL.knee.rotation.x = Math.PI / 2;
      p.legR.knee.rotation.x = Math.PI / 2;
    } else {
      p.hips.position.y = 0.92;
      p.legL.hip.rotation.x = 0;
      p.legR.hip.rotation.x = 0;
      p.legL.knee.rotation.x = 0;
      p.legR.knee.rotation.x = 0;
    }
  }

  /**
   * Anima manos/brazos en un ciclo repetitivo tipo "trabajo de ensamble".
   * @param {THREE.Group} human
   * @param {number} elapsed segundos simulados acumulados
   * @param {number} cycleTimeSec duración del ciclo de esa estación (seg)
   * @param {boolean} busy si está trabajando (false = idle / starved)
   */
  function animateWork(human, elapsed, cycleTimeSec, busy) {
    const p = human.userData.parts;
    const freq = busy ? (Math.PI * 2) / Math.max(0.35, cycleTimeSec * 0.5) : Math.PI * 0.6;
    const t = elapsed * freq;
    const amp = busy ? 1 : 0.25;

    const reachL = Math.sin(t) * 0.55 * amp;
    const reachR = Math.sin(t + Math.PI) * 0.55 * amp;

    p.armL.shoulder.rotation.x = -0.45 + reachL;
    p.armR.shoulder.rotation.x = -0.45 + reachR;
    p.armL.shoulder.rotation.z = 0.18 + Math.sin(t * 0.5) * 0.05;
    p.armR.shoulder.rotation.z = -0.18 - Math.sin(t * 0.5) * 0.05;

    p.armL.elbow.rotation.x = -0.9 + Math.max(0, Math.sin(t + 0.6)) * 0.7 * amp;
    p.armR.elbow.rotation.x = -0.9 + Math.max(0, Math.sin(t + Math.PI + 0.6)) * 0.7 * amp;

    // ligero balanceo de torso/cabeza (respiración / concentración)
    p.torso.rotation.z = Math.sin(t * 0.5) * 0.02 * amp;
    p.head.rotation.y = Math.sin(t * 0.3) * 0.15 * amp;

    // pequeño rebote vertical cuando está de pie y activo
    if (human.userData.posture === 'parado') {
      p.hips.position.y = 0.92 + Math.sin(t * 2) * 0.008 * amp;
    }
  }

  return { build, applyPosture, animateWork, PALETTE };
})();
