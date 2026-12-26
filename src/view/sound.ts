// Efectos breves sintetizados al activar un control. No se cargan pistas externas.
export class Sound {
  private ctx?: AudioContext
  private noise?: AudioBuffer
  private output?: DynamicsCompressorNode
  constructor(
    private enabled: () => boolean,
    private vibrationEnabled: () => boolean,
  ) {}

  unlock() {
    if (!window.AudioContext) return
    if (!this.ctx) {
      this.ctx = new AudioContext()
      this.output = this.ctx.createDynamicsCompressor()
      this.output.threshold.value = -11
      this.output.connect(this.ctx.destination)
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {})
  }

  private tone(
    from: number,
    to: number,
    length: number,
    gain: number,
    type: OscillatorType | 'noise' = 'triangle',
    delay = 0,
  ) {
    const ctx = this.ctx
    if (!ctx || !this.enabled() || ctx.state !== 'running') return
    const t = ctx.currentTime + delay
    const volume = ctx.createGain()
    volume.gain.setValueAtTime(0.001, t)
    volume.gain.exponentialRampToValueAtTime(gain, t + 0.006)
    volume.gain.exponentialRampToValueAtTime(0.0001, t + length)
    volume.connect(this.output!)
    if (type === 'noise') {
      if (!this.noise) {
        this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
        const out = this.noise.getChannelData(0)
        for (let i = 0; i < out.length; ++i) out[i] = Math.random() * 2 - 1
      }
      const node = ctx.createBufferSource()
      node.buffer = this.noise
      const filter = ctx.createBiquadFilter()
      filter.frequency.setValueAtTime(from, t)
      filter.frequency.exponentialRampToValueAtTime(to, t + length)
      node.connect(filter).connect(volume)
      node.start(t)
      node.stop(t + length)
    } else {
      const node = ctx.createOscillator()
      node.type = type
      node.frequency.setValueAtTime(from, t)
      node.frequency.exponentialRampToValueAtTime(to, t + length)
      node.connect(volume)
      node.start(t)
      node.stop(t + length)
    }
  }

  feedback(type: 'click' | 'drink' | 'buy' | 'chest') {
    if (type === 'click') this.tone(550, 340, 0.09, 0.08)
    if (type === 'drink') this.tone(215, 1250, 0.33, 0.13, 'sine')
    if (type === 'buy') {
      this.tone(350, 190, .07, .16)
      this.tone(1200, 910, .17, .08, 'sine', .032)
    }
    if (type === 'chest') {
      this.tone(410, 180, .09, .18, 'triangle')
      this.tone(1050, 200, .12, .1, 'noise', .02)
      this.tone(420, 1800, .28, .12, 'sine', .08)
      this.haptic(22)
    }
  }
  lift(perfect: boolean) {
    this.tone(175, perfect ? 1020 : 510, 0.21, 0.115)
    this.tone(1250, 220, 0.08, 0.105, 'noise')
    this.tone(3900, 1700, .063, .056, 'noise', .06)
  }
  hit(pitch: number, heavy: boolean, broke: boolean, fist = 0) {
    if (fist >= 5) this.tone(155 - fist * 4, 28, 0.26 + fist * 0.012, 0.16, 'sine')
    if (fist === 7) this.tone(2500, 66, 0.42, 0.18, 'noise')
    if (fist === 8 || fist === 6) this.tone(2700, 1100, 0.29, 0.085, 'triangle')
    if (fist === 9) this.tone(1850, 90, 0.18, 0.066, 'sawtooth')
    if (fist >= 11) this.tone(67, 830, 0.36, 0.078, 'triangle')
    this.tone(pitch * 1.6, 35, heavy ? 0.31 : 0.18, 0.26)
    this.tone(heavy ? 6400 : 3100, 150, broke ? 0.5 : 0.16, 0.23, 'noise')
    if (pitch > 180) this.tone(pitch * 3, pitch * 2.7, 0.3, 0.06, 'sine')
    if (heavy) this.tone(480, 90, 0.16, 0.07, 'square')
    if (broke) this.tone(1000, 1650, 0.36, 0.15)
  }

  impactFeedback(kind: 'critical' | 'wall' | 'boss') {
    if (kind === 'critical') this.tone(2500, 650, .13, .11, 'triangle', .016)
    if (kind === 'wall' || kind === 'boss') this.tone(86, 28, .37, .19, 'sine', .022)
    if (kind === 'boss') {
      this.tone(3800, 135, .48, .16, 'noise', .052)
      this.tone(180, 95, .28, .12, 'triangle', .15)
    }
    this.haptic(kind === 'boss' ? [36, 24, 43] : kind === 'wall' ? 42 : 23)
  }

  private haptic(pattern: number | number[]) {
    if (this.vibrationEnabled()) navigator.vibrate?.(pattern)
  }
}
