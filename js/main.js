// LA COLINDAT ÎN ROMÂNIA — joc 3D open-world (Three.js)
import * as THREE from 'three';
import { World, LX, LZ, BOUNDS } from './world.js';
import { makeCharacter, animateCharacter, setProp } from './characters.js';
import { NPCManager } from './npc.js';
import { Audio, CAROLS } from './audio.js';
import { Net } from './net.js';
import * as SYS from './systems.js';

const $ = id => document.getElementById(id);
const QUALITY = {
  low: { shadow: 0, draw: 120, npcView: 60, snow: 1500, lights: 2, counts: { walkers: 30, kidGroups: 5, shovel: 6, decorators: 3 } },
  medium: { shadow: 1024, draw: 170, npcView: 80, snow: 3000, lights: 4, counts: { walkers: 45, kidGroups: 7, shovel: 9, decorators: 4 } },
  high: { shadow: 2048, draw: 230, npcView: 100, snow: 5000, lights: 6, counts: { walkers: 55, kidGroups: 9, shovel: 12, decorators: 5 } },
  ultra: { shadow: 4096, draw: 320, npcView: 130, snow: 8000, lights: 8, counts: { walkers: 70, kidGroups: 11, shovel: 14, decorators: 6 } },
};
const DEF_SET = { quality: 'medium', res: '1', music: 0.5, sfx: 0.7, sens: 1, cam: 'third', snow: true, voice: true, voiceCmd: false };
const DEF_LOOK = { name: 'Colindător', gender: 'm', jacket: '#c62828', pants: '#1f2a44', gloves: '#ffffff', hat: 'santa', hatColor: '#ffffff', hairStyle: 'short', hair: '#3e2723', skin: 1, face: 0 };
const settings = Object.assign({}, DEF_SET, JSON.parse(localStorage.getItem('lcir_settings') || '{}'));
const look = Object.assign({}, DEF_LOOK, JSON.parse(localStorage.getItem('lcir_look') || '{}'));
const saveSettings = () => localStorage.setItem('lcir_settings', JSON.stringify(settings));

// ---------- Renderer & scenă ----------
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 900);
scene.fog = new THREE.FogExp2('#9fb2c8', 0.006);
const hemi = new THREE.HemisphereLight('#dfe9f5', '#b9c4d0', 0.9); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff3e0', 2.2); sun.castShadow = true; scene.add(sun, sun.target);
const sc = sun.shadow.camera; sc.left = -70; sc.right = 70; sc.top = 70; sc.bottom = -70; sc.near = 1; sc.far = 300; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
const lampLights = []; for (let i = 0; i < 8; i++) { const l = new THREE.PointLight('#ffc977', 0, 22, 2); scene.add(l); lampLights.push(l); }
// cer: stele + lună
const starGeo = new THREE.BufferGeometry(); { const a = new Float32Array(2500 * 3); for (let i = 0; i < 2500; i++) { const th = Math.random() * Math.PI * 2, ph = Math.random() * Math.PI * 0.45; a[i * 3] = Math.cos(th) * Math.sin(ph) * 700; a[i * 3 + 1] = Math.cos(ph) * 700; a[i * 3 + 2] = Math.sin(th) * Math.sin(ph) * 700; } starGeo.setAttribute('position', new THREE.BufferAttribute(a, 3)); }
const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#ffffff', size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false })); scene.add(stars);
const moon = new THREE.Mesh(new THREE.SphereGeometry(18, 24, 16), new THREE.MeshBasicMaterial({ color: '#f4f1e1', fog: false, transparent: true })); scene.add(moon);
// ninsoare
let snowPts = null;
function makeSnow(n) {
  if (snowPts) { scene.remove(snowPts); snowPts.geometry.dispose(); }
  const g = new THREE.BufferGeometry(); const a = new Float32Array(n * 3); const sp = new Float32Array(n);
  for (let i = 0; i < n; i++) { a[i * 3] = (Math.random() - 0.5) * 90; a[i * 3 + 1] = Math.random() * 40; a[i * 3 + 2] = (Math.random() - 0.5) * 90; sp[i] = 1 + Math.random() * 1.5; }
  g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.userData.sp = sp;
  const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); const gr = x.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
  snowPts = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.22, map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, opacity: 0.9 })); snowPts.frustumCulled = false; scene.add(snowPts);
}

const audio = new Audio();
const world = new World(scene);
const npcs = new NPCManager(scene, world, audio);
const net = new Net();
let S = SYS.newState();
let mode = 'menu'; // menu | play | dialog | paused
let mp = false;
let home = null, relatives = null;

// ---------- Jucător ----------
const P = { pos: new THREE.Vector3(), vy: 0, yaw: 0, pitch: -0.25, yawBody: 0, mesh: null, onGround: true, speedNow: 0, singing: false, dancing: false, singFace: new THREE.Vector3(), stepAcc: 0, throwT: 0, vel: new THREE.Vector3(), building: 0 };
function rebuildPlayer() {
  const pos = P.mesh ? P.mesh.position.clone() : null, rot = P.mesh ? P.mesh.rotation.y : 0;
  if (P.mesh) scene.remove(P.mesh);
  P.mesh = makeCharacter(look); scene.add(P.mesh); P.pos = P.mesh.position;
  if (pos) P.pos.copy(pos); P.mesh.rotation.y = rot;
}
const freeCam = { pos: new THREE.Vector3(), yaw: 0, pitch: 0 };

// ---------- Input ----------
const keys = {}; let pointerLocked = false;
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  keys[e.code] = true;
  if (mode === 'dialog') { const n = parseInt(e.key); if (n >= 1 && n <= 9) dlgPick(n - 1); if (e.code === 'Escape') closeDialog(); return; }
  if (mode === 'play') {
    if (e.code === 'KeyE') interact();
    if (e.code === 'KeyV') cycleCam();
    if (e.code === 'KeyG') { P.dancing = !P.dancing; }
    if (e.code === 'KeyB') startSnowman();
    if (e.code === 'KeyR') launchFirework(true);
    if (e.code === 'KeyM') togglePanel('bigmap');
    if (e.code === 'KeyI') togglePanel('inventory');
    if (e.code === 'KeyC') togglePanel('calendar');
    if (e.code === 'Space') jump();
    if (e.code === 'Escape' || e.code === 'KeyP') { if (openPanel) togglePanel(openPanel); else pauseGame(); }
  } else if (mode === 'paused' && e.code === 'Escape') resumeGame();
});
addEventListener('keyup', e => { keys[e.code] = false; });
canvas.addEventListener('click', () => { if (mode === 'play' && !openPanel) canvas.requestPointerLock?.(); });
document.addEventListener('pointerlockchange', () => { pointerLocked = document.pointerLockElement === canvas; if (!pointerLocked && mode === 'play' && !openPanel && !suppressPause) pauseGame(); suppressPause = false; });
let suppressPause = false;
addEventListener('mousemove', e => {
  if (!pointerLocked) return; const s = 0.0022 * settings.sens;
  if (settings.cam === 'free') { freeCam.yaw -= e.movementX * s; freeCam.pitch = clamp(freeCam.pitch - e.movementY * s, -1.5, 1.5); }
  else { P.yaw -= e.movementX * s; P.pitch = clamp(P.pitch - e.movementY * s, settings.cam === 'first' ? -1.4 : -1.1, settings.cam === 'first' ? 1.4 : 0.5); }
});
addEventListener('mousedown', e => { if (mode === 'play' && pointerLocked && e.button === 0) throwSnowball(); });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function releasePointer() { if (document.pointerLockElement) { suppressPause = true; document.exitPointerLock(); } }

// gamepad
let padPrev = [];
function pollPad(dt) {
  const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(g => g) : null; if (!gp) return null;
  const dz = v => Math.abs(v) < 0.15 ? 0 : v; const b = gp.buttons.map(x => x.pressed); const edge = i => b[i] && !padPrev[i]; padPrev = b;
  if (mode === 'dialog') { if (edge(0)) dlgPick(0); if (edge(2)) dlgPick(1); if (edge(3)) dlgPick(2); if (edge(1)) closeDialog(); return null; }
  if (mode !== 'play') { if (edge(9) && mode === 'paused') resumeGame(); return null; }
  if (edge(0)) jump(); if (edge(2)) interact(); if (edge(7)) throwSnowball(); if (edge(3)) cycleCam(); if (edge(9)) pauseGame(); if (edge(1)) P.dancing = !P.dancing; if (edge(12)) togglePanel('bigmap'); if (edge(13)) togglePanel('inventory');
  const s = 2.5 * settings.sens * dt;
  if (settings.cam === 'free') { freeCam.yaw -= dz(gp.axes[2]) * s; freeCam.pitch = clamp(freeCam.pitch - dz(gp.axes[3]) * s, -1.5, 1.5); }
  else { P.yaw -= dz(gp.axes[2]) * s; P.pitch = clamp(P.pitch - dz(gp.axes[3]) * s, -1.1, 0.5); }
  return { x: dz(gp.axes[0]), y: dz(gp.axes[1]), run: b[10] || b[6] };
}

function cycleCam() {
  const order = ['third', 'first', 'free']; settings.cam = order[(order.indexOf(settings.cam) + 1) % 3]; saveSettings();
  if (settings.cam === 'free') { freeCam.pos.copy(camera.position); freeCam.yaw = P.yaw; freeCam.pitch = P.pitch; }
  toast({ third: 'Cameră: Third Person', first: 'Cameră: First Person', free: 'Cameră liberă (WASD + Space/Ctrl)' }[settings.cam]);
}
function jump() { if (P.onGround && !P.singing) { P.vy = 6.2; P.onGround = false; } }

