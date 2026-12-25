/**
 * Ignis Tracker — приложение.
 * Профессии → навыки → продажи с КД. Календарь, обзор, аналитика, экспорт/импорт.
 */
import { CONFIG, PALETTE, PROF_ICONS, SKILL_ICONS, SKILL_COLORS } from './config.js';
import { esc, escAttr, safeId, genId, fmtMs, fmtMoney, fmtDate, fmtTime, dayKey, download } from './utils.js';
import { Storage } from './storage.js';
import { countUp, cascade, ripple, pulse, toast, chime, buzz } from './motion.js';

const $ = (id) => document.getElementById(id);

/* ================= Состояние ================= */

const storage = new Storage();
let state = storage.load() || storage.defaultState();
let view = 'dashboard';
let activeProfId = null;
let calMonth = new Date(); // первый день текущего месяца
let timerId = null;
let readySnap = '';

/* ================= Тема ================= */

function applyTheme(t) {
  document.documentElement.setAttribute('data-theme', t);
  const meta = $('metaTheme');
  if (meta) meta.content = t === 'light' ? '#f6f4f0' : '#0a0a0f';
}

function currentTheme() {
  return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
}

$('btnTheme').addEventListener('click', () => {
  const next = currentTheme() === 'light' ? 'dark' : 'light';
  state.theme = next;
  storage.save(state);
  applyTheme(next);
  toast(next === 'light' ? 'Светлая тема' : 'Тёмная тема');
});

/* ================= Навигация ================= */

function setView(next, profId = null) {
  view = next;
  if (profId !== null) activeProfId = profId;
  document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
  const el = $(`view${next[0].toUpperCase() + next.slice(1)}`);
  if (el) el.classList.add('active');
  document.querySelectorAll('.nav-item').forEach((n) =>
    n.classList.toggle('active', n.dataset.tab === next));
  $('btnBack').classList.toggle('hidden', next !== 'profession');
  $('headerTitle').textContent = next === 'profession'
    ? (getProf(activeProfId)?.name || CONFIG.name)
    : CONFIG.name;
  $('fab').classList.toggle('hidden', !['dashboard', 'profession'].includes(next));
  $('contentRoot').scrollTop = 0;
  render();
}

function render() {
  switch (view) {
    case 'dashboard': renderDashboard(); break;
    case 'profession': renderSkills(); break;
    case 'insights': renderInsights(); break;
    case 'calendar': renderCalendar(); break;
    case 'analytics': renderAnalytics(); break;
  }
}

/* ================= Дашборд ================= */

function getProf(id) { return state.professions.find((p) => p.id === id); }
function skillState(id) { return state.skills[id] || { readyAt: null, sales: [] }; }
function isReady(skill) {
  const st = skillState(skill.id);
  return !st.readyAt || Date.now() >= st.readyAt;
}

function profIncome(p) {
  return p.skills.reduce((sum, s) =>
    sum + skillState(s.id).sales.reduce((a, x) => a + (x.sum || 0), 0), 0);
}

function renderDashboard() {
  const grid = $('profGrid');
  const empty = $('profEmpty');
  grid.innerHTML = '';
  empty.classList.toggle('hidden', state.professions.length > 0);

  const cards = state.professions.map((p) => {
    const ready = p.skills.filter(isReady).length;
    const income = profIncome(p);
    const sales = p.skills.reduce((a, s) => a + skillState(s.id).sales.length, 0);
    const el = document.createElement('div');
    el.className = 'card prof-card';
    el.style.setProperty('--prof-color', p.color);
    el.innerHTML = `
      <div class="prof-head">
        <div class="prof-icon">${PROF_ICONS[p.icon] || PROF_ICONS.anvil}</div>
        <div style="flex:1;min-width:0">
          <div class="prof-name">${esc(p.name)}</div>
          ${p.desc ? `<div class="prof-desc">${esc(p.desc)}</div>` : ''}
        </div>
      </div>
      <div class="prof-stats">
        <div class="prof-stat"><b class="ok">${ready}</b><span>готово</span></div>
        <div class="prof-stat"><b>${p.skills.length - ready}</b><span>на КД</span></div>
        <div class="prof-stat"><b>${sales}</b><span>продаж</span></div>
        <div class="prof-stat"><b class="em">${fmtMoney(income)}</b><span>доход ${CONFIG.currency}</span></div>
      </div>`;
    el.addEventListener('click', () => setView('profession', p.id));
    el.addEventListener('contextmenu', (e) => { e.preventDefault(); openProfSheet(p); });
    return el;
  });
  grid.append(...cards);
  cascade([...grid.children], 80);
}

