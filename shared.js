/* Barbershop Barcode – обща логика на демото (услуги, часове, записване).
   Всичко се пази само в браузъра (localStorage). Нищо не се изпраща. */
(function () {
  // Цените са от ценоразписа на салона. Времетраенето е примерно.
  const SERVICES = [
    { id: 'kosa', name: 'Коса', eur: 13, bgn: '25,42', min: 30, main: true },
    { id: 'kosa-sh', name: 'Коса + шейвър', eur: 15, bgn: '29,33', min: 40, main: true },
    { id: 'brada', name: 'Брада', eur: 8, bgn: '15,64', min: 20, main: true },
    { id: 'kosa-brada', name: 'Коса и брада', eur: 18, bgn: '35,20', min: 50, main: true },
    { id: 'vezhdi', name: 'Вежди', eur: 3, bgn: '5,86', min: 10 },
    { id: 'maska', name: 'Кола маска', eur: 3, bgn: '5,86', min: 10 },
    { id: 'izmivane', name: 'Измиване', eur: 3, bgn: '5,86', min: 10 },
    { id: 'zhensko', name: 'Женско', eur: 21, bgn: '41,07', min: 45, main: true },
    { id: 'kombo', name: 'Комбо', eur: 25, bgn: '48,89', min: 60, main: true }
  ];
  const BARBERS = [
    { id: 'b1', name: 'Бръснар 1' },
    { id: 'b2', name: 'Бръснар 2' }
  ];
  const OPEN = 10 * 60, CLOSE = 19 * 60, STEP = 30; // примерно работно време
  const DAYS = ['неделя', 'понеделник', 'вторник', 'сряда', 'четвъртък', 'петък', 'събота'];
  const DAYS_S = ['нд', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
  const MONTHS = ['януари', 'февруари', 'март', 'април', 'май', 'юни', 'юли', 'август', 'септември', 'октомври', 'ноември', 'декември'];
  const NAMES = ['Георги', 'Иван', 'Димитър', 'Николай', 'Петър', 'Стефан', 'Мартин', 'Александър', 'Калоян', 'Христо', 'Виктор', 'Борис', 'Даниел', 'Емил', 'Тодор'];

  const pad = n => String(n).padStart(2, '0');
  const key = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const parse = k => { const p = k.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); };
  const time = m => pad(Math.floor(m / 60)) + ':' + pad(m % 60);
  const svc = id => SERVICES.find(s => s.id === id);
  const barber = id => BARBERS.find(b => b.id === id);
  const block = min => Math.ceil(min / STEP) * STEP;
  const todayKey = () => key(new Date());
  const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function dayLabel(k, short) {
    const d = parse(k), t = todayKey();
    const tm = new Date(); tm.setDate(tm.getDate() + 1);
    const base = short ? DAYS_S[d.getDay()] + ', ' + d.getDate() + ' ' + MONTHS[d.getMonth()].slice(0, 3) + '.'
      : DAYS[d.getDay()] + ', ' + d.getDate() + ' ' + MONTHS[d.getMonth()];
    if (k === t) return 'днес, ' + d.getDate() + ' ' + MONTHS[d.getMonth()];
    if (k === key(tm)) return 'утре, ' + d.getDate() + ' ' + MONTHS[d.getMonth()];
    return base;
  }

  function rng(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; }
    let a = h >>> 0;
    return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }

  // Примерни часове, за да не е празен графикът. Еднакви при всяко отваряне.
  function seed(k) {
    if (parse(k).getDay() === 0) return [];
    const out = [], mains = SERVICES.filter(s => s.main);
    BARBERS.forEach(b => {
      const r = rng(k + b.id); let t = OPEN;
      while (t < CLOSE) {
        if (r() < 0.42) {
          const s = mains[Math.floor(r() * mains.length)], dur = block(s.min);
          if (t + dur <= CLOSE) out.push({
            id: 's-' + k + '-' + b.id + '-' + t, date: k, start: t, dur: dur, barber: b.id, services: [s.id],
            name: NAMES[Math.floor(r() * NAMES.length)] + ' ' + 'АБВГДИКМНПРСТ'[Math.floor(r() * 13)] + '.',
            phone: '088• ••• •' + pad(Math.floor(r() * 100)), status: 'confirmed', source: r() < 0.6 ? 'online' : 'phone'
          });
          t += dur;
        } else t += STEP;
      }
    });
    return out;
  }

  const get = (k, def) => { try { return JSON.parse(localStorage.getItem(k)) || def; } catch (e) { return def; } };
  const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  const mine = () => get('bc_bookings', []);

  function list(k) {
    const st = get('bc_status', {});
    return seed(k).concat(mine().filter(b => b.date === k))
      .map(b => Object.assign({}, b, st[b.id] ? { status: st[b.id] } : {}))
      .sort((a, b) => a.start - b.start);
  }
  function pending() {
    const st = get('bc_status', {});
    return mine().map(b => Object.assign({}, b, st[b.id] ? { status: st[b.id] } : {}))
      .filter(b => b.status === 'new' && b.date >= todayKey())
      .sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
  }
  function isFree(k, barberId, start, dur, day) {
    if (k < todayKey() || parse(k).getDay() === 0) return false;
    if (start < OPEN || start + dur > CLOSE) return false;
    if (k === todayKey() && start <= nowMin()) return false;
    return !(day || list(k)).some(b => b.status !== 'cancelled' && b.barber === barberId && b.start < start + dur && start < b.start + b.dur);
  }
  // Свободни начални часове за дадена продължителност. barberId може да е 'any'.
  function slots(k, dur, barberId) {
    const day = list(k), out = [];
    const who = barberId === 'any' ? BARBERS.map(b => b.id) : [barberId];
    for (let t = OPEN; t + dur <= CLOSE; t += STEP) {
      const b = who.find(id => isFree(k, id, t, dur, day));
      if (b) out.push({ start: t, barber: b });
    }
    return out;
  }
  function add(b) {
    const all = mine(); b.id = 'u-' + Date.now(); b.created = Date.now();
    all.push(b); set('bc_bookings', all); return b;
  }
  function setStatus(id, status) { const st = get('bc_status', {}); st[id] = status; set('bc_status', st); }
  function total(ids) {
    return ids.map(svc).filter(Boolean).reduce((a, s) => ({ eur: a.eur + s.eur, min: a.min + s.min }), { eur: 0, min: 0 });
  }
  function reset() { try { localStorage.removeItem('bc_bookings'); localStorage.removeItem('bc_status'); } catch (e) { } }

  // Лента „демо“: скриване на жълтите примерни полета
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-toggle-smp]'); if (!t) return;
    const off = document.body.classList.toggle('nosmp');
    t.textContent = off ? 'Покажи примерните полета' : 'Скрий примерните полета';
  });

  window.BC = { SERVICES, BARBERS, OPEN, CLOSE, STEP, DAYS, DAYS_S, MONTHS, key, parse, time, svc, barber, block, todayKey, nowMin, esc, dayLabel, list, pending, isFree, slots, add, setStatus, total, reset };
})();
