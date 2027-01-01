/**
 * Ignis Tracker — приложение.
 * Профессии → навыки → продажи с КД. Календарь, обзор, аналитика, экспорт/импорт.
 */
import { CONFIG, PALETTE, PROF_ICONS, SKILL_ICONS, SKILL_COLORS } from './config.js';
import { esc, escAttr, safeId, genId, fmtMs, fmtMoney, fmtPrice, fmtDate, fmtTime, dayKey, download } from './utils.js';
import { Storage } from './storage.js';
import { countUp, cascade, ripple, pulse, toast, buzz } from './motion.js';
import { playSound, initAudio } from './sounds.js';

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

$('btnReload').addEventListener('click', async () => {
  // Очищаем кеш service worker перед перезагрузкой
  if ('serviceWorker' in navigator) {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(regs.map((r) => r.update()));
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames.map((name) => caches.delete(name)));
  }
  location.reload(true);
});

$('btnShareAll').addEventListener('click', () => {
  shareAllProfessions();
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
  // звук убран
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
        <div class="prof-stat"><b class="em">2,5–10 кк</b><span>коллы</span></div>
        <div class="prof-stat"><b class="em">25–50 <svg class="crystal-ic" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2L2 12l10 10 10-10z" transform="scale(1, 1.4) translate(0, -3.5)"/></svg></b><span>осколки</span></div>
      </div>
      ${renderCdStrip(p)}`;
    el.addEventListener('click', (e) => {
      // Тап по чипу навыка → продажа; по карте → в профессию
      const chip = e.target.closest('[data-skill]');
      if (chip) {
        const skill = p.skills.find((s) => s.id === chip.dataset.skill);
        if (skill) { // звук убран openSaleSheet(p, skill); return; }
      }
      // звук убран
      setView('profession', p.id);
    });
    el.addEventListener('contextmenu', (e) => { e.preventDefault(); openProfSheet(p); });
    // Долгое нажатие → меню карточки: редактирование / поделиться
    let pressT = null;
    el.addEventListener('pointerdown', () => {
      pressT = setTimeout(() => {
        pressT = null;
        openCardSheet(p);
      }, 550);
    });
    ['pointerup', 'pointercancel'].forEach((ev) =>
      el.addEventListener(ev, () => clearTimeout(pressT)));
    return el;
  });
  grid.append(...cards);
  cascade([...grid.children], 80);
  updateDashboardCd(); // живой остаток на чипах
}

/** Полоска навыков на карточке профессии: сначала готовые, затем чипы с остатком КД */
function renderCdStrip(p) {
  const ready = p.skills.filter(isReady);
  const cooling = p.skills
    .filter((s) => {
      const st = skillState(s.id);
      return st.readyAt && !isReady(s);
    })
    .sort((a, b) => skillState(a.id).readyAt - skillState(b.id).readyAt);
  if (!ready.length && !cooling.length) return '';
  const chip = (s, isReadySkill) => {
    const st = skillState(s.id);
    const color = SKILL_COLORS[s.icon] || '#f5a524';
    const time = isReadySkill
      ? 'Готово'
      : fmtMs((st.readyAt || 0) - Date.now());
    return `<button class="cd-chip${isReadySkill ? ' ready' : ''}" data-skill="${escAttr(s.id)}" title="${escAttr(s.name)}" style="--chip-color:${color}">
      <span class="cd-chip-ic">${SKILL_ICONS[s.icon] || SKILL_ICONS.star}</span>
      <b class="cd-chip-time" data-cd="${s.id}">${time}</b>
    </button>`;
  };
  const chips = [...ready.map((s) => chip(s, true)), ...cooling.map((s) => chip(s, false))].join('');
  const label = 'Навыки';
  return `<div class="cd-strip"><span class="cd-strip-label">${label}</span><div class="cd-chips">${chips}</div></div>`;
}

/** Живой пересчёт остатков на дашборде (вызывается из tick каждую секунду) */
function updateDashboardCd() {
  document.querySelectorAll('[data-cd]').forEach((b) => {
    const st = skillState(b.dataset.cd);
    if (!st.readyAt) return;
    const left = st.readyAt - Date.now();
    b.textContent = left > 0 ? fmtMs(left) : 'Готово';
    if (left <= 0) b.closest('.cd-chip')?.classList.add('ready');
  });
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
    el.addEventListener('click', () => { // звук убран openSaleSheet(prof, skill); });
    el.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      openSkillMenu(prof, skill);
    });
    // Долгое нажатие → меню навыка: корректировка КД / удаление
    let pressT = null;
    el.addEventListener('pointerdown', () => {
      pressT = setTimeout(() => {
        pressT = null;
        openSkillMenu(prof, skill);
      }, 550);
    });
    ['pointerup', 'pointercancel'].forEach((ev) =>
      el.addEventListener(ev, () => clearTimeout(pressT)));
    return el;
  });
  list.append(...cards);
  cascade([...list.children], 70);
  updateRings();
}

/* ================= Уведомления о готовности КД (ROADMAP #8) ================= */

function notifEnabled() { return state.notify === true; }

function updateNotifyBtn() {
  const lbl = $('btnNotifyLabel');
  if (!lbl) return;
  if (!('Notification' in window)) { lbl.textContent = 'Уведомления: не поддерживаются'; return; }
  const p = Notification.permission;
  lbl.textContent = notifEnabled() && p === 'granted'
    ? 'Уведомления: вкл ✓'
    : 'Уведомления: выкл';
}

async function toggleNotify() {
  if (!('Notification' in window)) { toast('Браузер не поддерживает уведомления'); return; }
  if (notifEnabled()) {
    state.notify = false;
    storage.save(state);
    updateNotifyBtn();
    toast('Уведомления выключены');
    return;
  }
  let p = Notification.permission;
  if (p === 'default') {
    try { p = await Notification.requestPermission(); } catch { p = 'denied'; }
  }
  if (p !== 'granted') {
    toast(p === 'denied' ? 'Разреши уведомления в настройках сайта' : 'Уведомления не разрешены');
    updateNotifyBtn();
    return;
  }
  state.notify = true;
  storage.save(state);
  updateNotifyBtn();
  toast('Уведомления включены — сообщим, когда КД готов');
  // Пробный сигнал, что всё работает
  try { new Notification('Трекер Игниса 🔥', { body: 'Уведомления о готовности КД включены', icon: './icons/icon-192.png' }); } catch {}
}

$('btnNotify').addEventListener('click', toggleNotify);

/* ================= Звук ================= */

function soundEnabled() { return state.sound !== false; }

function updateSoundBtn() {
  const lbl = $('btnSoundLabel');
  if (!lbl) return;
  lbl.textContent = soundEnabled() ? 'Звук: вкл' : 'Звук: выкл';
}

function toggleSound() {
  state.sound = !soundEnabled();
  storage.save(state);
  updateSoundBtn();
  if (soundEnabled()) playSound('tap');
  toast(soundEnabled() ? 'Звук включён' : 'Звук выключен');
}

$('btnSound').addEventListener('click', toggleSound);

/** Системное уведомление о готовности навыка (только если вкладка скрыта) */
function notifyReady(skillName, profName) {
  if (!notifEnabled() || !('Notification' in window) || Notification.permission !== 'granted') return;
  if (document.visibilityState === 'visible') return; // на экране — достаточно тоста
  try {
    const n = new Notification(`«${skillName}» готов к продаже 🔥`, {
      body: `Профессия: ${profName}. Открой трекер, чтобы записать продажу.`,
      icon: './icons/icon-192.png',
      badge: './icons/icon-192.png',
      tag: `ignis-ready-${skillName}`,
    });
    n.onclick = () => { try { window.focus(); } catch {} n.close(); };
  } catch { /* некоторые платформы требуют showNotification через SW */ }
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
    if (view === 'dashboard') updateDashboardCd(); // живой остаток на чипах КД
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
  // Статусы КД изменились — пересобираем дашборд (чипы появляются/исчезают)
  if (view === 'dashboard' && prev) renderDashboard();
  // Сигналы «КД готов» — из любой вкладки приложения
  if (prev && !force) {
    const becameReady = snap.split('|').filter((x) => x.endsWith(':1'))
      .filter((x) => !prev.includes(x));
    if (becameReady.length) {
      // звук убран
      buzz([90, 60, 90]);
      const readyIds = becameReady.map((x) => x.split(':')[0]);
      const all = state.professions.flatMap((p) =>
        p.skills.map((s) => ({ p, s })));
      const first = all.find(({ s }) => readyIds.includes(s.id));
      if (first) {
        const more = becameReady.length > 1 ? ` и ещё ${becameReady.length - 1}` : '';
        toast(`«${first.s.name}» готов к продаже${more}`, { duration: 5000 });
      }
      // Системные уведомления — по каждому готовому навыку
      for (const { p, s } of all) {
        if (readyIds.includes(s.id)) notifyReady(s.name, p.name);
      }
    }
  }
}

/* ================= Ситы ================= */

let overlayAction = null;

function openOverlay() { $('overlay').classList.add('open'); }
let closeTimers = [];

/* Мгновенное скрытие оверлея (для смены модалок и перед новым открытием) */
function hideOverlayNow() {
  closeTimers.forEach(clearTimeout);
  closeTimers = [];
  $('overlay').classList.remove('open', 'closing');
  document.querySelectorAll('.sheet.open, .sheet.closing')
    .forEach((s) => s.classList.remove('open', 'closing'));
}

/* Закрытие с анимацией: проигрываем sheet-down/fade-out, потом скрываем */
function closeOverlay() {
  const ov = $('overlay');
  const sheets = document.querySelectorAll('.sheet.open');
  if (!ov.classList.contains('open') && !sheets.length) return;
  sheets.forEach((s) => { s.classList.remove('open'); s.classList.add('closing'); });
  ov.classList.add('closing');
  closeTimers.forEach(clearTimeout);
  closeTimers = [setTimeout(() => {
    ov.classList.remove('open', 'closing');
    document.querySelectorAll('.sheet.closing').forEach((s) => s.classList.remove('closing'));
    closeTimers = [];
  }, 170)];
}

function openSheet(id) {
  hideOverlayNow();
  openOverlay();
  $(id).classList.add('open');
}

$('overlay').addEventListener('click', closeOverlay);

/* --- Меню карточки профессии (долгое нажатие) --- */
let cardMenuProf = null;

function openCardSheet(p) {
  cardMenuProf = p;
  $('cardSheetName').textContent = p.name;
  openSheet('sheetCard');
}

$('cardEdit').addEventListener('click', () => {
  const p = cardMenuProf;
  closeOverlay();
  if (p) openProfSheet(p);
});

$('cardShare').addEventListener('click', () => {
  const p = cardMenuProf;
  closeOverlay();
  if (p) shareProfCard(p);
});

$('cardDelete').addEventListener('click', () => {
  const p = cardMenuProf;
  closeOverlay();
  if (!p) return;
  confirmSheet(`Удалить профессию «${p.name}» и все её навыки?`, () => {
    state.professions = state.professions.filter((x) => x.id !== p.id);
    for (const s of p.skills) delete state.skills[s.id];
    storage.save(state);
    if (activeProfId === p.id) activeProfId = null;
    setView('dashboard');
    toast('Профессия удалена');
  });
});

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
    // звук убран
    toast(`Продажа за ${fmtMoney(sum)} ${CONFIG.currency} — КД запущен на ${prof.cdHours} ч.`);
  } else {
    // звук убран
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

/* ================= Меню навыка и редактор КД ================= */

let skillMenuTarget = null; // { prof, skill }
let cdEditTarget = null;    // { prof, skill }
let cdEditMode = 'left';    // 'left' | 'total'

function openSkillMenu(prof, skill) {
  skillMenuTarget = { prof, skill };
  $('skillMenuName').textContent = skill.name;
  openSheet('sheetSkillMenu');
}

$('skillMenuCd').addEventListener('click', () => {
  const t = skillMenuTarget;
  closeOverlay();
  if (t) openCdEdit(t.prof, t.skill);
});

$('skillMenuDelete').addEventListener('click', () => {
  const t = skillMenuTarget;
  closeOverlay();
  if (t) confirmSheet(`Удалить навык «${t.skill.name}»?`, () => deleteSkill(t.prof, t.skill));
});

function openCdEdit(prof, skill) {
  cdEditTarget = { prof, skill };
  cdEditMode = 'left';
  $('cdEditTitle').textContent = `КД: ${skill.name}`;
  document.querySelectorAll('#cdEditMode .seg-btn').forEach((b) =>
    b.classList.toggle('active', b.dataset.mode === 'left'));
  const st = skillState(skill.id);
  if (isReady(skill)) {
    // Готов — стартуем с полного КД профессии
    cdEditMode = 'total';
    document.querySelectorAll('#cdEditMode .seg-btn').forEach((b) =>
      b.classList.toggle('active', b.dataset.mode === 'total'));
    setCdFields(prof.cdHours * 3600 * 1000);
  } else {
    setCdFields(Math.max(0, (st.readyAt || 0) - Date.now()));
  }
  updateCdHint();
  openSheet('sheetCdEdit');
}

/** Расставить мс по полям д/ч/м */
function setCdFields(ms) {
  const totalMin = Math.round(ms / 60000);
  $('cdEditD').value = Math.floor(totalMin / 1440) || '';
  $('cdEditH').value = Math.floor((totalMin % 1440) / 60) || '';
  $('cdEditM').value = totalMin % 60 || '';
}

/** Прочитать поля д/ч/м → мс (0 если пусто) */
function readCdFields() {
  const d = Math.max(0, Number($('cdEditD').value) || 0);
  const h = Math.max(0, Number($('cdEditH').value) || 0);
  const m = Math.max(0, Number($('cdEditM').value) || 0);
  return (d * 1440 + h * 60 + m) * 60000;
}

function updateCdHint() {
  const ms = readCdFields();
  const hint = $('cdEditHint');
  if (ms <= 0) {
    hint.textContent = cdEditMode === 'left'
      ? 'Остаток 0 — навык будет готов сразу'
      : 'КД 0 — навык будет готов сразу после сохранения';
    return;
  }
  hint.textContent = cdEditMode === 'left'
    ? `Будет готов через ${fmtMs(ms)}`
    : `КД запустится сейчас и закончится через ${fmtMs(ms)}`;
}

document.querySelectorAll('#cdEditMode .seg-btn').forEach((b) => {
  b.addEventListener('click', () => {
    if (cdEditMode === b.dataset.mode) return;
    // Пересчитать поля при переключении режима
    const ms = readCdFields();
    cdEditMode = b.dataset.mode;
    document.querySelectorAll('#cdEditMode .seg-btn').forEach((x) =>
      x.classList.toggle('active', x === b));
    if (cdEditMode === 'total') {
      // Остаток → полное: если навык готов, отсчитываем от текущего момента
      setCdFields(ms > 0 ? ms : (cdEditTarget ? cdEditTarget.prof.cdHours * 3600 * 1000 : 0));
    } else {
      setCdFields(ms);
    }
    updateCdHint();
  });
});

['cdEditD', 'cdEditH', 'cdEditM'].forEach((id) =>
  $(id).addEventListener('input', updateCdHint));

$('cdEditCancel').addEventListener('click', closeOverlay);

$('cdEditSave').addEventListener('click', () => {
  if (!cdEditTarget) return;
  const { prof, skill } = cdEditTarget;
  const ms = readCdFields();
  const st = state.skills[skill.id] || (state.skills[skill.id] = { readyAt: null, sales: [] });
  if (cdEditMode === 'left') {
    // Установка момента готовности: «через N» или «готов»
    st.readyAt = ms > 0 ? Date.now() + ms : null;
    toast(ms > 0
      ? `Остаток КД: ${fmtMs(ms)}`
      : `«${skill.name}» — готов к продаже`);
  } else {
    // Полный запуск КД на заданную длительность (перезапуск)
    st.readyAt = Date.now() + ms;
    toast(ms > 0 ? `КД перезапущен на ${fmtMs(ms)}` : 'КД сброшен — навык готов');
  }
  storage.save(state);
  closeOverlay();
  renderSkills();
});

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

  renderStats30();
}

/* --- Статистика: плитки, спарклайн 30 дней, heatmap --- */

function renderStats30() {
  const DAYS = 30;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = []; // [{k, ts, count, sum}] последние 30 дней, старый → новый
  for (let i = DAYS - 1; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 86400000);
    const k = dayKey(d.getTime());
    const e = allSales().get(k);
    days.push({ k, ts: d.getTime(), count: e?.count || 0, sum: e?.sum || 0 });
  }

  // Плитки
  const totalSales = days.reduce((a, d) => a + d.count, 0);
  const totalSum = days.reduce((a, d) => a + d.sum, 0);
  const best = days.reduce((a, d) => (d.sum > (a?.sum || 0) ? d : a), null);
  const activeDays = days.filter((d) => d.count > 0).length;
  $('statTiles').innerHTML = `
    <div class="stat-tile"><b>${totalSales}</b><span>продаж</span></div>
    <div class="stat-tile"><b class="em">${fmtMoney(totalSum)}</b><span>доход ${CONFIG.currency}</span></div>
    <div class="stat-tile"><b>${activeDays}</b><span>активных дней</span></div>
    <div class="stat-tile"><b>${best && best.count ? fmtMoney(best.sum) : '—'}</b><span>лучший день</span></div>`;

  // Спарклайн: продажи по дням
  const spark = $('sparkSales');
  const maxC = Math.max(1, ...days.map((d) => d.count));
  spark.innerHTML = days.map((d) =>
    `<div class="spark-col${d.count ? '' : ' zero'}" style="height:${Math.round((d.count / maxC) * 100)}%" title="${d.k}: ${d.count} продаж"></div>`
  ).join('');

  // Heatmap: 5 недель (столбцы) × 7 дней (строки), пн сверху
  const hm = $('heatmap');
  hm.innerHTML = '';
  const start = new Date(days[0].ts);
  const shift = (start.getDay() + 6) % 7; // пн = 0
  const maxHeat = Math.max(1, ...days.map((d) => d.count));
  for (let i = 0; i < shift; i++) {
    const b = document.createElement('div');
    b.className = 'hm-cell blank';
    hm.appendChild(b);
  }
  days.forEach((d) => {
    const lvl = d.count === 0 ? 0 : d.count / maxHeat < 0.34 ? 1 : d.count / maxHeat < 0.67 ? 2 : 3;
    const cell = document.createElement('div');
    cell.className = `hm-cell hl${lvl}`;
    cell.title = `${d.k}: ${d.count} продаж · ${fmtMoney(d.sum)} ${CONFIG.currency}`;
    hm.appendChild(cell);
  });
}

/* ================= Шаринг карточки (PNG) ================= */

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Рендер карточки профессии в PNG и скачивание/шеринг */
async function shareProfCard(p) {
  const W = 1080, H = 560, S = 2; // логические px и масштаб
  const cv = document.createElement('canvas');
  cv.width = W * S; cv.height = H * S;
  const ctx = cv.getContext('2d');
  ctx.scale(S, S);

  // Фон: тёмный с огненным свечением
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#12101a');
  bg.addColorStop(1, '#0a0a0f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W * 0.85, -80, 40, W * 0.85, -80, 620);
  glow.addColorStop(0, 'rgba(255,122,24,0.28)');
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  const glow2 = ctx.createRadialGradient(60, H + 60, 40, 60, H + 60, 520);
  glow2.addColorStop(0, 'rgba(124,58,237,0.18)');
  glow2.addColorStop(1, 'transparent');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, W, H);

  // Рамка карточки
  roundRect(ctx, 48, 48, W - 96, H - 96, 36);
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Иконка профессии (SVG из PROF_ICONS)
  const ix = 96, iy = 96, is = 120;
  roundRect(ctx, ix, iy, is, is, 28);
  ctx.fillStyle = p.color + '26';
  ctx.fill();
  ctx.strokeStyle = p.color + '55';
  ctx.stroke();
  
  // Рендерим SVG иконку (закрашиваем в цвет профессии)
  const iconSvg = PROF_ICONS[p.icon] || PROF_ICONS.anvil;
  const coloredSvg = iconSvg.replace(/currentColor/g, p.color);
  const img = new Image();
  const svgBlob = new Blob([coloredSvg], { type: 'image/svg+xml' });
  const svgUrl = URL.createObjectURL(svgBlob);
  
  await new Promise((resolve) => {
    img.onload = () => {
      ctx.save();
      ctx.translate(ix + is / 2, iy + is / 2);
      const iconSize = is * 0.6;
      ctx.drawImage(img, -iconSize / 2, -iconSize / 2, iconSize, iconSize);
      ctx.restore();
      URL.revokeObjectURL(svgUrl);
      resolve();
    };
    img.onerror = () => {
      // Fallback на первую букву если SVG не загрузился
      ctx.fillStyle = p.color;
      ctx.font = '700 58px Unbounded, Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText((p.name || '?').trim().charAt(0).toUpperCase(), ix + is / 2, iy + is / 2 + 4);
      URL.revokeObjectURL(svgUrl);
      resolve();
    };
    img.src = svgUrl;
  });

  // Название и описание
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f4f2ee';
  ctx.font = '600 46px Unbounded, Inter, sans-serif';
  ctx.fillText(p.name.slice(0, 24), ix + is + 32, iy + 42);
  if (p.desc) {
    ctx.fillStyle = '#a8a5b0';
    ctx.font = '400 26px Inter, sans-serif';
    ctx.fillText(p.desc.slice(0, 48), ix + is + 32, iy + 92);
  }

  // Статистика: 4 колонки (как на дашборде)
  const ready = p.skills.filter(isReady).length;
  const stats = [
    { v: String(ready), l: 'готово', c: '#34d399' },
    { v: String(p.skills.length - ready), l: 'на КД', c: '#f4f2ee' },
    { v: '2,5–10 кк', l: 'коллы', c: '#f4f2ee' },
    { v: '25–50', l: 'осколки', c: '#f4f2ee' },
  ];
  // Колонки с равными отступами по ширине карточки
  const margin = 96;
  const gap = 24;
  const totalW = W - margin * 2;
  const colW = (totalW - gap * (stats.length - 1)) / stats.length;
  stats.forEach((st, i) => {
    const cx = margin + colW * i + gap * i + colW / 2;
    ctx.textAlign = 'center';
    ctx.fillStyle = st.c;
    // Фиксированный размер шрифта для всех колонок
    ctx.font = '700 44px Inter, sans-serif';
    ctx.fillText(st.v, cx, H - 220);
    ctx.fillStyle = '#6b6875';
    ctx.font = '600 18px Inter, sans-serif';
    ctx.fillText(st.l.toUpperCase(), cx, H - 172);
  });

  // Подвал: бренд
  ctx.textAlign = 'center';
  ctx.fillStyle = '#6b6875';
  ctx.font = '500 22px Inter, sans-serif';
  ctx.fillText('🔥 Трекер Игниса · neironeon.github.io/ignis-tracker', W / 2, H - 96);

  // Отдача: Web Share API с файлом, иначе скачивание
  cv.toBlob(async (blob) => {
    if (!blob) { toast('Не удалось создать изображение'); return; }
    const file = new File([blob], `ignis-${safeId(p.name)}.png`, { type: 'image/png' });
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: p.name, text: `Моя профессия «${p.name}» — Трекер Игниса` });
        return;
      }
    } catch { /* пользователь отменил — не считаем ошибкой */ }
    download(file.name, blob, 'image/png');
    toast('Карточка сохранена как PNG');
  }, 'image/png');
}

/** Рендер всех профессий в одну карточку */
async function shareAllProfessions() {
  if (!state.professions.length) {
    toast('Нет профессий для шаринга');
    return;
  }
  
  const W = 1080, H = 560 + (state.professions.length - 1) * 200, S = 2;
  const cv = document.createElement('canvas');
  cv.width = W * S; cv.height = H * S;
  const ctx = cv.getContext('2d');
  ctx.scale(S, S);

  // Фон
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#12101a');
  bg.addColorStop(1, '#0a0a0f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  
  const glow = ctx.createRadialGradient(W * 0.85, -80, 40, W * 0.85, -80, 620);
  glow.addColorStop(0, 'rgba(255,122,24,0.28)');
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Заголовок
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4f2ee';
  ctx.font = '700 52px Unbounded, Inter, sans-serif';
  ctx.fillText('Мои профессии', W / 2, 120);
  ctx.fillStyle = '#a8a5b0';
  ctx.font = '400 28px Inter, sans-serif';
  ctx.fillText(`${state.professions.length} ${state.professions.length === 1 ? 'профессия' : state.professions.length < 5 ? 'профессии' : 'профессий'}`, W / 2, 165);

  // Карточки профессий
  let yOffset = 220;
  for (const p of state.professions) {
    const cardH = 160;
    
    // Рамка карточки
    roundRect(ctx, 96, yOffset, W - 192, cardH, 24);
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Иконка профессии
    const ix = 120, iy = yOffset + 20, is = 80;
    roundRect(ctx, ix, iy, is, is, 20);
    ctx.fillStyle = p.color + '26';
    ctx.fill();
    ctx.strokeStyle = p.color + '55';
    ctx.stroke();
    
    // SVG иконка
    const iconSvg = PROF_ICONS[p.icon] || PROF_ICONS.anvil;
    const coloredSvg = iconSvg.replace(/currentColor/g, p.color);
    const img = new Image();
    const svgBlob = new Blob([coloredSvg], { type: 'image/svg+xml' });
    const svgUrl = URL.createObjectURL(svgBlob);
    
    await new Promise((resolve) => {
      img.onload = () => {
        ctx.save();
        ctx.translate(ix + is / 2, iy + is / 2);
        const iconSize = is * 0.6;
        ctx.drawImage(img, -iconSize / 2, -iconSize / 2, iconSize, iconSize);
        ctx.restore();
        URL.revokeObjectURL(svgUrl);
        resolve();
      };
      img.onerror = () => {
        ctx.fillStyle = p.color;
        ctx.font = '700 40px Unbounded, Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText((p.name || '?').trim().charAt(0).toUpperCase(), ix + is / 2, iy + is / 2 + 2);
        URL.revokeObjectURL(svgUrl);
        resolve();
      };
      img.src = svgUrl;
    });

    // Название и описание
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f4f2ee';
    ctx.font = '600 36px Unbounded, Inter, sans-serif';
    ctx.fillText(p.name.slice(0, 20), ix + is + 24, iy + 32);
    if (p.desc) {
      ctx.fillStyle = '#a8a5b0';
      ctx.font = '400 22px Inter, sans-serif';
      ctx.fillText(p.desc.slice(0, 40), ix + is + 24, iy + 65);
    }

    // Статистика
    const ready = p.skills.filter(isReady).length;
    const stats = [
      { v: String(ready), l: 'готово', c: '#34d399' },
      { v: String(p.skills.length - ready), l: 'на КД', c: '#f4f2ee' },
    ];
    const statX = W - 320;
    stats.forEach((st, i) => {
      const sx = statX + i * 120;
      ctx.textAlign = 'center';
      ctx.fillStyle = st.c;
      ctx.font = '700 36px Inter, sans-serif';
      ctx.fillText(st.v, sx, iy + 35);
      ctx.fillStyle = '#6b6875';
      ctx.font = '600 16px Inter, sans-serif';
      ctx.fillText(st.l.toUpperCase(), sx, iy + 60);
    });

    yOffset += cardH + 40;
  }

  // Подвал
  ctx.textAlign = 'center';
  ctx.fillStyle = '#6b6875';
  ctx.font = '500 22px Inter, sans-serif';
  ctx.fillText('🔥 Трекер Игниса · neironeon.github.io/ignis-tracker', W / 2, H - 60);

  // Отдача
  cv.toBlob(async (blob) => {
    if (!blob) { toast('Не удалось создать изображение'); return; }
    const file = new File([blob], 'ignis-all-professions.png', { type: 'image/png' });
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Мои профессии', text: `Мои профессии (${state.professions.length}) — Трекер Игниса` });
        return;
      }
    } catch { /* пользователь отменил */ }
    download(file.name, blob, 'image/png');
    toast('Все профессии сохранены как PNG');
  }, 'image/png');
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

$('btnCopy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(storage.exportJson(state));
    toast('JSON скопирован в буфер');
  } catch {
    toast('Не удалось скопировать');
  }
});

$('btnPaste').addEventListener('click', async () => {
  try {
    const text = await navigator.clipboard.readText();
    const parsed = storage.normalize(JSON.parse(text));
    if (!parsed) throw new Error('bad');
    confirmSheet('Вставить данные из буфера? Текущие будут заменены.', () => {
      state = parsed;
      storage.save(state);
      activeProfId = null;
      setView('dashboard');
      renderAll();
      toast('Данные вставлены');
    });
  } catch {
    toast('Буфер пуст или содержит не JSON');
  }
});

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

/* ================= Снежинки ================= */

let snowEnabled = false;
let snowInitialized = false;

function initSnow() {
  if (snowInitialized) return;
  
  const svg = document.getElementById('snow-layer');
  if (!svg) return;
  
  const NS = 'http://www.w3.org/2000/svg';
  const COUNT = 15; // Уменьшено с 30 до 15 для производительности
  const vw = window.innerWidth;
  
  for (let i = 0; i < COUNT; i++) {
    const size = 6 + Math.random() * 10; // Меньше разброс размеров: 6-16px
    const x = Math.random() * vw;
    const duration = 20 + Math.random() * 15; // Ещё медленнее: 20-35 сек
    const delay = -Math.random() * duration;
    const drift = (Math.random() - 0.5) * 120; // Ещё меньше снос: ±60px
    const spin = 0; // Вращение отключено для производительности
    const opacity = 0.2 + Math.random() * 0.4; // Ещё прозрачнее: 0.2-0.6
    
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('class', 'snowflake');
    g.style.setProperty('--drift', drift.toFixed(1) + 'px');
    g.style.setProperty('--spin', spin.toFixed(0) + 'deg');
    g.style.animationDuration = duration.toFixed(2) + 's';
    g.style.animationDelay = delay.toFixed(2) + 's';
    
    const use = document.createElementNS(NS, 'use');
    use.setAttribute('href', '#snowflake-shape');
    use.setAttribute('x', x.toFixed(1));
    use.setAttribute('y', '0');
    use.setAttribute('width', size.toFixed(1));
    use.setAttribute('height', size.toFixed(1));
    use.setAttribute('opacity', opacity.toFixed(2));
    
    g.appendChild(use);
    svg.appendChild(g);
  }
  
  snowInitialized = true;
}

function toggleSnow() {
  const svg = document.getElementById('snow-layer');
  const label = document.getElementById('btnSnowLabel');
  
  snowEnabled = !snowEnabled;
  
  if (snowEnabled) {
    initSnow();
    svg.style.display = 'block';
    if (label) label.textContent = 'Снежинки: вкл';
    // звук убран
    toast('Снежинки включены ❄');
  } else {
    svg.style.display = 'none';
    if (label) label.textContent = 'Снежинки: выкл';
    // звук убран
    toast('Снежинки выключены');
  }
}

$('btnSnow').addEventListener('click', toggleSnow);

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
  const go = () => { // звук убран setView(item.dataset.tab); };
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



/* ================= Старт ================= */

buildPickers();
buildSkillPicker();
storage.save(state);
applyTheme(state.theme || currentTheme());
updateNotifyBtn();
updateSoundBtn();
startTimer();
setView('dashboard');

// Сплэш
setTimeout(() => $('splash').classList.add('hide'), CONFIG.splashMs);

// PWA: регистрация service worker
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

// PWA: баннер установки — после 2-го визита, при доступном prompt
(function installPrompt() {
  let deferred = null;
  const KEY = 'ignis_install_dismissed';
  const bar = $('installBar');
  if (!bar) return;

  const visits = Number(localStorage.getItem('ignis_visits') || 0) + 1;
  localStorage.setItem('ignis_visits', String(visits));
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (standalone || visits < 2 || localStorage.getItem(KEY)) return;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e;
    bar.classList.remove('hidden');
    bar.classList.add('show');
  });

  $('installBtn').addEventListener('click', async () => {
    if (!deferred) return;
    deferred.prompt();
    const { outcome } = await deferred.userChoice;
    bar.classList.add('hidden');
    if (outcome === 'accepted') toast('Приложение установлено');
    deferred = null;
  });

  $('installClose').addEventListener('click', () => {
    localStorage.setItem(KEY, '1');
    bar.classList.add('hidden');
  });

  window.addEventListener('appinstalled', () => bar.classList.add('hidden'));
})();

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

/* ================= Инициализация аудио ================= */

// Инициализируем аудио-контекст при первом взаимодействии
let audioInitialized = false;
function initAudioOnInteraction() {
  if (audioInitialized) return;
  initAudio();
  audioInitialized = true;
  document.removeEventListener('click', initAudioOnInteraction);
  document.removeEventListener('touchstart', initAudioOnInteraction);
}

document.addEventListener('click', initAudioOnInteraction);
document.addEventListener('touchstart', initAudioOnInteraction);

/* ================= Звук на все кнопки ================= */

document.addEventListener('click', (e) => {
  const btn = e.target.closest('button, .btn, [role="button"]');
  if (btn && soundEnabled()) {
    playSound('tap');
  }
});
