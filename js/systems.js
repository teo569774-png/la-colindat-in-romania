// Calendar, misiuni zilnice, evenimente, vreme, inventar, salvare
export const START_DATE = new Date(2026, 11, 24);
export const MONTHS = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];
export const WEEKDAYS = ['duminică', 'luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă'];
export const ITEMS = {
  covrigi: { n: 'Covrigi', i: '🥨' }, mere: { n: 'Mere', i: '🍎' }, nuci: { n: 'Nuci', i: '🌰' }, cozonac: { n: 'Cozonac', i: '🍞' },
  portocale: { n: 'Portocale', i: '🍊' }, bomboane: { n: 'Bomboane', i: '🍬' }, globuri: { n: 'Globuri', i: '🔴' }, cadouri: { n: 'Cadouri', i: '🎁' },
  artificii: { n: 'Artificii', i: '🎆' }, ciocolata: { n: 'Ciocolată', i: '🍫' }, ceai: { n: 'Ceai cald', i: '🍵' }, turta: { n: 'Turtă dulce', i: '🍪' },
  vasc: { n: 'Vâsc', i: '🌿' }, coronita: { n: 'Coroniță', i: '💐' }, lumanare: { n: 'Lumânare', i: '🕯️' },
};
export const SHOP_ITEMS = {
  super: [['globuri', 5, 3], ['ciocolata', 4, 1], ['cozonac', 15, 1], ['cadouri', 25, 1], ['artificii', 20, 1], ['bomboane', 3, 3]],
  bakery: [['covrigi', 2, 3], ['cozonac', 12, 1], ['turta', 5, 1]],
  toys: [['cadouri', 20, 1], ['globuri', 6, 3]],
  flowers: [['vasc', 6, 1], ['coronita', 10, 1]],
  gas: [['ciocolata', 4, 1], ['ceai', 3, 1], ['artificii', 22, 1]],
  market: [['mere', 3, 3], ['portocale', 4, 3], ['nuci', 3, 3]],
  fair: [['ceai', 4, 1], ['turta', 5, 1], ['globuri', 5, 3]],
};
export const DAY_PLAN = {
  '11-24': { title: 'Ajunul Crăciunului', desc: 'Pregătirea pentru Crăciun · Întâlnirea cu prietenii · Împodobirea orașului · Colindat seara', missions: [['gang', 2, 'Strânge o gașcă: adaugă 2 copii', 15], ['ornament', 3, 'Agață 3 globuri în bradul din parc', 15], ['buy:bakery', 1, 'Cumpără covrigi de la patiserie', 5], ['carol', 5, 'Colindă la 5 case diseară', 30]] },
  '11-25': { title: 'Crăciunul', desc: 'Dimineața de Crăciun · Cadouri · Vizite la rude · Activități speciale', missions: [['gifts', 1, 'Deschide cadourile de acasă', 10], ['church', 1, 'Mergi la biserică', 10], ['relatives', 1, 'Vizitează-i pe bunici (Casa bunicilor)', 25], ['snowman', 1, 'Construiește un om de zăpadă', 10]] },
  '11-26': { title: 'A doua zi de Crăciun', desc: 'Explorarea orașului · Întâlniri cu prietenii · Activități de iarnă', missions: [['shops', 3, 'Vizitează 3 magazine diferite', 15], ['hits', 5, 'Bătaie cu bulgări: lovește 5 persoane', 15], ['rink', 1, 'Mergi pe patinoarul din parc', 10], ['collect', 3, 'Găsește 3 obiecte de Crăciun', 15]] },
  '11-31': { title: 'Revelionul', desc: 'Revelion · Petrecere în oraș · Focuri de artificii', missions: [['buy:artificii', 1, 'Cumpără artificii', 5], ['carol', 3, 'Mergi cu Plugușorul la 3 case', 20], ['midnight', 1, 'Fii în parc la miezul nopții', 30], ['fireworks', 1, 'Lansează artificii', 10]] },
  '0-1': { title: 'Anul Nou', desc: 'Prima zi din an · Evenimente speciale · Sorcova', missions: [['carol', 3, 'Mergi cu Sorcova la 3 case', 20], ['gang', 1, 'Urează La mulți ani unui prieten (adaugă un copil în gașcă)', 10], ['snowman', 1, 'Construiește un om de zăpadă de Anul Nou', 10]] },
};
const POOL = [['carol', 4, 'Colindă la 4 case', 20], ['snowman', 1, 'Construiește un om de zăpadă', 10], ['hits', 6, 'Lovește 6 persoane cu bulgări', 12], ['collect', 2, 'Găsește 2 obiecte de Crăciun', 12], ['shops', 2, 'Vizitează 2 magazine', 8], ['ornament', 2, 'Agață 2 globuri în brad', 10], ['buy:market', 1, 'Cumpără fructe de la piață', 5], ['talk', 5, 'Vorbește cu 5 oameni', 10], ['rink', 1, 'Patinează în parc', 8], ['church', 1, 'Aprinde o lumânare la biserică', 6]];