/* ================= Навыки ================= */

const RING_C = 2 * Math.PI * 18; // радиус кольца 18

function renderSkills() {
  const list = $('skillList');
  const empty = $('skillEmpty');
  const prof = getProf(activeProfId);
  list.innerHTML = '';
  if (!prof) { setView('dashboard'); return; }
  empty.classList.toggle('hidden', prof.skills.length > 0);

  const cards = prof.skills.map((skill) => {
    const st = skillState(skill.id);
    const ready = isReady(skill);
    const color = SKILL_COLORS[skill.icon] || '#f5a524';
    const el = document.createElement('div');
    el.className = `card skill-card${ready ? ' ready' : ''}`;
    el.dataset.skill = safeId(skill.id);
    el.style.setProperty('--skill-color', color);
    const lastSale = st.sales.length ? st.sales[st.sales.length - 1] : null;
    el.innerHTML = `
      <div class="skill-icon">${SKILL_ICONS[skill.icon] || SKILL_ICONS.star}</div>
      <div class="skill-body">
        <div class="skill-name">${esc(skill.name)}</div>
        <div class="skill-meta ${ready ? 'ready-t' : 'cooking'}" data-role="meta">
          ${ready ? 'Готово к продаже' : fmtMs((st.readyAt || 0) - Date.now())}
        </div>
        ${lastSale ? `<div class="skill-meta" style="color:var(--text-3)">последняя: ${fmtDate(lastSale.at)} · ${fmtMoney(lastSale.sum)} ${CONFIG.currency}</div>` : ''}
      </div>
      <div class="cd-ring ${ready ? 'full' : ''}" data-role="ring">
        <svg viewBox="0 0 44 44">
          <circle class="track" cx="22" cy="22" r="18" fill="none" stroke-width="3.5"/>
          <circle class="bar" cx="22" cy="22" r="18" fill="none" stroke-width="3.5"
            stroke-dasharray="${RING_C}" stroke-dashoffset="${ready ? 0 : RING_C * 0.5}"/>
        </svg>
        <div class="cd-ring-label" data-role="ring-label">${ready ? '✓' : ''}</div>
      </div>`;
    el.addEventListener('click', () => openSaleSheet(prof, skill));
    el.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      confirmSheet(`Удалить навык «${skill.name}»?`, () => deleteSkill(prof, skill));
    });
    return el;
  });
  list.append(...cards);
  cascade([...list.children], 70);
  updateRings();
}

/* ================= Таймер КД ================= */

function startTimer() {
  if (timerId) clearInterval(timerId);
  timerId = setInterval(() => tick(), 1000);
}

/** Плавный ход колец прогресса и текста остатка (без пересборки DOM) */
function updateRings() {
  const prof = getProf(activeProfId);
  if (!prof) return;
  const totalMs = prof.cdHours * 3600 * 1000;
  document.querySelectorAll('.skill-card').forEach((el) => {
    const skill = prof.skills.find((s) => s.id === el.dataset.skill);
    if (!skill) return;
    const st = skillState(skill.id);
    const ready = isReady(skill);
    const ring = el.querySelector('[data-role="ring"]');
    const bar = ring?.querySelector('.bar');
    const meta = el.querySelector('[data-role="meta"]');
    if (ready) {
      ring?.classList.add('full');
      if (bar) bar.style.strokeDashoffset = 0;
      if (meta) { meta.textContent = 'Готово к продаже'; meta.className = 'skill-meta ready-t'; }
      return;
    }
    const left = (st.readyAt || 0) - Date.now();
    const frac = Math.max(0, Math.min(1, left / totalMs));
    if (bar) bar.style.strokeDashoffset = RING_C * (1 - frac);
    if (meta) { meta.textContent = fmtMs(left); meta.className = 'skill-meta cooking'; }
  });
}

