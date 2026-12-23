// Generarea lumii: oraș românesc, sat tradițional, blocuri, vile, biserică, parc, magazine
import * as THREE from 'three';
import { mat } from './characters.js';

export const LX = [-300, -240, -180, -120, -60, 0, 60, 120, 180];
export const LZ = [-180, -120, -60, 0, 60, 120, 180];
export const ROAD_W = 10;
export const BOUNDS = { minX: -300, maxX: 180, minZ: -180, maxZ: 180 };

const FAMILII = ['Popescu', 'Ionescu', 'Popa', 'Pop', 'Radu', 'Dumitru', 'Stan', 'Stoica', 'Gheorghe', 'Matei', 'Ciobanu', 'Rusu', 'Munteanu', 'Constantin', 'Moldovan', 'Lazăr', 'Marin', 'Tudor', 'Florea', 'Dinu', 'Barbu', 'Nistor', 'Ene', 'Toma', 'Sârbu', 'Mocanu', 'Ursu', 'Neagu', 'Avram', 'Oprea', 'Cristea', 'Mihai', 'Diaconu', 'Iordache', 'Zamfir', 'Voicu'];
let rngSeed = 12345;
export function rnd() { rngSeed = (rngSeed * 16807) % 2147483647; return (rngSeed - 1) / 2147483646; }
const pick = a => a[Math.floor(rnd() * a.length)];

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
function noise(ctx, w, h, base, amt, n = 4000) {
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { const v = Math.random() * amt; ctx.fillStyle = `rgba(${v > amt / 2 ? '255,255,255' : '0,0,0'},${Math.random() * 0.08})`; ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
}
// fațadă cu ferestre + hartă emisivă pentru ferestrele aprinse noaptea
function facade(cols, rows, wall, frame, lit = 0.45, style = 'block') {
  const W = 512, H = 512;
  const winRects = [];
  const map = canvasTex(W, H, (ctx) => {
    noise(ctx, W, H, wall, 1, 3000);
    if (style === 'block') { ctx.strokeStyle = 'rgba(0,0,0,.12)'; for (let r = 1; r < rows; r++) { ctx.beginPath(); ctx.moveTo(0, r * H / rows); ctx.lineTo(W, r * H / rows); ctx.stroke(); } }
    const cw = W / cols, rh = H / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = c * cw + cw * 0.22, y = r * rh + rh * 0.22, w = cw * 0.56, h = rh * 0.5;
      ctx.fillStyle = frame; ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
      ctx.fillStyle = '#2a3a52'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fillRect(x, y, w / 2 - 1, h);
      if (style === 'block' && r > 0) { ctx.fillStyle = 'rgba(80,80,80,.5)'; ctx.fillRect(x - 6, y + h + 3, w + 12, 4); }
      winRects.push([x, y, w, h]);
    }
  });
  const emissiveMap = canvasTex(W, H, (ctx) => {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    for (const [x, y, w, h] of winRects) if (Math.random() < lit) {
      ctx.fillStyle = pick(['#ffcf7a', '#ffd98e', '#ffbb55', '#fff1c4', '#ffc56b']); ctx.fillRect(x, y, w, h);
      if (Math.random() < 0.4) { // instalație de Crăciun în geam
        for (let i = 0; i < 6; i++) { ctx.fillStyle = pick(['#ff3030', '#30ff60', '#3080ff', '#ffee30']); ctx.fillRect(x + i * w / 6, y + 2, 4, 4); }
      }
    }
  });
  return { map, emissiveMap };
}