// ---------- UI helpers ----------
function show(id) { document.querySelectorAll('.screen').forEach(s => s.classList.remove('active')); if (id) $(id).classList.add('active'); }
function toast(t, color) { const d = document.createElement('div'); d.textContent = t; if (color) d.style.background = color; $('toast').appendChild(d); setTimeout(() => d.remove(), 4000); }
let openPanel = null;
function togglePanel(id) {
  if (openPanel === id) { $(id).classList.add('hidden'); openPanel = null; canvas.requestPointerLock?.(); return; }
  if (openPanel) $(openPanel).classList.add('hidden');
  openPanel = id; $(id).classList.remove('hidden'); releasePointer();
  if (id === 'bigmap') drawBigMap(); if (id === 'inventory') renderInventory(); if (id === 'calendar') renderCalendar();
}
let dlgOpts = [];
function dialog(name, text, opts = [{ label: 'OK', fn: () => { } }], voice = null) {
  mode = 'dialog'; releasePointer(); $('dialog').classList.remove('hidden'); $('dlgName').textContent = name; $('dlgText').textContent = text;
  const box = $('dlgOpts'); box.innerHTML = ''; dlgOpts = opts;
  opts.forEach((o, i) => { const b = document.createElement('button'); b.textContent = `${i + 1}. ${o.label}`; b.onclick = () => dlgPick(i); box.appendChild(b); });
  if (voice) audio.say(text, voice.pitch || 1, voice.rate || 1);
}
function dlgPick(i) { const o = dlgOpts[i]; if (!o) return; closeDialog(o.keep); o.fn?.(); }
function closeDialog(keep) { $('dialog').classList.add('hidden'); if (mode === 'dialog') mode = 'play'; dlgOpts = []; if (!keep && mode === 'play') canvas.requestPointerLock?.(); }

// ---------- Timp, calendar, misiuni ----------
const day = () => Math.floor(S.minutes / 1440);
const hour = () => (S.minutes % 1440) / 60;
function track(type, n = 1, extra) {
  const M = S.missions; if (!M) return;
  if (type === 'shops' && extra) { if (M.shops.includes(extra)) return; M.shops.push(extra); }
  for (const m of M.list) if (!m.done && (m.type === type)) {
    m.prog = Math.min(m.goal, m.prog + n);
    if (m.prog >= m.goal) { m.done = true; S.money += m.reward; audio.coin(); toast(`✔ Obiectiv complet: ${m.text} (+${m.reward} lei)`, '#2e7d32'); }
  }
  renderObjectives();
}
function renderObjectives() {
  const ul = $('objList'); ul.innerHTML = '';
  for (const m of S.missions.list) { const li = document.createElement('li'); li.textContent = `${m.done ? '✔' : '•'} ${m.text} (${m.prog}/${m.goal})`; if (m.done) li.classList.add('done'); ul.appendChild(li); }
  if (event) { const li = document.createElement('li'); li.textContent = '★ ' + event.text; li.style.color = '#ffd54f'; ul.appendChild(li); }
}
let lastDay = -1, weatherTimer = 0, eventTimer = 150, event = null, midnightShown = -1;
function onNewDay() {
  const d = day(); if (d === lastDay) return; lastDay = d;
  if (!S.missions || S.missions.day !== d) S.missions = SYS.makeMissions(d);
  const p = SYS.planFor(d); toast(`📅 ${SYS.fmtDate(SYS.dateOf(d))} — ${p.title}`, '#002b7f');
  $('hudEvent').textContent = p.desc; renderObjectives();
  // curățăm vizitele vechi
  for (const k of Object.keys(S.visited)) if (+k < d - 1) delete S.visited[k];
}
function updateTime(dt) {
  S.minutes += dt * 1.0; // 1 secundă reală = 1 minut în joc
  const h = hour(), d = day();
  onNewDay();
  // vreme
  weatherTimer -= dt; if (weatherTimer <= 0 && (!mp || net.isHost)) { weatherTimer = 120 + Math.random() * 180; const w = SYS.nextWeather(); if (w !== S.weather) { S.weather = w; toast('Vremea: ' + SYS.WEATHER[w].n); } }
  // evenimente random
  eventTimer -= dt; if (eventTimer <= 0) { eventTimer = 180 + Math.random() * 200; if (!event) startEvent(); }
  if (event && S.minutes > event.until) endEvent();
  // Revelion
  const date = SYS.dateOf(d);
  if (date.getMonth() === 0 && date.getDate() === 1 && h < 0.05 && midnightShown !== d) {
    midnightShown = d; toast(`🎆 LA MULȚI ANI ${date.getFullYear()}! 🎆`, '#ce1126'); audio.say('La mulți ani!', 1.2);
    if (P.pos.distanceTo(world.bigTree.pos) < 60) track('midnight');
  }
  const ny = (date.getMonth() === 11 && date.getDate() === 31 && h > 23.4) || (date.getMonth() === 0 && date.getDate() === 1 && h < 1);
  if (ny && Math.random() < dt * 1.5) launchFirework(false);
}
function startEvent() {
  const r = Math.random(); const until = S.minutes + 180 + Math.random() * 120;
  if (r < 0.35) { const s = npcs.spawnSanta(); event = { kind: 'santa', text: 'Moș Crăciun a fost văzut prin oraș! Găsește-l (punct roșu pe hartă).', until, npc: s }; }
  else if (r < 0.6) { const sh = npcs.list.filter(n => n.behavior === 'shovel'); if (!sh.length) return; const n = sh[Math.floor(Math.random() * sh.length)]; event = { kind: 'help', text: `${n.name} are nevoie de ajutor la deszăpezit (punct mov pe hartă).`, until, npc: n }; }
  else if (r < 0.8) { event = { kind: 'sale', text: 'Reduceri de 50% la toate magazinele pentru câteva ore!', until }; }
  else { event = { kind: 'contest', text: 'Concurs de oameni de zăpadă în Parcul Central! Construiește unul acolo.', until }; }
  toast('★ Eveniment: ' + event.text, '#6a1b9a'); renderObjectives();
}
function endEvent() { if (event?.kind === 'santa') npcs.removeSanta(); event = null; renderObjectives(); }

