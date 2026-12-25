/**
 * Motion — выразительный моушен-слой.
 * Анимированные счётчики, ripple, каскад появления, тосты.
 */

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Плавный счётчик числа (easeOutExpo) */
export function countUp(el, target, duration = 900, format = (v) => Math.round(v).toLocaleString('ru-RU')) {
  if (reduced() || target <= 0) { el.textContent = format(target); return; }
  const start = performance.now();
  const from = 0;
  function frame(now) {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(2, -10 * t);
    el.textContent = format(from + (target - from) * eased);
    if (t < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

/** Каскадное появление детей (card-in уже в CSS, задаём задержки) */
export function cascade(elements, step = 70) {
  elements.forEach((el, i) => {
    el.style.animationDelay = `${i * step}ms`;
  });
}

/** Ripple-эффект на тап (премиум-тактильность) */
export function ripple(e) {
  if (reduced()) return;
  const host = e.currentTarget;
  const rect = host.getBoundingClientRect();
  const r = document.createElement('span');
  const size = Math.max(rect.width, rect.height) * 2;
  r.style.cssText = `
    position: absolute; border-radius: 50%; pointer-events: none;
    width: ${size}px; height: ${size}px;
    left: ${e.clientX - rect.left - size / 2}px;
    top: ${e.clientY - rect.top - size / 2}px;
    background: radial-gradient(circle, rgba(255,255,255,0.25), transparent 60%);
    transform: scale(0); opacity: 1;
    transition: transform 0.5s cubic-bezier(0.22,1,0.36,1), opacity 0.5s;
  `;
  const prev = getComputedStyle(host).position;
  if (prev === 'static') host.style.position = 'relative';
  if (getComputedStyle(host).overflow !== 'hidden') host.dataset.rippleClip = '1', host.style.overflow = 'hidden';
  host.appendChild(r);
  requestAnimationFrame(() => {
    r.style.transform = 'scale(1)';
    r.style.opacity = '0';
  });
  setTimeout(() => r.remove(), 550);
}

/** Пульс статуса карточки навыка */
export function pulse(el, ok) {
  if (reduced() || !el) return;
  const cls = ok ? 'pulse-ok' : 'pulse-cd';
  el.classList.remove('pulse-ok', 'pulse-cd');
  void el.offsetWidth; // рестарт анимации
  el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), 750);
}

/* --- Звуковой и тактильный сигнал «КД готов» --- */

let audioCtx = null;

/** Короткий восходящий аккорд (WebAudio, без файлов) */
export function chime() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const t0 = audioCtx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t = t0 + i * 0.09;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.12, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + 0.55);
    });
  } catch { /* звук не критичен */ }
}

/** Вибро-паттерн (если устройство поддерживает) */
export function buzz(pattern = [80]) {
  try { navigator.vibrate?.(pattern); } catch { /* нет вибро — ок */ }
}

/** Тост с кнопкой отмены */
export function toast(message, { actionLabel, onAction, duration = 4000 } = {}) {
  document.querySelectorAll('.toast').forEach((t) => t.remove());
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `<span></span>${actionLabel ? '<button type="button"></button>' : ''}`;
  el.querySelector('span').textContent = message;
  if (actionLabel) {
    const btn = el.querySelector('button');
    btn.textContent = actionLabel;
    btn.addEventListener('click', () => { onAction?.(); dismiss(); });
  }
  document.body.appendChild(el);
  let timer = setTimeout(dismiss, duration);
  function dismiss() {
    clearTimeout(timer);
    el.classList.add('out');
    setTimeout(() => el.remove(), 200);
  }
  return dismiss;
}
