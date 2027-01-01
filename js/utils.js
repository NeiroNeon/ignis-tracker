/**
 * Утилиты Ignis Tracker.
 */

/** Экранирование HTML (защита от XSS) */
export function esc(s) {
  const d = document.createElement('div');
  d.textContent = s == null ? '' : String(s);
  return d.innerHTML;
}

/** Экранирование для атрибутов */
export function escAttr(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Безопасный id для data-атрибутов */
export function safeId(s) {
  return String(s == null ? '' : s).replace(/[^a-zA-Z0-9_-]/g, '');
}

/** Уникальный id */
export function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/** Остаток времени КД: «3 д. 4 ч. 12 м.» */
export function fmtMs(ms) {
  if (ms <= 0) return 'Готово';
  const sec = Math.floor(ms / 1000);
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  if (d > 0) return `${d} д. ${h} ч.`;
  if (h > 0) return `${h} ч. ${m} м.`;
  return `${m} м. ${s} с.`;
}

/** Игровая валюта: сумма в коллах → диапазон ценника «≈ 2,5–10 кк» или «≈ 25–50 🔹» */
export function fmtPrice(v) {
  const n = Number(v) || 0;
  if (n <= 0) return '—';
  const f = (x) => x.toFixed(1).replace('.', ',').replace(/([.,]0)$/, '');
  if (n >= 1e6) return `≈ ${f(n / 1e6)} млн 🔹`;
  if (n >= 1e5) return `≈ ${f(n / 1e3)} тыс кк`;
  if (n >= 1e4) return `≈ ${f(n / 1e3)} кк`;
  if (n >= 1000) return `≈ ${f(n / 1e3)} кк`;
  // < 1000 коллов — осколки (1 осколок = 1000 коллов)
  return `≈ ${Math.max(1, Math.round(n / 1000) || 1)} 🔹`;
}

/** Тестовые проверки fmtPrice (для отладки) */
export function testFmtPrice() {
  const tests = [
    [7500, '≈ 7,5 кк'],
    [3200, '≈ 3,2 кк'],
    [42000, '≈ 42 кк'],
    [150000, '≈ 150 тыс кк'],
    [2500000, '≈ 2,5 млн 🔹'],
    [500, '≈ 1 🔹'],
    [0, '—'],
  ];
  return tests.map(([v, expected]) => ({ v, expected, got: fmtPrice(v), ok: fmtPrice(v) === expected }));
}

/** Деньги: 1234567 → «1,2 млн» */
export function fmtMoney(v) {
  const n = Number(v) || 0;
  if (n >= 1e9) return (n / 1e9).toFixed(1).replace('.', ',') + ' млрд';
  if (n >= 1e6) return (n / 1e6).toFixed(1).replace('.', ',') + ' млн';
  if (n >= 1e4) return (n / 1e3).toFixed(0) + ' тыс';
  return n.toLocaleString('ru-RU');
}

/** Дата: «25 дек» */
export function fmtDate(ts) {
  return new Date(ts).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
}

/** Время: «14:05» */
export function fmtTime(ts) {
  return new Date(ts).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}

/** Ключ дня YYYY-MM-DD (локальная зона) */
export function dayKey(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Скачивание файла */
export function download(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
