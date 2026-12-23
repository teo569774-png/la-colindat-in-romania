// NPC-uri cu AI: plimbăreți, copii colindători, bunici, comercianți, oameni care deszăpezesc sau împodobesc
import * as THREE from 'three';
import { makeCharacter, animateCharacter, setProp } from './characters.js';
import { LX, LZ, BOUNDS } from './world.js';

const NUME_B = ['Andrei', 'Mihai', 'Ionuț', 'Vlad', 'Darius', 'Matei', 'Luca', 'Radu', 'Ștefan', 'Alex', 'Cristi', 'Bogdan', 'Tudor', 'Sebi', 'Gigel', 'Costel', 'Nicu', 'Vasile', 'Ion', 'Gheorghe'];
const NUME_F = ['Maria', 'Ioana', 'Elena', 'Ana', 'Sofia', 'Daria', 'Bianca', 'Alexia', 'Irina', 'Raluca', 'Andreea', 'Cristina', 'Mirela', 'Florica', 'Veta', 'Aurelia', 'Ileana', 'Georgiana'];
const JACK = ['#c62828', '#1565c0', '#2e7d32', '#6a1b9a', '#ef6c00', '#37474f', '#ad1457', '#00838f', '#4e342e', '#f9a825', '#212121', '#5d4037', '#283593'];
const PANTS = ['#263238', '#1a237e', '#3e2723', '#212121', '#424242', '#0d47a1'];
const HAIR = ['#1b1b1b', '#3e2723', '#6d4c41', '#a1887f', '#d7b56d', '#bdbdbd', '#ffffff', '#8d3b1f'];
const pick = a => a[Math.floor(Math.random() * a.length)];

export const LINES = {
  child: ['Colindăm, colindăm iarna!', 'Ai venit și tu la colindat?', 'Am primit deja zece covrigi!', 'Mama mi-a zis să vin acasă până la nouă.', 'Hai să facem un om de zăpadă!', 'Moș Crăciun vine diseară!', 'Tu ce colind știi?', 'Am o stea făcută de bunicu\'!'],
  teen: ['Salut! Ce faci?', 'Mergem la patinoar mai încolo.', 'Ai văzut ce frumos e bradul din parc?', 'La Revelion e petrecere în centru!', 'Ninge de nu se mai vede nimic.', 'Bate vântul rău azi.'],
  adult: ['Crăciun fericit!', 'Sărbători fericite!', 'Ce ger e afară, nu glumă!', 'Am uitat să iau cozonacul de la patiserie.', 'Nu mai găsești loc de parcare nicăieri...', 'La mulți ani cu sănătate!', 'Bună ziua! Frumos e orașul cu luminițele astea.'],
  elder: ['Pe vremea mea ningea mai mult, maică!', 'Să trăiești, puiule! Crăciun fericit!', 'Veniți la mine diseară cu colinda, am pregătit nuci.', 'Aoleu, ce alunecă pe aici!', 'Când eram mic, mergeam cu steaua prin tot satul.'],
  merchant: ['Poftiți, avem de toate pentru Crăciun!', 'Covrigi calzi, abia scoși din cuptor!', 'Avem reduceri la globuri azi!', 'Ce doriți să cumpărați?'],
  shovel: ['Uf, iar a nins toată noaptea...', 'Atenție, alunecă!', 'Îmi dai o mână de ajutor?'],
  decorate: ['Mai pun o instalație și gata!', 'Cum ți se pare bradul?', 'Pune și tu un glob dacă vrei!'],
};

let bubbleCanvas = null;
function makeBubble(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const ctx = c.getContext('2d'); ctx.font = 'bold 30px Segoe UI, Arial';
  const w = Math.min(500, ctx.measureText(text).width + 40);
  ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.beginPath(); ctx.roundRect((512 - w) / 2, 10, w, 80, 20); ctx.fill();
  ctx.beginPath(); ctx.moveTo(240, 88); ctx.lineTo(256, 115); ctx.lineTo(272, 88); ctx.fill();
  ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 256, 52, 480);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false })); s.scale.set(4, 1, 1); s.renderOrder = 10;
  return s;
}

