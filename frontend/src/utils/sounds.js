// Synthesized chess sounds using Web Audio API (no external audio files required)

let audioCtx = null;
let soundEnabled = true;

function getContext() {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    audioCtx = new AudioContext();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function setSoundEnabled(enabled) {
  soundEnabled = Boolean(enabled);
}

export function isSoundEnabled() {
  return soundEnabled;
}

function playTone({ freq, endFreq, duration = 0.08, type = 'triangle', volume = 0.12, delay = 0 }) {
  if (!soundEnabled) return;
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.01);
}

function playWoodClick(pitch = 220, volume = 0.16, delay = 0) {
  if (!soundEnabled) return;
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(pitch * 1.4, now);
  osc.frequency.exponentialRampToValueAtTime(pitch * 0.45, now + 0.055);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.075);
}

export function playMoveSound() {
  playWoodClick(240, 0.18);
}

export function playCaptureSound() {
  playWoodClick(180, 0.22);
  playTone({ freq: 420, endFreq: 140, duration: 0.07, type: 'triangle', volume: 0.12, delay: 0.015 });
}

export function playCastleSound() {
  playWoodClick(230, 0.16, 0);
  playWoodClick(270, 0.14, 0.09);
}

export function playCheckSound() {
  playWoodClick(260, 0.14);
  playTone({ freq: 620, endFreq: 520, duration: 0.12, type: 'sine', volume: 0.12, delay: 0.03 });
}

export function playPromoteSound() {
  playTone({ freq: 440, duration: 0.08, type: 'triangle', volume: 0.1, delay: 0 });
  playTone({ freq: 587, duration: 0.08, type: 'triangle', volume: 0.1, delay: 0.06 });
  playTone({ freq: 880, duration: 0.16, type: 'triangle', volume: 0.12, delay: 0.12 });
}

export function playGameStartSound() {
  playTone({ freq: 392, duration: 0.1, type: 'sine', volume: 0.08, delay: 0 });
  playTone({ freq: 523.25, duration: 0.14, type: 'sine', volume: 0.09, delay: 0.09 });
}

export function playGameEndSound(isVictory = false) {
  if (isVictory) {
    playTone({ freq: 523.25, duration: 0.14, type: 'triangle', volume: 0.1, delay: 0 });
    playTone({ freq: 659.25, duration: 0.14, type: 'triangle', volume: 0.1, delay: 0.1 });
    playTone({ freq: 783.99, duration: 0.28, type: 'triangle', volume: 0.12, delay: 0.2 });
  } else {
    playTone({ freq: 392, duration: 0.18, type: 'sine', volume: 0.09, delay: 0 });
    playTone({ freq: 311.13, duration: 0.26, type: 'sine', volume: 0.09, delay: 0.14 });
  }
}

export function playTickSound() {
  playTone({ freq: 900, duration: 0.03, type: 'sine', volume: 0.05 });
}