// ---------- Interacțiuni ----------
let interactTarget = null;
function findInteract() {
  let best = null, bd = 1e9;
  const consider = (d, o) => { if (d < bd) { bd = d; best = o; } };
  const n = npcs.nearest(P.pos, 2.6); if (n && n.behavior !== 'owner') consider(P.pos.distanceTo(n.pos) - 0.4, { t: 'npc', n, label: `E – Vorbește cu ${n.name}` });
  for (const d of world.doors) { const dd = d.pos.distanceTo(P.pos); if (dd < 3.2) consider(dd, { t: 'door', d, label: d.type === 'home' ? 'E – Intră acasă' : d === relatives ? 'E – Bate la ușa bunicilor' : d.type === 'block' ? 'E – Sună la interfon și colindă' : 'E – Sună la ușă și colindă' }); }
  for (const s of world.shops) { const dd = s.pos.distanceTo(P.pos); if (dd < 4) consider(dd, { t: 'shop', s, label: `E – ${s.kind === 'church' ? 'Intră în' : 'Cumpără de la'} ${s.name}` }); }
  const bt = world.bigTree.pos.distanceTo(P.pos); if (bt < 9.5) consider(bt - 5, { t: 'tree', which: 'big', label: `E – Agață un glob în brad (${S.inv.globuri} globuri)` });
  if (world.homeTree) { const ht = world.homeTree.pos.distanceTo(P.pos); if (ht < 3) consider(ht, { t: 'tree', which: 'home', label: `E – Împodobește bradul de acasă (${S.inv.globuri} globuri)` }); }
  return best;
}
function interact() {
  if (P.singing || P.building > 0) return;
  const it = interactTarget; if (!it) return;
  if (it.t === 'npc') talkNpc(it.n);
  else if (it.t === 'door') { if (it.d.type === 'home') homeMenu(); else if (it.d === relatives) visitRelatives(); else carolDoor(it.d); }
  else if (it.t === 'shop') shopMenu(it.s);
  else if (it.t === 'tree') decorateTree(it.which);
}
function talkNpc(n) {
  S.stats.talks++; track('talk');
  n.faceTo(P.pos.x - n.pos.x, P.pos.z - n.pos.z, 1);
  const lines = n.lineSet(); const line = lines[Math.floor(Math.random() * lines.length)];
  const opts = [];
  if (n.behavior === 'santa') {
    return dialog('Moș Crăciun', 'Ho-ho-ho! Ai fost cuminte anul acesta? Uite, un cadou pentru tine!', [{ label: 'Mulțumesc, Moșule!', fn: () => { S.inv.cadouri++; S.money += 20; S.stats.events++; audio.pickup(); toast('🎁 Ai primit un cadou și 20 de lei de la Moș Crăciun!'); endEvent(); } }], { pitch: 0.6, rate: 0.85 });
  }
  if (event?.kind === 'help' && event.npc === n) {
    return dialog(n.name, 'Vai, ce bine că ai venit! Mă ajuți să dau zăpada din curte?', [{ label: 'Sigur, te ajut!', fn: () => { fadeOut(() => { S.minutes += 30; S.money += 15; S.stats.events++; toast('Ai ajutat la deszăpezit! +15 lei și o bucată de cozonac'); S.inv.cozonac++; endEvent(); }); } }, { label: 'Poate mai târziu', fn: () => { } }], { pitch: 0.9 });
  }
  const isKid = n.kind === 'child' && n.behavior !== 'merchant';
  if (isKid && n.behavior !== 'gang') opts.push({ label: 'Vii la colindat cu mine?', fn: () => inviteKid(n) });
  if (n.behavior === 'gang') opts.push({ label: 'Poți pleca acasă, mersi!', fn: () => { npcs.gang.splice(npcs.gang.indexOf(n), 1); n.behavior = 'walker'; n.placeOnLane(); updateGang(); } });
  if (n.behavior === 'shovel') opts.push({ label: 'Te ajut cu lopata (+5 lei)', fn: () => fadeOut(() => { S.minutes += 20; S.money += 5; toast('Ai dat zăpada din curte. +5 lei'); }) });
  if (n.shop) opts.push({ label: 'Vreau să cumpăr ceva', fn: () => shopMenu(n.shop) });
  opts.push({ label: 'Crăciun fericit!', fn: () => { n.say('Și ție, Crăciun fericit!', true); } });
  opts.push({ label: 'La revedere', fn: () => { } });
  dialog(n.name, line, opts, { pitch: n.kind === 'child' ? 1.6 : n.kind === 'elder' ? 0.8 : 1 });
}
function inviteKid(n) {
  if (npcs.gang.length >= 7) return toast('Gașca ta e plină (maximum 7 copii).');
  if (Math.random() < 0.15) { n.say('Nu pot, mă cheamă mama acasă!', true); return; }
  const group = [n];
  if (n.behavior === 'kids') { for (const f of npcs.list) if (f.leader === n) group.push(f); n.mode = null; }
  for (const g of group) { if (npcs.gang.length >= 7) break; npcs.addGangMember(g); }
  n.say('Hai! Colindăm împreună!', true); track('gang', group.length); updateGang(); audio.pickup();
}
function updateGang() {
  const g = $('gang'); if (!npcs.gang.length) { g.classList.add('hidden'); return; }
  g.classList.remove('hidden'); g.textContent = `👫 Gașca de colindători: ${npcs.gang.map(n => n.name).join(', ')}`;
}
const CAROL_NAMES = Object.keys(CAROLS);
const LYRICS = {
  'Florile dalbe': ['Florile dalbe, flori de măr...', 'Sculați, sculați, boieri mari!', 'Florile dalbe!'],
  'Steaua sus răsare': ['Steaua sus răsare, ca o taină mare...', 'Steaua strălucește și lumii vestește...'],
  'O, ce veste minunată': ['O, ce veste minunată, în Betleem ni s-arată!', 'Astăzi s-a născut, Cel fără de-nceput...'],
  'Moș Crăciun cu plete dalbe': ['Moș Crăciun cu plete dalbe, a sosit de prin nămeți...', 'Și aduce daruri multe la fetițe și băieți!'],
  'Bună dimineața la Moș Ajun': ['Bună dimineața la Moș Ajun!', 'Ne dați ori nu ne dați?'],
  'Plugușorul': ['Aho, aho, copii și frați!', 'Stați puțin și nu mânați...', 'Hăi, hăi!'],
};
function carolDoor(d) {
  const today = day(); const v = (S.visited[today] ||= []);
  if (v.includes(d.id)) return dialog(d.name, 'Ați mai fost la noi azi! Mulțumim frumos și sărbători fericite!', [{ label: 'OK', fn: () => { } }]);
  audio.doorbell(); mode = 'dialog'; releasePointer();
  const h = hour(); const late = h >= 23.5 || h < 6.5;
  setTimeout(() => {
    const answers = Math.random() < (late ? 0.3 : 0.88);
    if (!answers) { mode = 'play'; toast('Nu răspunde nimeni... poate nu sunt acasă.'); v.push(d.id); return; }
    const owner = npcs.addOwner(d); owner.ownerState = 'wave';
    if (late) { owner.say('E prea târziu, copii! Veniți mâine!', true); v.push(d.id); mode = 'play'; setTimeout(() => npcs.removeNpc(owner), 4000); return; }
    const greet = d.type === 'block' ? `Alo? Da, cine e? A, colindătorii! Urcați, urcați! (${d.name})` : h < 12 ? 'Bună dimineața! Primiți colindătorii?' : 'Bună seara, dragilor! Primim colindătorii!';
    const dt = SYS.dateOf(today);
    const sugg = (dt.getMonth() === 11 && dt.getDate() === 31) ? 'Plugușorul' : null;
    const opts = CAROL_NAMES.map(c => ({ label: c + (c === sugg ? ' ★' : ''), fn: () => singCarol(d, owner, c) }));
    opts.push({ label: 'Ne cerem scuze, plecăm', fn: () => { npcs.removeNpc(owner); } });
    dialog(d.name, greet + ' Ce colind ne cântați?', opts, { pitch: 1 });
  }, 1300);
}
function singCarol(d, owner, name) {
  mode = 'play'; P.singing = true; P.dancing = false; P.singFace.copy(owner.pos); owner.ownerState = 'idle';
  const voices = 1 + npcs.gang.length; const dur = audio.playCarol(name, voices) || 8;
  const lines = LYRICS[name] || ['La-la-la...']; lines.forEach((l, i) => setTimeout(() => toast('🎵 ' + l, '#1b5e20'), i * (dur * 1000 / lines.length)));
  if (mp) net.send({ t: 'ev', k: 'carol', c: name, p: [owner.pos.x, owner.pos.z] });
  setTimeout(() => {
    P.singing = false; audio.stopCarols();
    const today = day(); (S.visited[today] ||= []).push(d.id);
    const roll = Math.random(); const gangBonus = npcs.gang.length;
    let text, gifts = {};
    if (roll < 0.08) { text = 'Vai, n-avem nimic pregătit... dar vă dorim Crăciun fericit!'; }
    else {
      const pool = ['covrigi', 'mere', 'nuci', 'bomboane', 'portocale', 'covrigi', 'mere'];
      const n = 2 + Math.floor(Math.random() * 3) + Math.floor(gangBonus / 2);
      for (let i = 0; i < n; i++) { const k = pool[Math.floor(Math.random() * pool.length)]; gifts[k] = (gifts[k] || 0) + 1; }
      if (Math.random() < 0.2) gifts.cozonac = 1;
      const money = d.type === 'villa' ? 20 + Math.floor(Math.random() * 30) : Math.random() < 0.55 ? 5 + Math.floor(Math.random() * 11) : 0;
      if (money) { S.money += money; gifts.lei = money; }
      text = pick(['Ce frumos ați cântat! Poftiți!', 'Să fiți sănătoși! La anul și la mulți ani!', 'Bravo, copii! Uite niște covrigi și mere!', 'Mi-ați adus aminte de copilărie! Poftim, dragii mei!', 'Așa colind frumos n-am mai auzit de mult!']);
      for (const [k, v] of Object.entries(gifts)) if (k !== 'lei') S.inv[k] = (S.inv[k] || 0) + v;
    }
    owner.say(text, true); owner.ownerState = 'wave';
    const got = Object.entries(gifts).map(([k, v]) => k === 'lei' ? `${v} lei` : `${v} ${SYS.ITEMS[k].n.toLowerCase()}`).join(', ');
    toast(got ? `Ai primit: ${got}` : 'N-ai primit nimic de data asta.', '#b8860b'); if (got) audio.coin();
    S.stats.carols++; track('carol');
    setTimeout(() => npcs.removeNpc(owner), 3500);
  }, dur * 1000 + 300);
}
function visitRelatives() {
  const today = day();
  if (S.relativesDay === today) return dialog('Bunica', 'Iar ai venit, puiule? Ia și mănâncă, că ești slab!', [{ label: 'Mulțumesc, bunico!', fn: () => { } }]);
  S.relativesDay = today; audio.doorbell();
  dialog('Bunica', 'Vai, a venit nepotul bunicii! Crăciun fericit, puiule! Uite, ți-am făcut cozonac și ți-am pus ceva bani de-o parte.', [{ label: 'Te pup, bunico! Crăciun fericit!', fn: () => { S.inv.cozonac += 2; S.inv.nuci += 3; S.money += 30; audio.coin(); toast('Ai primit 2 cozonaci, 3 nuci și 30 de lei de la bunici!'); track('relatives'); } }], { pitch: 0.85, rate: 0.9 });
}
function homeMenu() {
  const today = day(), dt = SYS.dateOf(today), h = hour();
  const opts = [];
  const christmas = dt.getMonth() === 11 && dt.getDate() >= 25;
  if (christmas && !S.giftsOpened[dt.getFullYear()]) opts.push({ label: '🎁 Deschide cadourile de sub brad', fn: openGifts });
  opts.push({ label: h >= 18 || h < 6 ? '🛏️ Dormi până dimineață (8:00)' : '🛏️ Dormi până mâine dimineață', fn: sleep });
  opts.push({ label: '💾 Salvează jocul', fn: () => { doSave(); toast('Joc salvat!'); } });
  opts.push({ label: 'Ieși afară', fn: () => { } });
  dialog('Acasă', `E cald și miroase a cozonac. Ora ${fmtTime()}.`, opts);
}
function openGifts() {
  const dt = SYS.dateOf(day()); S.giftsOpened[dt.getFullYear()] = true;
  const gifts = ['o sanie nouă', 'un fular tricotat de bunica', 'o mașinuță teleghidată', 'o carte de povești', 'mănuși noi', 'un set de LEGO'];
  S.money += 50; S.inv.ciocolata += 2; S.inv.bomboane += 5; S.stats.gifts++;
  dialog('Cadouri', `Moș Crăciun ți-a adus ${pick(gifts)}, 2 ciocolăți, bomboane și 50 de lei!`, [{ label: 'Ura!', fn: () => { audio.pickup(); track('gifts'); } }]);
}
function sleep() {
  fadeOut(() => {
    const d = day(), h = hour();
    const target = h < 6 ? d : d + 1; S.minutes = target * 1440 + 8 * 60; if (mp && !net.isHost) toast('În multiplayer, timpul e controlat de gazdă.');
    else { if (mp) net.send({ t: 'time', m: S.minutes, w: S.weather }); }
    onNewDay(); doSave(); toast('Te-ai trezit odihnit. Jocul a fost salvat automat.');
  }, 1800);
}
function fadeOut(fn, ms = 900) { const f = $('fade'); f.style.opacity = 1; setTimeout(() => { fn(); setTimeout(() => f.style.opacity = 0, 200); }, ms); }
function shopMenu(s) {
  track('shops', 1, s.name);
  if (s.kind === 'church') {
    const dt = SYS.dateOf(day());
    const special = dt.getMonth() === 11 && dt.getDate() === 25 ? 'Astăzi e Nașterea Domnului! Slujba de Crăciun s-a ținut dimineață. ' : '';
    return dialog('Părintele Vasile', special + 'Doamne ajută, copile! Vrei să aprinzi o lumânare?', [{ label: 'Aprind o lumânare (1 leu)', fn: () => { if (S.money < 1) return toast('Nu ai bani.'); S.money -= 1; S.inv.lumanare++; track('church'); toast('🕯️ Ai aprins o lumânare.'); audio.bell(392, audio.ctx.currentTime, 0.4); } }, { label: 'Doar am trecut să vă salut', fn: () => track('church') }], { pitch: 0.75, rate: 0.85 });
  }
  const items = SYS.SHOP_ITEMS[s.kind] || []; const sale = event?.kind === 'sale' ? 0.5 : 1;
  const opts = items.map(([k, price, qty]) => { const p = Math.max(1, Math.round(price * sale)); return { label: `${SYS.ITEMS[k].i} ${SYS.ITEMS[k].n}${qty > 1 ? ' x' + qty : ''} — ${p} lei`, keep: true, fn: () => { if (S.money < p) { toast('Nu ai destui bani! Mergi la colindat ca să strângi.'); shopMenu(s); return; } S.money -= p; S.inv[k] = (S.inv[k] || 0) + qty; audio.coin(); track('buy:' + s.kind); track('buy:' + k); toast(`Ai cumpărat ${SYS.ITEMS[k].n}.`); shopMenu(s); } }; });
  opts.push({ label: 'Gata, mulțumesc!', fn: () => { } });
  dialog(s.name, `${sale < 1 ? '🔥 REDUCERI 50%! ' : ''}Ce doriți? Aveți ${S.money} lei.`, opts);
}
function decorateTree(which) {
  if (S.inv.globuri <= 0) return toast('Nu mai ai globuri. Cumpără de la supermarket sau de la târg.');
  S.inv.globuri--; const c = pick(['#d32f2f', '#fbc02d', '#1976d2', '#c0ca33', '#8e24aa', '#ffffff', '#ff7043']);
  world.addOrnament(which, c); S.ornaments[which].push(c); S.stats.ornaments++; audio.pickup(); track('ornament');
  P.decorT = 1.2; toast(which === 'big' ? 'Ai agățat un glob în bradul din parc!' : 'Bradul de acasă e tot mai frumos!');
}
const pick = a => a[Math.floor(Math.random() * a.length)];