function tick(force = false) {
  const snap = state.professions.flatMap((p) =>
    p.skills.map((s) => `${s.id}:${isReady(s) ? 1 : 0}`)).join('|');
  if (snap === readySnap && !force) {
    if (view === 'profession') updateRings(); // точечное обновление без пересборки DOM
    return;
  }
  const prev = readySnap;
  readySnap = snap;
  if (view === 'profession') {
    renderSkills();
    // Пульс только у карточек, сменивших статус
    if (prev) {
      document.querySelectorAll('.skill-card').forEach((el) => {
        const before = prev.split('|').includes(`${el.dataset.skill}:1`);
        const now = snap.split('|').includes(`${el.dataset.skill}:1`);
        if (before !== now) pulse(el, now);
      });
    }
  }
  // Сигналы «КД готов» — из любой вкладки приложения
  if (prev && !force) {
    const becameReady = snap.split('|').filter((x) => x.endsWith(':1'))
      .filter((x) => !prev.includes(x));
    if (becameReady.length) {
      chime();
      buzz([90, 60, 90]);
      const readyIds = becameReady.map((x) => x.split(':')[0]);
      const first = state.professions.flatMap((p) =>
        p.skills.map((s) => ({ p, s }))).find(({ s }) => readyIds.includes(s.id));
      if (first) {
        const more = becameReady.length > 1 ? ` и ещё ${becameReady.length - 1}` : '';
        toast(`«${first.s.name}» готов к продаже${more}`, { duration: 5000 });
      }
    }
  }
}

/* ================= Ситы ================= */

let overlayAction = null;

function openOverlay() { $('overlay').classList.add('open'); }
function closeOverlay() { $('overlay').classList.remove('open'); document.querySelectorAll('.sheet.open').forEach((s) => s.classList.remove('open')); }

function openSheet(id) {
  closeOverlay();
  openOverlay();
  $(id).classList.add('open');
}

$('overlay').addEventListener('click', closeOverlay);

/* --- Профессия --- */
let profForm = { icon: 'anvil', color: PALETTE[0], editing: null };

function buildPickers() {
  const iconBox = $('profIcons');
  iconBox.innerHTML = '';
  for (const [name, svg] of Object.entries(PROF_ICONS)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'icon-pick';
    b.dataset.icon = name;
    b.innerHTML = svg;
    b.addEventListener('click', () => {
      profForm.icon = name;
      iconBox.querySelectorAll('.icon-pick').forEach((x) => x.classList.toggle('selected', x === b));
    });
    iconBox.appendChild(b);
  }
  const pal = $('profPalette');
  pal.innerHTML = '';
  for (const c of PALETTE) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'swatch';
    b.style.background = c;
    b.style.color = c;
    b.dataset.color = c;
    b.addEventListener('click', () => {
      profForm.color = c;
      pal.querySelectorAll('.swatch').forEach((x) => x.classList.toggle('selected', x === b));
    });
    pal.appendChild(b);
  }
}

function openProfSheet(prof = null) {
  profForm.editing = prof;
  profForm.icon = prof?.icon || 'anvil';
  profForm.color = prof?.color || PALETTE[0];
  $('sheetProfTitle').textContent = prof ? 'Редактировать профессию' : 'Новая профессия';
  $('profName').value = prof?.name || '';
  $('profDesc').value = prof?.desc || '';
  $('profCd').value = prof?.cdHours || CONFIG.defaultCdHours;
  $('profIcons').querySelectorAll('.icon-pick').forEach((x) =>
    x.classList.toggle('selected', x.dataset.icon === profForm.icon));
  $('profPalette').querySelectorAll('.swatch').forEach((x) =>
    x.classList.toggle('selected', x.dataset.color === profForm.color));
  openSheet('sheetProf');
  setTimeout(() => $('profName').focus(), 350);
}

$('profSave').addEventListener('click', () => {
  const name = $('profName').value.trim();
  if (!name) { toast('Введи название профессии'); return; }
  const cd = Math.min(9999, Math.max(1, Number($('profCd').value) || CONFIG.defaultCdHours));
  if (profForm.editing) {
    const p = profForm.editing;
    p.name = name.slice(0, CONFIG.limits.name);
    p.desc = $('profDesc').value.trim().slice(0, CONFIG.limits.desc);
    p.icon = profForm.icon;
    p.color = profForm.color;
    p.cdHours = cd;
    toast('Профессия обновлена');
  } else {
    state.professions.push({
      id: genId(), name: name.slice(0, CONFIG.limits.name),
      desc: $('profDesc').value.trim().slice(0, CONFIG.limits.desc),
      icon: profForm.icon, color: profForm.color, cdHours: cd, skills: [],
    });
    toast('Профессия создана');
  }
  storage.save(state);
  closeOverlay();
  render();
});