export function randomLook(kind) {
  const f = Math.random() < 0.5;
  const scale = kind === 'child' ? 0.62 + Math.random() * 0.12 : kind === 'teen' ? 0.88 + Math.random() * 0.08 : kind === 'elder' ? 0.92 : 0.96 + Math.random() * 0.1;
  return {
    gender: f ? 'f' : 'm', jacket: pick(JACK), pants: pick(PANTS), gloves: pick(['#222', '#b71c1c', '#1565c0', '#fff']),
    hat: kind === 'elder' && Math.random() < 0.5 ? 'traditional' : Math.random() < 0.18 ? 'santa' : 'beanie', hatColor: pick(['#ffffff', '#c62828', '#1565c0', '#f9a825', '#2e7d32', '#e91e63']),
    hair: kind === 'elder' ? pick(['#bdbdbd', '#ffffff', '#9e9e9e']) : pick(HAIR), hairStyle: f ? pick(['long', 'braid']) : 'short', skin: Math.floor(Math.random() * 4), face: Math.floor(Math.random() * 3), scale,
  };
}

class NPC {
  constructor(mgr, kind, behavior, look) {
    this.mgr = mgr; this.kind = kind; this.behavior = behavior;
    this.look = look || randomLook(kind);
    this.mesh = makeCharacter(this.look); mgr.scene.add(this.mesh);
    this.name = this.look.gender === 'f' ? pick(NUME_F) : pick(NUME_B);
    if (kind === 'elder') this.name = (this.look.gender === 'f' ? 'Tanti ' : 'Nea ') + this.name;
    this.state = 'idle'; this.speed = kind === 'elder' ? 1.0 : kind === 'child' ? 1.9 : 1.5 + Math.random() * 0.4;
    this.talkCd = Math.random() * 10; this.bubble = null; this.bubbleT = 0; this.react = 0; this.timer = 0; this.acc = 0;
    this.pos = this.mesh.position; this.facing = 0;
  }
  placeOnLane() {
    this.axis = Math.random() < 0.5 ? 'x' : 'z';
    this.line = this.axis === 'x' ? pick(LZ) : pick(LX);
    this.side = Math.random() < 0.5 ? -1 : 1;
    const min = this.axis === 'x' ? BOUNDS.minX : BOUNDS.minZ, max = this.axis === 'x' ? BOUNDS.maxX : BOUNDS.maxZ;
    this.t = min + Math.random() * (max - min); this.dir = Math.random() < 0.5 ? -1 : 1; this.turnCd = 0; this.syncLane();
  }
  syncLane() { const o = this.line + this.side * 6.4; if (this.axis === 'x') this.pos.set(this.t, 0.18, o); else this.pos.set(o, 0.18, this.t); }
  laneStep(dt) {
    this.t += this.dir * this.speed * dt;
    const min = this.axis === 'x' ? BOUNDS.minX : BOUNDS.minZ, max = this.axis === 'x' ? BOUNDS.maxX : BOUNDS.maxZ;
    if (this.t > max + 6) { this.t = max + 6; this.dir = -1; } if (this.t < min - 6) { this.t = min - 6; this.dir = 1; }
    this.turnCd -= dt;
    if (this.turnCd <= 0) {
      const cross = this.axis === 'x' ? LX : LZ;
      for (const l of cross) for (const s2 of [-1, 1]) {
        if (Math.abs(this.t - (l + s2 * 6.4)) < 0.15) {
          this.turnCd = 3;
          if (Math.random() < 0.45) {
            const cur = this.line + this.side * 6.4;
            this.axis = this.axis === 'x' ? 'z' : 'x'; this.line = l; this.side = s2; this.t = cur; this.dir = Math.random() < 0.5 ? -1 : 1;
          }
          break;
        }
      }
    }
    const prev = this.pos.clone(); this.syncLane();
    this.faceTo(this.pos.x - prev.x, this.pos.z - prev.z);
  }
  faceTo(dx, dz, dt = 0.15) {
    if (Math.abs(dx) + Math.abs(dz) < 1e-5) return;
    const a = Math.atan2(dx, dz); let d = a - this.mesh.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
    this.mesh.rotation.y += d * Math.min(1, dt * 10);
  }
  moveTo(target, dt, speed) {
    const dx = target.x - this.pos.x, dz = target.z - this.pos.z, d = Math.hypot(dx, dz);
    if (d < 0.3) return true;
    const s = Math.min(d, speed * dt); this.pos.x += dx / d * s; this.pos.z += dz / d * s; this.pos.y = 0.1;
    this.faceTo(dx, dz, dt); return false;
  }
  say(text, voice = false) {
    if (this.bubble) { this.mesh.remove(this.bubble); this.bubble.material.map.dispose(); this.bubble.material.dispose(); }
    this.bubble = makeBubble(text); this.bubble.position.y = 2.6 / this.look.scale; this.bubble.scale.multiplyScalar(1 / this.look.scale); this.mesh.add(this.bubble); this.bubbleT = 4;
    if (voice) this.mgr.audio.say(text, this.kind === 'child' ? 1.6 : this.kind === 'elder' ? 0.8 : 1.0, this.kind === 'elder' ? 0.85 : 1.05);
  }
  lineSet() { return LINES[{ walker: this.kind, kids: 'child', shovel: 'shovel', decorate: 'decorate', merchant: 'merchant', gang: 'child' }[this.behavior] || this.kind] || LINES.adult; }
  update(dt, player, hour) {
    if (this.bubble) { this.bubbleT -= dt; if (this.bubbleT <= 0) { this.mesh.remove(this.bubble); this.bubble.material.map.dispose(); this.bubble = null; } }
    const pd = this.pos.distanceTo(player.pos);
    this.talkCd -= dt; this.react -= dt;
    let st = 'idle';
    // reacție la jucător
    if (pd < 4 && this.talkCd <= 0 && this.behavior !== 'gang' && !this.busy) {
      this.talkCd = 25 + Math.random() * 20; this.react = 2.2; this.say(pick(this.lineSet()), pd < 3 && Math.random() < 0.35);
    }
    if (this.hitT > 0) { this.hitT -= dt; st = 'dance'; animateCharacter(this.mesh, dt, st); return; }
    if (this.react > 0 && this.behavior !== 'gang') {
      this.faceTo(player.pos.x - this.pos.x, player.pos.z - this.pos.z, dt); animateCharacter(this.mesh, dt, this.react > 1.2 ? 'wave' : 'talk'); return;
    }
    switch (this.behavior) {
      case 'walker': this.laneStep(dt); st = 'walk'; break;
      case 'kids': st = this.kidsUpdate(dt, hour); break;
      case 'follower': {
        const L = this.leader; const off = this.offset.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), L.mesh.rotation.y);
        const tgt = L.pos.clone().add(off);
        const arrived = this.moveTo(tgt, dt, L.state === 'walk' ? L.speed * 1.4 : 2.5);
        st = L.state === 'sing' ? 'sing' : arrived ? 'idle' : 'walk';
        if (L.state === 'sing') this.faceTo(L.singFace.x - this.pos.x, L.singFace.z - this.pos.z, dt);
        break;
      }
      case 'gang': {
        const P = player; const off = this.offset.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), P.yawBody);
        const tgt = P.pos.clone().add(off); const d = tgt.distanceTo(this.pos);
        if (d > 40) { this.pos.copy(tgt); }
        const arrived = this.moveTo(tgt, dt, d > 6 ? 7 : P.speedNow > 4 ? 6 : 3.4);
        st = P.singing ? 'sing' : P.dancing ? 'dance' : arrived ? 'idle' : d > 6 ? 'run' : 'walk';
        if (P.singing) this.faceTo(P.singFace.x - this.pos.x, P.singFace.z - this.pos.z, dt);
        break;
      }
      case 'shovel': st = 'shovel'; break;
      case 'decorate': st = 'decorate'; break;
      case 'merchant': st = Math.sin(performance.now() / 3000 + this.talkCd) > 0.6 ? 'talk' : 'idle'; break;
      case 'owner': st = this.ownerState || 'talk'; break;
      case 'santa': this.laneStep(dt); st = 'walk'; break;
    }
    this.state = st;
    animateCharacter(this.mesh, dt, st, this.speed / 1.5);
  }
  kidsUpdate(dt, hour) {
    const evening = hour >= 16 || hour < 1 || (this.mgr.game && this.mgr.game.carolDay);
    if (this.mode === 'goto') {
      if (this.moveTo(this.target, dt, this.speed)) { this.mode = 'sing'; this.timer = 9; this.singFace = this.door.pos.clone().add(new THREE.Vector3(Math.sin(this.door.face) * -3, 0, Math.cos(this.door.face) * -3)); this.mgr.game?.onNpcCarol(this); }
      this.state = 'walk'; return 'walk';
    }
    if (this.mode === 'sing') {
      this.faceTo(this.singFace.x - this.pos.x, this.singFace.z - this.pos.z, dt);
      this.timer -= dt; if (this.timer <= 0) { this.mode = 'back'; }
      this.state = 'sing'; return 'sing';
    }
    if (this.mode === 'back') {
      if (this.moveTo(this.returnPos, dt, this.speed)) { this.mode = null; this.carolCd = 25 + Math.random() * 30; }
      this.state = 'walk'; return 'walk';
    }
    this.carolCd = (this.carolCd ?? 5) - dt;
    if (evening && this.carolCd <= 0) {
      const near = this.mgr.world.doors.filter(d => d.pos.distanceTo(this.pos) < 30 && d.type !== 'home');
      if (near.length) {
        this.door = pick(near); this.returnPos = this.pos.clone(); this.mode = 'goto';
        const f = this.door.face; this.target = this.door.pos.clone().add(new THREE.Vector3(Math.sin(f) * 1.2, 0, Math.cos(f) * 1.2));
        return 'walk';
      }
      this.carolCd = 5;
    }
    this.laneStep(dt); this.state = 'walk'; return 'walk';
  }
  remove() { this.mgr.scene.remove(this.mesh); }
}

