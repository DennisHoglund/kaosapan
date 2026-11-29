// Kaosapan – startanimering i 8-bitars arkadstil. Egen apa, egna sprites.
(() => {
  let seen = false;
  try { seen = sessionStorage.getItem('kaos-splash') === '1'; sessionStorage.setItem('kaos-splash', '1'); } catch {}
  if (seen || location.hash) return;

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wrap = document.createElement('div');
  wrap.id = 'splash';
  wrap.innerHTML = '<canvas></canvas>';
  document.body.appendChild(wrap);
  const cv = wrap.querySelector('canvas');
  const ctx = cv.getContext('2d');
  let W, H, S; // S = pixelstorlek
  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    S = Math.max(3, Math.floor(Math.min(W, 460) / 70));
  };
  resize();
  addEventListener('resize', resize);

  const COL = { B: '#8a5a2b', D: '#5e3a17', F: '#e0a96d', K: '#050805', W: '#f4f4e8', R: '#ff4d4d', G: '#39ff7a', g: '#1f5a30', Y: '#ffc23d' };
  const APE = [
    ['.....DDDDDD.....', '....DBBBBBBD....', '...DBFFFFFFBD...', '...BFKFFFFKFB...', '...BFFFFFFFFB...', '...BBFWWWWFBB...', '....BBFFFFBB....', '..BBBBBBBBBBBB..',
     '.BBBBBFFFFBBBBB.', '.BB.BBFFFFBB.BB.', '.BB.BBBBBBBB.BB.', '.FF.BBBBBBBB.FF.', '....BBB..BBB....', '....BBB..BBB....', '...FFFF..FFFF...', '................'],
    ['.FF..DDDDDD..FF.', '.BB.DBBBBBBD.BB.', '.BBBBFFFFFFBBBB.', '..BBFKFFFFKFBB..', '...BFFFFFFFFB...', '...BBFWKKWFBB...', '....BBFFFFBB....', '....BBBBBBBB....',
     '...BBBFFFFBBB...', '...BBBFFFFBBB...', '....BBBBBBBB....', '....BBBBBBBB....', '....BBB..BBB....', '....BBB..BBB....', '...FFFF..FFFF...', '................'],
  ];
  const BUG = ['.R.R.', 'RRRRR', '.RKR.', 'R.R.R'];

  const sprite = (rows, x, y, s = S) => {
    rows.forEach((row, j) => [...row].forEach((c, i) => {
      if (c === '.') return;
      ctx.fillStyle = COL[c];
      ctx.fillRect(Math.round(x + i * s), Math.round(y + j * s), s, s);
    }));
  };
  const ease = (t) => 1 - Math.pow(1 - Math.min(Math.max(t, 0), 1), 3);
  const bounce = (t) => { t = Math.min(Math.max(t, 0), 1); return t < 0.7 ? (t / 0.7) ** 2 : 1 - Math.sin(((t - 0.7) / 0.3) * Math.PI) * 0.12; };

  // Terminalfönster att stå på
  const LOGS = ['$ node kaos.mjs', '> 404 /saknas', '!! TypeError', '> click 142,88', '> tap 33,410', '!! 500 /api'];
  const windowBox = (cx, y, w, h, i) => {
    const x = cx - w / 2;
    ctx.fillStyle = '#050805'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = COL.g; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    ctx.fillStyle = COL.g; ctx.fillRect(x, y, w, S * 2.2);
    ['R', 'Y', 'G'].forEach((c, k) => { ctx.fillStyle = COL[c]; ctx.fillRect(x + S * (1 + k * 1.6), y + S * 0.6, S, S); });
    ctx.textAlign = 'left';
    ctx.font = `${Math.max(10, S * 2.2)}px ui-monospace, Menlo, monospace`;
    ctx.fillStyle = LOGS[i % LOGS.length].startsWith('!!') ? COL.R : '#7fbf8f';
    ctx.fillText(LOGS[i % LOGS.length], x + S * 1.5, y + S * 5.4);
  };

  const bugs = [];
  const spawnBugs = (x, y, n) => {
    for (let i = 0; i < n; i++) {
      bugs.push({ x, y, vx: (Math.random() - 0.5) * S * 3.2, vy: -Math.random() * S * 3.5 - S, r: Math.random() * 6 });
    }
  };

  let shake = 0;
  let lastPound = -1;
  const start = performance.now();
  // Splashen väntar på ett tryck. end är bara en säkerhetsspärr om ingen trycker.
  const T = reduce ? { win: 0, ape: 0, pound: 0, title: 0, prompt: 0, end: 20000 } : { win: 0, ape: 650, pound: 1150, title: 1900, prompt: 3300, end: 20000 };

  function frame(now) {
    const t = now - start;
    ctx.fillStyle = '#050805'; ctx.fillRect(0, 0, W, H);
    ctx.save();
    if (shake > 0) { ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake); shake *= 0.85; if (shake < 0.5) shake = 0; }

    // Stjärnor/brus i bakgrunden
    ctx.fillStyle = '#12301b';
    for (let i = 0; i < 40; i++) ctx.fillRect((i * 97) % W, (i * 53 + (t / 30)) % H, 2, 2);

    const cx = W / 2;
    const ww = Math.min(W * 0.78, S * 46), wh = S * 8;
    const baseY = H * 0.62;
    // Fönstren faller ner ett i taget
    for (let i = 0; i < 3; i++) {
      const p = bounce((t - T.win - i * 180) / 450);
      const y = baseY - i * (wh - S) - (1 - p) * H;
      windowBox(cx + (i - 1) * S * 2, y, ww - i * S * 6, wh, i);
    }
    const topY = baseY - 2 * (wh - S);

    // Apan landar
    const apeW = 16 * S, apeH = 16 * S;
    const ap = bounce((t - T.ape) / 500);
    let ay = topY - apeH + S - (1 - ap) * H * 0.9;
    let pose = 0;
    if (t > T.pound && !reduce) {
      // Trummar på bröstet var tredje sekund medan den väntar
      const cycle = Math.floor((t - T.pound) / 3000);
      const k = Math.floor(((t - T.pound) % 3000) / 140);
      if (k < 6) {
        pose = k % 2;
        const id = cycle * 10 + k;
        if (id !== lastPound) {
          lastPound = id;
          if (pose === 0) { shake = S * 1.6; spawnBugs(cx, topY, cycle ? 2 : 4); }
        }
        if (pose === 1) ay -= S;
      }
    }
    if (t > T.ape) sprite(APE[pose], cx - apeW / 2, ay);

    // Buggar som sprätter
    for (let i = bugs.length - 1; i >= 0; i--) if (bugs[i].y > H + 50) bugs.splice(i, 1);
    for (const b of bugs) {
      b.vy += S * 0.18; b.x += b.vx; b.y += b.vy;
      sprite(BUG, b.x, b.y, Math.max(2, S * 0.8));
    }
    ctx.restore();

    // Titel med glitch
    if (t > T.title) {
      const txt = 'KAOSAPAN';
      const n = Math.min(txt.length, Math.floor((t - T.title) / 110));
      const size = Math.min(S * 6, W / 9);
      ctx.font = `bold ${size}px ui-monospace, Menlo, monospace`;
      ctx.textAlign = 'center';
      const ty = H * 0.17;
      const shown = txt.slice(0, n) + (n < txt.length ? '█' : '');
      const glitch = Math.random() < 0.12 ? (Math.random() - 0.5) * S * 2 : 0;
      ctx.fillStyle = COL.R; ctx.fillText(shown, cx + 3 + glitch, ty);
      ctx.fillStyle = COL.G; ctx.fillText(shown, cx + glitch * 0.3, ty);
      if (n >= txt.length) {
        ctx.font = `${Math.max(11, S * 2.4)}px ui-monospace, Menlo, monospace`;
        ctx.fillStyle = '#7fbf8f';
        ctx.fillText('> monkey testing av riksdagen.se', cx, ty + size * 0.8);
      }
    }
    if (t > T.prompt && Math.floor(t / 400) % 2 === 0) {
      ctx.font = `bold ${Math.max(12, S * 2.8)}px ui-monospace, Menlo, monospace`;
      ctx.textAlign = 'center';
      ctx.fillStyle = COL.Y;
      ctx.fillText('TRYCK FÖR ATT STARTA', cx, H * 0.82);
    }
    // CRT-linjer
    ctx.fillStyle = 'rgba(0,0,0,.22)';
    for (let y = 0; y < H; y += 3) ctx.fillRect(0, y, W, 1);

    if (t > T.end) return close();
    raf = requestAnimationFrame(frame);
  }

  let raf = requestAnimationFrame(frame);
  let closing = false;
  // Första trycket startar ljudet (iOS kräver en gest) och spelar jingeln innan splashen stängs
  let started = false;
  function begin() {
    if (started) return close();
    started = true;
    const ms = window.KaosSound ? window.KaosSound.intro() : 0;
    if (!ms) return close();
    shake = S * 2; spawnBugs(W / 2, H * 0.4, 8);
    setTimeout(close, ms);
  }
  function close() {
    if (closing) return;
    closing = true;
    wrap.classList.add('out');
    setTimeout(() => { cancelAnimationFrame(raf); wrap.remove(); removeEventListener('resize', resize); }, 380);
  }
  // iOS låser upp ljud bara vid touchend/click (inte pointerdown/touchstart)
  wrap.addEventListener('touchend', (e) => { e.preventDefault(); begin(); }, { passive: false });
  wrap.addEventListener('click', begin);
  addEventListener('keydown', begin, { once: true });
})();