// ---------- Bulgări, oameni de zăpadă, artificii ----------
const balls = []; const ballGeo = new THREE.SphereGeometry(0.13, 8, 6); const ballMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1 });
function throwSnowball(fromNet) {
  if (P.singing || P.throwCd > 0) return; P.throwCd = 0.45; P.throwT = 0.35;
  const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
  if (settings.cam === 'third') dir.y += 0.12;
  const origin = P.pos.clone().add(new THREE.Vector3(0, 1.6, 0)).addScaledVector(dir, 0.6);
  spawnBall(origin, dir.normalize().multiplyScalar(22), 'me'); audio.throwS(); S.stats.snowballs++;
  if (mp) net.send({ t: 'ev', k: 'ball', o: origin.toArray(), v: dir.toArray() });
}
function spawnBall(o, v, owner) { const m = new THREE.Mesh(ballGeo, ballMat); m.position.copy(o); scene.add(m); balls.push({ m, v: v.clone(), owner, life: 4 }); }
function updateBalls(dt) {
  for (let i = balls.length - 1; i >= 0; i--) {
    const b = balls[i]; b.v.y -= 12 * dt; b.m.position.addScaledVector(b.v, dt); b.life -= dt;
    let hit = b.m.position.y < 0.1 || b.life <= 0;
    const tmp = b.m.position.clone(); if (world.collide(tmp, 0.1)) hit = true;
    if (!hit && b.owner === 'me') for (const n of npcs.list) {
      if (!n.mesh.visible) continue; const dx = n.pos.x - b.m.position.x, dz = n.pos.z - b.m.position.z, dy = (n.pos.y + 1.2 * n.look.scale) - b.m.position.y;
      if (dx * dx + dz * dz < 0.35 && Math.abs(dy) < 0.9) {
        hit = true; n.hitT = 1.2; S.stats.hits++; track('hits');
        n.say(pick(['Hei! Ai să vezi tu!', 'Ha-ha-ha!', 'Au, e rece!', 'Bătaie cu zăpadă!', 'Te prind eu!']), Math.random() < 0.5);
        if ((n.kind === 'child' || n.kind === 'teen') && Math.random() < 0.6) setTimeout(() => { const o = n.pos.clone().add(new THREE.Vector3(0, 1.3, 0)); const t = P.pos.clone().add(new THREE.Vector3(0, 1.2, 0)); const dist = o.distanceTo(t); const tt = dist / 16; const v = t.sub(o).divideScalar(tt); v.y += 6 * tt; spawnBall(o, v, 'npc'); }, 700);
        break;
      }
    }
    if (!hit && b.owner === 'npc') { const dx = P.pos.x - b.m.position.x, dz = P.pos.z - b.m.position.z; if (dx * dx + dz * dz < 0.4 && b.m.position.y < P.pos.y + 2) { hit = true; toast('❄️ Ai fost lovit de un bulgăre!', '#1565c0'); } }
    if (hit) { if (b.m.position.distanceTo(P.pos) < 30) audio.splat(); scene.remove(b.m); balls.splice(i, 1); }
  }
}
function startSnowman() {
  if (P.building > 0 || P.singing) return;
  const onRoad = LX.some(x => Math.abs(P.pos.x - x) < 7) || LZ.some(z => Math.abs(P.pos.z - z) < 7);
  if (onRoad) return toast('Nu poți face om de zăpadă pe drum. Mergi într-o curte sau în parc.');
  P.building = 3; toast('⛄ Construiești un om de zăpadă...');
}
function finishSnowman() {
  const f = new THREE.Vector3(Math.sin(P.mesh.rotation.y), 0, Math.cos(P.mesh.rotation.y)).multiplyScalar(1.6);
  const x = P.pos.x + f.x, z = P.pos.z + f.z; const sm = world.addSnowman(x, z); sm.rotation.y = P.mesh.rotation.y + Math.PI;
  S.snowmen.push([x, z, sm.rotation.y]); S.stats.snowmen++; track('snowman'); audio.pickup();
  if (S.snowmen.length > 25) { const old = world.snowmen.shift(); scene.remove(old); S.snowmen.shift(); }
  if (event?.kind === 'contest' && P.pos.distanceTo(world.bigTree.pos) < 35) { S.money += 25; S.stats.events++; toast('🏆 Ai câștigat concursul de oameni de zăpadă! +25 lei'); endEvent(); }
  if (mp) net.send({ t: 'ev', k: 'snowman', p: [x, z, sm.rotation.y] });
}
const fireworks = [];
function launchFirework(byPlayer, at) {
  if (byPlayer) { if (S.inv.artificii <= 0) return toast('Nu ai artificii. Cumpără de la supermarket sau benzinărie.'); if (nightFactor() < 0.5) return toast('Artificiile se văd mai bine noaptea!'); S.inv.artificii--; track('fireworks'); }
  const base = at ? new THREE.Vector3(at[0], 0, at[1]) : byPlayer ? P.pos.clone().add(new THREE.Vector3(Math.sin(P.mesh.rotation.y) * 8, 0, Math.cos(P.mesh.rotation.y) * 8)) : world.bigTree.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 80, 0, (Math.random() - 0.5) * 80));
  const n = 120, g = new THREE.BufferGeometry(), a = new Float32Array(n * 3); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const col = new THREE.Color().setHSL(Math.random(), 1, 0.6);
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: col, size: 0.9, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  pts.frustumCulled = false; scene.add(pts);
  const vel = []; for (let i = 0; i < n; i++) { const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(10 + Math.random() * 6); vel.push(v); }
  fireworks.push({ pts, vel, t: 0, base, h: 35 + Math.random() * 25 });
  if (byPlayer && mp) net.send({ t: 'ev', k: 'fw', p: [base.x, base.z] });
}
function updateFireworks(dt) {
  for (let i = fireworks.length - 1; i >= 0; i--) {
    const f = fireworks[i]; f.t += dt; const a = f.pts.geometry.attributes.position.array;
    if (f.t < 1.2) { const y = f.h * f.t / 1.2; for (let k = 0; k < f.vel.length; k++) { a[k * 3] = f.base.x; a[k * 3 + 1] = y; a[k * 3 + 2] = f.base.z; } f.pts.material.size = 0.5; }
    else { if (!f.boom) { f.boom = true; if (f.base.distanceTo(P.pos) < 150) audio.firework(); } const t = f.t - 1.2; f.pts.material.size = 0.9; f.pts.material.opacity = Math.max(0, 1 - t / 2.2); for (let k = 0; k < f.vel.length; k++) { const v = f.vel[k]; a[k * 3] = f.base.x + v.x * t; a[k * 3 + 1] = f.h + v.y * t - 4 * t * t; a[k * 3 + 2] = f.base.z + v.z * t; } }
    f.pts.geometry.attributes.position.needsUpdate = true;
    if (f.t > 3.6) { scene.remove(f.pts); f.pts.geometry.dispose(); f.pts.material.dispose(); fireworks.splice(i, 1); }
  }
}

