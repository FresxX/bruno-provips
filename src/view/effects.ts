import Phaser from 'phaser'
import { FISTS, WORLDS } from '../game/balance'
import { materials } from './art'
import type { Layout } from './layout'

const rand = Phaser.Math.FloatBetween
const choose = Phaser.Utils.Array.GetRandom

export class Effects {
  private dust: Phaser.GameObjects.Graphics
  private powers: Phaser.GameObjects.Graphics
  private sparks = Array.from({ length: 36 }, () => ({
    ms: 0,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    size: 0,
    color: 0,
    style: '',
  }))
  private cursor = 0
  private labels = new Map<string, Phaser.GameObjects.Text>()
  private leaves = Array.from({ length: 18 }, () => ({
    x: Math.random(),
    y: Math.random(),
    speed: rand(0.02, 0.07),
    phase: rand(0, 7),
  }))

  constructor(private scene: Phaser.Scene) {
    this.powers = scene.add.graphics().setDepth(7)
    this.dust = scene.add.graphics().setDepth(1)
  }

  clear() {
    this.labels.clear()
    this.powers.clear()
    for (const s of this.sparks) s.ms = 0
    for (const obj of this.scene.children.getChildren()) {
      if ('depth' in obj && typeof obj.depth === 'number' && obj.depth >= 8) obj.destroy()
    }
    this.dust.clear()
  }

  wave(x: number, y: number, height: number, critical: boolean, motion: boolean) {
    if (!motion) return
    const ring = this.scene.add.graphics().setPosition(x, y).setDepth(9)
    ring.lineStyle(Math.max(2, height * 0.018), critical ? 0xffdf77 : 0xff9358, 0.86)
    ring.strokeCircle(0, 0, height * 0.12)
    this.scene.tweens.add({
      targets: ring,
      scale: 2.6,
      alpha: 0,
      duration: 210,
      ease: 'Quad.Out',
      onComplete: () => ring.destroy(),
    })
  }

  // Un único lote de dibujo y un límite fijo incluso con Turbo y Coloso.
  power(level: number, x: number, y: number, height: number, portrait: boolean) {
    const { power, color } = FISTS[level]
    if (power === 'plain') return
    const count = portrait ? 8 : 12
    const u = height / 210
    for (let i = 0; i < count; i++) {
      const s = this.sparks[this.cursor++ % this.sparks.length]
      const a = (i / count) * Math.PI * 2
      const speed = rand(145, 410) * u
      s.ms = 330
      s.x = x
      s.y = y
      s.vx = speed * Math.cos(a)
      s.vy = speed * Math.sin(a) - (power === 'fire' ? 175 : 0) * u
      s.size = u * rand(5, 10)
      s.color = i % 3 ? color : power === 'fire' ? 0xffdf21 : 0xf5ffff
      s.style = i === 0 ? 'ring' : power
    }
  }

  private advanceSparks(delta: number) {
    const g = this.powers.clear()
    for (const s of this.sparks) {
      if (s.ms <= 0) continue
      const t = 1 - s.ms / 330
      s.ms -= delta
      const radius = s.size * (1 - t * 0.55)
      const dx = s.vx * t * 0.33
      const dy = s.vy * t * 0.33
      const warp = s.style === 'gravity' || s.style === 'void'
      const x = s.x + (warp ? dx * Math.sin(t * 5) - dy * Math.cos(t * 5) : dx)
      const y = s.y + (warp ? dy * Math.sin(t * 5) + dx * Math.cos(t * 5) : dy)
      g.lineStyle(Math.max(1, radius * 0.5), s.color, 1 - t)
      g.fillStyle(s.color, 1 - t * t)
      if (s.style === 'ring') {
        g.strokeCircle(s.x, s.y, (0.4 + t * 12) * s.size)
      } else if (s.style === 'electric') {
        g.beginPath()
          .moveTo(s.x, s.y)
          .lineTo(s.x + dx * 0.38, s.y + dy * 0.57)
          .lineTo(s.x + dx * 0.73, s.y + dy * 0.39)
          .lineTo(x, y)
          .strokePath()
      } else if (s.style === 'ice' || s.style === 'crystal') {
        g.fillTriangle(x - radius, y, x + radius, y, x + dx * 0.19, y - radius * 2.7)
      } else if (s.style === 'cosmic' || s.style === 'divine') {
        g.fillRect(x - radius * 1.6, y - radius * 0.32, radius * 3.2, radius * 0.64)
        g.fillRect(x - radius * 0.32, y - radius * 1.6, radius * 0.64, radius * 3.2)
      } else if (warp) {
        g.strokeEllipse(x, y, radius * (1 + t) * 3, radius)
        g.fillStyle(0x190a34, 0.85 - t * 0.8).fillEllipse(x, y, radius * 2, radius)
      } else if (s.style === 'fire') {
        g.fillCircle(x, y, radius)
        g.fillTriangle(x - radius, y, x + radius, y, x + radius * 0.52, y - radius * 2.4)
      } else g.lineBetween(x, y, x + dx * 0.4, y + dy * 0.4)
    }
  }

