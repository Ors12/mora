/* Mora Magic KFT. – frontend */
(function () {
  'use strict';

  /* ---------- preloader ---------- */
  window.addEventListener('load', () => document.querySelector('.preloader')?.classList.add('hide'));
  setTimeout(() => document.querySelector('.preloader')?.classList.add('hide'), 2500);

  document.getElementById('year').textContent = new Date().getFullYear();

  /* ---------- navbar shadow + sticky button ---------- */
  const nav = document.querySelector('.main-nav');
  const sticky = document.querySelector('.sticky-book');
  const onScroll = () => {
    nav.classList.toggle('scrolled', window.scrollY > 50);
    const booking = document.getElementById('booking').getBoundingClientRect();
    const inBooking = booking.top < window.innerHeight && booking.bottom > 0;
    sticky.classList.toggle('show', window.scrollY > 500 && !inBooking);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // close mobile menu after click
  document.querySelectorAll('#menu .nav-link').forEach(link => link.addEventListener('click', () => {
    const menu = document.getElementById('menu');
    if (menu.classList.contains('show')) bootstrap.Collapse.getOrCreateInstance(menu).hide();
  }));

  // active link on scroll
  const sections = ['about', 'mora', 'team', 'booking', 'contact'].map(id => document.getElementById(id));
  const links = document.querySelectorAll('#menu .nav-link');
  window.addEventListener('scroll', () => {
    let current = '';
    sections.forEach(s => { if (s.getBoundingClientRect().top < 120) current = s.id; });
    links.forEach(l => l.classList.toggle('active', l.getAttribute('href') === '#' + current));
  }, { passive: true });

  /* ---------- hero slider ---------- */
  const slides = document.querySelectorAll('.hero-slide');
  const dots = document.querySelectorAll('.hero-dots button');
  let slide = 0, timer;
  const show = i => {
    slides[slide].classList.remove('active'); dots[slide].classList.remove('active');
    slide = (i + slides.length) % slides.length;
    slides[slide].classList.add('active'); dots[slide].classList.add('active');
  };
  const auto = () => { clearInterval(timer); timer = setInterval(() => show(slide + 1), 6000); };
  dots.forEach((d, i) => d.addEventListener('click', () => { show(i); auto(); }));
  auto();

  /* ---------- reveal on scroll ---------- */
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('visible'); io.unobserve(e.target); }
  }), { threshold: 0.12 });
  document.querySelectorAll('.reveal').forEach(el => io.observe(el));

  /* ---------- booking calendar ---------- */
  // Rendelési idő: hétfő és szerda 9–17, péntek 9–15 (az utolsó időpont 30 perccel zárás előtt)
  const HOURS = { 1: [9, 17], 3: [9, 17], 5: [9, 15] };
  const STORE = 'moraBookings';

  const calendarEl = document.getElementById('calendar');
  const monthYearEl = document.getElementById('monthYear');
  const timesEl = document.getElementById('times');
  const summaryEl = document.getElementById('summary');
  const msgEl = document.getElementById('formMsg');
  const btn = document.getElementById('bookBtn');

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const firstMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  let viewMonth = new Date(firstMonth);
  let selectedDate = null, selectedTime = null;

  let bookings = {};
  try { bookings = JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { bookings = {}; }
  const saveBookings = () => { try { localStorage.setItem(STORE, JSON.stringify(bookings)); } catch (e) {} };

  const pad = n => String(n).padStart(2, '0');
  const toKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  function slotsFor(date) {
    const h = HOURS[date.getDay()];
    if (!h) return [];
    const out = [];
    for (let t = h[0] * 60; t < h[1] * 60; t += 30) out.push(`${pad(Math.floor(t / 60))}:${pad(t % 60)}`);
    return out;
  }

  function slotInPast(date, time) {
    const [hh, mm] = time.split(':').map(Number);
    const d = new Date(date); d.setHours(hh, mm, 0, 0);
    return d.getTime() < Date.now() + 60 * 60 * 1000; // legalább 1 órával előre
  }

  function freeSlots(date) {
    const key = toKey(date);
    return slotsFor(date).filter(t => !slotInPast(date, t) && !(bookings[key] && bookings[key][t]));
  }

  function renderCalendar() {
    calendarEl.innerHTML = '';
    const y = viewMonth.getFullYear(), m = viewMonth.getMonth();
    monthYearEl.textContent = viewMonth.toLocaleDateString('hu-HU', { year: 'numeric', month: 'long' });
    document.getElementById('prevMonth').disabled = viewMonth <= firstMonth;

    const offset = (new Date(y, m, 1).getDay() + 6) % 7;
    const days = new Date(y, m + 1, 0).getDate();
    for (let i = 0; i < offset; i++) {
      const e = document.createElement('div'); e.className = 'day empty'; calendarEl.appendChild(e);
    }
    for (let d = 1; d <= days; d++) {
      const date = new Date(y, m, d);
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'day';
      el.textContent = d;
      const open = date >= today && freeSlots(date).length > 0;
      if (open) {
        el.classList.add('open');
        el.addEventListener('click', () => selectDate(date, el));
      } else {
        el.classList.add('disabled');
        el.disabled = true;
      }
      if (selectedDate && toKey(selectedDate) === toKey(date)) el.classList.add('selected');
      calendarEl.appendChild(el);
    }
  }

  function selectDate(date, el) {
    selectedDate = date; selectedTime = null;
    calendarEl.querySelectorAll('.day').forEach(d => d.classList.remove('selected'));
    el.classList.add('selected');
    renderTimes(); updateSummary();
  }

  function renderTimes() {
    timesEl.innerHTML = '';
    if (!selectedDate) { timesEl.innerHTML = '<p class="hint">Előbb válasszon egy napot.</p>'; return; }
    const key = toKey(selectedDate);
    slotsFor(selectedDate).forEach(t => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'time';
      el.textContent = t;
      if (slotInPast(selectedDate, t) || (bookings[key] && bookings[key][t])) {
        el.classList.add('full'); el.disabled = true;
      } else {
        el.addEventListener('click', () => {
          timesEl.querySelectorAll('.time').forEach(x => x.classList.remove('selected'));
          el.classList.add('selected'); selectedTime = t; updateSummary();
        });
      }
      if (t === selectedTime) el.classList.add('selected');
      timesEl.appendChild(el);
    });
  }

  function updateSummary() {
    if (!selectedDate) { summaryEl.textContent = 'Még nincs kiválasztott időpont.'; return; }
    const day = selectedDate.toLocaleDateString('hu-HU', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });
    summaryEl.innerHTML = `<i class="fa-regular fa-calendar"></i> ${day}${selectedTime ? ' · <strong>' + selectedTime + '</strong>' : ' · válasszon időpontot'}`;
  }

  document.getElementById('prevMonth').addEventListener('click', () => { viewMonth.setMonth(viewMonth.getMonth() - 1); renderCalendar(); });
  document.getElementById('nextMonth').addEventListener('click', () => { viewMonth.setMonth(viewMonth.getMonth() + 1); renderCalendar(); });

  function setMsg(text, type) { msgEl.textContent = text; msgEl.className = 'form-msg ' + (type || ''); }

  btn.addEventListener('click', async () => {
    const name = document.getElementById('name').value.trim();
    const email = document.getElementById('email').value.trim();
    const phone = document.getElementById('phone').value.trim();
    const treatment = document.getElementById('treatment').value;

    if (!selectedDate || !selectedTime) return setMsg('Kérjük, válasszon napot és időpontot.', 'err');
    if (!name || !email || !phone) return setMsg('Kérjük, töltse ki a nevet, e-mailt és telefonszámot.', 'err');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setMsg('Kérjük, érvényes e-mail címet adjon meg.', 'err');

    const date = toKey(selectedDate);
    btn.disabled = true; setMsg('Küldés folyamatban…');

    try {
      const res = await fetch('/api/book', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, phone, date, time: selectedTime, treatment })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Hiba történt.');

      if (!bookings[date]) bookings[date] = {};
      bookings[date][selectedTime] = true;
      saveBookings();

      setMsg(`Köszönjük, ${name}! Foglalását rögzítettük (${date}, ${selectedTime}). A visszaigazolást e-mailben küldtük.`, 'ok');
      selectedTime = null;
      renderCalendar(); renderTimes(); updateSummary();
    } catch (err) {
      setMsg('A foglalást most nem sikerült elküldeni. Kérjük, próbálja újra, vagy hívjon minket: +36 30 000 0000.', 'err');
      console.error(err);
    } finally {
      btn.disabled = false;
    }
  });

  renderCalendar();
})();