/* --- Навык --- */
let skillForm = { icon: 'star' };

function buildSkillPicker() {
  const box = $('skillIcons');
  box.innerHTML = '';
  for (const [name, svg] of Object.entries(SKILL_ICONS)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'icon-pick';
    b.dataset.icon = name;
    b.innerHTML = svg;
    b.addEventListener('click', () => {
      skillForm.icon = name;
      box.querySelectorAll('.icon-pick').forEach((x) => x.classList.toggle('selected', x === b));
    });
    box.appendChild(b);
  }
}

function openSkillSheet() {
  skillForm.icon = 'star';
  $('skillName').value = '';
  $('skillIcons').querySelectorAll('.icon-pick').forEach((x) =>
    x.classList.toggle('selected', x.dataset.icon === 'star'));
  openSheet('sheetSkill');
  setTimeout(() => $('skillName').focus(), 350);
}

$('skillSave').addEventListener('click', () => {
  const prof = getProf(activeProfId);
  if (!prof) return;
  const name = $('skillName').value.trim();
  if (!name) { toast('Введи название навыка'); return; }
  const id = genId();
  prof.skills.push({ id, name: name.slice(0, CONFIG.limits.name), icon: skillForm.icon });
  state.skills[id] = { readyAt: null, sales: [] };
  storage.save(state);
  closeOverlay();
  renderSkills();
  toast(`Навык «${name}» добавлен`);
});

/* --- Продажа --- */
let saleTarget = null;

function openSaleSheet(prof, skill) {
  saleTarget = { prof, skill };
  const ready = isReady(skill);
  $('sheetSaleTitle').textContent = ready ? `Продажа: ${skill.name}` : `${skill.name} — ещё на КД`;
  $('saleSum').value = '';
  $('saleNote').value = '';
  $('saleSave').textContent = ready ? 'Продано — запустить КД' : 'Всё равно записать продажу';
  openSheet('sheetSale');
  setTimeout(() => $('saleSum').focus(), 350);
}

$('saleSave').addEventListener('click', () => {
  if (!saleTarget) return;
  const { prof, skill } = saleTarget;
  const sum = Math.max(0, Number($('saleSum').value) || 0);
  const note = $('saleNote').value.trim().slice(0, CONFIG.limits.note);
  const st = state.skills[skill.id] || (state.skills[skill.id] = { readyAt: null, sales: [] });
  st.sales.push({ at: Date.now(), sum, note });
  if (isReady(skill)) {
    st.readyAt = Date.now() + prof.cdHours * 3600 * 1000;
    toast(`Продажа за ${fmtMoney(sum)} ${CONFIG.currency} — КД запущен на ${prof.cdHours} ч.`);
  } else {
    toast('Продажа записана');
  }
  storage.save(state);
  closeOverlay();
  renderSkills();
});

/* --- Удаление навыка (с отменой) --- */
function deleteSkill(prof, skill) {
  const idx = prof.skills.indexOf(skill);
  const saved = state.skills[skill.id];
  prof.skills.splice(idx, 1);
  delete state.skills[skill.id];
  storage.save(state);
  renderSkills();
  toast(`Навык «${skill.name}» удалён`, {
    actionLabel: 'Отменить',
    onAction: () => {
      prof.skills.splice(idx, 0, skill);
      state.skills[skill.id] = saved;
      storage.save(state);
      renderSkills();
    },
  });
}

/* --- Подтверждение --- */
let confirmAction = null;

function confirmSheet(text, onYes) {
  $('confirmText').textContent = text;
  confirmAction = onYes;
  openSheet('sheetConfirm');
}

$('confirmYes').addEventListener('click', () => {
  confirmAction?.();
  confirmAction = null;
  closeOverlay();
});
$('confirmNo').addEventListener('click', () => { confirmAction = null; closeOverlay(); });

/* ================= Обзор ================= */

