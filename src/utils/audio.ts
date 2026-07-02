/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Web Audio API Synthesis Engine for Neon Snake game events
class AudioEngine {
  private ctx: AudioContext | null = null;

  private init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    // Resume context if suspended by browser autoplay policy
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  // Play a soft high-pitched "plink" sound for collecting an orb
  playCollectOrb() {
    this.init();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    // Sine wave for smooth plink
    osc.type = 'sine';
    
    // Quick random slight variation in pitch to make consecutive collections sound musical
    const randomFreq = 523.25 * (1 + Math.random() * 0.15); // C5 base with slight variation
    osc.frequency.setValueAtTime(randomFreq, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(randomFreq * 1.5, this.ctx.currentTime + 0.08);

    gain.gain.setValueAtTime(0.08, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.12);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.12);
  }

  // Play a rising cosmic arpeggio or chime sound for collecting a power-up
  playCollectPowerUp(type: 'SPEED' | 'GROWTH') {
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const baseFreq = type === 'SPEED' ? 440 : 330; // A4 for speed, E4 for growth
    
    // Play 3 rapid staggered synth notes for a cool sci-fi arpeggio
    const playNote = (delay: number, pitchMultiplier: number, wave: 'sine' | 'triangle') => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.type = wave;
      osc.frequency.setValueAtTime(baseFreq * pitchMultiplier, now + delay);
      
      gain.gain.setValueAtTime(0.0, now + delay);
      gain.gain.linearRampToValueAtTime(0.08, now + delay + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.25);

      osc.start(now + delay);
      osc.stop(now + delay + 0.25);
    };

    if (type === 'SPEED') {
      // High-tech rapid upward scale
      playNote(0, 1.0, 'sine');
      playNote(0.06, 1.25, 'sine');
      playNote(0.12, 1.5, 'sine');
      playNote(0.18, 2.0, 'sine');
    } else {
      // Growth boom: rich warm chime
      playNote(0, 1.0, 'triangle');
      playNote(0.08, 1.5, 'triangle');
      playNote(0.16, 2.0, 'triangle');
    }
  }

  // Play a descending dramatic low noise/oscillator boom for player death/crashing
  playCrash() {
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    // Sawtooth wave for a classic retro game crash feel
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.5);

    // Apply rapid vibrato to sound like a crash explosion
    const vibrato = this.ctx.createOscillator();
    const vibratoGain = this.ctx.createGain();
    vibrato.frequency.value = 35;
    vibratoGain.gain.value = 25;

    vibrato.connect(vibratoGain);
    vibratoGain.connect(osc.frequency);
    vibrato.start();

    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

    osc.start();
    osc.stop(now + 0.6);
    vibrato.stop(now + 0.6);
  }

  // Soft click sound for UI buttons
  playUIClick() {
    this.init();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(600, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(200, this.ctx.currentTime + 0.05);

    gain.gain.setValueAtTime(0.05, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.05);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.05);
  }

  // Play a short downward buzzer sound for mismatched color orb collections
  playMismatchOrb() {
    this.init();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(80, this.ctx.currentTime + 0.15);

    gain.gain.setValueAtTime(0.08, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.15);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.15);
  }
}

export const gameAudio = new AudioEngine();
