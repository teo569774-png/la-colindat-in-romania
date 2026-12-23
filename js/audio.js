// Sunete generate procedural (Web Audio): pași prin zăpadă, sonerii, vânt, muzică originală, colinde
export class Audio {
  constructor() { this.ctx = null; this.music = 0.5; this.sfx = 0.7; this.voiceOn = true; this.musicPlaying = false; this.carolNodes = []; }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const C = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.master = C.createGain(); this.master.connect(C.destination);
    this.musicGain = C.createGain(); this.musicGain.gain.value = this.music * 0.35; this.musicGain.connect(this.master);
    this.sfxGain = C.createGain(); this.sfxGain.gain.value = this.sfx; this.sfxGain.connect(this.master);
    // zgomot alb reutilizabil
    const len = C.sampleRate * 2; const b = C.createBuffer(1, len, C.sampleRate); const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; this.noiseBuf = b;
    // vânt de iarnă
    const wn = C.createBufferSource(); wn.buffer = b; wn.loop = true;
    const wf = C.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 400; wf.Q.value = 0.6;
    this.windGain = C.createGain(); this.windGain.gain.value = 0.05;
    const lfo = C.createOscillator(); lfo.frequency.value = 0.08; const lg = C.createGain(); lg.gain.value = 250; lfo.connect(lg); lg.connect(wf.frequency); lfo.start();
    wn.connect(wf); wf.connect(this.windGain); this.windGain.connect(this.sfxGain); wn.start();
  }
  setVolumes(m, s) { this.music = m; this.sfx = s; if (this.ctx) { this.musicGain.gain.value = m * 0.35; this.sfxGain.gain.value = s; } }
  setWind(v) { if (this.windGain) this.windGain.gain.setTargetAtTime(v, this.ctx.currentTime, 1); }
  step(run) {
    if (!this.ctx) return; const C = this.ctx, t = C.currentTime;
    const s = C.createBufferSource(); s.buffer = this.noiseBuf; s.playbackRate.value = 0.6 + Math.random() * 0.3;
    const f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1200 + Math.random() * 600;
    const g = C.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(run ? 0.35 : 0.22, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    s.connect(f); f.connect(g); g.connect(this.sfxGain); s.start(t, Math.random()); s.stop(t + 0.2);
  }
  tone(freq, t, dur, type = 'sine', vol = 0.3, dest) {
    const C = this.ctx; const o = C.createOscillator(); o.type = type; o.frequency.value = freq;
    const g = C.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(dest || this.sfxGain); o.start(t); o.stop(t + dur + 0.05); return o;
  }
  bell(freq, t, vol = 0.25, dest) { // clopoțel (sinteză aditivă)
    for (const [m, v] of [[1, 1], [2.76, 0.4], [5.4, 0.2], [8.9, 0.08]]) this.tone(freq * m, t, 1.6 / m + 0.4, 'sine', vol * v, dest);
  }
  doorbell() { if (!this.ctx) return; const t = this.ctx.currentTime; this.bell(784, t, 0.35); this.bell(622, t + 0.45, 0.35); }
  pickup() { if (!this.ctx) return; const t = this.ctx.currentTime; [880, 1175, 1568].forEach((f, i) => this.bell(f, t + i * 0.07, 0.15)); }
  coin() { if (!this.ctx) return; const t = this.ctx.currentTime; this.tone(988, t, 0.1, 'square', 0.08); this.tone(1319, t + 0.08, 0.3, 'square', 0.08); }
  throwS() { if (!this.ctx) return; const C = this.ctx, t = C.currentTime; const s = C.createBufferSource(); s.buffer = this.noiseBuf; const f = C.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(600, t); f.frequency.linearRampToValueAtTime(2000, t + 0.2); const g = C.createGain(); g.gain.setValueAtTime(0.15, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25); s.connect(f); f.connect(g); g.connect(this.sfxGain); s.start(t); s.stop(t + 0.3); }
  splat() { if (!this.ctx) return; const C = this.ctx, t = C.currentTime; const s = C.createBufferSource(); s.buffer = this.noiseBuf; const f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; const g = C.createGain(); g.gain.setValueAtTime(0.4, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3); s.connect(f); f.connect(g); g.connect(this.sfxGain); s.start(t); s.stop(t + 0.35); }
  firework() { if (!this.ctx) return; const C = this.ctx, t = C.currentTime; const s = C.createBufferSource(); s.buffer = this.noiseBuf; const f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(3000, t); f.frequency.exponentialRampToValueAtTime(100, t + 1.2); const g = C.createGain(); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.4); s.connect(f); f.connect(g); g.connect(this.sfxGain); s.start(t); s.stop(t + 1.5); }
  // Muzică ambientală originală: progresie de acorduri cu clopoței și pad
  startMusic() {
    if (!this.ctx || this.musicPlaying) return; this.musicPlaying = true;
    const chords = [[261.6, 329.6, 392], [220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7]];
    let i = 0;
    const loop = () => {
      if (!this.musicPlaying) return;
      const t = this.ctx.currentTime + 0.05, ch = chords[i % 4];
      ch.forEach(f => this.tone(f / 2, t, 3.8, 'triangle', 0.06, this.musicGain));
      for (let k = 0; k < 8; k++) if (Math.random() < 0.7) this.bell(ch[(k + i) % 3] * (k % 4 === 3 ? 4 : 2), t + k * 0.5, 0.05, this.musicGain);
      i++; this.musicTimer = setTimeout(loop, 4000);
    };
    loop();
  }
  stopMusic() { this.musicPlaying = false; clearTimeout(this.musicTimer); }
  // Colinde tradiționale (domeniul public) – melodii simplificate. note: [semiton față de La4, durată în bătăi]
  playCarol(name, voices = 1) {
    if (!this.ctx) return 0;
    const M = CAROLS[name] || CAROLS['Florile dalbe'];
    const bpm = M.bpm, beat = 60 / bpm; let t = this.ctx.currentTime + 0.1;
    const dest = this.ctx.createGain(); dest.gain.value = 0.9; dest.connect(this.sfxGain); this.carolNodes.push(dest);
    for (const [n, d] of M.notes) {
      if (n !== null) {
        const f = 440 * Math.pow(2, n / 12);
        for (let v = 0; v < Math.min(voices, 4); v++) { // „voci” de copii: undă + vibrato ușor
          const o = this.ctx.createOscillator(); o.type = v % 2 ? 'triangle' : 'sine'; o.frequency.value = f * (1 + (v - 1.5) * 0.004);
          const vib = this.ctx.createOscillator(); vib.frequency.value = 5 + v; const vg = this.ctx.createGain(); vg.gain.value = 4; vib.connect(vg); vg.connect(o.frequency);
          const g = this.ctx.createGain(); const dur = d * beat;
          g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.12 / Math.sqrt(v + 1), t + 0.05); g.gain.setValueAtTime(0.1 / Math.sqrt(v + 1), t + dur * 0.8); g.gain.linearRampToValueAtTime(0, t + dur);
          o.connect(g); g.connect(dest); o.start(t); vib.start(t); o.stop(t + dur + 0.05); vib.stop(t + dur + 0.05);
        }
        if (Math.random() < 0.3) this.bell(f * 2, t, 0.04, dest);
      }
      t += d * beat;
    }
    return t - this.ctx.currentTime;
  }
  stopCarols() { for (const n of this.carolNodes) { try { n.disconnect(); } catch (e) { } } this.carolNodes = []; }
  say(text, pitch = 1, rate = 1) {
    if (!this.voiceOn || !window.speechSynthesis) return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text); u.lang = 'ro-RO'; u.pitch = pitch; u.rate = rate; u.volume = Math.min(1, this.sfx + 0.2);
      const v = speechSynthesis.getVoices().find(v => v.lang && v.lang.toLowerCase().startsWith('ro')); if (v) u.voice = v;
      speechSynthesis.speak(u);
    } catch (e) { }
  }
}
// melodii (semitonuri relative la La4=440Hz)
export const CAROLS = {
  'Florile dalbe': { bpm: 120, notes: [[-2, 1], [-2, 1], [0, 1], [-2, 1], [-5, 2], [-2, 1], [-2, 1], [0, 1], [-2, 1], [-5, 2], [-5, 1], [-3, 1], [-2, 1], [0, 1], [-2, 2], [-3, 1], [-5, 1], [-7, 2], [null, 1]] },
  'Steaua sus răsare': { bpm: 100, notes: [[-5, 1], [-5, 1], [0, 1], [-1, 1], [-3, 1], [-5, 1], [-3, 2], [-1, 1], [0, 1], [2, 1], [0, 1], [-1, 1], [-3, 1], [-5, 2], [-5, 1], [-3, 1], [-1, 1], [0, 1], [-3, 2], [-5, 2], [null, 1]] },
  'O, ce veste minunată': { bpm: 110, notes: [[-9, 1], [-5, 1], [-5, 1], [-4, 1], [-2, 2], [-4, 1], [-5, 1], [-7, 2], [-5, 1], [-4, 1], [-2, 1], [0, 1], [-2, 2], [-4, 1], [-5, 1], [-9, 2], [null, 1]] },
  'Moș Crăciun cu plete dalbe': { bpm: 130, notes: [[-5, 1], [-5, 1], [-5, 1], [-3, 1], [-1, 2], [-1, 1], [-3, 1], [-5, 1], [-3, 1], [-1, 1], [0, 2], [2, 1], [0, 1], [-1, 1], [-3, 1], [-5, 2], [null, 1]] },
  'Bună dimineața la Moș Ajun': { bpm: 140, notes: [[0, 1], [0, 1], [-2, 1], [-4, 1], [-5, 1], [-5, 1], [-4, 2], [-2, 1], [-2, 1], [-4, 1], [-5, 1], [-7, 2], [-5, 1], [-4, 1], [-2, 1], [0, 1], [-5, 3], [null, 1]] },
  'Plugușorul': { bpm: 150, notes: [[-5, 1], [-5, 1], [-5, 1], [-5, 1], [-3, 1], [-3, 1], [-5, 2], [-5, 1], [-5, 1], [-3, 1], [-1, 1], [0, 2], [-1, 1], [-3, 1], [-5, 2], [null, 1]] },
};