  ambient(time: number, delta: number, l: Layout, motion: boolean, world: number) {
    this.advanceSparks(delta)
    const palette = WORLDS[world].palette
    this.dust.clear()
    if (!motion) return
    const size = Math.max(1, Math.round(3.2 * l.unit))
    for (const leaf of this.leaves) {
      leaf.x = (leaf.x + delta * leaf.speed * 0.00055) % 1
      const drift = world === 3 || world === 5 ? -1.65 : world === 4 ? 1.55 : world >= 6 ? 0.12 : 1
      leaf.y = (1 + leaf.y + delta * leaf.speed * 0.001 * drift) % 1
      const flip = Math.sin(time * 0.003 + leaf.phase)
      const x = Math.round(leaf.x * l.w + flip * 13 * l.unit)
      const y = Math.round(l.base * leaf.y)
      this.dust.fillStyle(leaf.phase > 3 ? palette[4] : palette[2], 0.87)
      if (world < 2) {
        this.dust.fillRect(x, y, size * 2, size)
        this.dust.fillRect(x + size, y + (flip > 0 ? size : -size), size, size)
      } else if (world === 3 || world === 5) {
        this.dust.fillRect(x, y, size, size * (world === 3 ? 2 : 5))
        this.dust.fillStyle(0xffffff, 0.8).fillRect(x, y, size, size)
      } else if (world === 4) this.dust.fillStyle(0xffffff, 0.93).fillCircle(x, y, size)
      else {
        this.dust.fillRect(x - size, y, size * 3, size)
        this.dust.fillRect(x, y - size * (1 + flip), size, size * (3 + 2 * flip))
      }
    }
  }

  label(x: number, y: number, u: number, message: string, tint: string, large = false, channel = 'action') {
    // Un impacto nuevo sustituye al anterior, incluso si Turbo sigue activo.
    const previous = this.labels.get(channel)
    if (previous) {
      this.scene.tweens.killTweensOf(previous)
      previous.destroy()
    }
    const font = Math.max(17, Math.round((large ? 50 : 43) * u))
    const label = this.scene.add
      .text(x, y, message, {
        color: tint,
        fontFamily: '"Jersey 10", monospace',
        fontSize: font + 'px',
        stroke: '#1b1027',
        strokeThickness: Math.max(3, 6 * u),
        align: 'center',
        padding: { x: 4, y: 4 },
        shadow: { offsetX: 0, offsetY: Math.ceil(u * 3), color: '#170d1f', fill: true, stroke: true },
      })
      .setOrigin(0.5)
      .setDepth(12)
    this.labels.set(channel, label)
    label.x = Phaser.Math.Clamp(x, label.width * 0.53, this.scene.scale.width - label.width * 0.53)
    label.setScale(0.58)
    this.scene.tweens.add({ targets: label, scale: 1, ease: 'Back.Out', duration: 120 })
    this.scene.tweens.add({ targets: label, y: y - 57 * u, ease: 'Cubic.Out', duration: 590 })
    this.scene.tweens.add({
      targets: label,
      alpha: 0,
      delay: 355,
      duration: 240,
      onComplete: () => {
        this.labels.delete(channel)
        label.destroy()
      },
    })
  }

  burst(x: number, y: number, u: number, strength: number, tint: number) {
    const g = this.scene.add.graphics().setDepth(9).setPosition(x, y)
    for (let j = 0; j < 2; j++) {
      g.fillStyle(j ? 0xffffea : tint)
      const points: Phaser.Types.Math.Vector2Like[] = []
      for (let i = 0; i < 20; i++) {
        const a = (i * Math.PI) / 10 + 0.14
        const r = (i % 2 === 0 ? (i % 4 === 0 ? 58 : 40) : 14) * (j ? 0.63 : 1) * u * strength
        points.push({ x: Math.cos(a) * r, y: Math.sin(a) * r })
      }
      g.fillPoints(points, true)
    }
    this.scene.tweens.add({ targets: g, scale: 1.55, alpha: 0, duration: 145, onComplete: () => g.destroy() })
  }

