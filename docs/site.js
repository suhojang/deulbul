/* 공명 체험. 서버에 붙지 않고 이 쪽 안에서만 돈다. 규칙은 게임과 같다:
   심은 불씨는 6초, 5초 안에 공명을 이으면 들불이 한 단계씩(최대 5), 내 불씨를 내가 터뜨리면 40%. */
'use strict';
(() => {
  const EMBER_MS = 6000, CHAIN_MS = 5000, MAX = 5;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s) => document.querySelector(s);

  // ── 들판 ── (packages/client/src/ui/field.ts와 같은 그림)
  const W = 480, H = 60;
  const seeded = (seed) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; };
  const f1 = (n) => n.toFixed(1);
  function blades(seed) {
    const r = seeded(seed);
    let d = `M0 ${H}`;
    for (let x = 0; x < W;) {
      const w = 5 + r() * 7, tall = 9 + r() * 17 + (r() > 0.86 ? 12 : 0), lean = (r() - 0.35) * 10;
      d += `L${f1(x)} ${H - 5}Q${f1(x + w * 0.3)} ${f1(H - tall * 0.6)} ${f1(x + w / 2 + lean)} ${f1(H - tall)}Q${f1(x + w * 0.8)} ${f1(H - tall * 0.5)} ${f1(x + w)} ${H - 5}`;
      x += w;
    }
    return `${d}L${W} ${H}Z`;
  }
  function flames(seed, k) {
    const r = seeded(seed);
    let d = `M0 ${H}`;
    for (let x = 0; x < W;) {
      const w = 14 + r() * 22, t = Math.min(H - 2, (16 + r() * 34) * k), m = x + w * 0.5 + (r() - 0.3) * 12;
      d += `L${f1(x)} ${H - 3}C${f1(x + w * 0.1)} ${f1(H - t * 0.5)} ${f1(m)} ${f1(H - t * 0.6)} ${f1(m)} ${f1(H - t)}C${f1(m + w * 0.2)} ${f1(H - t * 0.6)} ${f1(x + w)} ${f1(H - t * 0.4)} ${f1(x + w)} ${H - 3}`;
      x += w;
    }
    return `${d}L${W} ${H}Z`;
  }
  const image = (paths) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${paths.map(([d, c]) => `<path d="${d}" fill="${c}"/>`).join('')}</svg>`)}")`;
  function makeField(el, level) {
    for (let i = 0; i < MAX; i++) {
      const plot = document.createElement('i');
      plot.className = 'plot';
      plot.style.setProperty('--n', i);
      const add = (cls, img) => { const n = document.createElement('i'); n.className = cls; n.style.setProperty('--img', img); plot.append(n); };
      add('grass', image([[blades(11 + i * 97), el.id === 'field' ? '#0d1022' : '#1a2036']]));
      add('fire fire-a', image([[flames(5 + i * 31, 1), '#e8452a'], [flames(71 + i * 13, 0.72), '#ff9a2e']]));
      add('fire fire-b', image([[flames(43 + i * 17, 0.8), '#ffb43a'], [flames(29 + i * 53, 0.46), '#ffe9a8']]));
      el.append(plot);
    }
    const set = (n) => { el.style.setProperty('--level', n); [...el.children].forEach((p, i) => p.classList.toggle('lit', i < n)); };
    set(level);
    return set;
  }
  const setField = makeField($('#field'), 0);
  // 맨 아래의 들불은 늘 끝까지 타오른다. 한 칸만 타면 잘린 그림으로 보인다
  makeField($('#field-end'), MAX);

  // ── 체험 ──
  const NAME = { warden: '방패지기', ranger: '활잡이', pyre: '불꽃술사', lantern: '등불지기' };
  const COLOR = { warden: [255, 180, 58], ranger: [123, 214, 90], pyre: [255, 92, 158], lantern: [108, 211, 255] };
  /** 장면(1600×900)에서 무기 끝의 자리. */
  const HAND = { pyre: [303, 640], warden: [660, 730], lantern: [884, 735], ranger: [1279, 728] };
  const PEOPLE = [[370, 740], [640, 760], [955, 775], [1215, 750]];
  const CORE = [800, 500];
  const PAIRS = { 'ranger+warden': 'piercingWall', 'pyre+warden': 'magmaShield', 'lantern+warden': 'citadelLight', 'pyre+ranger': 'flameArrowRain', 'lantern+ranger': 'shootingStar', 'lantern+pyre': 'dawnBlast' };

  const scene = $('#scene'), say = $('#say'), boom = $('#boom'), cv = $('#fx'), g = cv.getContext('2d');
  const buttons = [...document.querySelectorAll('.who')];
  const found = new Set();
  let ember = null, level = 0, lastRes = -Infinity, touched = false;

  const last = (w) => (w.charCodeAt(w.length - 1) - 0xac00) % 28;
  const iga = (w) => w + (last(w) ? '이' : '가');

  function press(c) {
    const now = performance.now();
    if (ember && now > ember.until) ember = null;
    if (!ember) {
      ember = { c, until: now + EMBER_MS };
      shoot(c, () => ring(CORE, COLOR[c], 90, 420));
      say.textContent = `${iga(NAME[c])} 불씨를 심었습니다. 6초 안에 다른 사람을 눌러 터뜨리세요.`;
    } else if (ember.c === c) {
      ember = null;
      shoot(c, () => { burst(CORE, [COLOR[c]], 26, 5); ring(CORE, COLOR[c], 130, 420); });
      say.textContent = '혼자 터뜨리면 힘이 40%뿐입니다. 이번에는 다른 사람에게 맡겨 보세요.';
    } else {
      const from = ember.c, id = PAIRS[[from, c].sort().join('+')];
      ember = null;
      level = now - lastRes < CHAIN_MS ? Math.min(MAX, level + 1) : 1;
      lastRes = now;
      const row = $(`[data-r="${id}"]`), title = row.querySelector('h3').textContent, desc = row.querySelector('p:last-child').textContent;
      const n = level;
      shoot(c, () => {
        FX[id]([COLOR[from], COLOR[c]]);
        boom.textContent = title;
        boom.classList.remove('go');
        void boom.offsetWidth;
        boom.classList.add('go');
        if (!calm) { scene.classList.remove('shake'); void scene.offsetWidth; scene.classList.add('shake'); }
        light(n);
      });
      const more = level === MAX ? '들불 5단계, 들판이 모두 타오릅니다!' : level > 1 ? `들불 ${level}단계입니다.` : '5초 안에 또 이으면 들불이 번집니다.';
      say.textContent = `${title}! ${desc} ${more}`;
      found.add(id);
      row.classList.add('found');
      const count = $('#count');
      count.hidden = false;
      count.textContent = found.size === 6 ? '공명 여섯 가지를 모두 찾았습니다.' : `위에서 찾은 공명 ${found.size} / 6`;
    }
    for (const b of buttons) b.classList.toggle('on', ember?.c === b.dataset.c);
    run();
  }
  function light(n) {
    setField(n);
    scene.style.setProperty('--level', n);
  }
  for (const b of buttons) b.addEventListener('click', () => { touched = true; press(b.dataset.c); });

  // ── 그리기 ──
  let parts = [], raf = 0, before = 0;
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const rnd = (a, b) => a + Math.random() * (b - a);
  /** draw(k, p, dt): k는 0에서 1까지. */
  const add = (ms, draw, wait = 0) => { parts.push({ ms, draw, t: -wait }); run(); };

  function glow(x, y, r, c, a) {
    const s = g.createRadialGradient(x, y, 0, x, y, r);
    s.addColorStop(0, rgba([255, 246, 221], a));
    s.addColorStop(0.35, rgba(c, a * 0.8));
    s.addColorStop(1, rgba(c, 0));
    g.fillStyle = s;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function ring(at, c, r, ms, wait = 0) {
    add(ms, (k) => {
      g.strokeStyle = rgba(c, 1 - k);
      g.lineWidth = 14 * (1 - k) + 2;
      g.beginPath();
      g.ellipse(at[0], at[1], r * (0.2 + 0.8 * Math.sqrt(k)), r * (0.2 + 0.8 * Math.sqrt(k)) * 0.82, 0, 0, 7);
      g.stroke();
    }, wait);
  }
  function burst(at, cs, n, speed, wait = 0) {
    if (calm) return;
    for (let i = 0; i < n; i++) {
      const a = rnd(0, 6.283), v = rnd(0.3, 1) * speed, c = cs[i % cs.length], r = rnd(5, 13);
      add(rnd(500, 1000), (k) => {
        const d = v * 60 * Math.sqrt(k);
        spark(at[0] + Math.cos(a) * d, at[1] + Math.sin(a) * d * 0.85 + 90 * k * k, r * (1 - k), c, 1 - k * 0.6);
      }, wait);
    }
  }
  /** 불티 하나. 게임처럼 모난 조각이다. */
  function spark(x, y, r, c, a) {
    g.fillStyle = rgba(c, a);
    g.beginPath();
    g.moveTo(x, y - r * 1.6); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y);
    g.fill();
  }
  function flash(at, c, r, ms, a = 0.9) {
    add(ms, (k) => glow(at[0], at[1], r * (0.6 + 0.4 * k), c, (calm ? 0.4 : a) * (1 - k) ** 1.5));
  }
  function shoot(c, hit) {
    if (calm) return hit();
    const [x0, y0] = HAND[c], [x1, y1] = CORE, ms = 330;
    flash(HAND[c], COLOR[c], 90, 260, 0.7);
    add(ms, (k) => {
      const e = k * k * (3 - 2 * k);
      for (let i = 0; i < 7; i++) {
        const q = Math.max(0, e - i * 0.05);
        glow(x0 + (x1 - x0) * q, y0 + (y1 - y0) * q - Math.sin(q * 3.14) * 120, 46 - i * 5, COLOR[c], 0.9 - i * 0.12);
      }
    });
    setTimeout(hit, ms);
  }

  const FX = {
    // 일직선으로 꿰뚫는다
    piercingWall([a, b]) {
      add(620, (k) => {
        const x = -200 + 2000 * Math.min(1, k * 2.4), w = 34 * (1 - k);
        const s = g.createLinearGradient(x - 1100, 0, x, 0);
        s.addColorStop(0, rgba(a, 0)); s.addColorStop(0.7, rgba(a, 0.9 * (1 - k))); s.addColorStop(1, rgba([255, 255, 240], 1 - k));
        g.fillStyle = s;
        g.beginPath(); g.moveTo(x + 60, CORE[1]); g.lineTo(x - 40, CORE[1] - w - 8); g.lineTo(x - 1100, CORE[1] - w); g.lineTo(x - 1100, CORE[1] + w); g.lineTo(x - 40, CORE[1] + w + 8); g.fill();
      });
      for (let i = -2; i <= 2; i++) ring([CORE[0] + i * 170, CORE[1]], i % 2 ? b : a, 120, 520, 90 + (i + 2) * 45);
      burst(CORE, [a, b], 46, 9, 120);
    },
    // 터진 뒤 동료에게 보호막
    magmaShield([a, b]) {
      flash(CORE, COLOR.pyre, 420, 620);
      ring(CORE, a, 330, 700); ring(CORE, b, 230, 560);
      burst(CORE, [a, b, [255, 220, 140]], 60, 8);
      for (const [x, y] of PEOPLE) add(1700, (k) => {
        const s = Math.min(1, k * 7) * (k > 0.8 ? (1 - k) * 5 : 1);
        g.fillStyle = rgba(COLOR.warden, 0.2 * s); g.strokeStyle = rgba([255, 214, 130], 0.95 * s); g.lineWidth = 5;
        g.beginPath(); g.ellipse(x, y, 92, 122, 0, 0, 7); g.fill(); g.stroke();
      }, 260);
    },
    // 끌어당기고 회복한다
    citadelLight([a, b]) {
      for (let i = 0; i < (calm ? 0 : 46); i++) {
        const q = rnd(0, 6.283), r = rnd(330, 620), c = i % 2 ? a : b;
        add(rnd(420, 700), (k) => { const d = r * (1 - k * k); spark(CORE[0] + Math.cos(q + k * 1.4) * d, CORE[1] + Math.sin(q + k * 1.4) * d * 0.7, 9, c, 0.4 + 0.6 * k); });
      }
      add(700, (k) => { g.strokeStyle = rgba(b, k); g.lineWidth = 6; g.beginPath(); g.ellipse(CORE[0], CORE[1], 420 * (1 - k) + 20, 300 * (1 - k) + 14, 0, 0, 7); g.stroke(); });
      add(700, (k) => glow(CORE[0], CORE[1], 260, a, 0.8 * (1 - k)), 640);
      for (const [x, y] of PEOPLE) {
        add(1500, (k) => {
          const s = Math.sin(k * 3.14), l = g.createLinearGradient(0, y - 330, 0, y + 100);
          l.addColorStop(0, rgba(COLOR.lantern, 0)); l.addColorStop(1, rgba([255, 240, 190], 0.6 * s));
          g.fillStyle = l; g.fillRect(x - 62, y - 330, 124, 430);
        }, 420);
        for (let i = 0; i < 6 && !calm; i++) { const dx = rnd(-50, 50); add(1000, (k) => spark(x + dx, y + 80 - 230 * k, 7, [170, 255, 190], 1 - k), 450 + i * 120); }
      }
    },
    // 넓은 자리에 이어서 쏟아진다
    flameArrowRain([a, b]) {
      flash(CORE, COLOR.pyre, 260, 420, 0.6);
      for (let i = 0; i < (calm ? 6 : 34); i++) {
        const x = rnd(420, 1190), y = rnd(470, 690), wait = i * 42;
        add(300, (k) => {
          const px = x + 210 * (1 - k), py = y - 640 * (1 - k);
          g.strokeStyle = rgba(i % 3 ? COLOR.pyre : COLOR.ranger, 0.95); g.lineWidth = 7; g.lineCap = 'round';
          g.beginPath(); g.moveTo(px + 34, py - 104); g.lineTo(px, py); g.stroke();
          glow(px, py, 44, COLOR.warden, 0.9);
        }, wait);
        ring([x, y], i % 2 ? a : b, 70, 380, wait + 290);
        burst([x, y], [COLOR.pyre, COLOR.warden], 4, 3, wait + 290);
      }
    },
    // 하나에 별이 떨어진다
    shootingStar([a, b]) {
      const to = [800, 390];
      add(380, (k) => {
        const e = k * k, x = 1560 + (to[0] - 1560) * e, y = -60 + (to[1] + 60) * e;
        for (let i = 0; i < 12; i++) glow(x + i * 34, y - i * 20, 78 - i * 5, i % 2 ? COLOR.lantern : COLOR.ranger, 0.95 - i * 0.075);
      });
      add(820, (k) => {
        const r = 330 * Math.sqrt(k), q = 1 - k;
        g.fillStyle = rgba([240, 255, 255], 0.95 * q);
        g.beginPath();
        for (let i = 0; i < 16; i++) { const m = i % 2 ? r * 0.16 : i % 4 ? r * 0.55 : r, t = i * Math.PI / 8 - Math.PI / 2; g.lineTo(to[0] + Math.cos(t) * m, to[1] + Math.sin(t) * m); }
        g.fill();
        glow(to[0], to[1], 300, COLOR.lantern, 0.7 * q);
      }, 370);
      burst(to, [a, b, [255, 255, 255]], 54, 10, 370);
    },
    // 넓게 터지고 잠깐 멈춘다
    dawnBlast([a, b]) {
      add(1500, (k) => {
        const s = k < 0.18 ? k / 0.18 : (1 - k) / 0.82, l = g.createLinearGradient(0, 120, 0, 860);
        l.addColorStop(0, rgba([90, 120, 200], 0)); l.addColorStop(0.55, rgba([255, 170, 110], 0.42 * s)); l.addColorStop(0.7, rgba([255, 226, 160], 0.5 * s)); l.addColorStop(1, rgba([255, 200, 130], 0));
        g.fillStyle = l; g.fillRect(0, 120, 1600, 740);
      });
      add(1100, (k) => {
        const r = 720 * (1 - (1 - k) ** 3), q = 1 - k;
        g.fillStyle = rgba([255, 214, 150], 0.22 * q);
        g.beginPath(); g.ellipse(800, 560, r, r * 0.62, 0, 0, 7); g.fill();
        g.strokeStyle = rgba(COLOR.lantern, q); g.lineWidth = 9; g.stroke();
      });
      burst(CORE, [a, b, [255, 236, 190]], 70, 12);
    },
  };

  function drawEmber(now) {
    if (!ember) return;
    const left = (ember.until - now) / EMBER_MS;
    if (left <= 0) {
      ember = null;
      for (const b of buttons) b.classList.remove('on');
      say.textContent = '불씨가 꺼졌습니다. 다시 한 사람을 눌러 심어 보세요.';
      return;
    }
    if (left > 1 - 330 / EMBER_MS && !calm) return;
    const c = COLOR[ember.c], [x, y] = CORE, w = calm ? 0 : Math.sin(now / 90) * 5;
    glow(x, y, 120 + w * 2, c, 0.75);
    g.fillStyle = rgba(c, 1);
    g.beginPath(); g.moveTo(x + w, y - 62); g.quadraticCurveTo(x + 42, y - 8, x + 30, y + 22); g.quadraticCurveTo(x, y + 48, x - 30, y + 22); g.quadraticCurveTo(x - 38, y - 10, x + w, y - 62); g.fill();
    g.fillStyle = '#fff2cf';
    g.beginPath(); g.moveTo(x + w * 0.6, y - 22); g.quadraticCurveTo(x + 20, y + 6, x + 13, y + 20); g.quadraticCurveTo(x, y + 32, x - 13, y + 20); g.quadraticCurveTo(x - 18, y + 4, x + w * 0.6, y - 22); g.fill();
    // 남은 시간
    g.strokeStyle = rgba(c, 0.95); g.lineWidth = 7; g.lineCap = 'round';
    g.beginPath(); g.arc(x, y, 80, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left); g.stroke();
  }

  function run() { if (!raf) { before = performance.now(); raf = requestAnimationFrame(frame); } }
  function frame(now) {
    const dt = Math.min(60, now - before);
    before = now;
    const px = Math.min(devicePixelRatio || 1, 2), w = Math.round(cv.clientWidth * px), h = Math.round(cv.clientHeight * px);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    g.setTransform(w / 1600, 0, 0, h / 900, 0, 0);
    g.clearRect(0, 0, 1600, 900);
    g.globalCompositeOperation = 'lighter';
    for (const p of parts) { p.t += dt; if (p.t >= 0 && p.t < p.ms) p.draw(p.t / p.ms); }
    parts = parts.filter((p) => p.t < p.ms);
    g.globalCompositeOperation = 'source-over';
    drawEmber(now);
    if (level && now - lastRes > CHAIN_MS) { level = 0; light(0); }
    raf = parts.length || ember || level ? requestAnimationFrame(frame) : 0;
  }

  // 처음 한 번 저절로 보여 준다. 먼저 누르면 하지 않는다
  if (!calm) {
    const see = new IntersectionObserver((es) => {
      // 가로로 든 휴대폰은 화면이 장면보다 낮아 장면의 절반이 한꺼번에 보이지 않는다. 화면의 절반을 채워도 본 것으로 친다
      if (!es.some((e) => e.intersectionRatio >= 0.45 || e.intersectionRect.height >= innerHeight * 0.5)) return;
      see.disconnect();
      const step = (ms, run) => setTimeout(() => { if (!touched) run(); }, ms);
      step(1100, () => press('pyre'));
      step(2500, () => press('lantern'));
      step(6200, () => { say.textContent = '이제 직접 해 보세요. 한 사람을 눌러 심고, 다른 사람을 눌러 터뜨립니다.'; });
    }, { threshold: [0.1, 0.2, 0.3, 0.45, 0.6] });
    see.observe(scene);
  }
})();

