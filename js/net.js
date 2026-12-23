// Multiplayer real prin WebRTC (PeerJS): camere cu cod unic, lobby, max 8 jucători,
// sincronizare poziții, animații, timp, vreme și evenimente (colinde, bulgări).
const PREFIX = 'lacolindat-ro-';
const MAX = 8;
function genCode() { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 6; i++) s += a[Math.floor(Math.random() * a.length)]; return s; }

export class Net {
  constructor() { this.peer = null; this.conns = new Map(); this.isHost = false; this.code = null; this.players = new Map(); this.handlers = {}; this.myId = null; this.started = false; }
  on(t, f) { this.handlers[t] = f; }
  emit(t, d) { this.handlers[t]?.(d); }
  get active() { return !!this.peer && (this.isHost || this.hostConn?.open); }
  host(me) {
    return new Promise((res, rej) => {
      if (!window.Peer) return rej(new Error('Biblioteca de rețea nu s-a încărcat. Verifică internetul.'));
      this.isHost = true; this.me = me; this.code = genCode();
      const p = this.peer = new Peer(PREFIX + this.code, { debug: 0 });
      p.on('open', id => { this.myId = id; this.players.set(id, { id, name: me.name, look: me.look, host: true }); this.emit('roster', this.roster()); res(this.code); });
      p.on('error', e => { if (e.type === 'unavailable-id') { p.destroy(); this.host(me).then(res, rej); } else { this.emit('error', e.message || String(e)); rej(e); } });
      p.on('connection', c => {
        c.on('open', () => {
          if (this.conns.size >= MAX - 1) { c.send({ t: 'full' }); setTimeout(() => c.close(), 400); return; }
          this.conns.set(c.peer, c);
        });
        c.on('data', d => this.hostRecv(c, d));
        c.on('close', () => { this.conns.delete(c.peer); this.players.delete(c.peer); this.broadcast({ t: 'left', id: c.peer }); this.emit('left', c.peer); this.emit('roster', this.roster()); });
      });
    });
  }
  join(code, me) {
    return new Promise((res, rej) => {
      if (!window.Peer) return rej(new Error('Biblioteca de rețea nu s-a încărcat. Verifică internetul.'));
      this.isHost = false; this.me = me; this.code = code.toUpperCase().trim();
      const p = this.peer = new Peer({ debug: 0 });
      let done = false;
      const to = setTimeout(() => { if (!done) { done = true; rej(new Error('Camera nu a fost găsită sau gazda nu răspunde.')); } }, 12000);
      p.on('open', id => {
        this.myId = id;
        const c = this.hostConn = p.connect(PREFIX + this.code, { reliable: true });
        c.on('open', () => { c.send({ t: 'hello', name: me.name, look: me.look }); });
        c.on('data', d => {
          if (d.t === 'full') { done = true; clearTimeout(to); rej(new Error('Camera este plină (maximum 8 jucători).')); return; }
          if (d.t === 'welcome' && !done) { done = true; clearTimeout(to); res(this.code); }
          this.clientRecv(d);
        });
        c.on('close', () => { this.emit('hostgone'); });
      });
      p.on('error', e => { if (!done) { done = true; clearTimeout(to); rej(new Error(e.type === 'peer-unavailable' ? 'Nu există nicio cameră cu acest cod.' : (e.message || 'Eroare de conexiune'))); } else this.emit('error', e.message); });
    });
  }
  roster() { return [...this.players.values()]; }
  broadcast(msg, except) { for (const [id, c] of this.conns) if (id !== except && c.open) c.send(msg); }
  send(msg) { if (!msg.id) msg.id = this.myId; if (this.isHost) { this.broadcast(msg); } else if (this.hostConn?.open) this.hostConn.send(msg); }
  hostRecv(c, d) {
    if (d.t === 'hello') {
      this.players.set(c.peer, { id: c.peer, name: (d.name || 'Jucător').slice(0, 16), look: d.look });
      c.send({ t: 'welcome', id: c.peer });
      this.broadcast({ t: 'roster', players: this.roster() }); this.emit('roster', this.roster());
      if (this.started) c.send({ t: 'start', world: this.handlers.worldState?.() });
      return;
    }
    if (d.t === 'st') { d.id = c.peer; this.broadcast(d, c.peer); this.emit('st', d); return; }
    if (d.t === 'ev') { d.id = c.peer; this.broadcast(d, c.peer); this.emit('ev', d); return; }
  }
  clientRecv(d) {
    if (d.t === 'roster') { this.players = new Map(d.players.map(p => [p.id, p])); this.emit('roster', d.players); }
    else if (d.t === 'start') { this.started = true; this.emit('start', d.world); }
    else if (d.t === 'st') this.emit('st', d);
    else if (d.t === 'time') this.emit('time', d);
    else if (d.t === 'ev') this.emit('ev', d);
    else if (d.t === 'left') this.emit('left', d.id);
  }
  start(world) { this.started = true; this.broadcast({ t: 'start', world }); }
  leave() { try { this.peer?.destroy(); } catch (e) { } this.peer = null; this.conns.clear(); this.players.clear(); this.hostConn = null; this.started = false; this.isHost = false; }
}
