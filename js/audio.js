/**
 * 8-bit 像素风格 Web Audio 合成音效模块
 * 无需外部音频素材，支持离线播放与静音切换
 */
(function (global) {
  class PixelAudio {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      this.lastReelTick = 0;
    }

    init() {
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    toggle() {
      this.enabled = !this.enabled;
      return this.enabled;
    }

    tone(freq, duration, type = 'square', volume = 0.08, delay = 0, slideTo = null) {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
      }

      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + duration + 0.01);
    }

    noise(duration, volume = 0.14) {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;

      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * duration);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      }

      const src = this.ctx.createBufferSource();
      src.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(volume, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start();
    }

    playLaunch() {
      this.tone(440, 0.09, 'square', 0.07, 0, 220);
    }

    playGrab(kind) {
      if (kind === 'diamond' || kind === 'mole_diamond') {
        this.tone(880, 0.07, 'square', 0.08, 0);
        this.tone(1174, 0.1, 'square', 0.08, 0.06);
      } else if (kind === 'rock') {
        this.tone(130, 0.11, 'triangle', 0.12, 0, 80);
      } else if (kind === 'bag') {
        this.tone(523, 0.06, 'square', 0.08, 0);
        this.tone(659, 0.08, 'square', 0.08, 0.05);
      } else {
        this.tone(330, 0.08, 'square', 0.08, 0, 440);
      }
    }

    playReelTick(nowMs, isHeavy) {
      const interval = isHeavy ? 230 : 120;
      if (nowMs - this.lastReelTick < interval) return;
      this.lastReelTick = nowMs;
      this.tone(isHeavy ? 140 : 260, 0.035, 'square', 0.035);
    }

    playScore(value) {
      if (value >= 500) {
        this.tone(523, 0.07, 'square', 0.08, 0);
        this.tone(659, 0.07, 'square', 0.08, 0.07);
        this.tone(784, 0.07, 'square', 0.08, 0.14);
        this.tone(1046, 0.16, 'square', 0.09, 0.21);
      } else if (value >= 100) {
        this.tone(587, 0.07, 'square', 0.07, 0);
        this.tone(880, 0.12, 'square', 0.08, 0.07);
      } else {
        this.tone(392, 0.08, 'triangle', 0.08, 0);
      }
    }

    playExplosion() {
      this.noise(0.38, 0.2);
      this.tone(120, 0.28, 'sawtooth', 0.12, 0, 35);
    }

    playBuy() {
      this.tone(659, 0.06, 'square', 0.07, 0);
      this.tone(988, 0.11, 'square', 0.08, 0.06);
    }

    playTick() {
      this.tone(740, 0.04, 'square', 0.04);
    }

    playLevelClear() {
      const notes = [523, 659, 784, 1046, 784, 1046];
      const times = [0, 0.09, 0.18, 0.27, 0.4, 0.5];
      notes.forEach((n, i) => {
        this.tone(n, i === notes.length - 1 ? 0.24 : 0.09, 'square', 0.08, times[i]);
      });
    }

    playGameOver() {
      const notes = [392, 349, 311, 261];
      notes.forEach((n, i) => {
        this.tone(n, 0.16, 'sawtooth', 0.07, i * 0.15);
      });
    }
  }

  global.PixelAudio = new PixelAudio();
})(window);
