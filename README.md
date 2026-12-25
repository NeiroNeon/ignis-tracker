<div align="center">

# 🔥 Трекер Игниса

**Профессии, навыки и продажи с таймерами отката (КД).**
Тёмный премиум PWA с выразительным моушен-дизайном.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-ignis--tracker-f5a524?style=for-the-badge&logo=github&logoColor=white)](https://neironeon.github.io/ignis-tracker/)
[![GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-deployed-2b90d9?style=for-the-badge&logo=githubpages&logoColor=white)](https://neironeon.github.io/ignis-tracker/)
[![Deploy](https://img.shields.io/github/actions/workflow/status/NeiroNeon/ignis-tracker/pages.yml?style=for-the-badge&label=Pages%20build&logo=githubactions&logoColor=white)](https://github.com/NeiroNeon/ignis-tracker/actions/workflows/pages.yml)
[![Version](https://img.shields.io/badge/version-4.5.0-ff7a18?style=for-the-badge)](https://github.com/NeiroNeon/ignis-tracker/releases)
[![PWA](https://img.shields.io/badge/PWA-ready-34d399?style=for-the-badge&logo=pwa&logoColor=white)](#-запуск)
[![License MIT](https://img.shields.io/badge/license-MIT-60a5fa?style=for-the-badge)](LICENSE)

**Стек:** чистый HTML/CSS/JS — без зависимостей и сборщиков.

</div>

---

## 📞 Контакты и сообщества

<table>
<tr>
<td width="33%" align="center">
<a href="https://t.me/IgnisTracker">
<img src="https://img.shields.io/badge/Канал-IgnisTracker-2CA5E0?style=for-the-badge&logo=telegram&logoColor=white" alt="Telegram-канал"/><br>
<sub>Новости, апдейты, советы</sub>
</a>
</td>
<td width="33%" align="center">
<a href="https://t.me/UrsaLoom">
<img src="https://img.shields.io/badge/Личка-%40UrsaLoom-2CA5E0?style=for-the-badge&logo=telegram&logoColor=white" alt="Telegram личка"/><br>
<sub>Вопросы и предложения</sub>
</a>
</td>
<td width="33%" align="center">
<img src="https://img.shields.io/badge/Discord-snouhydrogen-5865F2?style=for-the-badge&logo=discord&logoColor=white" alt="Discord"/><br>
<sub>Пиши в ЛС: <b>snouhydrogen</b></sub>
</td>
</tr>
</table>

<div align="center">

[![Telegram](https://custom-icon-badges.demolab.com/badge/Telegram-канал_и_личка-2CA5E0?style=flat-square&logo=telegram&logoColor=white)](https://t.me/IgnisTracker)
[![Discord](https://img.shields.io/discord/0?style=flat-square&label=Discord&color=5865F2&labelColor=1d1d29)](https://discord.com/users/snouhydrogen)
[![GitHub](https://img.shields.io/badge/GitHub-NeiroNeon-181717?style=flat-square&logo=github&logoColor=white)](https://github.com/NeiroNeon)
[![Stars](https://img.shields.io/github/stars/NeiroNeon/ignis-tracker?style=flat-square&color=f5a524&labelColor=1d1d29)](https://github.com/NeiroNeon/ignis-tracker/stargazers)
[![Issues](https://img.shields.io/github/issues/NeiroNeon/ignis-tracker?style=flat-square&color=ff7a18&labelColor=1d1d29)](https://github.com/NeiroNeon/ignis-tracker/issues)

</div>

---

## Возможности

- **Профессии** — карточки с иконкой, цветом, статистикой (готово / на КД / продажи / доход)
- **Навыки** — таймеры отката с кольцом прогресса, живой пересчёт каждую секунду
- **Продажи** — сумма и заметка; продажа готового навыка запускает КД
- **Обзор** — анимированные метрики с счётчиками
- **Календарь** — тепловая карта продаж по месяцам
- **Аналитика** — лидеры по доходу с анимированными барами
- **Данные** — экспорт/импорт JSON, экспорт CSV, удаление с подтверждением
- **Офлайн** — PWA: service worker, манифест, установка на домашний экран

## Моушен-дизайн

- Живой огненный фон (медленно дрейфующие градиенты)
- Каскадное появление карточек, ripple на тап
- Анимированные счётчики и бары
- Пульс при смене статуса КД (готово / на КД)
- Сплэш с дышащим логотипом
- Полная поддержка `prefers-reduced-motion`

## Запуск

Любой статический сервер:

```bash
npx serve .
# или
python3 -m http.server 8080
```

Открыть `http://localhost:8080`. Данные хранятся в localStorage браузера.

## Управление

| Действие | Как |
|---|---|
| Создать профессию | кнопка `+` на дашборде |
| Редактировать профессию | долгое нажатие на карточку |
| Добавить навык | кнопка `+` на странице профессии |
| Записать продажу / удалить навык | тап / долгое нажатие на навык |

## Структура

```
index.html      разметка
css/tokens.css  дизайн-токены
css/app.css     компоненты и анимации
js/             config · utils · storage · motion · app
sw.js           service worker
```

Правила разработки — [RULES.md](RULES.md), аудит — [AUDIT.md](AUDIT.md), планы развития — [ROADMAP.md](ROADMAP.md) (20 идей).

## 🌐 Live-версия (GitHub Pages)

| | |
|---|---|
| 🟢 **Сайт** | **<https://neironeon.github.io/ignis-tracker/>** |
| ⚙️ **Хостинг** | GitHub Pages (source: GitHub Actions) |
| 🔁 **Деплой** | автоматически при каждом пуше в [`main`](https://github.com/NeiroNeon/ignis-tracker/tree/main) |
| 📦 **Workflow** | [`.github/workflows/pages.yml`](.github/workflows/pages.yml) |
| 📊 **Статус сборки** | [![Pages build](https://img.shields.io/github/actions/workflow/status/NeiroNeon/ignis-tracker/pages.yml?label=&style=flat-square)](https://github.com/NeiroNeon/ignis-tracker/actions/workflows/pages.yml) |

> 💡 Откройте ссылку в браузере или Telegram — приложение работает офлайн (PWA), данные хранятся локально на устройстве.

Данные хранятся в localStorage браузера — каждая установка независима.

## 🤝 Вклад в проект

1. Форкни репозиторий или открой [Issue](https://github.com/NeiroNeon/ignis-tracker/issues)
2. Прочитай [RULES.md](RULES.md) — дизайн и код-стиль
3. Пул-реквест с описанием изменения

Хочешь предложить фичу? Гляни [ROADMAP.md](ROADMAP.md) — 20 направлений развития, или открывай [Issue](https://github.com/NeiroNeon/ignis-tracker/issues).

Нашёл баг или есть идея? Пиши в [Telegram-канал](https://t.me/IgnisTracker) или личку [@UrsaLoom](https://t.me/UrsaLoom), в Discord — **snouhydrogen**.

## Лицензия

MIT — см. [LICENSE](LICENSE).

<div align="center">
<sub>Сделано с 🔥 — NeiroNeon · 2026</sub>
</div>