// ---------- Multiplayer: jucători la distanță ----------
const remotes = new Map();
function nameSprite(text) { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); x.font = 'bold 30px Arial'; x.textAlign = 'center'; x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(0, 8, 256, 48); x.fillStyle = '#fcd116'; x.fillText(text, 128, 44); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false })); s.scale.set(2.4, 0.6, 1); s.position.y = 2.5; return s; }
function remoteFor(id) {
  if (remotes.has(id)) return remotes.get(id);
  const info = net.players.get(id) || { name: 'Jucător', look: {} };
  const m = makeCharacter(info.look || {}); m.add(nameSprite(info.name || 'Jucător')); scene.add(m);
  const r = { mesh: m, target: new THREE.Vector3(), rot: 0, anim: 'idle' }; remotes.set(id, r); return r;
}
net.on('st', d => { if (mode === 'menu') return; const r = remoteFor(d.id); r.target.fromArray(d.p); r.rot = d.r; r.anim = d.a; });
net.on('time', d => { if (!net.isHost) { S.minutes = d.m; if (d.w) S.weather = d.w; } });
net.on('ev', d => {
  if (d.k === 'ball') { spawnBall(new THREE.Vector3().fromArray(d.o), new THREE.Vector3().fromArray(d.v).normalize().multiplyScalar(22), 'remote'); }
  else if (d.k === 'carol') { if (Math.hypot(d.p[0] - P.pos.x, d.p[1] - P.pos.z) < 40) { audio.playCarol(d.c, 2); toast(`🎵 ${net.players.get(d.id)?.name || 'Un prieten'} colindă: ${d.c}`); } }
  else if (d.k === 'snowman') { const s = world.addSnowman(d.p[0], d.p[1]); s.rotation.y = d.p[2]; }
  else if (d.k === 'fw') launchFirework(false, d.p);
});
net.on('left', id => { const r = remotes.get(id); if (r) { scene.remove(r.mesh); remotes.delete(id); } if (mode !== 'menu') toast('Un jucător a părăsit camera.'); });
net.on('hostgone', () => { if (mp) { toast('Gazda a închis camera. Continui singur.', '#b71c1c'); mp = false; $('mpBadge').classList.add('hidden'); for (const r of remotes.values()) scene.remove(r.mesh); remotes.clear(); } });
net.on('roster', list => {
  const ul = $('mpPlayers'); ul.innerHTML = ''; list.forEach(p => { const li = document.createElement('li'); li.textContent = (p.host ? '👑 ' : '🎅 ') + p.name; ul.appendChild(li); });
  $('mpBadge').textContent = `Multiplayer · Camera ${net.code} · ${list.length}/8 jucători`;
});
net.on('worldState', () => ({ minutes: S.minutes, weather: S.weather }));
net.on('start', w => { if (w) { S.minutes = w.minutes; S.weather = w.weather; } mp = true; startGame(false); });
let netAcc = 0, timeAcc = 0;
function updateNet(dt) {
  if (!mp) return;
  netAcc += dt; timeAcc += dt;
  if (netAcc > 0.1) { netAcc = 0; net.send({ t: 'st', p: [+P.pos.x.toFixed(2), +P.pos.y.toFixed(2), +P.pos.z.toFixed(2)], r: +P.mesh.rotation.y.toFixed(2), a: P.anim }); }
  if (net.isHost && timeAcc > 2) { timeAcc = 0; net.send({ t: 'time', m: S.minutes, w: S.weather }); }
  for (const r of remotes.values()) { r.mesh.position.lerp(r.target, Math.min(1, dt * 10)); let d = r.rot - r.mesh.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); r.mesh.rotation.y += d * Math.min(1, dt * 10); animateCharacter(r.mesh, dt, r.anim || 'idle'); }
}

// ---------- Hartă ----------
const MAPB = { minX: -340, maxX: 220, minZ: -220, maxZ: 220 };
const mapCanvas = document.createElement('canvas'); mapCanvas.width = MAPB.maxX - MAPB.minX; mapCanvas.height = MAPB.maxZ - MAPB.minZ;
function renderMapBase() {
  const c = mapCanvas.getContext('2d'); c.fillStyle = '#e8eef5'; c.fillRect(0, 0, mapCanvas.width, mapCanvas.height);
  c.fillStyle = '#c5d6c8'; for (const t of world.treeList || []) { c.beginPath(); c.arc(t.x - MAPB.minX, t.z - MAPB.minZ, 1.6 * t.s, 0, 7); c.fill(); }
  for (const r of world.mapRects) { c.fillStyle = r.c; c.fillRect(r.x - MAPB.minX, r.z - MAPB.minZ, r.w, r.h); }
}
function drawMapLayer(ctx, scale, ox, oz, big) {
  const tx = x => (x - ox) * scale, tz = z => (z - oz) * scale;
  ctx.drawImage(mapCanvas, (MAPB.minX - ox) * scale, (MAPB.minZ - oz) * scale, mapCanvas.width * scale, mapCanvas.height * scale);
  const today = S.visited[day()] || [];
  for (const d of world.doors) { if (d.type === 'home' || d === relatives) continue; ctx.fillStyle = today.includes(d.id) ? '#2e7d32' : '#ffb300'; ctx.fillRect(tx(d.pos.x) - 1.5 * (big ? 2 : 1), tz(d.pos.z) - 1.5 * (big ? 2 : 1), 3 * (big ? 2 : 1), 3 * (big ? 2 : 1)); }
  ctx.font = `bold ${big ? 14 : 10}px Arial`; ctx.textAlign = 'center';
  for (const s of world.shops) { ctx.fillStyle = '#c62828'; ctx.beginPath(); ctx.arc(tx(s.pos.x), tz(s.pos.z), big ? 6 : 4, 0, 7); ctx.fill(); if (big) { ctx.fillStyle = '#111'; ctx.fillText(s.name, tx(s.pos.x), tz(s.pos.z) - 9); } }
  const icon = (p, color, label) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(tx(p.x), tz(p.z), big ? 8 : 5, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); if (big && label) { ctx.fillStyle = '#111'; ctx.fillText(label, tx(p.x), tz(p.z) - 12); } };
  if (home) icon(home.pos, '#fcd116', 'Acasă'); if (relatives) icon(relatives.pos, '#ff7043', 'Bunicii'); icon(world.bigTree.pos, '#1b5e20', 'Bradul din parc');
  if (event?.npc) icon(event.npc.pos, event.kind === 'santa' ? '#e53935' : '#8e24aa', event.kind === 'santa' ? 'Moș Crăciun' : 'Ajutor');
  for (const n of npcs.list) if (n.behavior === 'kids' || n.behavior === 'gang') { ctx.fillStyle = n.behavior === 'gang' ? '#00e5ff' : '#7b1fa2'; ctx.fillRect(tx(n.pos.x) - 1.5, tz(n.pos.z) - 1.5, 3, 3); }
  for (const c of world.collectibles) if (!c.taken && big) { ctx.fillStyle = '#ffd700'; ctx.fillText('★', tx(c.mesh.position.x), tz(c.mesh.position.z) + 4); }
  for (const r of remotes.values()) icon(r.mesh.position, '#1e88e5', big ? 'Prieten' : null);
  // jucătorul
  ctx.save(); ctx.translate(tx(P.pos.x), tz(P.pos.z)); ctx.rotate(-P.mesh.rotation.y + Math.PI);
  ctx.fillStyle = '#d50000'; ctx.beginPath(); const k = big ? 1.6 : 1; ctx.moveTo(0, -8 * k); ctx.lineTo(5 * k, 6 * k); ctx.lineTo(0, 3 * k); ctx.lineTo(-5 * k, 6 * k); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore();
}
function drawMinimap() {
  const c = $('minimap'), ctx = c.getContext('2d'); const scale = 1.3, R = 100 / scale;
  ctx.save(); ctx.clearRect(0, 0, 200, 200); ctx.beginPath(); ctx.arc(100, 100, 100, 0, 7); ctx.clip();
  drawMapLayer(ctx, scale, P.pos.x - R, P.pos.z - R, false); ctx.restore();
  ctx.fillStyle = '#111'; ctx.font = 'bold 12px Arial'; ctx.fillText('N', 96, 13);
}
function drawBigMap() {
  const c = $('bigmapCanvas'), ctx = c.getContext('2d'); const scale = 800 / (MAPB.maxX - MAPB.minX);
  ctx.fillStyle = '#e8eef5'; ctx.fillRect(0, 0, 800, 800);
  ctx.save(); ctx.translate(0, (800 - (MAPB.maxZ - MAPB.minZ) * scale) / 2); drawMapLayer(ctx, scale, MAPB.minX, MAPB.minZ, true); ctx.restore();
  ctx.fillStyle = '#111'; ctx.font = 'bold 14px Arial'; ctx.textAlign = 'left';
  ctx.fillText('■ galben: case nevizitate azi  ■ verde: vizitate  ● roșu: magazine  ★ obiecte de colecție  ■ mov: copii colindători', 10, 790);
}

