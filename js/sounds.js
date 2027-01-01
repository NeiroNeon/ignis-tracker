/**
 * Генерация звуков через Web Audio API
 * Без внешних файлов — всё синтезируется на лету
 */

const SOUNDS = {
  // 5 основных звуков + звук для переключения
  sale: { type: 'success', freq: 800, duration: 0.15 },        // Продажа навыка — дзинь
  ready: { type: 'victory', freq: 1000, duration: 0.4 },       // Навык готов — фанфары
  error: { type: 'error', freq: 300, duration: 0.15 },         // Ошибка — буу
  tabSwitch: { type: 'whoosh', duration: 0.15 },               // Смена вкладки — свист
  snowToggle: { type: 'magic', duration: 0.4 },                // Снежинки — магия
  toggle: { type: 'click', freq: 500, duration: 0.05 },        // Переключение — клик
};

let audioContext = null;

function getAudioContext() {
  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
  }
  return audioContext;
}

/**
 * Генерация звука по параметрам
 */
function generateSound(soundConfig) {
  const ctx = getAudioContext();
  const now = ctx.currentTime;
  
  switch (soundConfig.type) {
    case 'success':
      return generateSuccess(ctx, now, soundConfig);
    
    case 'error':
      return generateError(ctx, now, soundConfig);
    
    case 'whoosh':
      return generateWhoosh(ctx, now, soundConfig);
    
    case 'victory':
      return generateVictory(ctx, now, soundConfig);
    
    case 'bell':
      return generateBell(ctx, now, soundConfig);
    
    case 'magic':
      return generateMagic(ctx, now, soundConfig);
    
    case 'click':
      return generateClick(ctx, now, soundConfig);
    
    default:
      return generateClick(ctx, now, { freq: 500, duration: 0.05 });
  }
}

/**
 * Успешный звук (дзинь, поп)
 */
function generateSuccess(ctx, now, config) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  
  osc.connect(gain);
  gain.connect(ctx.destination);
  
  osc.frequency.setValueAtTime(config.freq || 800, now);
  osc.frequency.exponentialRampToValueAtTime((config.freq || 800) * 1.5, now + 0.05);
  
  const vol = config.volume || 0.35;
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.01, now + (config.duration || 0.15));
  
  osc.start(now);
  osc.stop(now + (config.duration || 0.15));
}

/**
 * Звук ошибки (бум, бузз)
 */
function generateError(ctx, now, config) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  
  osc.connect(gain);
  gain.connect(ctx.destination);
  
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(config.freq || 200, now);
  osc.frequency.exponentialRampToValueAtTime(100, now + (config.duration || 0.2));
  
  const vol = config.volume || 0.35;
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.01, now + (config.duration || 0.2));
  
  osc.start(now);
  osc.stop(now + (config.duration || 0.2));
}

/**
 * Свист/переход (whoosh)
 */
function generateWhoosh(ctx, now, config) {
  const duration = config.duration || 0.15;
  const noise = ctx.createBufferSource();
  const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * duration, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  
  // Генерируем белый шум
  for (let i = 0; i < data.length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  
  noise.buffer = noiseBuffer;
  
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1000, now);
  filter.frequency.exponentialRampToValueAtTime(100, now + duration);
  filter.Q.setValueAtTime(1, now);
  
  const gain = ctx.createGain();
  const vol = config.volume || 0.35;
  gain.gain.setValueAtTime(vol * 0.5, now); // Уменьшаем шум
  gain.gain.exponentialRampToValueAtTime(0.01, now + duration);
  
  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  
  noise.start(now);
  noise.stop(now + duration);
}

/**
 * Победная фанфара (готовность навыка)
 */
function generateVictory(ctx, now, config) {
  const duration = config.duration || 0.4;
  const notes = [
    { freq: 523.25, time: 0 },      // C5
    { freq: 659.25, time: 0.1 },    // E5
    { freq: 783.99, time: 0.2 },    // G5
    { freq: 1046.50, time: 0.3 },   // C6
  ];
  
  const vol = config.volume || 0.35;
  
  notes.forEach(note => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    osc.frequency.setValueAtTime(note.freq, now + note.time);
    
    gain.gain.setValueAtTime(0, now + note.time);
    gain.gain.linearRampToValueAtTime(vol, now + note.time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.01, now + note.time + 0.15);
    
    osc.start(now + note.time);
    osc.stop(now + note.time + 0.15);
  });
}

/**
 * Колокольчик (уведомление)
 */
function generateBell(ctx, now, config) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  
  osc.connect(gain);
  gain.connect(ctx.destination);
  
  osc.type = 'sine';
  osc.frequency.setValueAtTime(config.freq || 1200, now);
  
  const vol = config.volume || 0.35;
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.01, now + (config.duration || 0.2));
  
  osc.start(now);
  osc.stop(now + (config.duration || 0.2));
}

/**
 * Магический звук (снежинки, тема)
 */
function generateMagic(ctx, now, config) {
  const duration = config.duration || 0.3;
  const baseFreq = 400;
  const vol = config.volume || 0.35;
  
  // Генерируем несколько гармоник
  for (let i = 0; i < 3; i++) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq * (i + 1), now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * (i + 1) * 2, now + duration);
    
    gain.gain.setValueAtTime(vol / (i + 1), now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + duration);
    
    osc.start(now);
    osc.stop(now + duration);
  }
}

/**
 * Клик (короткий)
 */
function generateClick(ctx, now, config) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  
  osc.connect(gain);
  gain.connect(ctx.destination);
  
  osc.type = 'square';
  osc.frequency.setValueAtTime(config.freq || 500, now);
  
  const vol = config.volume || 0.35;
  gain.gain.setValueAtTime(vol * 0.5, now);
  gain.gain.exponentialRampToValueAtTime(0.01, now + (config.duration || 0.05));
  
  osc.start(now);
  osc.stop(now + (config.duration || 0.05));
}

/**
 * Воспроизвести звук по имени
 */
export function playSound(name, volume = 0.35) {
  if (!SOUNDS[name]) {
    console.warn(`Звук "${name}" не найден`);
    return;
  }
  
  try {
    const ctx = getAudioContext();
    
    // Восстанавливаем контекст если он приостановлен
    if (ctx.state === 'suspended') {
      ctx.resume();
    }
    
    const config = { ...SOUNDS[name] };
    config.volume = volume; // Передаём громкость в генератор
    
    // Применяем громкость
    const originalGenerate = {
      success: generateSuccess,
      error: generateError,
      whoosh: generateWhoosh,
      victory: generateVictory,
      bell: generateBell,
      magic: generateMagic,
      click: generateClick,
    };
    
    const generator = originalGenerate[config.type];
    if (generator) {
      generator(ctx, ctx.currentTime, config);
    }
  } catch (e) {
    console.warn('Ошибка воспроизведения звука:', e);
  }
}

/**
 * Инициализация аудио-контекста (вызывать при первом взаимодействии)
 */
export function initAudio() {
  try {
    getAudioContext();
  } catch (e) {
    console.warn('Web Audio API недоступен:', e);
  }
}