export class NPCManager {
  constructor(scene, world, audio) { this.scene = scene; this.world = world; this.audio = audio; this.list = []; this.gang = []; this.game = null; }
  spawn(counts) {
    const W = this.world;
    for (let i = 0; i < counts.walkers; i++) { const kind = pick(['adult', 'adult', 'adult', 'teen', 'teen', 'elder']); const n = new NPC(this, kind, 'walker'); n.placeOnLane(); n.t += 0; this.list.push(n); if (Math.random() < 0.2) setProp(n.mesh, 'bag'); }
    for (let g = 0; g < counts.kidGroups; g++) {
      const lead = new NPC(this, 'child', 'kids'); lead.placeOnLane(); setProp(lead.mesh, 'star'); this.list.push(lead);
      const k = 2 + Math.floor(Math.random() * 3);
      for (let j = 0; j < k; j++) { const f = new NPC(this, 'child', 'follower'); f.leader = lead; f.offset = new THREE.Vector3((j % 2 ? 1 : -1) * (0.9 + Math.floor(j / 2) * 0.5), 0, -1 - Math.floor(j / 2) * 0.9); f.pos.copy(lead.pos); this.list.push(f); }
    }
    const yards = W.yards.slice().sort(() => Math.random() - 0.5);
    for (let i = 0; i < Math.min(counts.shovel, yards.length); i++) { const y = yards[i]; const n = new NPC(this, pick(['adult', 'elder']), 'shovel'); n.pos.set(y.x + (Math.random() - 0.5) * 8, 0, y.z + (Math.random() > 0.5 ? 6 : -6)); n.mesh.rotation.y = Math.random() * 6; setProp(n.mesh, 'shovel'); this.list.push(n); }
    const bt = W.bigTree.pos;
    for (let i = 0; i < counts.decorators; i++) { const a = i / counts.decorators * Math.PI * 2; const n = new NPC(this, pick(['adult', 'teen']), 'decorate'); n.pos.set(bt.x + Math.cos(a) * 7, 0, bt.z + Math.sin(a) * 7); n.mesh.rotation.y = Math.atan2(bt.x - n.pos.x, bt.z - n.pos.z); this.list.push(n); }
    for (const s of W.shops) {
      if (s.kind === 'church') { const p = new NPC(this, 'elder', 'merchant', { ...randomLook('elder'), jacket: '#111111', pants: '#111111', hat: 'traditional', gender: 'm', hair: '#555' }); p.name = 'Părintele Vasile'; p.pos.copy(s.pos).add(new THREE.Vector3(2, 0, 0)); p.mesh.rotation.y = 0; p.shop = s; this.list.push(p); s.npc = p; continue; }
      const n = new NPC(this, 'adult', 'merchant'); n.pos.copy(s.pos).add(new THREE.Vector3(1.5, 0, 0)); n.mesh.rotation.y = Math.atan2(0, s.pos.z > n.pos.z ? 1 : -1); n.shop = s; this.list.push(n); s.npc = n;
    }
  }
  spawnSanta() {
    if (this.santa) return this.santa;
    const n = new NPC(this, 'elder', 'santa', { gender: 'm', jacket: '#c62828', pants: '#c62828', gloves: '#111', hat: 'santa', hatColor: '#fff', hair: '#ffffff', hairStyle: 'short', skin: 0, face: 0, scale: 1.08 });
    const beard = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), new THREE.MeshStandardMaterial({ color: '#fff' })); beard.scale.set(1, 1.2, 0.7); beard.position.set(0, -0.12, 0.08); n.mesh.userData.head.add(beard);
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.34), new THREE.MeshStandardMaterial({ color: '#111' })); belt.position.y = -0.2; n.mesh.userData.torso.add(belt);
    n.name = 'Moș Crăciun'; n.speed = 1.2; n.axis = 'x'; n.line = -60; n.side = 1; n.t = -30; n.dir = 1; n.turnCd = 0; n.syncLane(); setProp(n.mesh, 'bag');
    this.list.push(n); this.santa = n; return n;
  }
  removeSanta() { if (this.santa) { this.santa.remove(); this.list.splice(this.list.indexOf(this.santa), 1); this.santa = null; } }
  addGangMember(npc) {
    npc.behavior = 'gang'; npc.offset = new THREE.Vector3((this.gang.length % 2 ? 1 : -1) * (1 + Math.floor(this.gang.length / 2) * 0.6), 0, -1.4 - Math.floor(this.gang.length / 2) * 0.9);
    if (npc.leader) npc.leader = null; this.gang.push(npc);
  }
  addOwner(door) {
    const n = new NPC(this, pick(['adult', 'elder']), 'owner'); n.pos.copy(door.pos).add(new THREE.Vector3(Math.sin(door.face) * -1.6, 0, Math.cos(door.face) * -1.6)); n.mesh.rotation.y = door.face; n.busy = true; this.list.push(n); return n;
  }
  removeNpc(n) { n.remove(); const i = this.list.indexOf(n); if (i >= 0) this.list.splice(i, 1); }
  nearest(pos, maxD) { let best = null, bd = maxD; for (const n of this.list) { if (!n.mesh.visible) continue; const d = n.pos.distanceTo(pos); if (d < bd) { bd = d; best = n; } } return best; }
  update(dt, player, hour, viewDist) {
    for (const n of this.list) {
      const d = Math.abs(n.pos.x - player.pos.x) + Math.abs(n.pos.z - player.pos.z);
      const vis = d < viewDist || n.behavior === 'gang';
      n.mesh.visible = vis;
      if (vis) n.update(dt, player, hour);
      else { n.acc += dt; if (n.acc > 0.5) { // actualizare rară pentru NPC-uri îndepărtate
        if (n.behavior === 'walker' || n.behavior === 'santa' || (n.behavior === 'kids' && !n.mode)) n.laneStep(n.acc);
        else if (n.behavior === 'kids' || n.behavior === 'follower') n.update(n.acc, player, hour);
        n.acc = 0; } }
    }
  }
  clearGang() { for (const n of this.gang) { n.behavior = 'walker'; n.placeOnLane(); } this.gang = []; }
}