// ---------- Panouri ----------
function renderInventory() {
  const g = $('invGrid'); g.innerHTML = '';
  for (const [k, it] of Object.entries(SYS.ITEMS)) { const d = document.createElement('div'); d.innerHTML = `<b>${it.i}</b>${it.n}<br>${S.inv[k] || 0}`; g.appendChild(d); }
  const st = S.stats; $('invStats').innerHTML = `💰 ${S.money} lei · 🎵 Colinde: ${st.carols} · ⛄ Oameni de zăpadă: ${st.snowmen} · ❄️ Bulgări aruncați: ${st.snowballs} (lovituri: ${st.hits}) · 🔴 Globuri agățate: ${st.ornaments} · ★ Obiecte de Crăciun: ${S.collected.length}/${world.collectibles.length} · Evenimente: ${st.events}`;
}
function renderCalendar() {
  const g = $('calGrid'); g.innerHTML = ''; const today = day();
  for (let i = -2; i < 12; i++) { const d0 = today + i; if (d0 < 0) continue; const dt = SYS.dateOf(d0); const p = SYS.planFor(d0); const el = document.createElement('div'); el.innerHTML = `<b>${dt.getDate()} ${SYS.MONTHS[dt.getMonth()].slice(0, 3)}</b><br>${p.title}`; if (i === 0) el.classList.add('today'); if (i < 0) el.classList.add('past'); g.appendChild(el); }
  const p = SYS.planFor(today), dt = SYS.dateOf(today);
  $('calInfo').innerHTML = `<b>Azi: ${SYS.WEEKDAYS[dt.getDay()]}, ${SYS.fmtDate(dt)} — ${p.title}</b><br>${p.desc}<br><i>Dormi acasă ca să treci la ziua următoare. Calendarul continuă și după Anul Nou.</i>`;
}
const fmtTime = () => { const m = Math.floor(S.minutes % 1440); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
function updateHUD() {
  const dt = SYS.dateOf(day());
  $('hudDate').textContent = `${dt.getDate()} ${SYS.MONTHS[dt.getMonth()]} ${dt.getFullYear()}`; $('hudTime').textContent = fmtTime();
  $('hudTemp').textContent = `🌡️ ${SYS.temperature(day(), hour(), S.weather)}°C`; $('hudWeather').textContent = SYS.WEATHER[S.weather].n; $('hudMoney').textContent = `💰 ${S.money} lei`;
  const it = interactTarget; const pr = $('prompt');
  if (P.building > 0) { pr.textContent = `⛄ Construiești omul de zăpadă... ${Math.ceil(P.building)}s`; pr.classList.remove('hidden'); }
  else if (P.singing) { pr.textContent = '🎵 Colindați...'; pr.classList.remove('hidden'); }
  else if (it && mode === 'play') { pr.textContent = it.label; pr.classList.remove('hidden'); } else pr.classList.add('hidden');
  $('crosshair').style.display = settings.cam === 'first' ? 'block' : 'none';
}

// ---------- Mediu: zi/noapte, vreme ----------
const skyDay = new THREE.Color('#a9bfd6'), skyClear = new THREE.Color('#7fb0e6'), skyNight = new THREE.Color('#070c1f'), skyDusk = new THREE.Color('#e3a07a'), fogC = new THREE.Color();
function nightFactor() { return SYS.nightFactor(hour()); }
function updateEnvironment(dt, t) {
  const h = hour(), n = nightFactor(), W = SYS.WEATHER[S.weather];
  const dayCol = S.weather === 'clear' ? skyClear : skyDay;
  fogC.copy(dayCol).lerp(skyNight, n);
  const dusk = Math.max(0, 1 - Math.abs(h - 16.6) / 1.1) + Math.max(0, 1 - Math.abs(h - 7.4) / 1.1);
  if (S.weather === 'clear') fogC.lerp(skyDusk, dusk * 0.5);
  if (S.weather === 'fog') fogC.lerp(new THREE.Color('#b8c0c8'), (1 - n) * 0.6);
  scene.background = fogC; scene.fog.color.copy(fogC);
  scene.fog.density += ((W.fog * (1 + n * 0.3)) - scene.fog.density) * Math.min(1, dt * 0.5);
  const ang = (h - 6) / 12 * Math.PI; // răsărit 6, apus 18
  const sunDir = new THREE.Vector3(Math.cos(ang) * 0.8, Math.max(0.15, Math.sin(ang)), 0.45).normalize();
  const moonDir = new THREE.Vector3(-0.5, 0.7, -0.5).normalize();
  const L = n > 0.6 ? moonDir : sunDir;
  sun.position.copy(P.pos).addScaledVector(L, 120); sun.target.position.copy(P.pos);
  sun.intensity = (1 - n) * (S.weather === 'clear' ? 2.6 : 1.5) + n * 0.45;
  sun.color.set(n > 0.6 ? '#9fb4ff' : dusk > 0.3 ? '#ffc08a' : '#fff3e0');
  hemi.intensity = (1 - n) * (S.weather === 'clear' ? 0.9 : 1.1) + n * 0.6;
  hemi.color.set(n > 0.5 ? '#7d8fc4' : '#dfe9f5'); hemi.groundColor.set(n > 0.5 ? '#5a6688' : '#b9c4d0');
  renderer.toneMappingExposure = 1 - n * 0.15;
  stars.material.opacity = n * (S.weather === 'clear' ? 1 : 0.25); stars.position.copy(camera.position);
  moon.position.copy(camera.position).addScaledVector(moonDir, 600); moon.material.opacity = n; moon.visible = n > 0.05;
  world.setNight(n, t);
  // lumini de stradă reale (cele mai apropiate)
  const Q = QUALITY[settings.quality];
  if (!updateEnvironment.acc || t - updateEnvironment.acc > 0.5) {
    updateEnvironment.acc = t;
    const near = world.lamps.map(p => [p, p.distanceToSquared(P.pos)]).sort((a, b) => a[1] - b[1]);
    lampLights.forEach((l, i) => { if (i < Q.lights && near[i]) { l.position.set(near[i][0].x, 5.8, near[i][0].z); l.visible = true; } else l.visible = false; });
  }
  lampLights.forEach(l => l.intensity = n * 60);
  // ninsoare
  if (snowPts) {
    const amt = settings.snow ? W.snow : 0; snowPts.visible = amt > 0; snowPts.material.opacity = 0.35 + amt * 0.6;
    if (amt > 0) {
      const a = snowPts.geometry.attributes.position.array, sp = snowPts.geometry.userData.sp, cp = camera.position, wind = Math.sin(t * 0.3) * 1.5 * (S.weather === 'heavy' ? 2 : 1);
      const N = Math.floor(sp.length * amt);
      for (let i = 0; i < sp.length; i++) {
        let x = a[i * 3], y = a[i * 3 + 1], z = a[i * 3 + 2];
        if (i >= N) { a[i * 3 + 1] = -100; continue; }
        y -= sp[i] * dt * (S.weather === 'heavy' ? 2.2 : 1.4); x += (wind + Math.sin(t + i) * 0.3) * dt;
        if (y < cp.y - 15 || y < -1) y = cp.y + 25; if (y > cp.y + 26) y = cp.y + 25 - Math.random() * 40;
        if (x - cp.x > 45) x -= 90; if (x - cp.x < -45) x += 90; if (z - cp.z > 45) z -= 90; if (z - cp.z < -45) z += 90;
        a[i * 3] = x; a[i * 3 + 1] = y; a[i * 3 + 2] = z;
      }
      snowPts.geometry.attributes.position.needsUpdate = true;
    }
  }
  audio.setWind(W.wind + n * 0.02);
}

// ---------- Actualizare jucător ----------
const tmpV = new THREE.Vector3();
function updatePlayer(dt, pad) {
  P.throwCd = (P.throwCd || 0) - dt; P.throwT = Math.max(0, P.throwT - dt); P.decorT = Math.max(0, (P.decorT || 0) - dt);
  let mx = 0, mz = 0; const free = settings.cam === 'free';
  if (mode === 'play' && !free && !openPanel) {
    if (keys.KeyW || keys.ArrowUp) mz += 1; if (keys.KeyS || keys.ArrowDown) mz -= 1; if (keys.KeyA || keys.ArrowLeft) mx += 1; if (keys.KeyD || keys.ArrowRight) mx -= 1;
    if (pad) { mx -= pad.x; mz -= pad.y; }
  }
  if (P.singing || P.building > 0) { mx = 0; mz = 0; }
  const run = keys.ShiftLeft || keys.ShiftRight || pad?.run;
  const len = Math.hypot(mx, mz);
  const onRink = world.rink && Math.hypot(P.pos.x - world.rink.x, P.pos.z - world.rink.z) < 6;
  let target = new THREE.Vector3();
  if (len > 0.1) {
    const f = Math.min(1, len); mx /= len; mz /= len;
    const sy = Math.sin(P.yaw), cy = Math.cos(P.yaw);
    const dx = (mz * sy + mx * cy), dz = (mz * cy - mx * sy);
    const spd = (run ? 6.2 : 2.9) * f;
    target.set(dx * spd, 0, dz * spd);
    if (settings.cam !== 'first') { const a = Math.atan2(dx, dz); let d = a - P.mesh.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); P.mesh.rotation.y += d * Math.min(1, dt * 12); }
    P.dancing = false;
  }
  P.vel.lerp(target, Math.min(1, dt * (onRink ? 1.2 : 12)));
  if (onRink && P.rinkDay !== day()) { P.rinkDay = day(); track('rink'); toast('⛸️ Patinezi pe gheață!'); }
  if (settings.cam === 'first') P.mesh.rotation.y = P.yaw;
  P.pos.addScaledVector(P.vel, dt);
  P.vy -= 18 * dt; P.pos.y += P.vy * dt; if (P.pos.y <= 0) { P.pos.y = 0; P.vy = 0; P.onGround = true; }
  world.collide(P.pos, 0.38);
  for (const c of world.traffic) { const d = Math.hypot(c.mesh.position.x - P.pos.x, c.mesh.position.z - P.pos.z); if (d < 2) { tmpV.set(P.pos.x - c.mesh.position.x, 0, P.pos.z - c.mesh.position.z).normalize().multiplyScalar(2 - d); P.pos.add(tmpV); } }
  P.speedNow = Math.hypot(P.vel.x, P.vel.z);
  P.yawBody = P.mesh.rotation.y;
  let anim = 'idle';
  if (P.singing) { anim = 'sing'; const d = Math.atan2(P.singFace.x - P.pos.x, P.singFace.z - P.pos.z); P.mesh.rotation.y = d; }
  else if (P.building > 0) { anim = 'shovel'; P.building -= dt; if (P.building <= 0) { P.building = 0; finishSnowman(); } }
  else if (P.throwT > 0) { anim = 'throw'; P.mesh.userData.throwT = P.throwT; }
  else if (P.decorT > 0) anim = 'decorate';
  else if (P.dancing) anim = 'dance';
  else if (P.speedNow > 4.2) anim = 'run'; else if (P.speedNow > 0.4) anim = 'walk';
  if (!P.onGround) anim = 'run';
  P.anim = anim; animateCharacter(P.mesh, dt, anim, onRink ? 0.5 : 1);
  if (P.onGround && P.speedNow > 0.5 && !onRink) { P.stepAcc += P.speedNow * dt; if (P.stepAcc > 1.4) { P.stepAcc = 0; audio.step(P.speedNow > 4); } }
  // obiecte de colecție
  for (const c of world.collectibles) { if (c.taken) continue; c.mesh.rotation.y += dt * 2; c.mesh.position.y = 1.1 + Math.sin(performance.now() / 400 + c.id) * 0.15; if (c.mesh.position.distanceTo(tmpV.copy(P.pos).setY(1.1)) < 1.4) { c.taken = true; c.mesh.visible = false; S.collected.push(c.id); audio.pickup(); toast(`★ Ai găsit: ${c.name} (${S.collected.length}/${world.collectibles.length})`, '#b8860b'); track('collect'); S.money += 3; } }
}
function updateCamera(dt) {
  const free = settings.cam === 'free';
  if (free) {
    const s = (keys.ShiftLeft ? 30 : 10) * dt; const fw = new THREE.Vector3(-Math.sin(freeCam.yaw) * Math.cos(freeCam.pitch), Math.sin(freeCam.pitch), -Math.cos(freeCam.yaw) * Math.cos(freeCam.pitch));
    const rt = new THREE.Vector3(Math.cos(freeCam.yaw), 0, -Math.sin(freeCam.yaw));
    if (mode === 'play') { if (keys.KeyW) freeCam.pos.addScaledVector(fw, s); if (keys.KeyS) freeCam.pos.addScaledVector(fw, -s); if (keys.KeyD) freeCam.pos.addScaledVector(rt, s); if (keys.KeyA) freeCam.pos.addScaledVector(rt, -s); if (keys.Space) freeCam.pos.y += s; if (keys.ControlLeft) freeCam.pos.y -= s; }
    freeCam.pos.y = Math.max(0.5, freeCam.pos.y);
    camera.position.copy(freeCam.pos); camera.lookAt(freeCam.pos.clone().add(fw)); P.mesh.visible = true; return;
  }
  if (settings.cam === 'first') {
    P.mesh.visible = false; const eye = P.pos.clone(); eye.y += 1.62 * (look.scale || 1);
    camera.position.copy(eye);
    const fw = new THREE.Vector3(Math.sin(P.yaw) * Math.cos(P.pitch), Math.sin(P.pitch), Math.cos(P.yaw) * Math.cos(P.pitch)); camera.lookAt(eye.clone().add(fw));
    return;
  }
  P.mesh.visible = true;
  const dist = 5.2, head = P.pos.clone(); head.y += 1.7;
  const off = new THREE.Vector3(-Math.sin(P.yaw) * Math.cos(P.pitch) * dist, -Math.sin(P.pitch) * dist + 0.6, -Math.cos(P.yaw) * Math.cos(P.pitch) * dist);
  const want = head.clone().add(off); want.y = Math.max(0.4, want.y);
  // evită intrarea camerei în clădiri
  for (let k = 1; k <= 6; k++) { const tp = head.clone().lerp(want, k / 6); const c = tp.clone(); if (tp.y < 30 && world.collide(c, 0.2)) { want.copy(head.clone().lerp(want, Math.max(0.15, (k - 1) / 6))); break; } }
  camera.position.lerp(want, Math.min(1, dt * 10)); camera.lookAt(head);
}