  // Recortes del propio muro. Cada fragmento gira sobre su centro y sale
  // despedido siguiendo una parábola, sin retener la llegada del siguiente.
  shatter(wall: Phaser.GameObjects.Image, index: number, l: Layout) {
    const { width, height } = wall.frame
    const cols = [2, 4, 3, 2, 3, 2, 4, 4][index % 8]
    const rows = [4, 2, 7, 5, 4, 4, 4, 5][index % 8]
    const unit = l.wallHeight / 330
    for (let i = 0; i < cols * rows; i++) {
      const col = i % cols
      const row = Math.floor(i / cols)
      const cx = (col + 0.5) / cols
      const cy = (row + 0.5) / rows
      const x = l.wallX + (cx - 0.5) * l.wallWidth
      const y = l.base + (cy - 1) * l.wallHeight
      const piece = this.scene.add
        .image(x, y, wall.texture.key)
        .setDisplaySize(l.wallWidth, l.wallHeight)
        .setDepth(8)
        .setOrigin(cx, cy)
        .setCrop((col * width) / cols, (row * height) / rows, width / cols, height / rows)
      const vx = (cx - 0.4) * rand(480, 930) * unit
      const vy = rand(-460, -120) * unit
      const spin = rand(-4.5, 4.5)
      const state = { t: 0 }
      this.scene.tweens.add({
        targets: state,
        t: 1,
        duration: rand(240, 370),
        onUpdate: () => {
          const sec = state.t * 0.36
          piece.x = x + vx * sec
          piece.y = y + vy * sec + materials[index].gravity * sec * sec * unit
          piece.rotation = spin * sec
          piece.alpha = piece.y > l.base ? 0 : 1 - state.t ** 2
          piece.setScale(wall.scaleX * (1 - state.t * 0.73), wall.scaleY * (1 - state.t * 0.73))
        },
        onComplete: () => piece.destroy(),
      })
    }
  }

  chips(x: number, y: number, index: number, l: Layout, broken: boolean, motion: boolean) {
    const mat = materials[index]
    const count = motion ? (broken ? (l.portrait ? 17 : 28) : 7) : 4
    const unit = l.heroHeight / 185
    for (let i = 0; i < count; i++) {
      const size = rand(4, broken ? 15 : 9) * unit
      const y0 = broken ? rand(l.base - l.wallHeight, l.base) : y
      const x0 = broken ? l.wallX + rand(-0.44, 0.44) * l.wallWidth : x
      const obj = this.scene.add.rectangle(x0, y0, size, size * mat.length, choose(mat.chips)).setDepth(8)
      const vx = rand(-360, broken ? 435 : 130) * unit
      const vy = rand(-440, -95) * unit
      const t = { value: 0 }
      this.scene.tweens.add({
        targets: t,
        value: 1,
        duration: broken ? rand(380, 650) : rand(220, 425),
        onUpdate: (tween) => {
          const sec = tween.elapsed / 1000
          obj.x = x0 + vx * sec
          obj.y = y0 + vy * sec + mat.gravity * sec * sec * unit
          obj.angle += 12
          obj.alpha = obj.y > l.base ? 0 : Math.min(1, (1 - t.value) * 3)
        },
        onComplete: () => obj.destroy(),
      })
    }
    if (broken) {
      for (let i = 0; i < 6; i++) {
        const coin = this.scene.add
          .image(l.wallX, l.base - 0.48 * l.wallHeight, 'coin')
          .setDisplaySize(36 * unit, 36 * unit)
          .setDepth(10)
        this.scene.tweens.add({
          targets: coin,
          x: l.wallX + rand(-0.85, 0.85) * l.wallWidth,
          y: coin.y - rand(0.25, 0.55) * l.wallHeight,
          duration: 480,
          ease: 'Quad.Out',
          onComplete: () => coin.destroy(),
        })
        this.scene.tweens.add({ targets: coin, alpha: 0, duration: 220, delay: 250 })
      }
    }
  }
}

const cracks = [
  [
    [0, 70],
    [15, 64],
    [19, 65],
    [25, 57],
    [34, 56],
  ],
  [
    [16, 64],
    [22, 76],
    [19, 81],
    [26, 93],
  ],
  [
    [25, 58],
    [27, 46],
    [42, 37],
    [38, 31],
    [51, 23],
  ],
  [
    [33, 56],
    [52, 60],
    [58, 52],
    [70, 55],
    [90, 49],
  ],
  [
    [52, 60],
    [44, 64],
    [54, 69],
    [48, 80],
    [60, 86],
    [65, 100],
  ],
  [
    [42, 37],
    [24, 32],
    [17, 24],
    [0, 20],
  ],
  [
    [51, 23],
    [66, 21],
    [70, 14],
    [63, 7],
    [66, 0],
  ],
  [
    [58, 52],
    [65, 40],
    [62, 33],
    [78, 31],
    [83, 22],
    [96, 18],
  ],
  [
    [48, 80],
    [68, 76],
    [72, 69],
    [83, 66],
    [94, 71],
  ],
]
export function drawCracks(g: Phaser.GameObjects.Graphics, loss: number, w: number, h: number) {
  g.clear()
  const step = Math.ceil(loss * cracks.length)
  for (const path of cracks.slice(0, step)) {
    const points = path.map(([x, y]) => ({ x: (x / 100 - 0.5) * w, y: (y / 100 - 1) * h }))
    g.lineStyle(Math.max(3, w * 0.04), 0xffedc3, 0.58).strokePoints(points)
    g.lineStyle(Math.max(2, w * 0.027), 0x241326, 0.95).strokePoints(points)
  }
}
