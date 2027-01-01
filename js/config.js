/**
 * Конфигурация Ignis Tracker.
 * Единый источник: настройки, палитра, иконки.
 */

export const CONFIG = {
  name: 'Трекер Игниса',
  version: '4.6.0',
  storageKey: 'ignis_tracker_v4',
  defaultCdHours: 168, // 7 дней
  splashMs: 1400,
  currency: '₲',
  // Валюты Minecraft: колл (кк) и осколок (🔹). 1 осколок = 1000 коллов.
  // Формат: { name, unit, perShard, lo, hi } — lo/hi в коллах (диапазон ценника).
  shards: {
    coll: { name: 'коллов', unit: 'кк', perShard: 0, lo: 2500, hi: 10000 },
    shard: { name: 'осколков', unit: '🔹', perShard: 1000, lo: 25, hi: 50 },
  },
  limits: { name: 40, desc: 120, note: 200 },
};

/** Палитра профессий */
export const PALETTE = [
  '#f5a524', '#ff7a18', '#ef4444', '#ec4899',
  '#8b5cf6', '#3b82f6', '#14b8a6', '#34d399',
];

const S = (inner) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;

/** Иконки профессий */
export const PROF_ICONS = {
  anvil: S('<path d="M4 8h16l-2.5 4.5H9L4 8z"/><path d="M9 12.5V16H6l-1 4h14l-1-4h-3v-3.5"/><path d="M2 8h20"/>'),
  hammer: S('<rect x="5" y="3" width="14" height="6" rx="1.5"/><path d="M12 9v4"/><path d="M8.5 13h7l-1.2 7.2a1 1 0 0 1-1 .8h-2.6a1 1 0 0 1-1-.8L8.5 13z"/>'),
  sword: S('<path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/>'),
  flame: S('<path d="M12 22c4.4 0 7-2.8 7-6.5 0-3.2-2-5.3-3.7-7.2C13.8 6.6 13 4.8 13 2c-3.5 1.8-5 4.7-5 7.5 0 1.6.6 2.9 1.5 4C9 12 8 10.5 8 9c-1.8 1.5-3 3.8-3 6.5C5 19.2 7.6 22 12 22z"/>'),
  shield: S('<path d="M12 2 4 5.5v5.6c0 4.8 3.3 8.7 8 10.9 4.7-2.2 8-6.1 8-10.9V5.5L12 2z"/>'),
  flask: S('<path d="M9.5 2.5h5"/><path d="M10.5 2.5v6.2L4.9 18a2.6 2.6 0 0 0 2.2 4h9.8a2.6 2.6 0 0 0 2.2-4l-5.6-9.3V2.5"/><path d="M7.5 14h9"/>'),
  bow: S('<path d="M17 3h4v4"/><path d="M18.5 2.5C13 4 8.5 8.5 7 14l3.5 3.5C16 16 20.5 11.5 22 6"/><path d="M2.5 21.5 12 12"/>'),
  staff: S('<circle cx="15" cy="6" r="3"/><path d="M13 8.5 3 21"/>'),
  gem: S('<path d="M6 3h12l4 6-10 12L2 9l4-6z"/><path d="M2 9h20"/><path d="M9 3l3 6 3-6"/>'),
  crown: S('<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-1.5 11h-15L3 8z"/>'),
  book: S('<path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><path d="M9 7h7"/><path d="M9 11h5"/>'),
  chest: S('<rect x="3" y="8" width="18" height="13" rx="2"/><path d="M3 12h18"/><path d="M12 12v4"/><path d="M7 8V6a5 5 0 0 1 10 0v2"/>'),
};

/** Иконки навыков */
export const SKILL_ICONS = {
  sword: S('<path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/>'),
  hammer: S('<rect x="5" y="3" width="14" height="6" rx="1.5"/><path d="M12 9v4"/><path d="M8.5 13h7l-1.2 7.2a1 1 0 0 1-1 .8h-2.6a1 1 0 0 1-1-.8L8.5 13z"/>'),
  shield: S('<path d="M12 2 4 5.5v5.6c0 4.8 3.3 8.7 8 10.9 4.7-2.2 8-6.1 8-10.9V5.5L12 2z"/>'),
  star: S('<path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5-5.9-3.1-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9 2.9-6z"/>'),
  sparkles: S('<path d="M12 3l1.7 4.3L18 9l-4.3 1.7L12 15l-1.7-4.3L6 9l4.3-1.7L12 3z"/><path d="M19 14l.9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14z"/>'),
  flame: S('<path d="M12 22c4.4 0 7-2.8 7-6.5 0-3.2-2-5.3-3.7-7.2C13.8 6.6 13 4.8 13 2c-3.5 1.8-5 4.7-5 7.5 0 1.6.6 2.9 1.5 4C9 12 8 10.5 8 9c-1.8 1.5-3 3.8-3 6.5C5 19.2 7.6 22 12 22z"/>'),
  potion: S('<path d="M8 2.5h8"/><path d="M9.5 2.5v4L7 9.5a6 6 0 1 0 10 0L14.5 6.5v-4"/><path d="M6.5 13h11"/>'),
  gem: S('<path d="M6 3h12l4 6-10 12L2 9l4-6z"/><path d="M2 9h20"/>'),
  coin: S('<circle cx="12" cy="12" r="9"/><path d="M12 7v10"/><path d="M15 9.5c-.6-1-1.6-1.5-3-1.5-2 0-3 1-3 2.2 0 3 6 1.6 6 4.4 0 1.3-1.2 2.4-3 2.4-1.6 0-2.7-.6-3.2-1.7"/>'),
  bow: S('<path d="M17 3h4v4"/><path d="M18.5 2.5C13 4 8.5 8.5 7 14l3.5 3.5C16 16 20.5 11.5 22 6"/><path d="M2.5 21.5 12 12"/>'),
  heart: S('<path d="M12 21S3.5 15.4 3.5 9.3A4.6 4.6 0 0 1 12 6.7a4.6 4.6 0 0 1 8.5 2.6C20.5 15.4 12 21 12 21z"/>'),
  crown: S('<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-1.5 11h-15L3 8z"/>'),
};

/** Цвет навыка по иконке */
export const SKILL_COLORS = {
  sword: '#ef4444', hammer: '#f5a524', shield: '#3b82f6', star: '#fbbf24',
  sparkles: '#8b5cf6', flame: '#ff7a18', potion: '#ec4899', gem: '#06b6d4',
  coin: '#eab308', bow: '#34d399', heart: '#f87171', crown: '#f5a524',
};
