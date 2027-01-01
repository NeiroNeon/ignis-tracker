/**
 * Storage — localStorage, валидация, миграции, экспорт/импорт.
 *
 * State v4:
 * {
 *   version: 4,
 *   professions: [{ id, name, desc, icon, color, cdHours, skills: [{id, name, icon}] }],
 *   skills: { [skillId]: { readyAt: number|null, sales: [{at, sum, note}] } },
 *   createdAt, updatedAt
 * }
 */
import { CONFIG } from './config.js';

export class Storage {
  constructor() {
    this.key = CONFIG.storageKey;
  }

  /** Стартовое состояние: профессия «Кузнец» с классическими навыками */
  defaultState() {
    const now = Date.now();
    const mk = (id, name, icon) => ({ id, name, icon });
    const skills = [
      mk('sk_master_w', 'Шедевр оружия', 'sword'),
      mk('sk_master_a', 'Шедевр брони', 'shield'),
      mk('sk_guarantee', 'Гарантия улучшения', 'star'),
      mk('sk_rework', 'Звёздная перековка', 'sparkles'),
    ];
    return {
      version: 4,
      professions: [{
        id: 'blacksmith',
        name: 'Кузнец',
        desc: 'Крафт и улучшение снаряжения',
        icon: 'anvil',
        color: '#f5a524',
        cdHours: CONFIG.defaultCdHours,
        skills,
      }],
      skills: Object.fromEntries(skills.map((s) => [s.id, { readyAt: null, sales: [] }])),
      notify: false,
      sound: true,
      createdAt: now,
      updatedAt: now,
    };
  }

  blankState() {
    const now = Date.now();
    return { version: 4, professions: [], skills: {}, notify: false, sound: true, createdAt: now, updatedAt: now };
  }

  load() {
    try {
      const raw = localStorage.getItem(this.key);
      if (!raw) return null;
      return this.normalize(JSON.parse(raw));
    } catch (e) {
      console.error('Storage: ошибка загрузки', e);
      return null;
    }
  }

  save(state) {
    state.updatedAt = Date.now();
    try {
      localStorage.setItem(this.key, JSON.stringify(state));
    } catch (e) {
      console.error('Storage: ошибка сохранения', e);
    }
  }

  /** Валидация и очистка произвольного state (импорт или localStorage) */
  normalize(data) {
    if (!data || typeof data !== 'object' || !Array.isArray(data.professions)) return null;
    const skills = {};
    const profs = [];
    for (const p of data.professions) {
      if (!p || typeof p !== 'object' || !p.id || !p.name) continue;
      const sk = Array.isArray(p.skills) ? p.skills.filter((s) => s && s.id && s.name) : [];
      profs.push({
        id: String(p.id),
        name: String(p.name).slice(0, CONFIG.limits.name),
        desc: String(p.desc || '').slice(0, CONFIG.limits.desc),
        icon: String(p.icon || 'anvil'),
        color: /^#[0-9a-fA-F]{6}$/.test(p.color) ? p.color : '#f5a524',
        cdHours: Math.min(9999, Math.max(1, Number(p.cdHours) || CONFIG.defaultCdHours)),
        skills: sk.map((s) => ({
          id: String(s.id),
          name: String(s.name).slice(0, CONFIG.limits.name),
          icon: String(s.icon || 'star'),
        })),
      });
    }
    const theme = data.theme === 'light' || data.theme === 'dark' ? data.theme : null;
    if (data.skills && typeof data.skills === 'object') {
      for (const [id, st] of Object.entries(data.skills)) {
        if (!st || typeof st !== 'object') continue;
        const sales = Array.isArray(st.sales)
          ? st.sales.filter((s) => s && s.at).map((s) => ({
              at: Number(s.at),
              sum: Math.max(0, Number(s.sum) || 0),
              note: String(s.note || '').slice(0, CONFIG.limits.note),
            }))
          : [];
        skills[String(id)] = {
          readyAt: st.readyAt == null ? null : Number(st.readyAt),
          sales,
        };
      }
    }
    // Сироты: состояние навыков без владельца — чистим
    const owned = new Set(profs.flatMap((p) => p.skills.map((s) => s.id)));
    for (const id of Object.keys(skills)) if (!owned.has(id)) delete skills[id];
    return {
      version: 4,
      professions: profs,
      skills,
      theme,
      notify: data.notify === true,
      createdAt: Number(data.createdAt) || Date.now(),
      updatedAt: Date.now(),
    };
  }

  exportJson(state) {
    return JSON.stringify(state, null, 2);
  }

  exportCsv(state) {
    const rows = [['Профессия', 'Навык', 'Дата продажи', 'Сумма', 'Заметка']];
    for (const p of state.professions) {
      for (const s of p.skills) {
        const st = state.skills[s.id];
        if (!st || !st.sales.length) {
          rows.push([p.name, s.name, '', '', '']);
          continue;
        }
        for (const sale of st.sales) {
          rows.push([p.name, s.name, new Date(sale.at).toISOString(), sale.sum, sale.note]);
        }
      }
    }
    return rows
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';'))
      .join('\r\n');
  }
}