// ---------- Salvare ----------
function doSave() { S.pos = [P.pos.x, P.pos.z]; S.yaw = P.yaw; S.look = look; SYS.saveGame(S); }
function applyLoaded() {
  // reconstruiește oamenii de zăpadă și globurile
  for (const s of world.snowmen) scene.remove(s); world.snowmen.length = 0;
  for (const [x, z, r] of S.snowmen) { const s = world.addSnowman(x, z); s.rotation.y = r || 0; }
  for (const w of ['big', 'home']) { const tgt = w === 'big' ? world.bigTree : world.homeTree; if (tgt) tgt.group.children.filter(c => c.userData.orn).forEach(c => tgt.group.remove(c)); }
  world.ornaments = { big: [], home: [] };
  for (const w of ['big', 'home']) for (const c of S.ornaments[w] || []) world.addOrnament(w, c);
  for (const c of world.collectibles) { c.taken = S.collected.includes(c.id); c.mesh.visible = !c.taken; }
  if (S.pos) P.pos.set(S.pos[0], 0, S.pos[1]); else P.pos.copy(home.pos).add(new THREE.Vector3(0, 0, home.face === 0 ? 1.5 : -1.5));
  P.yaw = S.yaw || home.face; lastDay = -1;
}

// ---------- Fluxul jocului ----------
function startGame(fresh, loaded) {
  audio.init(); audio.setVolumes(settings.music, settings.sfx); audio.voiceOn = settings.voice; audio.startMusic();
  if (fresh) { const keepTime = mp ? { m: S.minutes, w: S.weather } : null; S = SYS.newState(); if (keepTime) { S.minutes = keepTime.m; S.weather = keepTime.w; } }
  else if (loaded) { const tm = mp ? { m: S.minutes, w: S.weather } : null; S = Object.assign(SYS.newState(), loaded); if (tm) { S.minutes = tm.m; S.weather = tm.w; } }
  if (!fresh && !loaded && !S.missions) S.missions = SYS.makeMissions(day());
  applyLoaded(); npcs.clearGang(); updateGang();
  show(null); $('hud').classList.remove('hidden'); mode = 'play';
  $('mpBadge').classList.toggle('hidden', !mp);
  renderObjectives(); onNewDay(); canvas.requestPointerLock?.();
  if (fresh) setTimeout(() => dialog('Mama', 'Bună dimineața, puiule! E Ajunul Crăciunului! Du-te și strânge-ți prietenii, împodobiți bradul din parc, iar diseară mergeți la colindat. Uite 50 de lei și 3 globuri!', [{ label: 'Bine, mamă! (Începe)', fn: () => { } }], { pitch: 1.1 }), 600);
  lastSave = performance.now();
}
let pausedAt = 0;
function pauseGame() { if (mode !== 'play') return; mode = 'paused'; pausedAt = performance.now(); show('pause'); }
function resumeGame() { if (performance.now() - pausedAt < 350) return; show(null); mode = 'play'; canvas.requestPointerLock?.(); }
function toMenu() { doSave(); if (mp) { net.leave(); mp = false; for (const r of remotes.values()) scene.remove(r.mesh); remotes.clear(); } $('hud').classList.add('hidden'); mode = 'menu'; audio.stopCarols(); showMenu(); releasePointer(); }
function showMenu() { show('menu'); $('btnContinue').disabled = !SYS.hasSave(); }
let lastSave = 0;

