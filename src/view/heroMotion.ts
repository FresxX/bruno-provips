import type { Result } from '../game/progress'
import type { Layout } from './layout'
import { HeroRig } from './heroRig'
import { attacks, heading, type Attack, type Clip, type Lift } from './heroClips'

const clamp = (v: number) => Math.max(0, Math.min(v, 1))
const mix = (from: number, to: number, t: number) => from + (to - from) * clamp(t)
const ease = (t: number) => {
  const u = clamp(t)
  return u * u * (3 - 2 * u)
}

type Move = {
  result: Result
  clip: Attack | Lift
  from: number
  time: number
  duration: number
  travel: number
  marker: number
  applied: boolean
  heavy: boolean
}

export type Contact = { result: Result; x: number; y: number }
// Aproximación para interpolar el paso. La corrección final usa los vértices
// del guante que esté equipado en ese fotograma.
const reachByPose: Record<Attack, number> = {
  Punch: 0.7,
  LeftStraight: 0.82,
  Hook: 0.69,
  Hammer: 0.81,
  PowerPunch: 0.72,
  SuperPunch: 0.86,
  SuperLeft: 0.88,
}

export class HeroMotion {
  x = 0
  px = 1
  clip: Clip = 'Idle'
  yaw = heading.Idle
  growth = 1
  private count = 0
  private heavyCount = 0
  private reps = 0
  private last?: Attack
  private clock = 0
  private move?: Move
  private reach = 0.7
  private station: 'home' | 'wall' | 'rack' = 'home'

  constructor(public rig: HeroRig) {}

  resize(l: Layout) {
    this.x = l.home
    if (this.move) this.move.from = this.x
  }

  private chooseAttack(critical: boolean, colossus: boolean): Attack {
    let clip: Attack
    if (critical) clip = this.last === 'SuperPunch' ? 'SuperLeft' : 'SuperPunch'
    else if (colossus) {
      const heavy: Attack[] = ['SuperPunch', 'Hammer', 'SuperLeft', 'PowerPunch']
      do {
        clip = heavy[this.heavyCount++ % heavy.length]
      } while (clip === this.last)
    } else {
      do {
        clip = attacks[this.count++ % attacks.length]
      } while (clip === this.last)
    }
    this.last = clip
    return clip
  }

  start(result: Result, duration: number, colossus: boolean) {
    const clip =
      result.action === 'train'
        ? this.reps++ % 2
          ? 'LiftLeft'
          : 'Lift'
        : this.chooseAttack(result.critical || (!!result.reward && result.wall.boss), colossus)
    const destination = result.action === 'train' ? 'rack' : 'wall'
    const travel =
      this.station === destination || (this.station === 'home' && destination === 'rack')
        ? 0
        : duration * (destination === 'rack' ? 0.32 : 0.29)
    this.station = destination
    if (result.action === 'train' && result.levelUp) duration *= 0.68
    const marker = travel + ((duration - travel) * this.rig.marker(clip)) / this.rig.duration(clip)
    this.move = {
      result,
      clip,
      from: this.x,
      time: 0,
      duration,
      travel,
      marker,
      applied: false,
      heavy: colossus || (result.action === 'hit' && result.critical),
    }
  }