/* 홍보 영상. 보이는 동안만 소리 없이 저절로 돈다. 움직임을 줄이거나 데이터를 아끼는 사람에게는 누를 때까지 돌리지 않는다(받지도 않는다). */
(() => {
  const film = document.querySelector('#trailer');
  if (!film) return;
  // 누르기 전에는 포스터만 받는다. 누르면 그때 영상을 받아 소리와 함께 돈다
  const go = document.querySelector('#film-play');
  // 세로로 든 휴대폰에서는 영상의 높이가 160px뿐이다. 전체 화면으로 열고, 되는 휴대폰은 가로로 돌린다. 아이폰은 playsinline이 없으면 스스로 전체 화면으로 연다
  const whole = () => {
    film.removeAttribute('playsinline');
    film.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
  };
  const rest = (label) => { film.controls = false; go.textContent = label; go.hidden = false; };
  go.addEventListener('click', () => {
    go.hidden = true;
    film.controls = true;
    film.focus();
    if (matchMedia('(max-width: 700px) and (orientation: portrait)').matches) whole();
    film.play().catch(() => rest('다시 해 보기'));
  });
  film.addEventListener('ended', () => { if (document.fullscreenElement) document.exitFullscreen(); rest('다시 보기'); });
  // 보지 않는 동안은 멈춘다. 다시 돌리는 것은 사람이 한다
  new IntersectionObserver(([e]) => { if (!e.isIntersecting) film.pause(); }, { threshold: 0.2 }).observe(film);
  rest('영상 보기, 30초');
  // 게임을 열기 전의 홈페이지에서는 맨 위의 단추가 영상을 튼다
  document.querySelector('[data-play-film]')?.addEventListener('click', (e) => {
    e.preventDefault();
    film.scrollIntoView({ block: 'center', behavior: 'instant' });
    go.click();
  });
})();

/* 카카오톡 안의 브라우저에서는 파일이 받아지지 않는다는 말이 있다. 그 안에서 열렸을 때만 밖에서 열라고 알린다.
   「바로 열어 보기」의 주소는 카카오가 약속한 것이 아니라 안 될 수 있다. 그래서 메뉴에서 여는 법을 먼저 적는다. */
(() => {
  if (!/KAKAOTALK/i.test(navigator.userAgent)) return;
  document.getElementById('inapp').hidden = false;
  document.getElementById('outside').href = `kakaotalk://web/openExternal?url=${encodeURIComponent(location.href.split('#')[0])}`;
})();
