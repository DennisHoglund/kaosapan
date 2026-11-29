// Kaosapan – 8-bitarsljud med Web Audio. Egen melodi, inga ljudfiler.
window.KaosSound = (() => {
  let ctx = null;
  const muted = () => { try { return localStorage.getItem('kaos-mute') === '1'; } catch { return false; } };
  const setMuted = (m) => { try { localStorage.setItem('kaos-mute', m ? '1' : '0'); } catch {} };

  function audio() {
    if (ctx) return ctx;
    // 'playback' = hörs även när ringknappen står på tyst (🔇 i appen stänger av)
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    // Spela en tyst buffert direkt i gesten – krävs för att låsa upp ljudet i iOS Safari
    const b = ctx.createBufferSource();
    b.buffer = ctx.createBuffer(1, 1, 22050);
    b.connect(ctx.destination);
    b.start(0);
    return ctx;
  }

  function tone(freq, at, dur, { type = 'square', vol = 0.12, slide = 0 } = {}) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, at);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), at + dur);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g).connect(ctx.destination);
    o.start(at);
    o.stop(at + dur + 0.02);
  }

  function thump(at, vol = 0.5) {
    // Bröstduns: brus genom lågpass + kort fallande sinus
    const len = Math.floor(ctx.sampleRate * 0.18);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
    const n = ctx.createBufferSource();
    n.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 420;
    const g = ctx.createGain();
    g.gain.value = vol;
    n.connect(f).connect(g).connect(ctx.destination);
    n.start(at);
    tone(150, at, 0.16, { type: 'sine', vol: 0.35, slide: 0.4 });
  }

  // Startjingel, ca 1,6 s. Returnerar längden i ms.
  function intro() {
    if (muted() || !audio()) return 0;
    if (ctx.state !== 'running') ctx.resume();
    const t = ctx.currentTime + 0.05;
    const N = { C5: 523.25, E5: 659.25, G5: 783.99, A5: 880, C6: 1046.5, D6: 1174.66, E6: 1318.51, G4: 392 };
    // arpeggio uppåt
    ['C5', 'E5', 'G5', 'C6', 'E5', 'G5', 'C6', 'E6'].forEach((k, i) => tone(N[k], t + i * 0.055, 0.07, { vol: 0.08 }));
    // två bröstdunsar
    thump(t + 0.5);
    thump(t + 0.72);
    // apans "ook ook" – låg fyrkant som glider ner
    tone(330, t + 0.52, 0.12, { type: 'square', vol: 0.05, slide: 0.6 });
    tone(300, t + 0.74, 0.12, { type: 'square', vol: 0.05, slide: 0.6 });
    // slutackord
    [N.C6, N.E6, N.G5, N.G4 / 2].forEach((f, i) => tone(f, t + 1.0, 0.55, { type: i === 3 ? 'triangle' : 'square', vol: i === 3 ? 0.15 : 0.05 }));
    return 1600;
  }

  // Liten bugg-blipp (t.ex. när buggar sprätter)
  function blip() {
    if (muted() || !ctx || ctx.state !== 'running') return;
    tone(900 + Math.random() * 600, ctx.currentTime, 0.05, { vol: 0.03, slide: 0.5 });
  }

  return { intro, blip, muted, setMuted, unlock: () => { if (!muted() && audio() && ctx.state === 'suspended') ctx.resume(); } };
})();