  update(
    dt: number,
    l: Layout,
    large: boolean,
    equipment: number,
    animateIdle: boolean,
  ): Contact | undefined {
    this.clock += dt
    this.growth = mix(this.growth, large ? 1.46 : 1, dt / 90)
    this.px = (l.heroHeight * this.growth) / this.rig.height
    const face = l.wallX - l.wallWidth * (l.boss ? .37 : .5)
    const move = this.move
    let clip: Clip = 'Idle'
    let seconds = animateIdle ? (this.clock / 1000) % this.rig.duration('Idle') : 0
    let yaw = heading.Idle
    let fadeMs = 78
    let contact = false

    const guard = face - (0.803 + this.rig.extension) * this.px
    if (!move) {
      this.x = this.station === 'wall' ? guard : l.home
      if (this.station === 'wall') {
        clip = 'Guard'
        yaw = heading.Guard
        seconds = 0
      } else if (this.station === 'rack') {
        // Descansar en la posición baja del curl sin guardar el equipamiento.
        clip = this.reps % 2 ? 'Lift' : 'LiftLeft'
        seconds = animateIdle ? 0.04 + 0.034 * Math.sin(this.clock * 0.004) : 0
        yaw = heading[clip]
      }
    } else {
      move.time += dt
      const { time: t, clip: action, travel, marker, duration, from, result } = move
      const broken = result.action === 'hit' && result.reward > 0
      const blocked = result.action === 'hit' && result.blocked
      const returning = action === 'Lift' || action === 'LiftLeft'
      if (t < travel) {
        clip = returning ? 'Walk' : 'Run'
        yaw = heading[clip]
        seconds = (t / travel) * this.rig.duration(clip)
        this.x = mix(from, returning ? l.home : guard, ease(t / travel))
        fadeMs = travel * 0.32
      } else if (result.action === 'train' && result.levelUp && t >= duration && move.applied) {
        this.x = l.home
        clip = 'LiftCheer'
        yaw = heading.LiftCheer
        seconds = (t - duration) * 0.00265
        fadeMs = 52
        if (seconds >= this.rig.duration(clip)) this.move = undefined
      } else if (broken && move.applied && t > marker + 50) {
        clip = 'Celebrate'
        seconds = Math.min((t - marker - 50) / 600, 1) * this.rig.duration('Celebrate')
        yaw = heading.Celebrate
        this.x = guard
        if (t >= marker + 650) this.move = undefined
      } else if (t < duration || !move.applied) {
        clip = action
        yaw = heading[action]
        contact = !move.applied && t >= marker
        const reachTime = this.rig.marker(action)
        // Si un frame cruza el punto de contacto, mostrar exactamente esa pose.
        // Mantenerla brevemente, también a la velocidad de Turbo.
        const hold = returning ? 0 : duration * (move.heavy ? 0.139 : 0.084)
        seconds = contact
          ? reachTime
          : t < marker
            ? (reachTime * (t - travel)) / (marker - travel)
            : mix(reachTime, this.rig.duration(action), (t - marker - hold) / (duration - marker - hold))
        // Los dos clips del archivo vuelven a brazos caídos. Acabar en su
        // fotograma de guardia mantiene la continuidad entre golpes sucesivos.
        if (action === 'Punch') seconds = Math.max(0.098, Math.min(seconds, 0.61))
        if (action === 'PowerPunch') seconds = Math.max(0.145, Math.min(seconds, 0.868))
        fadeMs = Math.min(70, (marker - travel) * 0.56)
        const forward = ease((t - travel) / (marker - travel))
        const retreat = ease((t - marker - hold) / (duration - marker - hold))
        const reach = move.applied ? this.reach : returning ? 0 : reachByPose[action] + this.rig.extension
        this.x = returning ? l.home : mix(guard, face - reach * this.px, forward * (1 - retreat))
        if (!returning && !move.applied && !contact) {
          const windup = Math.sin(Math.PI * clamp((t - travel) / (marker - travel)))
          this.x -= this.px * windup * (move.heavy ? 0.091 : 0.028)
        }
        if (blocked && move.applied) {
          const recoil = ease((t - marker) / 125)
          this.x -= 0.2 * this.px * recoil
          yaw -= 14 * recoil
        }
      } else if (returning) {
        this.x = l.home
        clip = action
        seconds = 0
        yaw = heading[action]
        this.move = undefined
      } else {
        clip = 'Guard'
        yaw = heading.Guard
        this.x = guard - (blocked ? 0.2 * this.px * (1 - ease((t - duration) / 180)) : 0)
        if (!blocked || t >= duration + 180) this.move = undefined
      }
    }

    this.clip = clip
    const blend = contact || dt === 0 ? 1 : clamp(dt / fadeMs)
    this.yaw = mix(this.yaw, yaw, blend)
    if (Math.abs(this.yaw - yaw) < 0.05) this.yaw = yaw
    this.rig.sample(clip, seconds, this.yaw, blend, equipment)

    if (animateIdle) this.rig.animateGear(this.clock)
    if (!move) return
    if (move.clip === 'Lift' || move.clip === 'LiftLeft') {
      if (!contact) return
      move.applied = true
      return { result: move.result, x: this.x, y: l.base - l.heroHeight * this.growth }
    }
    const point = this.rig.contact(move.clip)
    if (!contact) {
      if (clip === move.clip)
        this.x = Math.min(this.x, face - (point.x + (move.applied ? 0 : 0.025)) * this.px)
      return
    }
    const gap = face - (this.x + point.x * this.px)
    const y = l.base - point.y * this.px
    // At the marked pose, plant the front foot at the distance dictated by
    // the equipped glove. This also handles frames that skip the windup.
    if (!Number.isFinite(point.x) || y < l.base - l.wallHeight || y > l.base) return
    this.reach = point.x
    this.x += gap
    move.applied = true
    return { result: move.result, x: face, y }
  }
}