export function dateOf(day) { const d = new Date(START_DATE); d.setDate(d.getDate() + day); return d; }
export function dateKey(d) { return d.getMonth() + '-' + d.getDate(); }
export function fmtDate(d) { return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; }
export function planFor(day) {
  const d = dateOf(day); const k = dateKey(d);
  if (DAY_PLAN[k]) return DAY_PLAN[k];
  if (d.getMonth() === 11 && d.getDate() >= 27) return { title: 'Zilele dintre sărbători', desc: 'Lume liberă · Activități zilnice · Evenimente random', missions: null };
  return { title: 'Zi de iarnă', desc: 'Calendarul continuă: explorare, activități zilnice și evenimente random', missions: null };
}
export function makeMissions(day) {
  const p = planFor(day); let list = p.missions;
  if (!list) { const pool = POOL.slice(); list = []; let seed = day * 9301 + 49297; for (let i = 0; i < 3; i++) { seed = (seed * 233280 + 1) % 2147483647; list.push(pool.splice(seed % pool.length, 1)[0]); } }
  return { day, list: list.map(([type, goal, text, reward]) => ({ type, goal, text, reward, prog: 0, done: false })), shops: [] };
}
export function newState() {
  return {
    v: 1, minutes: 8 * 60 + 30, money: 50,
    inv: { covrigi: 0, mere: 0, nuci: 0, cozonac: 0, portocale: 0, bomboane: 0, globuri: 3, cadouri: 0, artificii: 0, ciocolata: 0, ceai: 0, turta: 0, vasc: 0, coronita: 0, lumanare: 0 },
    collected: [], visited: {}, stats: { carols: 0, snowmen: 0, snowballs: 0, hits: 0, gifts: 0, ornaments: 0, events: 0, talks: 0 },
    missions: makeMissions(0), pos: null, yaw: 0, snowmen: [], ornaments: { big: [], home: [] }, giftsOpened: {}, weather: 'snow', relativesDay: -1,
  };
}
export const WEATHER = {
  clear: { n: 'Senin', fog: 0.0025, snow: 0, wind: 0.03 },
  snow: { n: 'Ninsoare', fog: 0.006, snow: 0.6, wind: 0.06 },
  heavy: { n: 'Ninsoare abundentă', fog: 0.011, snow: 1, wind: 0.12 },
  fog: { n: 'Ceață', fog: 0.02, snow: 0.1, wind: 0.02 },
};
export function nextWeather() { const r = Math.random(); return r < 0.3 ? 'clear' : r < 0.65 ? 'snow' : r < 0.82 ? 'heavy' : 'fog'; }
export function temperature(day, hour, weather) {
  const base = -9 + ((day * 7919) % 11); // -9..+1
  return Math.round(base + 3 * Math.cos((hour - 14) / 12 * Math.PI) + (weather === 'clear' && (hour < 7 || hour > 18) ? -3 : 0) + (weather === 'heavy' ? -2 : 0));
}
export function nightFactor(h) {
  if (h >= 8.5 && h <= 15.5) return 0; if (h >= 17.5 || h <= 6.5) return 1;
  if (h < 8.5) return 1 - (h - 6.5) / 2; return (h - 15.5) / 2;
}
const KEY = 'lcir_save_v1';
export function saveGame(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch (e) { return false; } }
export function loadGame() { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.v === 1 ? s : null; } catch (e) { return null; } }
export function hasSave() { return !!localStorage.getItem(KEY); }
export function clearSave() { localStorage.removeItem(KEY); }
