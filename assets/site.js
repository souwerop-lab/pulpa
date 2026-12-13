/* Pulpa: корзина, меню, блюда, сборка боула, заказ, бронь. Без зависимостей. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const eur = n => '€' + n.toFixed(2);
  const KEY = 'pulpa-cart', OKEY = 'pulpa-order';
  const read = (st, k, d) => { try { const v = st.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
  const write = (st, k, v) => { try { st.setItem(k, JSON.stringify(v)); } catch { /* приватный режим: корзина живёт до перезагрузки */ mem[k] = v; } };
  const mem = {};
  const getCart = () => read(localStorage, KEY, mem[KEY] || []);
  const setCart = c => { write(localStorage, KEY, c); badge(); };
  const count = c => c.reduce((n, i) => n + i.qty, 0);
  const subtotal = c => c.reduce((n, i) => n + i.qty * i.price, 0);
  const emailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
  const phoneOk = v => { const d = v.replace(/[\s()+-]/g, ''); return /^\d{9,15}$/.test(d); };

  function badge() {
    const n = count(getCart());
    $$('[data-badge]').forEach(b => { b.textContent = n; b.hidden = !n; });
    $$('[data-cart]').forEach(a => a.setAttribute('aria-label', `Order, ${n} ${n === 1 ? 'item' : 'items'}`));
  }
  let tt;
  function toast(msg) {
    const t = $('[data-toast]'); if (!t) return;
    t.textContent = msg; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2400);
  }
  function addItem(it) {
    const c = getCart(); const key = it.id + '|' + (it.opts || '');
    const f = c.find(x => x.key === key);
    if (f) f.qty = Math.min(20, f.qty + it.qty); else c.push({ key, ...it });
    setCart(c);
  }
  badge();
  window.PulpaCart = { add: addItem, badge };

  // ---------- проверка полей ----------
  const field = el => el.closest('.field');
  function mark(el, bad) { const f = field(el); if (f) f.classList.toggle('bad', bad); el.setAttribute('aria-invalid', bad ? 'true' : 'false'); }
  function validate(form, rules) {
    let first = null;
    for (const [name, test] of Object.entries(rules)) {
      const el = form.elements[name]; if (!el) continue;
      const bad = !test(el.value, el); mark(el, bad); if (bad && !first) first = el;
    }
    return first;
  }
  function live(form, rules) {
    form.addEventListener('input', e => { const t = e.target; if (rules[t.name] && field(t)?.classList.contains('bad')) mark(t, !rules[t.name](t.value, t)); });
    form.addEventListener('blur', e => { const t = e.target; if (rules[t.name] && t.value) mark(t, !rules[t.name](t.value, t)); }, true);
  }

  // ---------- карточки: «добавить» ----------
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-add]'); if (!b) return;
    addItem({ id: b.dataset.id, name: b.dataset.name, price: +b.dataset.price, qty: 1, img: b.dataset.img, opts: '' });
    toast(`Added: ${b.dataset.name}`);
    b.classList.add('done'); b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
    setTimeout(() => { b.classList.remove('done'); b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>'; }, 1400);
  });

  const page = document.body.dataset.page;

  // ---------- меню: фильтр ----------
  if (page === 'menu') {
    const chips = $$('[data-filter]'), cards = $$('.card[data-tags]'), cats = $$('.cat'), cnt = $('[data-count]'), empty = $('[data-empty]');
    const apply = f => {
      chips.forEach(c => c.setAttribute('aria-pressed', String(c.dataset.filter === f)));
      let n = 0;
      cards.forEach(c => { const show = f === 'all' || c.dataset.tags.split(' ').includes(f); c.hidden = !show; if (show) n++; });
      cats.forEach(c => { c.hidden = !$$('.card:not([hidden])', c).length; });
      cnt.textContent = f === 'all' ? `${n} items` : `${n} ${n === 1 ? 'item' : 'items'} · ${chips.find(c => c.dataset.filter === f).textContent}`;
      empty.hidden = n > 0;
    };
    chips.forEach(c => c.addEventListener('click', () => apply(c.dataset.filter)));
  }

  // ---------- страница блюда ----------
  const dish = $('[data-dish]');
  if (dish) {
    const form = $('[data-dish-form]', dish), out = $('[data-total]', dish), pout = $('[data-price-out]', dish), qtyEl = $('[data-qty]', dish);
    let qty = 1;
    const calc = () => {
      let u = +dish.dataset.price;
      const size = form.elements.size && form.elements.size.value;
      if (size === 'large') u += +dish.dataset.large;
      $$('input[name=addon]:checked', form).forEach(a => { u += +a.dataset.p; });
      return u;
    };
    const refresh = () => { const u = calc(); pout.textContent = eur(u); out.textContent = eur(u * qty); qtyEl.textContent = qty; };
    form.addEventListener('change', refresh);
    $$('[data-q]', dish).forEach(b => b.addEventListener('click', () => { qty = Math.max(1, Math.min(9, qty + (+b.dataset.q))); refresh(); }));
    form.addEventListener('submit', e => {
      e.preventDefault();
      const opts = [];
      if (form.elements.size && form.elements.size.value === 'large') opts.push('Large');
      $$('input[name=addon]:checked', form).forEach(a => opts.push(a.dataset.n));
      addItem({ id: dish.dataset.id, name: dish.dataset.name, price: calc(), qty, img: dish.dataset.img, opts: opts.join(' · ') });
      $('[data-added]', dish).hidden = false; toast(`Added: ${dish.dataset.name}`);
    });
    refresh();
  }

  // ---------- сборка боула ----------
  const build = $('[data-build]');
  if (build) {
    const D = build.dataset, base0 = +D.base, incl = +D.incl, extra = +D.extra, large = +D.large, max = +D.max;
    const st = { base: 'kiwi', size: 'regular', tops: [] };
    const prev = $('[data-preview]'), baseImg = $('[data-base-img]'), title = $('[data-title]'), price = $('[data-price]'), meta = $('[data-meta]'), barPrice = $('[data-bar-price]'), cnt = $('[data-count]'), hint = $('[data-hint]');
    const SLOTS = [[37, 30], [63, 30], [76, 45], [63, 59], [37, 59], [24, 45]];
    const baseBtns = $$('[data-base-id]'), topBtns = $$('[data-top]'), sizeBtns = $$('[data-size]');
    const baseInfo = id => baseBtns.find(b => b.dataset.baseId === id);
    const cost = () => base0 + (st.size === 'large' ? large : 0) + Math.max(0, st.tops.length - incl) * extra;
    const names = () => st.tops.map(t => topBtns.find(b => b.dataset.top === t).dataset.name);
    function render(anim) {
      const bi = baseInfo(st.base);
      build.dataset.theme = st.base;
      if (anim) { prev.classList.add('swap'); setTimeout(() => prev.classList.remove('swap'), 280); }
      baseImg.src = `assets/img/base-${st.base}.webp`;
      $$('.tp', prev).forEach(n => n.remove());
      st.tops.forEach((t, i) => {
        const im = document.createElement('img'); im.className = 'tp'; im.src = `assets/img/top-${t}.webp`; im.alt = '';
        const [x, y] = SLOTS[i]; im.style.left = x + '%'; im.style.top = y + '%'; im.style.zIndex = 2 + i;
        im.style.rotate = ((i * 53) % 40 - 20) + 'deg'; if (!anim || i < st.tops.length - 1) im.style.animation = 'none';
        prev.appendChild(im);
      });
      const kcal = Math.round((+bi.dataset.kcal) * (st.size === 'large' ? 1.35 : 1) + st.tops.reduce((n, t) => n + +topBtns.find(b => b.dataset.top === t).dataset.kcal, 0));
      const nm = bi.dataset.name.split(' ')[0];
      title.textContent = `${nm} bowl`;
      const gf = !st.tops.includes('granola');
      meta.textContent = `${st.size === 'large' ? 'Large 600 ml' : 'Regular 450 ml'} · about ${kcal} kcal · Vegan${gf ? ' · Gluten-free' : ''}`;
      price.textContent = barPrice.textContent = eur(cost());
      cnt.textContent = `${st.tops.length} of ${max}`;
      prev.setAttribute('aria-label', `${nm} bowl${st.tops.length ? ' with ' + names().join(', ').toLowerCase() : ' with no toppings'}`);
      baseBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.baseId === st.base)));
      sizeBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.size === st.size)));
      topBtns.forEach(b => { const on = st.tops.includes(b.dataset.top); b.setAttribute('aria-pressed', String(on)); b.disabled = !on && st.tops.length >= max; });
      const left = Math.max(0, incl - st.tops.length);
      hint.textContent = st.tops.length >= max ? `That is the maximum of ${max} toppings. Remove one to swap it.` : left ? `${left} of your ${incl} included ${incl === 1 ? 'topping' : 'toppings'} left. Add them below.` : `Each extra topping is ${eur(extra)}.`;
    }
    baseBtns.forEach(b => b.addEventListener('click', () => { st.base = b.dataset.baseId; render(true); }));
    sizeBtns.forEach(b => b.addEventListener('click', () => { st.size = b.dataset.size; render(); }));
    topBtns.forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.top, i = st.tops.indexOf(id);
      if (i >= 0) st.tops.splice(i, 1); else if (st.tops.length < max) st.tops.push(id);
      render(i < 0);
    }));
    $('[data-build-add]').addEventListener('click', () => {
      const bi = baseInfo(st.base);
      addItem({ id: 'custom', name: `Your ${bi.dataset.name.split(' ')[0].toLowerCase()} bowl`, price: cost(), qty: 1, img: `base-${st.base}`, opts: [st.size === 'large' ? 'Large' : 'Regular', ...names()].join(' · ') });
      $('[data-build-added]').hidden = false; toast('Your bowl is in the order');
    });
    render(false);
    const bb = $('[data-buybar]'), nx = document.querySelector('.sec.soft'); if (bb && nx) { const chk = () => bb.classList.toggle('off', nx.getBoundingClientRect().top < innerHeight - 90); addEventListener('scroll', chk, { passive: true }); addEventListener('resize', chk); chk(); }
  }

  // ---------- заказ ----------
  const order = $('[data-order]');
  if (order) {
    const el = { empty: $('[data-empty]', order), filled: $('[data-filled]', order), done: $('[data-done]', order), lines: $('[data-lines]', order), totals: $('[data-totals]', order), slots: $('[data-slots]', order), note: $('[data-slot-note]', order), slotErr: $('[data-slot-err]', order) };
    const form = $('[data-order-form]', order);
    let slot = null;
    const HOURS = d => (d === 0 || d === 6) ? [8 * 60 + 30, 16 * 60] : [7 * 60 + 30, 17 * 60];
    const hm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
    const dayName = d => d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
    function slotsFor() {
      const now = new Date(); let day = new Date(now), label = 'today';
      for (let k = 0; k < 8; k++) {
        const [o, c] = HOURS(day.getDay()); const nowM = day.toDateString() === now.toDateString() ? now.getHours() * 60 + now.getMinutes() + 15 : 0;
        const start = Math.max(o, Math.ceil(nowM / 10) * 10), list = [];
        for (let m = start; m <= c - 10; m += 10) list.push(m);
        if (list.length) { if (k === 1) label = 'tomorrow'; else if (k > 1) label = dayName(day); return { list, day, label }; }
        day = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
      }
      return { list: [], day, label: '' };
    }
    const S = slotsFor();
    function renderSlots() {
      el.slots.innerHTML = '';
      S.list.forEach(m => { const b = document.createElement('button'); b.type = 'button'; b.className = 'slot'; b.textContent = hm(m); b.setAttribute('aria-pressed', 'false'); b.addEventListener('click', () => { slot = m; $$('.slot', el.slots).forEach(x => x.setAttribute('aria-pressed', String(x === b))); el.slotErr.hidden = true; }); el.slots.appendChild(b); });
      el.note.textContent = S.label === 'today' ? `Pickup today, ${dayName(S.day)}. The earliest slot is 15 minutes from now.` : `We are closed for today. Pickup ${S.label === 'tomorrow' ? 'tomorrow, ' + dayName(S.day) : S.label}.`;
    }
    const lineHtml = (i, ctrl) => `<li class="line" data-key="${i.key}"><img src="assets/img/${i.img}.webp" alt="" width="76" height="76"><div><b>${i.name}</b>${i.opts ? `<small>${i.opts}</small>` : ''}${ctrl ? `<div class="qty"><button type="button" data-d="-1" aria-label="Fewer ${i.name}">−</button><output>${i.qty}</output><button type="button" data-d="1" aria-label="More ${i.name}">+</button></div>` : `<small>Qty ${i.qty}</small>`}</div><div class="lp">${eur(i.price * i.qty)}${ctrl ? `<button class="rm" type="button" data-rm>Remove</button>` : ''}</div></li>`;
    function draw() {
      const c = getCart(), o = read(sessionStorage, OKEY, null);
      el.done.hidden = true; el.empty.hidden = true; el.filled.hidden = true;
      if (!c.length) {
        if (o) { showDone(o); return; }
        el.empty.hidden = false; return;
      }
      el.filled.hidden = false;
      el.lines.innerHTML = c.map(i => lineHtml(i, true)).join('');
      const sub = subtotal(c), vat = sub - sub / 1.23;
      el.totals.innerHTML = `<dt>Subtotal (${count(c)} ${count(c) === 1 ? 'item' : 'items'})</dt><dd>${eur(sub)}</dd><dt>Includes VAT 23%</dt><dd>${eur(vat)}</dd><dt>Pickup</dt><dd>Free</dd><dt class="grand">Total</dt><dd class="grand">${eur(sub)}</dd>`;
    }
    el.lines.addEventListener('click', e => {
      const li = e.target.closest('.line'); if (!li) return; const c = getCart(), it = c.find(x => x.key === li.dataset.key); if (!it) return;
      const d = e.target.closest('[data-d]');
      if (d) { it.qty = Math.max(1, Math.min(20, it.qty + +d.dataset.d)); setCart(c); draw(); }
      if (e.target.closest('[data-rm]')) { setCart(c.filter(x => x !== it)); draw(); }
    });
    const rules = { name: v => v.trim().length >= 2, phone: v => phoneOk(v), email: v => emailOk(v) };
    live(form, rules);
    form.addEventListener('submit', e => {
      e.preventDefault();
      const bad = validate(form, rules); let slotBad = slot == null; el.slotErr.hidden = !slotBad;
      if (bad) { bad.focus(); return; }
      if (slotBad) { el.slots.scrollIntoView({ block: 'center' }); $('.slot', el.slots)?.focus(); return; }
      const c = getCart();
      const o = { id: 'PL-' + (1000 + Math.floor(Math.random() * 9000)), name: form.elements.name.value.trim(), slot: `${S.label === 'today' ? 'today' : S.label === 'tomorrow' ? 'tomorrow' : dayName(S.day)} at ${hm(slot)}`, total: subtotal(c), lines: c, email: form.elements.email.value.trim() };
      write(sessionStorage, OKEY, o); setCart([]); showDone(o); window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    function showDone(o) {
      el.filled.hidden = true; el.empty.hidden = true; el.done.hidden = false;
      $('[data-oid]', order).textContent = o.id;
      $('[data-done-msg]', order).textContent = `Thanks, ${o.name}. Your order is for pickup ${o.slot}. Total ${eur(o.total)}, to pay at the counter. A receipt would go to ${o.email}.`;
      $('[data-done-lines]', order).innerHTML = o.lines.map(i => lineHtml(i, false)).join('');
    }
    $('[data-again]', order).addEventListener('click', () => { try { sessionStorage.removeItem(OKEY); } catch { } delete mem[OKEY]; draw(); });
    renderSlots(); draw();
  }

  // ---------- Visit: часы и бронь ----------
  const hours = $('[data-hours]');
  if (hours) {
    const d = new Date(), wd = d.getDay();
    $$('tr', hours).forEach(r => { if (r.dataset.days.split(',').includes(String(wd))) r.classList.add('today'); });
    const [o, c] = (wd === 0 || wd === 6) ? [8.5, 16] : [7.5, 17], h = d.getHours() + d.getMinutes() / 60;
    const f = x => String(Math.floor(x)).padStart(2, '0') + ':' + String(Math.round((x % 1) * 60)).padStart(2, '0');
    $('[data-open]').textContent = h >= o && h < c ? `Open now. We close at ${f(c)}.` : h < o ? `Closed. We open today at ${f(o)}.` : 'Closed for today. We open again tomorrow morning.';
  }
  const book = $('[data-book-form]');
  if (book) {
    const date = book.elements.date, time = book.elements.time;
    const iso = x => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
    const today = new Date(); date.min = iso(today);
    const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1); date.value = iso(tomorrow);
    function times() {
      const dv = date.value ? new Date(date.value + 'T12:00:00') : tomorrow, wd = dv.getDay(), [o, c] = (wd === 0 || wd === 6) ? [8.5, 15] : [7.5, 16];
      const isToday = iso(dv) === iso(today), nowH = today.getHours() + today.getMinutes() / 60 + .5; const cur = time.value;
      time.innerHTML = '<option value="">Choose a time</option>';
      for (let t = o; t <= c; t += .5) { if (isToday && t < nowH) continue; const s = String(Math.floor(t)).padStart(2, '0') + ':' + (t % 1 ? '30' : '00'); time.insertAdjacentHTML('beforeend', `<option value="${s}">${s}</option>`); }
      if ([...time.options].some(x => x.value === cur)) time.value = cur;
    }
    times(); date.addEventListener('change', times);
    const rules = { date: v => !!v && v >= iso(today), time: v => !!v, name: v => v.trim().length >= 2, email: v => emailOk(v), phone: v => !v.trim() || phoneOk(v) };
    live(book, rules);
    const done = $('[data-book-done]');
    book.addEventListener('submit', e => {
      e.preventDefault(); const bad = validate(book, rules); if (bad) { bad.focus(); return; }
      const dv = new Date(date.value + 'T12:00:00'), n = book.elements.guests.value;
      $('[data-book-msg]').textContent = `${book.elements.name.value.trim()}, a table for ${n} on ${dv.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })} at ${time.value} is requested. We hold it for 15 minutes. A confirmation would go to ${book.elements.email.value.trim()}.`;
      book.hidden = true; done.hidden = false; done.scrollIntoView({ block: 'center' });
    });
    $('[data-book-edit]').addEventListener('click', () => { done.hidden = true; book.hidden = false; book.elements.date.focus(); });
  }

  // ---------- Club ----------
  const club = $('[data-club-form]');
  if (club) {
    const rules = { name: v => v.trim().length >= 2, email: v => emailOk(v) }; live(club, rules);
    club.addEventListener('submit', e => {
      e.preventDefault(); const bad = validate(club, rules), ag = club.elements.agree.checked; $('[data-agree-err]').hidden = ag;
      if (bad) { bad.focus(); return; } if (!ag) { club.elements.agree.focus(); return; }
      $('[data-club-msg]').textContent = `Welcome, ${club.elements.name.value.trim()}. Your first stamp is waiting at the counter. A welcome note would go to ${club.elements.email.value.trim()}.`;
      club.hidden = true; $('[data-club-done]').hidden = false;
    });
  }
  // ---------- согласие на cookies и карта Google ----------
  (() => {
    const CK = 'pulpa-consent';
    let mem = null;
    const get = () => { try { const v = localStorage.getItem(CK); return v ? JSON.parse(v) : mem; } catch { return mem; } };
    const set = v => { mem = v; try { localStorage.setItem(CK, JSON.stringify(v)); } catch { /* приватный режим */ } };
    const bar = $('[data-consent-bar]');
    const frame = $('[data-map-frame]'), ph = $('[data-map-ph]');
    const sync = () => {
      const c = get();
      if (bar) bar.hidden = !!c;
      if (!frame) return;
      const on = !!(c && c.maps), has = frame.querySelector('iframe');
      if (on && !has) {
        const f = document.createElement('iframe');
        f.src = frame.dataset.src; f.loading = 'lazy'; f.referrerPolicy = 'no-referrer-when-downgrade';
        f.title = 'Map: Pulpa on Rua das Flores, Lisbon'; f.allowFullscreen = true;
        frame.appendChild(f);
      } else if (!on && has) has.remove();
      frame.hidden = !on; if (ph) ph.hidden = on;
    };
    $$('[data-consent]').forEach(b => b.addEventListener('click', () => { set({ maps: b.dataset.consent === 'all' }); sync(); }));
    const show = $('[data-map-show]'); if (show) show.addEventListener('click', () => { set({ maps: true }); sync(); });
    $$('[data-consent-open]').forEach(b => b.addEventListener('click', () => { if (bar) { bar.hidden = false; const f = $('button', bar); if (f) f.focus(); } }));
    sync();
  })();
})();
