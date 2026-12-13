/* Главная Pulpa: движок слайдера по карточке «smoothie-bowls» (WAAPI, выборочные кривые). */
(() => {
  'use strict';
  const doc = document.documentElement;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || /[?&]static\b/.test(location.search);
  const stackedMQ = matchMedia('(max-width:820px),(orientation:portrait) and (max-aspect-ratio:100/115),(orientation:landscape) and (max-height:500px)');
  const SL = [
    { id: 'ruby', c: '#B8456B', acc: '#FFD9E4', n1: 'Ruby Bowl /', n2: 'Raspberry Acai', spec: 'Raspberry + Acai + Banana + Granola', pills: ['Vegan', 'Fresh fruit'], price: 9.5, menu: 'Ruby Bowl', al: 'Raspberry acai bowl' },
    { id: 'kiwi', c: '#3F7A3A', acc: '#E1F4DB', n1: 'Kiwi Glow /', n2: 'Green bowl', spec: 'Kiwi + Spinach + Pineapple + Seeds', pills: ['Vegan', 'Gluten-free'], price: 9.9, menu: 'Kiwi Glow Bowl', al: 'Kiwi spinach bowl' },
    { id: 'blue', c: '#4B66B3', acc: '#E1E8FF', n1: 'Blue Hour /', n2: 'Blueberry Banana', spec: 'Blueberry + Banana + Almond + Hemp', pills: ['Protein', 'Gluten-free'], price: 10.5, menu: 'Blue Hour Bowl', al: 'Blueberry banana bowl' }
  ];
  const el = {
    hero: $('.hero'), frame: $('#frame'), bloom: $('#bloom'), bgA: $('#bgA'), bgB: $('#bgB'), w1: $('#w1'), w2: $('#w2'),
    logo: $('.logo'), links: $$('.links a'), icons: $$('.ic'), para: $('.para'), back: $('.back'), name: $('.name'), spec: $('.spec'), price: $('.price'),
    pills: $('.pills'), step: $('.step'), cta: $('.cta'), qty: $('#qty'), dots: $('.dots'), demo: $('.demo'),
    bowls: SL.map((s, i) => ({ small: $(`.bowl.small[data-s="${i}"]`), big: $(`.bowl.big[data-s="${i}"]`) }))
  };
  // длина экрана запоминается один раз (панели браузера не меняют вёрстку, как в карточке)
  let lastW = 0;
  const setSv = () => { if (stackedMQ.matches) { if (innerWidth !== lastW) { lastW = innerWidth; doc.style.setProperty('--sv', (innerHeight / 100) + 'px'); } } else { doc.style.removeProperty('--sv'); lastW = 0; } };
  setSv(); addEventListener('resize', setSv);
  let idx = 0, qty = 1, busy = null, auto = null, loaded = false, stopped = false, hold = false;
  const pp = document.querySelector('.pp');
  function syncPP() { if (pp) { pp.setAttribute('aria-pressed', String(stopped)); pp.setAttribute('aria-label', stopped ? 'Play slideshow' : 'Pause slideshow'); pp.dataset.state = stopped ? 'play' : 'pause'; } }
  const stop = () => { stopped = true; clearTimeout(auto); syncPP(); };

  // ---------- кривые ----------
  const decay = (k, T) => t => (Math.exp(-k * t) - Math.exp(-k * T)) / (1 - Math.exp(-k * T));
  const fpx = () => el.frame.getBoundingClientRect().width / 1440;
  function sampled(node, T, delay, fn) {
    const n = Math.max(2, Math.round(T / 20)), kf = [];
    for (let i = 0; i <= n; i++) { const t = (i / n) * T / 1000, v = fn(t, i / n); kf.push({ offset: i / n, transform: `translate(${v.x}px,${v.y}px) rotate(${v.r}deg)` }); }
    return node.animate(kf, { duration: T, delay, easing: 'linear', fill: 'both' });
  }
  const fade = (n, delay, dur, y = 0) => n.animate([{ opacity: 0, transform: `translateY(${y}px)` }, { opacity: 1, transform: 'none' }], { duration: dur, delay, easing: 'cubic-bezier(.2,.75,.25,1)', fill: 'both' });

  // ---------- состояние ----------
  function paint(i) {
    const s = SL[i];
    doc.style.setProperty('--c', s.c); doc.style.setProperty('--accent', s.acc);
    el.name.innerHTML = `<span>${s.n1}</span><span>${s.n2}</span>`;
    el.spec.textContent = s.spec;
    el.pills.innerHTML = s.pills.map(p => `<li class="pill">${p}</li>`).join('');
    showPrice(i);
    $$('.dots button:not(.pp)').forEach((b, k) => b.setAttribute('aria-current', String(k === i)));
    document.body.dataset.slide = s.id;
  }

  // ---------- вход ----------
  function intro() {
    const f = fpx(), vw = innerWidth, vh = innerHeight;
    el.bloom.animate([{ opacity: 1, transform: 'scale(1.06)' }, { opacity: 0, transform: 'scale(.86)' }], { duration: 260, easing: 'cubic-bezier(.3,.6,.3,1)', fill: 'both' });
    fade(el.logo, 167, 300);
    el.links.forEach((a, i) => fade(a, 233 + 67 * i, 350, 6));
    const d1 = decay(5.5, 1);
    const r1 = el.w1.getBoundingClientRect(), r2 = el.w2.getBoundingClientRect();
    const s1 = -(r1.right) - 4, s2 = vw - r2.left + 4;
    sampled(el.w1, 1000, 233, t => ({ x: s1 * d1(t), y: 0, r: 0 }));
    sampled(el.w2, 1000, 300, t => ({ x: s2 * d1(t), y: 0, r: 0 }));
    const b = el.bowls[0], slow = decay(4.6, .9);
    const rs = b.small.getBoundingClientRect(), rb = b.big.getBoundingClientRect();
    const y0s = vh - rs.top + 10, y0b = vh - rb.top + 10;
    sampled(b.small, 900, 400, t => ({ x: 53 * f * slow(t), y: (y0s - 160 * f) * Math.exp(-14 * t) + 160 * f * slow(t), r: -8 + 6 * slow(t) }));
    sampled(b.big, 900, 430, t => ({ x: -25 * f * slow(t), y: (y0b - 60 * f) * Math.exp(-14 * t) + 60 * f * slow(t), r: -12 - 8 * slow(t) }));
    fade(el.para, 567, 420, 8);
    el.icons.forEach((n, i) => fade(n, 700 + 67 * i, 320, 6));
    fade(el.back, 733, 420, 14); fade(el.name, 733, 420, 14); fade(el.spec, 867, 420, 14); fade(el.price, 933, 420, 14);
    fade(el.pills, 967, 420, 14); fade(el.step, 1033, 420, 14); fade(el.cta, 1100, 420, 14);
    fade(el.dots, 1100, 420); fade(el.demo, 1100, 420);
    doc.classList.remove('pre');
  }

  // ---------- смена слайда ----------
  function go(dir) {
    if (busy) busy.finish();
    clearTimeout(auto);
    if (reduce) { const nx = (idx + dir + SL.length) % SL.length; paint(nx); el.bgA.style.setProperty('--bc', SL[nx].c); el.bgA.style.background = SL[nx].c; el.bowls[idx].small.classList.remove('on'); el.bowls[idx].big.classList.remove('on'); el.bowls[nx].small.classList.add('on'); el.bowls[nx].big.classList.add('on'); idx = nx; return; }
    const cur = idx, nxt = (idx + dir + SL.length) % SL.length, f = fpx(), vh = innerHeight;
    const o = el.bowls[cur], n = el.bowls[nxt], anims = [];
    const next = dir > 0;
    // 1. старая пара уходит
    [[o.small, 0, -50, -8, -8], [o.big, 15, 15, -12, 10]].forEach(([node, delay, side, rest, tilt]) => {
      const r = node.getBoundingClientRect();
      const out = next ? -(r.bottom + 40) : vh - r.top + 40;
      anims.push(sampled(node, 280, delay, (t, p) => { const q = Math.pow(p, 1.5); return { x: side * q, y: out * q, r: rest + tilt * p }; }));
    });
    // 2. новая пара поднимается
    n.small.classList.add('on'); n.big.classList.add('on');
    const e = decay(7.5, .75);
    [[n.small, 120, 53, -8, 6], [n.big, 150, -25, -12, -8]].forEach(([node, delay, dx, rest, dr]) => {
      const r = node.getBoundingClientRect();
      const start = next ? vh - r.top + 10 : -(r.bottom + 10);
      anims.push(sampled(node, 750, delay, t => ({ x: dx * f * e(t), y: start * e(t), r: rest + dr * e(t) })));
    });
    // 3. фон
    el.bgB.style.setProperty('--bc', SL[nxt].c);
    el.bgB.style.background = SL[nxt].c;
    anims.push(el.bgB.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 230, delay: 470, easing: 'ease-in-out', fill: 'both' }));
    let applied = false, tA, tB;
    const apply = () => { if (applied) return; applied = true; paint(nxt); };
    const finish = () => {
      clearTimeout(tA); clearTimeout(tB); apply();
      el.bgA.style.setProperty('--bc', SL[nxt].c); el.bgA.style.background = SL[nxt].c;
      anims.forEach(a => a.cancel());
      o.small.classList.remove('on'); o.big.classList.remove('on');
      idx = nxt; busy = null; schedule();
    };
    tA = setTimeout(apply, 470);
    tB = setTimeout(finish, 1030);
    busy = { finish };
  }
  function schedule() {
    clearTimeout(auto);
    if (reduce || !loaded || document.hidden || stopped || hold) return;
    auto = setTimeout(() => go(1), 2000);
  }
  const jump = i => { stop(); if (i === idx && !busy) return; if (busy) busy.finish(); const d = i > idx ? 1 : -1; if (Math.abs(i - idx) === 2) { go(d > 0 ? -1 : 1); } else go(d); };

  // ---------- управление ----------
  let sx = 0, sy = 0, down = false;
  el.hero.addEventListener('pointerdown', e => { if (e.target.closest('a,button,input')) return; stop(); down = true; sx = e.clientX; sy = e.clientY; clearTimeout(auto); });
  const up = e => {
    if (!down) return; down = false;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 40) { if (Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1); else schedule(); } else schedule();
  };
  el.hero.addEventListener('pointerup', up);
  el.hero.addEventListener('pointercancel', () => { down = false; schedule(); });
  // один жест = один слайд: шаг только после паузы в событиях колеса >= 200 мс (конец инерции тачпада);
  // щелчки мыши с паузой больше 200 мс считаются отдельными жестами
  let lastWheel = 0;
  el.hero.addEventListener('wheel', e => {
    if (stackedMQ.matches) return;
    e.preventDefault(); stop();
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(d) < 4) return;
    const now = performance.now(), fresh = now - lastWheel > 200;
    lastWheel = now;
    if (fresh) go(d > 0 ? 1 : -1);
  }, { passive: false });
  document.addEventListener('keydown', e => { if (e.key.startsWith('Arrow')) stop(); if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { if (!e.target.closest('input,select,textarea')) go(1); } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { if (!e.target.closest('input,select,textarea')) go(-1); } });
  $$('.dots button:not(.pp)').forEach((b, i) => b.addEventListener('click', () => jump(i)));
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearTimeout(auto); else schedule(); });
  if (pp) pp.addEventListener('click', () => { stopped = !stopped; syncPP(); if (!stopped) schedule(); else clearTimeout(auto); });
  $$('.info,.buy').forEach(n => { n.addEventListener('mouseenter', () => { hold = true; clearTimeout(auto); }); n.addEventListener('mouseleave', () => { hold = false; schedule(); }); n.addEventListener('focusin', () => { hold = true; clearTimeout(auto); }); n.addEventListener('focusout', () => { hold = false; schedule(); }); });
  function showPrice(i = idx) { el.price.textContent = '€' + (SL[i].price * qty).toFixed(2); }
  $('#minus').addEventListener('click', () => { stop(); qty = Math.max(1, qty - 1); el.qty.textContent = qty; showPrice(); });
  $('#plus').addEventListener('click', () => { stop(); qty = Math.min(9, qty + 1); el.qty.textContent = qty; showPrice(); });
  el.cta.addEventListener('click', () => {
    const s = SL[idx];
    if (window.PulpaCart) window.PulpaCart.add({ id: s.id, name: s.menu, price: s.price, qty, img: 'dish-' + s.id, opts: '' });
    location.href = 'order.html';
  });

  // ---------- старт ----------
  const imgs = [...new Set($$('.bowl i').map(i => getComputedStyle(i).backgroundImage.replace(/^url\(["']?|["']?\)$/g, '')))];
  const ready = Promise.all([document.fonts ? document.fonts.ready : 0, ...imgs.map(u => { const im = new Image(); im.src = u; return im.decode ? im.decode().catch(() => 0) : 0; })]);
  const start = () => {
    if (loaded) return; loaded = true;
    paint(0); el.bgA.style.setProperty('--bc', SL[0].c);
    el.bowls[0].small.classList.add('on'); el.bowls[0].big.classList.add('on');
    if (reduce) { doc.classList.remove('pre'); return; }
    intro(); setTimeout(schedule, 1030);
  };
  paint(0); syncPP(); el.bowls[0].small.classList.add('on'); el.bowls[0].big.classList.add('on');
  Promise.race([ready, new Promise(r => setTimeout(r, 2500))]).then(start);
  setTimeout(() => doc.classList.remove('pre'), 5000);
})();