function renderInsights() {
  const grid = $('metricsGrid');
  grid.innerHTML = '';
  let skills = 0, ready = 0, sales = 0, income = 0;
  for (const p of state.professions) {
    for (const s of p.skills) {
      skills++;
      if (isReady(s)) ready++;
      const st = skillState(s.id);
      sales += st.sales.length;
      income += st.sales.reduce((a, x) => a + (x.sum || 0), 0);
    }
  }
  const cards = [
    { label: 'Профессий', value: state.professions.length, sub: 'всего создано', gold: false },
    { label: 'Навыков', value: skills, sub: 'во всех профессиях', gold: false },
    { label: 'Готово', value: ready, sub: 'к продаже сейчас', gold: false },
    { label: 'На КД', value: skills - ready, sub: 'остывают', gold: false },
    { label: 'Продаж', value: sales, sub: 'за всё время', gold: false },
    { label: 'Доход', value: income, sub: `итого, ${CONFIG.currency}`, gold: true, money: true },
  ];
  const els = cards.map((c) => {
    const el = document.createElement('div');
    el.className = `card metric${c.gold ? ' gold' : ''}`;
    el.innerHTML = `
      <div class="metric-label">${c.label}</div>
      <div class="metric-value" data-role="num">0</div>
      <div class="metric-sub">${c.sub}</div>`;
    grid.appendChild(el);
    return el;
  });
  cascade(els, 90);
  els.forEach((el, i) => {
    const c = cards[i];
    setTimeout(() => {
      const num = el.querySelector('[data-role="num"]');
      if (c.money) countUp(num, c.value, 1100, (v) => fmtMoney(v));
      else countUp(num, c.value);
    }, i * 90 + 150);
  });
}

/* ================= Календарь ================= */

function allSales() {
  const map = new Map(); // dayKey → { count, sum }
  for (const p of state.professions) {
    for (const s of p.skills) {
      for (const sale of skillState(s.id).sales) {
        const k = dayKey(sale.at);
        const e = map.get(k) || { count: 0, sum: 0 };
        e.count++;
        e.sum += sale.sum || 0;
        map.set(k, e);
      }
    }
  }
  return map;
}

function renderCalendar() {
  const grid = $('calGrid');
  const y = calMonth.getFullYear();
  const m = calMonth.getMonth();
  $('calTitle').textContent = calMonth.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' });
  grid.innerHTML = '';
  for (const d of ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс']) {
    const el = document.createElement('div');
    el.className = 'cal-dow';
    el.textContent = d;
    grid.appendChild(el);
  }
  const firstDow = (new Date(y, m, 1).getDay() + 6) % 7; // пн = 0
  const days = new Date(y, m + 1, 0).getDate();
  const sales = allSales();
  const todayK = dayKey(Date.now());
  let mCount = 0, mSum = 0;
  for (let i = 0; i < firstDow; i++) {
    const b = document.createElement('div');
    b.className = 'cal-day blank';
    grid.appendChild(b);
  }
  for (let d = 1; d <= days; d++) {
    const k = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const e = sales.get(k);
    if (e) { mCount += e.count; mSum += e.sum; }
    const el = document.createElement('div');
    el.className = `cal-day${k === todayK ? ' today' : ''}${e ? ' has' : ''}`;
    el.innerHTML = `<span>${d}</span>${e ? `<span class="cal-day-sum">${fmtMoney(e.sum)}</span><span class="heat"></span>` : ''}`;
    if (e) {
      el.addEventListener('click', () =>
        toast(`${fmtDate(new Date(y, m, d).getTime())}: ${e.count} продаж на ${fmtMoney(e.sum)} ${CONFIG.currency}`));
    }
    grid.appendChild(el);
  }
  $('calStats').innerHTML = `
    <div class="cal-stat"><b>${mCount}</b><span>продаж</span></div>
    <div class="cal-stat"><b class="em">${fmtMoney(mSum)}</b><span>доход ${CONFIG.currency}</span></div>`;
}

$('calPrev').addEventListener('click', () => { calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1); renderCalendar(); });
$('calNext').addEventListener('click', () => { calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1); renderCalendar(); });

/* ================= Аналитика ================= */