// ---------- Meniu ----------
document.querySelectorAll('.menu-buttons button').forEach(b => b.addEventListener('click', () => {
  audio.init(); audio.setVolumes(settings.music, settings.sfx); audio.startMusic();
  const a = b.dataset.act; mp = false;
  if (a === 'continue') { const s = SYS.loadGame(); if (s) startGame(false, s); }
  else if (a === 'new') { if (SYS.hasSave() && !confirm('Începi un joc nou? Progresul salvat va fi șters.')) return; SYS.clearSave(); startGame(true); }
  else if (a === 'single') { const s = SYS.loadGame(); s ? startGame(false, s) : startGame(true); }
  else if (a === 'multi') { show('multi'); $('mpStart').classList.remove('hidden'); $('mpLobby').classList.add('hidden'); $('mpStatus').textContent = ''; }
  else if (a === 'settings') { settingsFrom = 'menu'; openSettings(); }
  else if (a === 'custom') openCustom();
  else if (a === 'exit') { audio.stopMusic(); window.close(); document.querySelector('.menu-foot').textContent = 'Progresul este salvat. Poți închide fila browserului acum. La revedere și sărbători fericite!'; }
}));
let settingsFrom = 'menu';
function openSettings() {
  show('settings');
  $('setQuality').value = settings.quality; $('setRes').value = settings.res; $('setMusic').value = settings.music; $('setSfx').value = settings.sfx; $('setSens').value = settings.sens; $('setCam').value = settings.cam; $('setSnow').checked = settings.snow; $('setVoice').checked = settings.voice; $('setVoiceCmd').checked = settings.voiceCmd;
}
['setQuality', 'setRes', 'setMusic', 'setSfx', 'setSens', 'setCam', 'setSnow', 'setVoice', 'setVoiceCmd'].forEach(id => $(id).addEventListener('input', () => {
  settings.quality = $('setQuality').value; settings.res = $('setRes').value; settings.music = +$('setMusic').value; settings.sfx = +$('setSfx').value; settings.sens = +$('setSens').value; settings.cam = $('setCam').value; settings.snow = $('setSnow').checked; settings.voice = $('setVoice').checked; settings.voiceCmd = $('setVoiceCmd').checked;
  saveSettings(); applySettings();
}));
$('settings').querySelector('.back').onclick = () => { if (settingsFrom === 'pause') show('pause'); else showMenu(); };
function applySettings() {
  const Q = QUALITY[settings.quality];
  renderer.setPixelRatio(settings.res === 'native' ? devicePixelRatio : Math.min(devicePixelRatio, 2) * +settings.res);
  renderer.shadowMap.enabled = Q.shadow > 0; sun.castShadow = Q.shadow > 0;
  if (Q.shadow && sun.shadow.mapSize.x !== Q.shadow) { sun.shadow.mapSize.set(Q.shadow, Q.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  camera.far = Math.max(Q.draw + 500, 800); camera.updateProjectionMatrix();
  if (!snowPts || snowPts.geometry.userData.sp.length !== Q.snow) makeSnow(Q.snow);
  audio.setVolumes(settings.music, settings.sfx); audio.voiceOn = settings.voice;
  scene.traverse(o => { if (o.material) { const m = Array.isArray(o.material) ? o.material : [o.material]; m.forEach(x => x.needsUpdate = true); } });
  setupVoiceCommands();
}
// personalizare
const C_IDS = { cName: 'name', cGender: 'gender', cJacket: 'jacket', cPants: 'pants', cGloves: 'gloves', cHat: 'hat', cHatColor: 'hatColor', cHairStyle: 'hairStyle', cHair: 'hair', cSkin: 'skin', cFace: 'face' };
function openCustom() { show('custom'); for (const [id, k] of Object.entries(C_IDS)) $(id).value = look[k]; mode = 'custom'; }
for (const [id, k] of Object.entries(C_IDS)) $(id).addEventListener('input', () => { look[k] = (k === 'skin' || k === 'face') ? +$(id).value : $(id).value; localStorage.setItem('lcir_look', JSON.stringify(look)); rebuildPlayer(); });
$('custom').querySelector('.back').onclick = () => { mode = 'menu'; showMenu(); };
// multiplayer UI
$('mpCreate').onclick = async () => {
  $('mpStatus').textContent = 'Se creează camera...';
  try { const code = await net.host({ name: look.name, look }); $('mpRoomCode').textContent = code; $('mpStart').classList.add('hidden'); $('mpLobby').classList.remove('hidden'); $('mpGo').classList.remove('hidden'); $('mpWait').classList.add('hidden'); $('mpStatus').textContent = ''; }
  catch (e) { $('mpStatus').textContent = 'Eroare: ' + (e.message || e); }
};
$('mpJoin').onclick = async () => {
  const code = $('mpCode').value.trim().toUpperCase(); if (code.length !== 6) { $('mpStatus').textContent = 'Codul are 6 caractere.'; return; }
  $('mpStatus').textContent = 'Se conectează...';
  try { await net.join(code, { name: look.name, look }); $('mpRoomCode').textContent = code; $('mpStart').classList.add('hidden'); $('mpLobby').classList.remove('hidden'); $('mpGo').classList.add('hidden'); $('mpWait').classList.remove('hidden'); $('mpStatus').textContent = 'Conectat!'; }
  catch (e) { $('mpStatus').textContent = e.message || String(e); net.leave(); }
};
$('mpGo').onclick = () => { mp = true; const s = SYS.loadGame(); if (s) { S = Object.assign(SYS.newState(), s); } net.start({ minutes: S.minutes, weather: S.weather }); startGame(false, s || null); if (!s) { S.missions = SYS.makeMissions(day()); } };
$('mpCopy').onclick = () => { navigator.clipboard?.writeText($('mpRoomCode').textContent); $('mpCopy').textContent = 'Copiat!'; };
$('mpBack').onclick = () => { net.leave(); showMenu(); };
// pauză
$('pResume').onclick = resumeGame; $('pSave').onclick = () => { doSave(); $('pSave').textContent = 'SALVAT ✔'; setTimeout(() => $('pSave').textContent = 'SALVEAZĂ', 1500); };
$('pSettings').onclick = () => { settingsFrom = 'pause'; openSettings(); }; $('pMenu').onclick = toMenu;

// comenzi vocale (opțional)
let recog = null;
function setupVoiceCommands() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!settings.voiceCmd || !SR) { if (recog) { recog.onend = null; recog.stop(); recog = null; } return; }
  if (recog) return;
  recog = new SR(); recog.lang = 'ro-RO'; recog.continuous = true; recog.interimResults = false;
  recog.onresult = e => {
    const t = e.results[e.results.length - 1][0].transcript.toLowerCase();
    if (mode !== 'play') return;
    if (t.includes('colind') || t.includes('sună')) interact(); else if (t.includes('dans')) P.dancing = !P.dancing; else if (t.includes('hart')) togglePanel('bigmap'); else if (t.includes('bulg')) throwSnowball(); else if (t.includes('zăpadă') || t.includes('om de')) startSnowman(); else if (t.includes('inventar')) togglePanel('inventory'); else if (t.includes('artific')) launchFirework(true);
    toast('🎤 ' + t);
  };
  recog.onend = () => { if (recog) try { recog.start(); } catch (e) { } };
  try { recog.start(); } catch (e) { }
}

// ---------- Bucla principală ----------
const clock = new THREE.Clock(); let menuT = 0;
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, clock.getDelta()), t = clock.elapsedTime;
  const Q = QUALITY[settings.quality];
  if (mode === 'menu' || mode === 'custom') {
    menuT += dt;
    if (mode === 'custom') { const p = P.pos; camera.position.set(p.x + Math.sin(menuT * 0.3) * 3.2, 1.6, p.z + Math.cos(menuT * 0.3) * 3.2); camera.lookAt(p.x, 1.1, p.z); animateCharacter(P.mesh, dt, 'idle'); P.mesh.visible = true; }
    else { const c = world.bigTree.pos; camera.position.set(c.x + Math.cos(menuT * 0.05) * 45, 14, c.z + Math.sin(menuT * 0.05) * 45); camera.lookAt(c.x, 8, c.z); }
    if (!S.menuTimeSet) { S.minutes = 18 * 60 + 30; S.menuTimeSet = true; }
    updateEnvironment(dt, t); world.updateTraffic(dt, []); npcs.update(dt, { pos: camera.position, yawBody: 0 }, hour(), Q.npcView);
    world.updateLOD(camera.position.x, camera.position.z, Q.draw);
    renderer.render(scene, camera); return;
  }
  const pad = pollPad(dt);
  if (mode === 'play' || mode === 'dialog') {
    updateTime(dt); updatePlayer(dt, pad);
    interactTarget = mode === 'play' ? findInteract() : null;
    const obstacles = [P.pos, ...npcs.list.filter(n => n.mesh.visible && n.behavior !== 'merchant').map(n => n.pos)];
    world.updateTraffic(dt, obstacles);
    npcs.update(dt, P, hour(), Q.npcView);
    updateBalls(dt); updateFireworks(dt); updateNet(dt);
    if (world.homeMarker) { world.homeMarker.position.y = 4.5 + Math.sin(t * 2) * 0.3; world.homeMarker.rotation.y += dt; }
    if (performance.now() - lastSave > 60000) { lastSave = performance.now(); doSave(); }
  } else if (mode === 'paused') { updateNet(dt); }
  updateCamera(dt); updateEnvironment(dt, t);
  world.updateLOD(P.pos.x, P.pos.z, Q.draw);
  updateHUD(); if ((loop.f = (loop.f || 0) + 1) % 3 === 0) drawMinimap();
  renderer.render(scene, camera);
}
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

// ---------- Încărcare ----------
(async function boot() {
  renderer.setSize(innerWidth, innerHeight);
  const prog = p => { $('loadfill').style.width = Math.round(p * 100) + '%'; };
  await world.build(prog);
  world.rink = { x: -16, z: -16 };
  // casa jucătorului și casa bunicilor
  const village = world.doors.filter(d => d.type === 'house' && d.pos.x < -130);
  home = village.reduce((a, b) => (Math.hypot(a.pos.x + 150, a.pos.z) < Math.hypot(b.pos.x + 150, b.pos.z) ? a : b));
  world.makeHome(home);
  relatives = village.filter(d => d !== home).reduce((a, b) => (a.pos.x < b.pos.x ? a : b)); relatives.name = 'Casa bunicilor';
  $('loadtext').textContent = 'Se populează orașul...';
  npcs.game = { onNpcCarol: (n) => { if (mode === 'play' && !P.singing && n.pos.distanceTo(P.pos) < 18 && audio.ctx && (!npcCarolT || performance.now() - npcCarolT > 15000)) { npcCarolT = performance.now(); audio.playCarol(pick(CAROL_NAMES), 2); n.say('🎵 Colindăm!'); } } };
  npcs.spawn(QUALITY[settings.quality].counts);
  rebuildPlayer(); P.pos.copy(home.pos);
  renderMapBase(); applySettings();
  prog(1);
  setTimeout(() => { showMenu(); }, 300);
  loop();
})();
let npcCarolT = 0;
// acces pentru depanare din consolă
window.LCIR = { get S() { return S; }, P, world, npcs, carolDoor, shopMenu, homeMenu, sleep, talkNpc, dlgPick, launchFirework, startSnowman, get home() { return home; } };