export class World {
  constructor(scene) {
    this.scene = scene;
    this.cells = []; this.colliders = []; this.grid = new Map();
    this.doors = []; this.shops = []; this.lamps = []; this.mapRects = []; this.yards = [];
    this.nightMats = []; this.lightInst = {}; this.collectibles = []; this.trees = [];
    this.parkedCars = []; this.traffic = []; this.snowmen = [];
    this.ornaments = { big: [], home: [] };
    this.mats = {};
  }
  addCollider(minX, maxX, minZ, maxZ) {
    const c = { minX, maxX, minZ, maxZ };
    this.colliders.push(c);
    for (let gx = Math.floor(minX / 20); gx <= Math.floor(maxX / 20); gx++)
      for (let gz = Math.floor(minZ / 20); gz <= Math.floor(maxZ / 20); gz++) {
        const k = gx + ',' + gz; if (!this.grid.has(k)) this.grid.set(k, []); this.grid.get(k).push(c);
      }
  }
  boxCollider(x, z, w, d, rot = 0) { const sw = rot % Math.PI ? d : w, sd = rot % Math.PI ? w : d; this.addCollider(x - sw / 2, x + sw / 2, z - sd / 2, z + sd / 2); }
  collide(pos, r) {
    const k = Math.floor(pos.x / 20) + ',' + Math.floor(pos.z / 20);
    const list = this.grid.get(k); let hit = false;
    if (list) for (const c of list) {
      const cx = Math.max(c.minX, Math.min(pos.x, c.maxX)), cz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
      const dx = pos.x - cx, dz = pos.z - cz, d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        hit = true;
        if (d2 > 1e-6) { const d = Math.sqrt(d2); pos.x = cx + dx / d * r; pos.z = cz + dz / d * r; }
        else { // în interior: împinge pe axa cea mai scurtă
          const opts = [[c.minX - r - pos.x, 0], [c.maxX + r - pos.x, 0], [0, c.minZ - r - pos.z], [0, c.maxZ + r - pos.z]];
          opts.sort((a, b) => Math.abs(a[0] + a[1]) - Math.abs(b[0] + b[1])); pos.x += opts[0][0]; pos.z += opts[0][1];
        }
      }
    }
    pos.x = Math.max(BOUNDS.minX - 60, Math.min(BOUNDS.maxX + 60, pos.x));
    pos.z = Math.max(BOUNDS.minZ - 60, Math.min(BOUNDS.maxZ + 60, pos.z));
    return hit;
  }
  nm(m) { this.nightMats.push(m); return m; }
  addLight(color, pos) { (this.lightInst[color] ||= []).push(pos.clone()); }

  async build(progress) {
    const S = this.scene;
    this.makeMaterials();
    // sol cu zăpadă
    const snowTex = canvasTex(256, 256, (ctx, w, h) => noise(ctx, w, h, '#eef3fa', 1, 5000), [120, 120]);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshStandardMaterial({ map: snowTex, roughness: 0.95, color: '#ffffff' }));
    ground.rotation.x = -Math.PI / 2; ground.position.set(-60, 0, 0); ground.receiveShadow = true; S.add(ground);
    this.buildRoads(); progress(0.2); await tick();
    const cxs = [], czs = [];
    for (let i = 0; i < LX.length - 1; i++) cxs.push((LX[i] + LX[i + 1]) / 2);
    for (let i = 0; i < LZ.length - 1; i++) czs.push((LZ[i] + LZ[i + 1]) / 2);
    let n = 0;
    for (const cx of cxs) for (const cz of czs) {
      const g = new THREE.Group(); g.userData.center = new THREE.Vector2(cx, cz); S.add(g); this.cells.push(g);
      this.buildCell(g, cx, cz, this.cellType(cx, cz));
      n++; if (n % 4 === 0) { progress(0.2 + 0.6 * n / (cxs.length * czs.length)); await tick(); }
    }
    this.buildLampsAndTrees(); this.buildOuter(); this.finishLights(); this.buildParkedCars(); this.buildTraffic(); this.buildCollectibles();
    progress(0.95); await tick();
    S.traverse(o => { if (o.isMesh && !o.userData.noShadow) { o.receiveShadow = true; } });
  }
  cellType(cx, cz) {
    if (cx === -30 && cz === -30) return 'park';
    if (cx === 30 && cz === -30) return 'church';
    if (cx === -30 && cz === 30) return 'market';
    if (cx === 30 && cz === 30) return 'gas';
    if (cx <= -150) return 'village';
    if (cx === 150) return 'villas';
    if (cz === 150 || cz === -150 && cx > 0) return 'modern';
    return 'blocks';
  }
  makeMaterials() {
    const M = this.mats;
    const b1 = facade(12, 5, '#d8cfc0', '#eeeeee', 0.5), b2 = facade(12, 5, '#c9b8a2', '#f3f3f3', 0.5), b3 = facade(12, 5, '#b8c4c9', '#ffffff', 0.5);
    M.block = [b1, b2, b3].map(f => this.nm(new THREE.MeshStandardMaterial({ map: f.map, emissiveMap: f.emissiveMap, emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.9 })));
    M.blockSide = new THREE.MeshStandardMaterial({ color: '#cdc3b4', roughness: 0.95 });
    M.roofFlat = new THREE.MeshStandardMaterial({ color: '#f4f7fb', roughness: 1 });
    const hs = ['#f5f0e6', '#f2e2b8', '#d9e7f2', '#f0d3c2', '#e8f0d8'];
    M.house = hs.map(c => { const f = facade(2, 1, c, '#5a7fb0', 0.7, 'house'); return this.nm(new THREE.MeshStandardMaterial({ map: f.map, emissiveMap: f.emissiveMap, emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.9 })); });
    M.houseSide = hs.map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 }));
    const vf = facade(4, 2, '#e9e9e9', '#333333', 0.7, 'house');
    M.villa = this.nm(new THREE.MeshStandardMaterial({ map: vf.map, emissiveMap: vf.emissiveMap, emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.6 }));
    const vf2 = facade(3, 1, '#3d3d42', '#999999', 0.8, 'house');
    M.villa2 = this.nm(new THREE.MeshStandardMaterial({ map: vf2.map, emissiveMap: vf2.emissiveMap, emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.6 }));
    M.roofSnow = new THREE.MeshStandardMaterial({ color: '#f1f5fb', roughness: 1 });
    M.roofTile = ['#8b3a2a', '#6e2f23', '#5c4033'].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }));
    M.wood = new THREE.MeshStandardMaterial({ color: '#6b4423', roughness: 1 });
    M.door = new THREE.MeshStandardMaterial({ color: '#5a3518', roughness: 0.7 });
    M.fence = new THREE.MeshStandardMaterial({ color: '#7a5a3a', roughness: 1 });
    M.glass = this.nm(new THREE.MeshStandardMaterial({ color: '#223344', emissive: '#ffd28a', emissiveIntensity: 0, roughness: 0.1, metalness: 0.5 }));
    M.lampHead = this.nm(new THREE.MeshStandardMaterial({ color: '#fff3cc', emissive: '#ffcc77', emissiveIntensity: 0 }));
    M.pole = new THREE.MeshStandardMaterial({ color: '#333a40', roughness: 0.6, metalness: 0.6 });
    M.leaf = new THREE.MeshStandardMaterial({ color: '#1f4d2b', roughness: 1 });
    M.leafSnow = new THREE.MeshStandardMaterial({ color: '#e9f0ee', roughness: 1 });
    M.trunk = new THREE.MeshStandardMaterial({ color: '#4a3020', roughness: 1 });
  }
  signTex(text, bg = '#ce1126', fg = '#fff') {
    return canvasTex(512, 128, (ctx, w, h) => { ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h); ctx.fillStyle = fg; ctx.font = 'bold 64px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, w / 2, h / 2 + 4); });
  }
  sign(g, text, x, y, z, rot, w = 8, bg) {
    const m = this.nm(new THREE.MeshStandardMaterial({ map: this.signTex(text, bg), emissive: '#ffffff', emissiveMap: null, emissiveIntensity: 0 }));
    m.emissiveMap = m.map;
    const s = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), m); s.position.set(x, y, z); s.rotation.y = rot; g.add(s); return s;
  }
  buildRoads() {
    const S = this.scene;
    const roadTex = canvasTex(256, 256, (ctx, w, h) => { noise(ctx, w, h, '#4a4d52', 1, 6000); ctx.fillStyle = 'rgba(240,245,255,.35)'; for (let i = 0; i < 40; i++) ctx.fillRect(Math.random() * w, Math.random() * h, 30, 3); });
    const roadM = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.7, metalness: 0.1 });
    const walkM = new THREE.MeshStandardMaterial({ color: '#c9ced6', roughness: 0.95 });
    const lineM = new THREE.MeshStandardMaterial({ color: '#f2f2f2' });
    const lenX = BOUNDS.maxX - BOUNDS.minX + ROAD_W, lenZ = BOUNDS.maxZ - BOUNDS.minZ + ROAD_W;
    const midX = (BOUNDS.maxX + BOUNDS.minX) / 2, midZ = (BOUNDS.maxZ + BOUNDS.minZ) / 2;
    for (const x of LX) {
      const r = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W, lenZ), roadM); r.rotation.x = -Math.PI / 2; r.position.set(x, 0.02, midZ); S.add(r);
      for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(3, 0.18, lenZ), walkM); w.position.set(x + s * (ROAD_W / 2 + 1.5), 0.09, midZ); S.add(w); }
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.25, lenZ), lineM); dash.rotation.x = -Math.PI / 2; dash.position.set(x, 0.03, midZ); S.add(dash);
      this.mapRects.push({ x: x - ROAD_W / 2, z: BOUNDS.minZ - 5, w: ROAD_W, h: lenZ, c: '#5a5f66' });
    }
    for (const z of LZ) {
      const r = new THREE.Mesh(new THREE.PlaneGeometry(lenX, ROAD_W), roadM); r.rotation.x = -Math.PI / 2; r.position.set(midX, 0.021, z); S.add(r);
      for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(lenX, 0.18, 3), walkM); w.position.set(midX, 0.09, z + s * (ROAD_W / 2 + 1.5)); S.add(w); }
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(lenX, 0.25), lineM); dash.rotation.x = -Math.PI / 2; dash.position.set(midX, 0.031, z); S.add(dash);
      this.mapRects.push({ x: BOUNDS.minX - 5, z: z - ROAD_W / 2, w: lenX, h: ROAD_W, c: '#5a5f66' });
    }
  }
  buildCell(g, cx, cz, type) {
    const half = (60 - ROAD_W - 6) / 2; // 22
    if (type === 'blocks') {
      const floors = 4 + Math.floor(rnd() * 7);
      this.block(g, cx, cz - 11, 0, floors); this.block(g, cx, cz + 11, Math.PI, 4 + Math.floor(rnd() * 7));
      this.tree(g, cx - 20, cz, 1); this.tree(g, cx + 20, cz, 1.2); this.playground(g, cx, cz);
    } else if (type === 'village' || type === 'modern') {
      for (const [ox, oz, rot] of [[-11, -11, Math.PI], [11, -11, Math.PI], [-11, 11, 0], [11, 11, 0]]) {
        // rot 0 => ușa spre +z ; rot PI => ușa spre -z
        if (type === 'village') this.tradHouse(g, cx + ox, cz + oz, rot); else this.modernHouse(g, cx + ox, cz + oz, rot);
      }
    } else if (type === 'villas') {
      this.villa(g, cx, cz - 11, Math.PI); this.villa(g, cx, cz + 11, 0);
    } else if (type === 'park') this.park(g, cx, cz);
    else if (type === 'church') this.church(g, cx, cz);
    else if (type === 'market') this.market(g, cx, cz);
    else if (type === 'gas') this.gas(g, cx, cz);
  }
  block(g, x, z, rot, floors) {
    const w = 36, d = 11, h = floors * 2.8 + 0.6;
    const m = pick(this.mats.block);
    const mats = [this.mats.blockSide, this.mats.blockSide, this.mats.roofFlat, this.mats.blockSide, m, m];
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats); b.position.set(x, h / 2, z); b.rotation.y = rot; b.castShadow = true; g.add(b);
    m.map.repeat.set(1, 1);
    const roofSnow = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.3, d + 0.2), this.mats.roofSnow); roofSnow.position.set(x, h + 0.15, z); g.add(roofSnow);
    this.boxCollider(x, z, w, d, rot);
    const f = rot === 0 ? -1 : 1; // fața spre drumul cel mai apropiat (spre exteriorul celulei)
    const doorZ = z + f * (d / 2 + 0.05);
    for (const sx of [-10, 10]) {
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.4, 0.2), this.mats.door); door.position.set(x + sx, 1.2, doorZ); g.add(door);
      const can = new THREE.Mesh(new THREE.BoxGeometry(3, 0.25, 1.6), this.mats.blockSide); can.position.set(x + sx, 2.7, doorZ + f * 0.8); g.add(can);
      const cs = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.12, 1.7), this.mats.roofSnow); cs.position.set(x + sx, 2.88, doorZ + f * 0.8); g.add(cs);
      for (let i = 0; i < 8; i++) this.addLight(pick(['r', 'g', 'b', 'y']), new THREE.Vector3(x + sx - 1.5 + i * 0.43, 2.6, doorZ + f * 1.6));
      this.doors.push({ id: this.doors.length, pos: new THREE.Vector3(x + sx, 0, doorZ + f * 1.6), face: f > 0 ? 0 : Math.PI, type: 'block', name: `Blocul ${String.fromCharCode(65 + this.doors.length % 26)}${Math.floor(rnd() * 20) + 1}, scara ${sx < 0 ? 1 : 2}`, family: pick(FAMILII) });
    }
    this.mapRects.push({ x: x - w / 2, z: z - d / 2, w, h: d, c: '#9aa3ad' });
  }
  roofPyramid(g, x, y, z, w, d, h, m) {
    const r = new THREE.Mesh(new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1), [m]); r.rotation.y = Math.PI / 4; r.scale.set(w, h, d); r.position.set(x, y + h / 2, z); r.castShadow = true; g.add(r);
    const s = new THREE.Mesh(new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1), this.mats.roofSnow); s.rotation.y = Math.PI / 4; s.scale.set(w * 0.82, h * 0.82, d * 0.82); s.position.set(x, y + h / 2 + h * 0.22, z); g.add(s);
  }
  tradHouse(g, x, z, rot) {
    const w = 9, d = 7, h = 3.6, i = Math.floor(rnd() * 5);
    const fm = this.mats.house[i], sm = this.mats.houseSide[i];
    const mats = [sm, sm, sm, sm, rot === 0 ? fm : sm, rot === 0 ? sm : fm];
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats); b.position.set(x, h / 2, z); b.castShadow = true; g.add(b);
    // brâu tradițional
    const belt = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, 0.25, d + 0.05), new THREE.MeshStandardMaterial({ color: pick(['#2a5caa', '#a52a2a', '#2e7d32']) })); belt.position.set(x, 0.6, z); g.add(belt);
    this.roofPyramid(g, x, h, z, w + 1.6, d + 1.6, 3.2, pick(this.mats.roofTile));
    const ch = new THREE.Mesh(new THREE.BoxGeometry(0.7, 2, 0.7), this.mats.houseSide[0]); ch.position.set(x + 2, h + 2, z); g.add(ch);
    this.boxCollider(x, z, w, d);
    const f = rot === 0 ? 1 : -1;
    const dz = z + f * (d / 2 + 0.06);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.2, 0.12), this.mats.door); door.position.set(x, 1.1, dz); g.add(door);
    const bell = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.06), this.nm(new THREE.MeshStandardMaterial({ color: '#ffe', emissive: '#ffd27a', emissiveIntensity: 0 }))); bell.position.set(x + 0.9, 1.3, dz); g.add(bell);
    // prispă
    const porch = new THREE.Mesh(new THREE.BoxGeometry(w, 0.25, 1.6), this.mats.wood); porch.position.set(x, 0.12, dz + f * 0.8); g.add(porch);
    for (let k = 0; k < 10; k++) this.addLight(pick(['r', 'g', 'b', 'y']), new THREE.Vector3(x - w / 2 - 0.6 + k * (w + 1.2) / 9, h + 0.1, z + f * (d / 2 + 0.75)));
    // gard de lemn cu poartă
    const yw = 20, yd = 20, yx = x, yz = z + f * 1.5;
    const fz = yz + f * yd / 2;
    for (const [px, pz, lw, ld] of [[yx - yw / 2, yz, 0.15, yd], [yx + yw / 2, yz, 0.15, yd], [yx, yz - f * yd / 2, yw, 0.15], [yx - 6, fz, 8, 0.15], [yx + 6, fz, 8, 0.15]]) {
      for (const y of [0.45, 1.05]) { const r = new THREE.Mesh(new THREE.BoxGeometry(lw, 0.12, ld), this.mats.fence); r.position.set(px, y, pz); g.add(r); }
      const posts = Math.max(2, Math.round(Math.max(lw, ld) / 2.5));
      for (let k = 0; k <= posts; k++) { const t = k / posts - 0.5; const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.3, 0.14), this.mats.fence); p.position.set(px + (lw > 1 ? t * lw : 0), 0.65, pz + (ld > 1 ? t * ld : 0)); g.add(p); }
    }
    this.tree(g, x + 7 * (rnd() > .5 ? 1 : -1), z - f * 6, 0.7);
    this.yards.push({ x: yx, z: yz, w: yw, d: yd });
    const id = this.doors.length;
    this.doors.push({ id, pos: new THREE.Vector3(x, 0, dz + f * 2.2), face: f > 0 ? 0 : Math.PI, type: 'house', name: `Casa familiei ${pick(FAMILII)}`, family: '', yard: { x: yx, z: yz } });
    this.mapRects.push({ x: x - w / 2, z: z - d / 2, w, h: d, c: '#b5735e' });
    this.mapRects.push({ x: yx - yw / 2, z: yz - yd / 2, w: yw, h: yd, c: 'rgba(120,90,60,.25)' });
  }
  modernHouse(g, x, z, rot) {
    const w = 10, d = 8, h = 5.5, i = Math.floor(rnd() * 5);
    const fm = this.mats.house[(i + 2) % 5], sm = this.mats.houseSide[(i + 2) % 5];
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [sm, sm, sm, sm, rot === 0 ? fm : sm, rot === 0 ? sm : fm]); b.position.set(x, h / 2, z); b.castShadow = true; g.add(b);
    const roof = this.prism(w + 0.8, d + 1.2, 2.8, pick(this.mats.roofTile)); roof.position.set(x, h + 2.8 / 3, z); g.add(roof);
    const rs = this.prism(w + 0.6, d + 0.6, 2.6, this.mats.roofSnow); rs.position.set(x, h + 0.25 + 2.6 / 3, z); g.add(rs);
    this.boxCollider(x, z, w, d);
    const f = rot === 0 ? 1 : -1, dz = z + f * (d / 2 + 0.06);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.3, 0.12), new THREE.MeshStandardMaterial({ color: '#2b2b2b' })); door.position.set(x - 2.5, 1.15, dz); g.add(door);
    const garage = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.6, 0.12), new THREE.MeshStandardMaterial({ color: '#bfbfbf' })); garage.position.set(x + 2.3, 1.3, dz); g.add(garage);
    for (let k = 0; k < 12; k++) this.addLight(pick(['r', 'g', 'b', 'y', 'w']), new THREE.Vector3(x - w / 2 + k * w / 11, h - 0.1, dz + f * 0.15));
    this.tree(g, x - 7, z + f * 6, 0.6);
    const hedge = new THREE.Mesh(new THREE.BoxGeometry(20, 0.9, 0.6), this.mats.leaf); hedge.position.set(x, 0.45, z - f * 9.5); g.add(hedge);
    this.doors.push({ id: this.doors.length, pos: new THREE.Vector3(x - 2.5, 0, dz + f * 2.2), face: f > 0 ? 0 : Math.PI, type: 'house', name: `Casa familiei ${pick(FAMILII)}` });
    this.mapRects.push({ x: x - w / 2, z: z - d / 2, w, h: d, c: '#a77b6a' });
  }
  villa(g, x, z, rot) {
    const f = rot === 0 ? 1 : -1;
    const a = new THREE.Mesh(new THREE.BoxGeometry(20, 4, 10), this.mats.villa); a.position.set(x, 2, z); a.castShadow = true; g.add(a);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(13, 3.6, 9), this.mats.villa2); b2.position.set(x - 3, 5.8, z - f * 0.5); b2.castShadow = true; g.add(b2);
    for (const m of [a, b2]) { const s = new THREE.Mesh(new THREE.BoxGeometry(m.geometry.parameters.width + 0.4, 0.3, m.geometry.parameters.depth + 0.4), this.mats.roofSnow); s.position.set(m.position.x, m.position.y + m.geometry.parameters.height / 2 + 0.15, m.position.z); g.add(s); }
    this.boxCollider(x, z, 20, 10);
    const dz = z + f * 5.06;
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.6, 0.12), new THREE.MeshStandardMaterial({ color: '#1c1c1c', metalness: 0.4 })); door.position.set(x + 6, 1.3, dz); g.add(door);
    for (let k = 0; k < 16; k++) this.addLight(pick(['w', 'y', 'w']), new THREE.Vector3(x - 10 + k * 20 / 15, 4.1, dz + f * 0.2));
    const pool = new THREE.Mesh(new THREE.BoxGeometry(8, 0.2, 4), new THREE.MeshStandardMaterial({ color: '#cfe6f5', roughness: 0.2 })); pool.position.set(x - 4, 0.1, z - f * 11); g.add(pool);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(46, 1.4, 0.4), new THREE.MeshStandardMaterial({ color: '#888' })); wall.position.set(x, 0.7, z + f * 21.5); g.add(wall);
    const gap = new THREE.Mesh(new THREE.BoxGeometry(6, 1.45, 0.5), this.mats.roofSnow); gap.position.set(x + 6, 0.7, z + f * 21.5); g.add(gap); gap.visible = false;
    this.tree(g, x + 15, z, 1); this.tree(g, x - 15, z + f * 8, 0.9);
    this.doors.push({ id: this.doors.length, pos: new THREE.Vector3(x + 6, 0, dz + f * 2.2), face: f > 0 ? 0 : Math.PI, type: 'villa', name: `Vila familiei ${pick(FAMILII)}` });
    this.mapRects.push({ x: x - 10, z: z - 5, w: 20, h: 10, c: '#7d7f8a' });
  }
  prism(len, depth, rh, m) {
    const geo = new THREE.CylinderGeometry(1, 1, 1, 3); geo.rotateY(Math.PI / 2); geo.rotateZ(Math.PI / 2);
    const r = new THREE.Mesh(geo, m); r.scale.set(len, rh / 1.5, depth / Math.sqrt(3)); r.castShadow = true; return r;
  }
  playground(g, x, z) {
    const m = new THREE.MeshStandardMaterial({ color: '#d9442b' });
    const slide = new THREE.Mesh(new THREE.BoxGeometry(1, 0.1, 4), m); slide.position.set(x + 6, 1, z); slide.rotation.x = 0.4; g.add(slide);
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.15, 0.6), this.mats.wood); bench.position.set(x - 6, 0.5, z); g.add(bench);
  }
  tree(g, x, z, s = 1) {
    this.trees.push({ x, z, s });
    if (g === null) return;
    this.boxCollider(x, z, 0.8 * s, 0.8 * s);
  }
  park(g, x, z) {
    // bradul mare de Crăciun
    const T = new THREE.Group(); T.position.set(x, 0, z); g.add(T);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.8, 3, 8), this.mats.trunk); trunk.position.y = 1.5; T.add(trunk);
    for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(6 - i * 1.05, 4.5, 14), this.mats.leaf); c.position.y = 4 + i * 2.8; c.castShadow = true; T.add(c); }
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), this.nm(new THREE.MeshStandardMaterial({ color: '#ffd700', emissive: '#ffcc00', emissiveIntensity: 0.6 }))); star.position.y = 18.5; star.scale.z = 0.35; T.add(star); this.treeStar = star;
    for (let i = 0; i < 160; i++) { const hgt = 2.5 + Math.random() * 14; const r = bigTreeR(hgt) + 0.05; const a = Math.random() * Math.PI * 2; this.addLight(pick(['r', 'g', 'b', 'y', 'w']), new THREE.Vector3(x + Math.cos(a) * r, hgt, z + Math.sin(a) * r)); }
    this.bigTree = { pos: new THREE.Vector3(x, 0, z), group: T };
    this.boxCollider(x, z, 10, 10);
    // gard decorativ + bănci + patinoar
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.4; const b = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.15, 0.7), this.mats.wood); b.position.set(x + Math.cos(a) * 12, 0.5, z + Math.sin(a) * 12); b.rotation.y = -a + Math.PI / 2; g.add(b); }
    const rink = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 0.1, 32), new THREE.MeshStandardMaterial({ color: '#cde8ff', roughness: 0.05, metalness: 0.2 })); rink.position.set(x + 14, 0.05, z + 14); g.add(rink);
    for (let i = 0; i < 14; i++) this.tree(g, x + (rnd() - 0.5) * 44, z + (rnd() > 0.5 ? 1 : -1) * (16 + rnd() * 6), 0.8 + rnd() * 0.6);
    this.sign(g, 'PARCUL CENTRAL', x, 3, z + 23.5, 0, 8, '#1b5e20');
    // târg de Crăciun - căsuțe
    for (let i = 0; i < 4; i++) {
      const hx = x - 18 + i * 5, hz = z - 18;
      const hut = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.6, 2.6), this.mats.wood); hut.position.set(hx, 1.3, hz); g.add(hut);
      this.roofPyramid(g, hx, 2.6, hz, 4.2, 3.2, 1.2, this.mats.roofTile[0]);
      for (let k = 0; k < 6; k++) this.addLight(pick(['y', 'r']), new THREE.Vector3(hx - 1.8 + k * 0.72, 2.6, hz + 1.5));
      this.boxCollider(hx, hz, 3.6, 2.6);
    }
    this.shops.push({ pos: new THREE.Vector3(x - 10.5, 0, z - 15.5), name: 'Târgul de Crăciun', kind: 'fair' });
    this.mapRects.push({ x: x - 25, z: z - 25, w: 50, h: 50, c: 'rgba(60,140,80,.35)' });
    this.mapRects.push({ x: x - 5, z: z - 5, w: 10, h: 10, c: '#1f7a3a' });
  }
  church(g, x, z) {
    const wallM = new THREE.MeshStandardMaterial({ color: '#f1eadb', roughness: 0.9 });
    const nave = new THREE.Mesh(new THREE.BoxGeometry(12, 9, 24), wallM); nave.position.set(x, 4.5, z - 2); nave.castShadow = true; g.add(nave);
    const roof = this.prism(25, 13.5, 5, this.mats.roofTile[1]); roof.rotation.y = Math.PI / 2; roof.position.set(x, 9 + 5 / 3, z - 2); g.add(roof);
    const tower = new THREE.Mesh(new THREE.BoxGeometry(6, 20, 6), wallM); tower.position.set(x, 10, z + 12); tower.castShadow = true; g.add(tower);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(4.3, 9, 4), new THREE.MeshStandardMaterial({ color: '#2d3a4a', metalness: 0.5, roughness: 0.4 })); spire.rotation.y = Math.PI / 4; spire.position.set(x, 24.5, z + 12); g.add(spire);
    const cr = new THREE.Group(); const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.4, 0.3), this.nm(new THREE.MeshStandardMaterial({ color: '#ffd700', metalness: 0.8, emissive: '#aa8800', emissiveIntensity: 0 }))); const c2 = c1.clone(); c2.scale.set(1, 0.5, 1); c2.rotation.z = Math.PI / 2; c2.position.y = 0.4; cr.add(c1, c2); cr.position.set(x, 30, z + 12); g.add(cr);
    for (const [wx, wz] of [[x - 6.05, z - 8], [x - 6.05, z], [x + 6.05, z - 8], [x + 6.05, z]]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.5, 1.6), this.mats.glass); w.position.set(wx, 5, wz); g.add(w); }
    const door = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.6, 0.2), this.mats.door); door.position.set(x, 1.8, z + 15.05); g.add(door);
    this.boxCollider(x, z - 2, 12, 24); this.boxCollider(x, z + 12, 6, 6);
    this.shops.push({ pos: new THREE.Vector3(x, 0, z + 17), name: 'Biserica Sf. Nicolae', kind: 'church' });
    for (let i = 0; i < 10; i++) this.tree(g, x + (rnd() > 0.5 ? 14 : -14) + rnd() * 6, z - 18 + rnd() * 36, 0.9);
    this.mapRects.push({ x: x - 6, z: z - 14, w: 12, h: 29, c: '#e6d7b8' });
  }
  shopBox(g, x, z, w, d, h, name, color, kind, face = 1) {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.8 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, h / 2, z); b.castShadow = true; g.add(b);
    const s = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.3, d + 0.2), this.mats.roofSnow); s.position.set(x, h + 0.15, z); g.add(s);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(w * 0.8, h * 0.55, 0.1), this.mats.glass); glass.position.set(x, h * 0.35, z + face * (d / 2 + 0.05)); g.add(glass);
    this.sign(g, name.toUpperCase(), x, h * 0.82, z + face * (d / 2 + 0.12), face > 0 ? 0 : Math.PI, Math.min(w * 0.8, 14));
    for (let k = 0; k < 14; k++) this.addLight(pick(['r', 'g', 'y', 'b']), new THREE.Vector3(x - w / 2 + k * w / 13, h - 0.1, z + face * (d / 2 + 0.2)));
    this.boxCollider(x, z, w, d);
    this.shops.push({ pos: new THREE.Vector3(x, 0, z + face * (d / 2 + 2)), name, kind });
    this.mapRects.push({ x: x - w / 2, z: z - d / 2, w, h: d, c: '#c0504d' });
  }
  market(g, x, z) {
    this.shopBox(g, x, z - 8, 30, 18, 7, 'Supermarket', '#e3e3e3', 'super', 1);
    this.shopBox(g, x - 14, z + 15, 9, 7, 4, 'Patiserie', '#f2d9a6', 'bakery', -1);
    this.shopBox(g, x + 1, z + 15, 9, 7, 4, 'Jucării', '#b7d6f2', 'toys', -1);
    this.shopBox(g, x + 15, z + 15, 9, 7, 4, 'Florărie', '#d6f2c4', 'flowers', -1);
    // parcare
    const p = new THREE.Mesh(new THREE.PlaneGeometry(30, 7), new THREE.MeshStandardMaterial({ color: '#6a6e75' })); p.rotation.x = -Math.PI / 2; p.position.set(x, 0.025, z + 5); g.add(p);
  }
  gas(g, x, z) {
    const can = new THREE.Mesh(new THREE.BoxGeometry(18, 0.8, 10), new THREE.MeshStandardMaterial({ color: '#f5f5f5' })); can.position.set(x, 5.5, z - 4); g.add(can);
    const band = new THREE.Mesh(new THREE.BoxGeometry(18.1, 0.4, 10.1), this.nm(new THREE.MeshStandardMaterial({ color: '#0a7d3a', emissive: '#0aff6a', emissiveIntensity: 0 }))); band.position.set(x, 5.3, z - 4); g.add(band);
    for (const [px, pz] of [[-7, -7], [7, -7], [-7, -1], [7, -1]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.5, 5.2, 0.5), this.mats.pole); p.position.set(x + px, 2.6, z + pz); g.add(p); this.boxCollider(x + px, z + pz, 0.5, 0.5); }
    for (const px of [-3, 3]) { const pm = new THREE.Mesh(new THREE.BoxGeometry(1, 1.8, 0.7), new THREE.MeshStandardMaterial({ color: '#0a7d3a' })); pm.position.set(x + px, 0.9, z - 4); g.add(pm); this.boxCollider(x + px, z - 4, 1, 0.7); }
    this.shopBox(g, x, z + 14, 16, 8, 4.5, 'Benzinărie', '#f0f0f0', 'gas', -1);
    this.shopBox(g, x - 16, z - 16, 10, 8, 4, 'Piața', '#f2c4c4', 'market', 1);
    for (let i = 0; i < 6; i++) this.tree(g, x + 18 + rnd() * 4, z - 20 + i * 7, 0.8);
  }
  buildLampsAndTrees() {
    const S = this.scene;
    for (const x of LX) for (let z = BOUNDS.minZ + 15; z < BOUNDS.maxZ; z += 30) this.lamps.push(new THREE.Vector3(x + ((z / 30) % 2 ? 6.6 : -6.6), 0, z));
    for (const z of LZ) for (let x = BOUNDS.minX + 15; x < BOUNDS.maxX; x += 30) this.lamps.push(new THREE.Vector3(x, 0, z + ((x / 30) % 2 ? 6.6 : -6.6)));
    const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.14, 6, 6), this.mats.pole, this.lamps.length);
    const head = new THREE.InstancedMesh(new THREE.SphereGeometry(0.35, 8, 6), this.mats.lampHead, this.lamps.length);
    const m4 = new THREE.Matrix4();
    this.lamps.forEach((p, i) => { m4.makeTranslation(p.x, 3, p.z); pole.setMatrixAt(i, m4); m4.makeTranslation(p.x, 6.1, p.z); head.setMatrixAt(i, m4); this.addCollider(p.x - 0.15, p.x + 0.15, p.z - 0.15, p.z + 0.15); });
    pole.castShadow = true; S.add(pole, head);
    // decorațiuni pe stâlpi: steluțe luminoase
    this.lamps.forEach((p, i) => { if (i % 2 === 0) this.addLight('y', new THREE.Vector3(p.x, 5.2, p.z)); });
    // brazi instanțiați
    const N = this.trees.length + 900;
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.3, 1.6, 6), this.mats.trunk, N);
    const c1 = new THREE.InstancedMesh(new THREE.ConeGeometry(2.2, 3.4, 9), this.mats.leaf, N);
    const c2 = new THREE.InstancedMesh(new THREE.ConeGeometry(1.6, 2.8, 9), this.mats.leaf, N);
    const c3 = new THREE.InstancedMesh(new THREE.ConeGeometry(1.0, 2.2, 9), this.mats.leafSnow, N);
    const all = this.trees.slice();
    // pădure în jurul orașului
    for (let i = 0; i < 900; i++) {
      let x, z; do { x = -420 + rnd() * 720; z = -300 + rnd() * 600; } while (x > BOUNDS.minX - 12 && x < BOUNDS.maxX + 12 && z > BOUNDS.minZ - 12 && z < BOUNDS.maxZ + 12);
      all.push({ x, z, s: 0.8 + rnd() * 1.2 });
    }
    const q = new THREE.Quaternion(), sc = new THREE.Vector3(), pos = new THREE.Vector3();
    all.forEach((t, i) => {
      sc.setScalar(t.s); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6);
      pos.set(t.x, 0.8 * t.s, t.z); m4.compose(pos, q, sc); trunk.setMatrixAt(i, m4);
      pos.set(t.x, 2.8 * t.s, t.z); m4.compose(pos, q, sc); c1.setMatrixAt(i, m4);
      pos.set(t.x, 4.4 * t.s, t.z); m4.compose(pos, q, sc); c2.setMatrixAt(i, m4);
      pos.set(t.x, 5.8 * t.s, t.z); m4.compose(pos, q, sc); c3.setMatrixAt(i, m4);
    });
    for (const m of [trunk, c1, c2, c3]) { m.count = all.length; m.castShadow = true; S.add(m); }
    this.treeList = all;
  }
  buildOuter() {
    const S = this.scene;
    // dealuri înzăpezite la orizont
    const hm = new THREE.MeshStandardMaterial({ color: '#e7edf5', roughness: 1 });
    for (let i = 0; i < 26; i++) {
      const a = i / 26 * Math.PI * 2; const r = 480 + rnd() * 80;
      const h = new THREE.Mesh(new THREE.SphereGeometry(60 + rnd() * 70, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), hm);
      h.scale.y = 0.35 + rnd() * 0.4; h.position.set(-60 + Math.cos(a) * r, -2, Math.sin(a) * r); h.userData.noShadow = true; S.add(h);
    }
    // grămezi de zăpadă
    const pile = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ color: '#f4f8ff', roughness: 1 }), 400);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    for (let i = 0; i < 400; i++) {
      const alongX = rnd() > 0.5; const line = alongX ? pick(LZ) : pick(LX);
      const t = alongX ? BOUNDS.minX + rnd() * (BOUNDS.maxX - BOUNDS.minX) : BOUNDS.minZ + rnd() * (BOUNDS.maxZ - BOUNDS.minZ);
      const off = (rnd() > 0.5 ? 1 : -1) * (ROAD_W / 2 + 3.6);
      p.set(alongX ? t : line + off, 0, alongX ? line + off : t); s.set(1 + rnd() * 1.5, 0.35 + rnd() * 0.4, 0.8 + rnd()); m4.compose(p, q, s); pile.setMatrixAt(i, m4);
    }
    S.add(pile);
  }
  finishLights() {
    const cols = { r: '#ff2a2a', g: '#22ff55', b: '#3a7bff', y: '#ffd23a', w: '#fff4d6' };
    const geo = new THREE.SphereGeometry(0.09, 6, 4);
    this.lightMats = [];
    for (const [k, arr] of Object.entries(this.lightInst)) {
      const m = new THREE.MeshStandardMaterial({ color: cols[k], emissive: cols[k], emissiveIntensity: 1.5 });
      this.lightMats.push(m);
      const im = new THREE.InstancedMesh(geo, m, arr.length); const m4 = new THREE.Matrix4();
      arr.forEach((p, i) => { m4.makeTranslation(p.x, p.y, p.z); im.setMatrixAt(i, m4); });
      im.userData.noShadow = true; this.scene.add(im);
    }
  }
  carTemplate() {
    const body = new THREE.BoxGeometry(4.2, 0.9, 1.9); body.translate(0, 0.75, 0);
    const cab = new THREE.BoxGeometry(2.3, 0.75, 1.7); cab.translate(-0.2, 1.55, 0);
    const wheel = new THREE.CylinderGeometry(0.38, 0.38, 0.3, 10); wheel.rotateX(Math.PI / 2);
    return { body, cab, wheel };
  }
  makeCar(color) {
    const T = this._ct ||= this.carTemplate();
    const g = new THREE.Group();
    const b = new THREE.Mesh(T.body, new THREE.MeshStandardMaterial({ color, metalness: 0.6, roughness: 0.35 })); g.add(b);
    const c = new THREE.Mesh(T.cab, new THREE.MeshStandardMaterial({ color: '#1d2733', metalness: 0.8, roughness: 0.1 })); g.add(c);
    const snow = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 1.6), this.mats.roofSnow); snow.position.set(-0.2, 1.98, 0); g.add(snow);
    for (const [x, z] of [[1.35, 0.95], [1.35, -0.95], [-1.35, 0.95], [-1.35, -0.95]]) { const w = new THREE.Mesh(T.wheel, mat('#111111')); w.position.set(x, 0.38, z); g.add(w); }
    const hl = this.nm(new THREE.MeshStandardMaterial({ color: '#ffffee', emissive: '#ffffcc', emissiveIntensity: 0 }));
    for (const z of [0.6, -0.6]) { const h = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.35), hl); h.position.set(2.11, 0.85, z); g.add(h); const t = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.3), mat('#aa0000', { emissive: '#ff0000', emissiveIntensity: 0.5 })); t.position.set(-2.11, 0.85, z); g.add(t); }
    g.traverse(m => { if (m.isMesh) m.castShadow = true; });
    return g;
  }
  buildParkedCars() {
    const colors = ['#b71c1c', '#1a237e', '#eeeeee', '#212121', '#9e9e9e', '#2e7d32', '#f9a825', '#4e342e', '#0d47a1'];
    const T = this.carTemplate();
    const N = 90;
    const bodyI = new THREE.InstancedMesh(T.body, new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: 0.6, roughness: 0.35 }), N);
    const cabI = new THREE.InstancedMesh(T.cab, new THREE.MeshStandardMaterial({ color: '#1d2733', metalness: 0.8, roughness: 0.1 }), N);
    const snowG = new THREE.BoxGeometry(2.2, 0.12, 1.6); snowG.translate(-0.2, 1.98, 0);
    const snowI = new THREE.InstancedMesh(snowG, this.mats.roofSnow, N);
    const wg = []; for (const [x, z] of [[1.35, 0.95], [1.35, -0.95], [-1.35, 0.95], [-1.35, -0.95]]) { const w = T.wheel.clone(); w.translate(x, 0.38, z); wg.push(w); }
    const wheelI = []; for (const w of wg) wheelI.push(new THREE.InstancedMesh(w, mat('#111111'), N));
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), col = new THREE.Color();
    let i = 0, tries = 0;
    while (i < N && tries < 2000) {
      tries++;
      const alongX = rnd() > 0.5; const line = alongX ? pick(LZ) : pick(LX);
      const t = (alongX ? BOUNDS.minX : BOUNDS.minZ) + 20 + rnd() * ((alongX ? BOUNDS.maxX - BOUNDS.minX : BOUNDS.maxZ - BOUNDS.minZ) - 40);
      const near = (alongX ? LX : LZ).some(l => Math.abs(l - t) < 10); if (near) continue;
      const off = (rnd() > 0.5 ? 1 : -1) * 4.1;
      const x = alongX ? t : line + off, z = alongX ? line + off : t;
      if (this.parkedCars.some(c => Math.hypot(c.x - x, c.z - z) < 6)) continue;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), alongX ? 0 : Math.PI / 2); p.set(x, 0, z); m4.compose(p, q, s);
      for (const im of [bodyI, cabI, snowI, ...wheelI]) im.setMatrixAt(i, m4);
      bodyI.setColorAt(i, col.set(pick(colors)));
      this.parkedCars.push({ x, z, alongX });
      if (alongX) this.addCollider(x - 2.1, x + 2.1, z - 0.95, z + 0.95); else this.addCollider(x - 0.95, x + 0.95, z - 2.1, z + 2.1);
      i++;
    }
    for (const im of [bodyI, cabI, snowI, ...wheelI]) { im.count = i; im.castShadow = true; this.scene.add(im); }
  }
  buildTraffic() {
    const colors = ['#c62828', '#283593', '#fafafa', '#212121', '#757575', '#00695c', '#ff8f00'];
    for (let i = 0; i < 16; i++) {
      const car = this.makeCar(pick(colors));
      const alongX = i % 2 === 0; const line = alongX ? pick(LZ) : pick(LX); const dir = rnd() > 0.5 ? 1 : -1;
      const min = alongX ? BOUNDS.minX : BOUNDS.minZ, max = alongX ? BOUNDS.maxX : BOUNDS.maxZ;
      const c = { mesh: car, alongX, line, dir, t: min + rnd() * (max - min), min, max, speed: 9 + rnd() * 5, cur: 0 };
      this.scene.add(car); this.traffic.push(c);
    }
  }
  updateTraffic(dt, obstacles) {
    for (const c of this.traffic) {
      const lane = c.line + (c.alongX ? c.dir * 2.0 : -c.dir * 2.0);
      const x = c.alongX ? c.t : lane, z = c.alongX ? lane : c.t;
      // oprește pentru pietoni / jucător
      let block = false;
      for (const o of obstacles) {
        const ahead = c.alongX ? (o.x - x) * c.dir : (o.z - z) * c.dir;
        const side = c.alongX ? Math.abs(o.z - z) : Math.abs(o.x - x);
        if (ahead > 0 && ahead < 8 && side < 2.2) { block = true; break; }
      }
      const target = block ? 0 : c.speed;
      c.cur += (target - c.cur) * Math.min(1, dt * (block ? 4 : 1.2));
      c.t += c.cur * c.dir * dt;
      if (c.t > c.max) { c.t = c.max; c.dir = -1; } if (c.t < c.min) { c.t = c.min; c.dir = 1; }
      // la intersecții, uneori virează
      if (!c.turnCd) c.turnCd = 0; c.turnCd -= dt;
      if (c.turnCd <= 0) {
        const L = c.alongX ? LX : LZ;
        for (const l of L) if (Math.abs(c.t - l) < 0.5 && Math.random() < 0.35) {
          const newLine = l; const newT = c.line; c.alongX = !c.alongX; c.line = newLine; c.t = newT; c.dir = Math.random() > 0.5 ? 1 : -1;
          c.min = c.alongX ? BOUNDS.minX : BOUNDS.minZ; c.max = c.alongX ? BOUNDS.maxX : BOUNDS.maxZ; c.turnCd = 2; break;
        }
      }
      const nl = c.line + (c.alongX ? c.dir * 2.0 : -c.dir * 2.0);
      c.mesh.position.set(c.alongX ? c.t : nl, 0, c.alongX ? nl : c.t);
      c.mesh.rotation.y = c.alongX ? (c.dir > 0 ? 0 : Math.PI) : (c.dir > 0 ? -Math.PI / 2 : Math.PI / 2);
    }
  }
  buildCollectibles() {
    const kinds = [
      { k: 'glob', n: 'Glob auriu', geo: new THREE.SphereGeometry(0.3, 12, 8), c: '#ffd700' },
      { k: 'stea', n: 'Steluță', geo: new THREE.OctahedronGeometry(0.35, 0), c: '#fff176' },
      { k: 'clopotel', n: 'Clopoțel', geo: new THREE.ConeGeometry(0.28, 0.45, 10), c: '#ffb300' },
      { k: 'acadea', n: 'Acadea', geo: new THREE.TorusGeometry(0.25, 0.08, 6, 12), c: '#ff4060' },
    ];
    for (let i = 0; i < 40; i++) {
      const kd = kinds[i % 4];
      const alongX = rnd() > 0.5; const line = alongX ? pick(LZ) : pick(LX);
      const t = (alongX ? BOUNDS.minX : BOUNDS.minZ) + rnd() * ((alongX ? BOUNDS.maxX - BOUNDS.minX : BOUNDS.maxZ - BOUNDS.minZ));
      const off = (rnd() > 0.5 ? 1 : -1) * (ROAD_W / 2 + 1.5);
      const m = new THREE.Mesh(kd.geo, new THREE.MeshStandardMaterial({ color: kd.c, emissive: kd.c, emissiveIntensity: 0.7, metalness: 0.6, roughness: 0.3 }));
      m.position.set(alongX ? t : line + off, 1.1, alongX ? line + off : t); this.scene.add(m);
      this.collectibles.push({ id: i, mesh: m, kind: kd.k, name: kd.n, taken: false });
    }
  }
  addOrnament(which, color) {
    const tgt = which === 'big' ? this.bigTree : this.homeTree; if (!tgt) return;
    let h, r;
    if (which === 'big') { h = 2.5 + Math.random() * 13; r = bigTreeR(h); }
    else { h = 0.7 + Math.random() * 2; r = Math.max(0.15, homeTreeR(h)); }
    const a = Math.random() * Math.PI * 2;
    const m = new THREE.Mesh(new THREE.SphereGeometry(which === 'big' ? 0.35 : 0.11, 10, 8), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.3, metalness: 0.7, roughness: 0.2 }));
    m.position.set(Math.cos(a) * r, h, Math.sin(a) * r); m.userData.orn = true; tgt.group.add(m);
    this.ornaments[which].push(color);
  }
  makeHome(door) {
    // casa jucătorului + brad în curte
    door.type = 'home'; door.name = 'Acasă';
    const T = new THREE.Group(); const yx = door.yard.x + 6, yz = door.yard.z + (door.face === 0 ? 4 : -4); T.position.set(yx, 0, yz); this.scene.add(T);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.6, 6), this.mats.trunk); trunk.position.y = 0.3; T.add(trunk);
    for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(1.3 - i * 0.35, 1.3, 10), this.mats.leaf); c.position.y = 1 + i * 0.8; c.castShadow = true; T.add(c); }
    this.homeTree = { pos: new THREE.Vector3(yx, 0, yz), group: T };
    this.addCollider(yx - 0.6, yx + 0.6, yz - 0.6, yz + 0.6);
    const mk = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.9, 4), new THREE.MeshStandardMaterial({ color: '#fcd116', emissive: '#fcd116', emissiveIntensity: 1 }));
    mk.rotation.x = Math.PI; mk.position.set(door.pos.x, 4.5, door.pos.z); this.scene.add(mk); this.homeMarker = mk;
  }
  addSnowman(x, z, progress = 1) {
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const sm = new THREE.MeshStandardMaterial({ color: '#fbfdff', roughness: 1 });
    const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.6, 14, 10), sm); b1.position.y = 0.55;
    const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), sm); b2.position.y = 1.35;
    const b3 = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), sm); b3.position.y = 1.95;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.3, 6), mat('#ff7a00')); nose.rotation.x = Math.PI / 2; nose.position.set(0, 1.95, 0.35);
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.35, 10), mat('#111111')); hat.position.y = 2.35;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.04, 12), mat('#111111')); brim.position.y = 2.18;
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.06, 6, 12), mat('#c62828')); scarf.rotation.x = Math.PI / 2; scarf.position.y = 1.7;
    for (const ex of [-0.1, 0.1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), mat('#111111')); e.position.set(ex, 2.03, 0.27); g.add(e); }
    g.add(b1, b2, b3, nose, hat, brim, scarf); g.traverse(m => { if (m.isMesh) m.castShadow = true; });
    this.scene.add(g); this.snowmen.push(g); return g;
  }
  updateLOD(px, pz, drawDist) {
    for (const c of this.cells) { const d = Math.hypot(c.userData.center.x - px, c.userData.center.y - pz); c.visible = d < drawDist + 45; }
  }
  setNight(n, t) {
    for (const m of this.nightMats) m.emissiveIntensity = n * (m === this.mats.lampHead ? 2.5 : 1.1);
    for (const m of this.lightMats) m.emissiveIntensity = 0.3 + n * 2.2;
    if (this.treeStar) this.treeStar.material.emissiveIntensity = 0.6 + n * 2 + Math.sin(t * 3) * 0.3;
  }
}
function coneR(h, list) { let r = 0; for (const [R, cy, H] of list) { const y0 = cy - H / 2; if (h >= y0 && h <= y0 + H) r = Math.max(r, R * (1 - (h - y0) / H)); } return r; }
const BIG = [0, 1, 2, 3, 4].map(i => [6 - i * 1.05, 4 + i * 2.8, 4.5]);
const HOME = [0, 1, 2].map(i => [1.3 - i * 0.35, 1 + i * 0.8, 1.3]);
function bigTreeR(h) { return coneR(h, BIG); }
function homeTreeR(h) { return coneR(h, HOME); }
function tick() { return new Promise(r => setTimeout(r, 0)); }
