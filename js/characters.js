// Personaje 3D low-poly cu animații procedurale
import * as THREE from 'three';

const matCache = new Map();
export function mat(color, extra = {}) {
  const key = color + JSON.stringify(extra);
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra }));
  return matCache.get(key);
}
export const SKINS = [0xffdbc0, 0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524];
const G = {
  leg: (() => { const g = new THREE.BoxGeometry(0.18, 0.72, 0.2); g.translate(0, -0.36, 0); return g; })(),
  boot: (() => { const g = new THREE.BoxGeometry(0.21, 0.13, 0.32); g.translate(0, -0.66, 0.05); return g; })(),
  arm: (() => { const g = new THREE.BoxGeometry(0.15, 0.58, 0.16); g.translate(0, -0.29, 0); return g; })(),
  glove: (() => { const g = new THREE.BoxGeometry(0.16, 0.13, 0.17); g.translate(0, -0.6, 0); return g; })(),
  torso: new THREE.BoxGeometry(0.52, 0.66, 0.32),
  head: new THREE.SphereGeometry(0.17, 14, 10),
  eye: new THREE.SphereGeometry(0.022, 6, 4),
  pom: new THREE.SphereGeometry(0.07, 8, 6),
  scarf: new THREE.TorusGeometry(0.13, 0.05, 6, 12),
};

export function makeCharacter(o = {}) {
  const look = Object.assign({ jacket: '#c0392b', pants: '#2c3e50', gloves: '#222222', hat: 'beanie', hatColor: '#ffffff', hair: '#4a2c17', hairStyle: 'short', skin: 1, gender: 'm', face: 0, scale: 1 }, o);
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const skin = SKINS[look.skin | 0] ?? SKINS[1];
  const legL = new THREE.Mesh(G.leg, mat(look.pants)); legL.position.set(-0.12, 0.76, 0);
  const legR = new THREE.Mesh(G.leg, mat(look.pants)); legR.position.set(0.12, 0.76, 0);
  legL.add(new THREE.Mesh(G.boot, mat('#1b1b1b'))); legR.add(new THREE.Mesh(G.boot, mat('#1b1b1b')));
  const torso = new THREE.Mesh(G.torso, mat(look.jacket)); torso.position.y = 1.1;
  if (look.gender === 'f') torso.scale.set(0.92, 1, 0.95);
  // fermoar / detaliu geacă
  const zip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.6, 0.01), mat('#dddddd')); zip.position.set(0, 0, 0.165); torso.add(zip);
  const headG = new THREE.Group(); headG.position.y = 1.6;
  const head = new THREE.Mesh(G.head, mat(skin)); headG.add(head);
  const eyeM = mat('#111111');
  const e1 = new THREE.Mesh(G.eye, eyeM); e1.position.set(-0.06, 0.02, 0.155);
  const e2 = new THREE.Mesh(G.eye, eyeM); e2.position.set(0.06, 0.02, 0.155); headG.add(e1, e2);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 4), mat(new THREE.Color(skin).multiplyScalar(0.9).getHex())); nose.position.set(0, -0.02, 0.17); headG.add(nose);
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(look.face == 1 ? 0.06 : 0.08, 0.015, 0.01), mat('#7a2a2a')); mouth.position.set(0, -0.08, 0.155); headG.add(mouth);
  if (look.face == 2) for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.008, 4, 3), mat('#a0522d')); f.position.set((i % 2 ? 1 : -1) * (0.07 + i * 0.008), -0.03, 0.15); headG.add(f); }
  // păr
  const hairM = mat(look.hair);
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.178, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), hairM); hairBack.rotation.x = -0.35; headG.add(hairBack);
  if (look.hairStyle === 'long') { const l = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.1), hairM); l.position.set(0, -0.18, -0.12); headG.add(l); }
  if (look.hairStyle === 'braid') { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.4, 6), hairM); b.position.set(0, -0.25, -0.17); b.rotation.x = 0.25; headG.add(b); }
  // căciulă
  const hc = mat(look.hatColor);
  if (look.hat === 'santa') {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.36, 12), mat('#d01020')); c.position.set(0, 0.24, -0.03); c.rotation.x = -0.3; headG.add(c);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.045, 6, 14), mat('#ffffff')); rim.rotation.x = Math.PI / 2; rim.position.y = 0.09; headG.add(rim);
    const p = new THREE.Mesh(G.pom, mat('#ffffff')); p.position.set(0, 0.38, -0.14); headG.add(p);
  } else if (look.hat === 'traditional') {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.24, 12), mat('#2b2b2b', { roughness: 1 })); c.position.y = 0.17; headG.add(c);
  } else {
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.182, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), hc); c.position.y = 0.03; headG.add(c);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.06, 12), hc); band.position.y = 0.04; headG.add(band);
    const p = new THREE.Mesh(G.pom, hc); p.position.y = 0.22; headG.add(p);
  }
  const scarf = new THREE.Mesh(G.scarf, mat(look.hatColor)); scarf.rotation.x = Math.PI / 2; scarf.position.y = 1.44;
  const armL = new THREE.Group(); armL.position.set(-0.34, 1.4, 0);
  const armR = new THREE.Group(); armR.position.set(0.34, 1.4, 0);
  armL.add(new THREE.Mesh(G.arm, mat(look.jacket)), new THREE.Mesh(G.glove, mat(look.gloves)));
  armR.add(new THREE.Mesh(G.arm, mat(look.jacket)), new THREE.Mesh(G.glove, mat(look.gloves)));
  body.add(legL, legR, torso, headG, scarf, armL, armR);
  root.traverse(m => { if (m.isMesh) { m.castShadow = true; } });
  root.scale.setScalar(look.scale);
  root.userData = { legL, legR, armL, armR, head: headG, torso, body, phase: Math.random() * 6, look, prop: null };
  return root;
}