function renderAnalytics() {
  const box = $('analyticsBars');
  box.innerHTML = '';
  const rows = state.professions
    .map((p) => ({ name: p.name, income: profIncome(p) }))
    .filter((r) => r.income > 0)
    .sort((a, b) => b.income - a.income)
    .slice(0, 8);
  if (!rows.length) {
    box.innerHTML = '<p style="color:var(--text-3);font-size:13.5px">Продаж пока не было — доход появится здесь.</p>';
    return;
  }
  const max = rows[0].income;
  rows.forEach((r, i) => {
    const el = document.createElement('div');
    el.className = 'bar-row';
    el.innerHTML = `
      <div class="bar-name">${esc(r.name)}</div>
      <div class="bar-track"><div class="bar-fill" style="width:${Math.max(4, (r.income / max) * 100)}%;animation-delay:${i * 90}ms"></div></div>
      <div class="bar-val">${fmtMoney(r.income)} ${CONFIG.currency}</div>`;
    box.appendChild(el);
  });
}

/* ================= Данные ================= */

$('btnExport').addEventListener('click', () => {
  download(`ignis-tracker-${dayKey(Date.now())}.json`, storage.exportJson(state), 'application/json');
  toast('JSON экспортирован');
});

$('btnExportCsv').addEventListener('click', () => {
  download(`ignis-sales-${dayKey(Date.now())}.csv`, '\uFEFF' + storage.exportCsv(state), 'text/csv;charset=utf-8');
  toast('CSV экспортирован');
});

$('btnImport').addEventListener('click', () => $('fileInput').click());

$('fileInput').addEventListener('change', (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = storage.normalize(JSON.parse(reader.result));
      if (!parsed) throw new Error('bad');
      confirmSheet('Импортировать данные? Текущие будут заменены.', () => {
        state = parsed;
        storage.save(state);
        activeProfId = null;
        setView('dashboard');
        toast('Данные импортированы');
      });
    } catch {
      toast('Файл не похож на данные трекера');
    }
  };
  reader.readAsText(file);
});

$('btnClear').addEventListener('click', () => {
  confirmSheet('Удалить все данные безвозвратно?', () => {
    state = storage.blankState();
    storage.save(state);
    activeProfId = null;
    setView('dashboard');
    toast('Все данные удалены');
  });
});

/* ================= Навигация: события ================= */

document.querySelectorAll('.nav-item').forEach((item) => {
  const go = () => setView(item.dataset.tab);
  item.addEventListener('click', go);
  item.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
});

$('btnBack').addEventListener('click', () => setView('dashboard'));

$('fab').addEventListener('click', () => {
  if (view === 'profession') openSkillSheet();
  else openProfSheet();
});

// Ripple на карточках (e.currentTarget недоступен вне обработчика элемента —
// передаём хост явно)
document.addEventListener('pointerdown', (e) => {
  const card = e.target.closest('.prof-card, .skill-card, .btn, .nav-item');
  if (card) ripple({ currentTarget: card, clientX: e.clientX, clientY: e.clientY });
});

// Долгое нажатие на карточку профессии — редактирование
let pressTimer = null;
document.addEventListener('pointerdown', (e) => {
  const card = e.target.closest('.prof-card');
  if (!card) return;
  pressTimer = setTimeout(() => {
    const idx = [...$('profGrid').children].indexOf(card);
    const prof = state.professions[idx];
    if (prof) openProfSheet(prof);
  }, 550);
});
['pointerup', 'pointercancel', 'scroll'].forEach((ev) =>
  document.addEventListener(ev, () => clearTimeout(pressTimer), { passive: true }));

/* ================= Старт ================= */

buildPickers();
buildSkillPicker();
storage.save(state);
applyTheme(state.theme || currentTheme());
startTimer();
setView('dashboard');

// Сплэш
setTimeout(() => $('splash').classList.add('hide'), CONFIG.splashMs);

// PWA: регистрация service worker
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

// PWA: ярлыки (shortcuts) — deep-link ?action=…
(function handleShortcuts() {
  const action = new URLSearchParams(location.search).get('action');
  if (!action) return;
  history.replaceState(null, '', location.pathname);
  if (action === 'new-prof') openProfSheet();
  else if (action === 'new-skill') {
    if (state.professions.length) {
      setView('profession', state.professions[0].id);
      openSkillSheet();
    } else openProfSheet();
  } else if (action === 'export') $('btnExport').click();
})();
