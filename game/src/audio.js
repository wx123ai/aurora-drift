// Synthesised sound effects, no audio files: every blip is a WebAudio
// oscillator, so the game stays offline and asset-free.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (!context) {
      try {
        const AudioContext = window.AudioContext ?? window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context && context.state === 'suspended') void context.resume();
    return context;
  }

  function tone(frequency, duration, type, volume, slideTo) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    try {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);
      if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
      gain.gain.setValueAtTime(volume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start();
      oscillator.stop(ctx.currentTime + duration);
    } catch {
      // Sound is garnish: a failed blip never stops the game.
    }
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    scan() {
      tone(880, 0.25, 'sine', 0.12, 1320);
    },
    survey() {
      tone(523, 0.12, 'triangle', 0.14);
      window.setTimeout(() => tone(659, 0.12, 'triangle', 0.14), 110);
      window.setTimeout(() => tone(784, 0.22, 'triangle', 0.14), 220);
    },
    reveal() {
      tone(220, 0.5, 'sawtooth', 0.07, 880);
    },
    hit() {
      tone(140, 0.2, 'square', 0.12, 60);
    },
    refuel() {
      tone(330, 0.15, 'sine', 0.12, 660);
    },
    over() {
      tone(392, 0.3, 'triangle', 0.12, 196);
      window.setTimeout(() => tone(262, 0.5, 'triangle', 0.12), 280);
    },
  };
}