export function setProp(c, type) {
  const u = c.userData;
  if (u.prop) { u.prop.parent.remove(u.prop); u.prop = null; }
  if (!type) return;
  let p;
  if (type === 'star') { // steaua colindătorilor
    p = new THREE.Group();
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.1, 5), mat('#6b4423')); stick.position.y = -0.1; p.add(stick);
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), mat('#ffd700', { emissive: '#ffb000', emissiveIntensity: 0.8 })); star.scale.z = 0.3; star.position.y = 0.5; p.add(star);
    p.position.set(0, -0.6, 0.08); p.rotation.x = -0.3;
  } else if (type === 'shovel') {
    p = new THREE.Group();
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.2, 5), mat('#7a5230')); p.add(stick);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.3, 0.03), mat('#cc3333')); blade.position.y = -0.7; p.add(blade);
    p.position.set(0, -0.55, 0.15); p.rotation.x = 0.9;
  } else if (type === 'bag') {
    p = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.3, 0.12), mat('#e8d5a8')); p.position.set(0, -0.72, 0);
  }
  if (p) { u.armR.add(p); u.prop = p; }
}

export function animateCharacter(c, dt, state, speedMul = 1) {
  const u = c.userData;
  const rate = state === 'run' ? 11 : state === 'walk' ? 7 : 4;
  u.phase += dt * rate * speedMul;
  const p = u.phase, s = Math.sin(p);
  u.legL.rotation.set(0, 0, 0); u.legR.rotation.set(0, 0, 0);
  u.armL.rotation.set(0, 0, 0); u.armR.rotation.set(0, 0, 0);
  u.body.position.y = 0; u.body.rotation.set(0, 0, 0); u.head.rotation.set(0, 0, 0);
  switch (state) {
    case 'walk': case 'run': {
      const a = state === 'run' ? 0.95 : 0.55;
      u.legL.rotation.x = s * a; u.legR.rotation.x = -s * a;
      u.armL.rotation.x = -s * a * 0.9; u.armR.rotation.x = s * a * 0.9;
      u.body.position.y = Math.abs(Math.cos(p)) * (state === 'run' ? 0.07 : 0.035);
      if (state === 'run') u.body.rotation.x = 0.12;
      break;
    }
    case 'dance':
      u.armL.rotation.z = -2.4 + Math.sin(p * 2) * 0.4; u.armR.rotation.z = 2.4 + Math.sin(p * 2 + 1) * 0.4;
      u.body.rotation.y = Math.sin(p) * 0.5; u.body.position.y = Math.abs(Math.sin(p * 2)) * 0.12;
      u.legL.rotation.x = Math.max(0, Math.sin(p * 2)) * 0.5; u.legR.rotation.x = Math.max(0, -Math.sin(p * 2)) * 0.5;
      break;
    case 'sing':
      u.armR.rotation.x = -1.2; u.armL.rotation.x = -0.4 + s * 0.1; u.armL.rotation.z = -0.2;
      u.head.rotation.z = Math.sin(p * 0.8) * 0.12; u.head.rotation.x = -0.1;
      u.body.position.y = Math.abs(Math.sin(p * 0.8)) * 0.03; u.body.rotation.y = Math.sin(p * 0.4) * 0.1;
      break;
    case 'shovel':
      u.armL.rotation.x = -0.9 + s * 0.5; u.armR.rotation.x = -0.9 + s * 0.5;
      u.body.rotation.x = 0.25 + s * 0.15;
      break;
    case 'decorate':
      u.armR.rotation.x = -2.6 + Math.sin(p * 1.5) * 0.25; u.armL.rotation.x = -0.5; u.head.rotation.x = -0.35;
      break;
    case 'wave':
      u.armR.rotation.z = 2.6 + Math.sin(p * 3) * 0.35; u.armL.rotation.x = s * 0.05;
      break;
    case 'throw':
      u.armR.rotation.x = -2.8 + (u.throwT || 0) * 6; u.body.rotation.y = -0.3;
      break;
    case 'talk':
      u.armR.rotation.x = -0.5 + Math.sin(p * 1.7) * 0.25; u.armL.rotation.x = -0.3 + Math.sin(p * 1.3) * 0.2;
      u.head.rotation.y = Math.sin(p * 0.7) * 0.15;
      break;
    case 'sit': // dormit / așezat
      u.legL.rotation.x = -1.4; u.legR.rotation.x = -1.4; u.body.position.y = -0.45;
      break;
    default: // idle
      u.armL.rotation.z = -0.06 - Math.sin(p * 0.5) * 0.02; u.armR.rotation.z = 0.06 + Math.sin(p * 0.5) * 0.02;
      u.body.position.y = Math.sin(p * 0.5) * 0.01; u.head.rotation.y = Math.sin(p * 0.21) * 0.25;
  }
}
