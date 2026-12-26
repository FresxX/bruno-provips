import Phaser from 'phaser'
import { FISTS, RULES, WALLS, type Action } from '../game/balance'
import { GameModel } from '../game/progress'
import { loadProgress, saveProgress } from '../game/save'
import { layout, type Layout } from './layout'
import { floors, materials, textures } from './art'
import { HeroRig } from './heroRig'
import { pickCharacter } from './characters'
import { HeroRenderer } from './heroRenderer'
import { HeroMotion, type Contact } from './heroMotion'
import { BossRig } from './bossRig'
import { Controls } from './controls'
import { el, Hud } from './hud'
import { drawCracks, Effects } from './effects'
import { Sound } from './sound'
import { asset } from './assets'

type Sprite = Phaser.GameObjects.Image
const clamp = (v: number) => Math.min(1, Math.max(0, v))

export class Arena extends Phaser.Scene {
  private model = new GameModel(loadProgress())
  private sfx = new Sound(() => this.model.data.sound, () => this.model.data.vibration)
  private hud!: Hud
  private controls!: Controls
  private fx!: Effects
  private l!: Layout
  private worldId = -1
  private background!: Sprite
  private ground!: Sprite
  private hero!: HeroRenderer
  private player: HeroMotion
  private rack!: Sprite
  private wall!: Sprite
  private bossTexture!: Phaser.Textures.CanvasTexture
  private bossRig?: BossRig
  private bossAge = 0
  private bossFrame = 0
  private cracks!: Phaser.GameObjects.Graphics
  private shadows!: Phaser.GameObjects.Graphics
  private flash = 0
  private recoil = 0
  private swap?: { ms: number; victory: boolean }
  private finale?: { elapsed: number; landed: boolean }
  private clockMs = 0
  private sinceSave = 0
  constructor(rig: HeroRig) {
    super('Arena')
    this.player = new HeroMotion(rig)
  }

  preload() {
    for (const [key, path] of Object.entries(textures)) this.load.image(key, asset(path))
    this.load.on('loaderror', () => {
      el('loading').textContent = 'No se pudo cargar el juego. Recarga la página.'
    })
  }

  create() {
    if (!Object.keys(textures).every((key) => this.textures.exists(key))) return
    this.background = this.add.image(0, 0, 'valley').setOrigin(0.5, 0)
    this.ground = this.add.image(0, 0, 'valley').setOrigin(0.5, 0)
    this.shadows = this.add.graphics().setDepth(2)
    this.fx = new Effects(this)
    this.rack = this.add.image(0, 0, 'rack').setOrigin(0.5, 1).setDepth(3)
    this.wall = this.add.image(0, 0, 'carton').setOrigin(0.5, 1).setDepth(4)
    this.bossTexture = this.textures.createCanvas('boss-model', 144, 216)!
    this.cracks = this.add.graphics().setDepth(5)
    this.hero = new HeroRenderer(this, this.player.rig)
    this.hud = new Hud(
      this.model,
      (paused) => {
        if (paused) this.controls.release()
        this.save()
        if (paused) this.scene.pause()
        else this.scene.resume()
      },
      (kind) => {
        this.sfx.feedback(kind)
        this.player.rig.dress(this.model.data.wardrobe.equipped)
        this.hero.draw(this.player.x, this.l.base, this.player.px, true)
        this.save()
      },
      () => this.restart(),
      () => {
        void pickCharacter(this.player.rig.id, async (id) => {
          if (id === this.player.rig.id) return
          const rig = await HeroRig.load(id)
          this.hero.replaceRig(rig)
          this.player.rig = rig
          this.drawPlayer(0)
        })
      },
      (kind, level) => this.hero.preview(kind, level),
    )
    this.controls = new Controls(
      this.hud,
      () => this.l,
      (a, manual) => this.act(a, manual),
      () => this.sfx.unlock(),
    )
    this.resize()
    this.scale.on('resize', this.resize, this)
    // Al girar un móvil, la orientación puede cambiar antes de que termine el
    // nuevo diseño de la página. Usar las dimensiones finales del contenedor.
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      if (width && height && (this.scale.width !== width || this.scale.height !== height)) {
        this.scale.setParentSize(width, height)
      }
    })
    observer.observe(el('world'))
    this.events.once('shutdown', () => observer.disconnect())
    this.save()
    document.addEventListener('visibilitychange', () => {
      this.controls.release()
      if (document.hidden) this.save()
    })
    window.addEventListener('pagehide', () => this.save())
  }

  private save() {
    this.sinceSave = 0
    this.hud.saveStatus(saveProgress(this.model.data))
  }

  private restart() {
    this.controls.release()
    this.model.restart()
    this.player = new HeroMotion(this.player.rig)
    this.player.resize(this.l)
    this.swap = undefined
    this.bossRig = undefined
    this.finale = undefined
    this.cameras.main.setZoom(1)
    this.tweens.timeScale = 1
    this.recoil = this.flash = 0
    this.tweens.killAll()
    this.time.removeAllEvents()
    this.cameras.main.resetFX()
    this.fx.clear()
    this.wall.setVisible(true).setAlpha(1)
    el('timing').classList.remove('flash')
    el('target').hidden = false
    this.syncWall()
    this.drawPlayer(0)
    this.save()
  }

  private resize() {
    const { width, height } = this.scale
    if (!width || !height) return
    this.l = layout(width, height, this.swap ? this.l?.boss : this.model.wall.boss)
    const l = this.l
    this.hud.resize(l)
    this.setWorld(this.model.wall.world)
    this.player.resize(l)
    this.rack.setPosition(l.rackX, l.base - 3 * l.unit).setDisplaySize(l.rackWidth, l.rackWidth * 0.536)
    if (!this.swap) this.syncWall()

    this.drawPlayer(0)
  }

  private setWorld(world: number) {
    this.worldId = world
    const { w, h, base } = this.l
    const tall = world === 0 && w / h < 0.82
    const key = world ? 'world' + world : tall ? 'portrait' : 'valley'
    // Recortar el panorama sin mover la línea de contacto de los pies.
    const sceneryHeight = base / (tall ? 0.864 : floors[world])
    const sceneryWidth = Math.max(w, sceneryHeight * (tall ? 0.61 : world ? 1.88 : 1.52))
    const center = w / 2 + (world === 1 || world === 3 ? Math.max(0, sceneryWidth - w) * 0.17 : 0)
    this.background.setTexture(key).setPosition(center, 0).setDisplaySize(sceneryWidth, sceneryHeight)
    this.ground.setTexture(key)
    const { width: tw, height: th } = this.ground.frame
    const bottom = Math.floor(th * 0.92)
    const seam = Math.floor((sceneryHeight * bottom) / th)
    const sy = (h - seam + 2) / (th - bottom)
    this.ground
      .setScale(sceneryWidth / tw, sy)
      .setPosition(center, seam - bottom * sy)
      .setCrop(0, bottom, tw, th - bottom)
    this.hero.lighting(world)
  }

  private syncWall() {
    if (this.model.wall.world !== this.worldId) this.setWorld(this.model.wall.world)
    const { wall, data } = this.model
    if (wall.boss !== this.l.boss) {
      this.l = layout(this.l.w, this.l.h, wall.boss)
      this.hud.resize(this.l)
    }
    const { wallX, base, wallWidth, wallHeight } = this.l
    if (wall.encounter && this.bossRig?.data !== wall.encounter) {
      this.bossRig = new BossRig(wall.encounter)
      this.bossAge = 0
      this.bossFrame = 0
      this.drawBoss(0, true)
      if (data.motion) {
        el('target').hidden = true
        this.hud.notify('¡Jefe! ' + wall.encounter.name)
      }
    } else if (!wall.boss) this.bossRig = undefined
    this.wall.setTexture(wall.boss ? 'boss-model' : wall.key)
      .setPosition(wallX, base).setDisplaySize(wallWidth, wallHeight)
    this.cracks.setPosition(wallX, base)
    if (wall.boss) this.cracks.clear()
    else drawCracks(this.cracks, 1 - data.hp / wall.hp, wallWidth, wallHeight)
  }

  private drawBoss(delta: number, force = false) {
    const rig = this.bossRig
    if (!rig) return
    const state = this.model.boss
    if (!state) return
    this.bossFrame += delta
    const motion = this.model.data.motion
    if (force || this.bossFrame >= (this.l.portrait ? 90 : 68)) {
      rig.update(this.bossFrame, state, motion)
      this.bossFrame = 0
      this.hero.drawBoss(rig, this.bossTexture)
    }
  }

  private bossEntrance(delta: number) {
    if (!this.bossRig || this.swap || this.bossAge >= 420) return
    if (!this.model.data.motion) {
      this.bossAge = 420
      this.wall.setY(this.l.base).setAlpha(1)
      el('target').hidden = false
      return
    }
    const before = this.bossAge
    this.bossAge = Math.min(420, before + delta)
    const t = clamp(this.bossAge / 300)
    this.wall.y = this.l.base - (1 - t * t) * 64 * this.l.unit
    this.wall.alpha = clamp(t * 2)
    if (before < 300 && this.bossAge >= 300) {
      this.fx.wave(this.l.wallX, this.l.base - 6, this.l.wallWidth, true, true)
      this.cameras.main.shake(100, .003)
    }
    if (this.bossAge === 420) el('target').hidden = false
  }

  private act(action: Action, manual: boolean) {
    if (this.hud.modal.open || document.hidden || this.finale ||
      (action === 'hit' && this.bossRig && this.model.data.motion && this.bossAge < 420)) return
    const result = this.model.begin(action, manual)
    if (!result) return
    this.hud.dismissWelcome()
    if (result.action === 'hit' && result.reward && result.wall.boss && this.model.data.motion)
      this.finale = { elapsed: 0, landed: false }
    this.player.start(result, action === 'train' ? RULES.liftMs : RULES.swingMs, this.model.active(0))
    this.flash = result.perfect ? 160 : 0
    el('timing').classList.toggle('flash', result.perfect)
  }

  private impact({ result, x, y }: Contact) {
    const chests = this.model.chests
    const bestHit = this.model.data.bestHit ?? 0
    const boss = this.model.boss
    if (!this.model.confirm(result)) return
    const earnedChest = this.model.chests > chests
    if (earnedChest) this.hud.offerChest()
    this.save()
    const l = this.l
    const u = l.unit
    const { motion } = this.model.data
    if (result.action === 'train') {
      if (result.levelUp) this.hud.record('★ Nueva marca de fuerza')
      this.sfx.lift(result.perfect)
      const textY = y - 28 * u
      const msg = (result.perfect ? '¡Perfecto! ' : '') + '+' + result.gain
      this.fx.label(
        l.home,
        textY,
        Math.min(u, l.heroHeight / 145),
        msg,
        result.perfect ? '#ffeb38' : '#89fbff',
      )
      if (earnedChest) this.hud.notify('¡Nivel ' + this.model.level + '!')
      else if (result.levelUp) this.hud.notify('¡Nivel ' + this.model.level + '! Fuerza extra')
      else if (this.model.data.xp === 1 && !result.perfect)
        this.hud.notify('Pulsa en verde para ganar el doble')
      if (result.perfect) {
        const coords = this.player.rig.hands[this.player.clip === 'Lift' ? 1 : 0].matrixWorld.elements
        this.fx.burst(
          x + coords[12] * this.player.px,
          l.base - coords[13] * this.player.px,
          u,
          0.56,
          0x68f9ff,
        )
      }
      this.hud.refresh()
      return
    }

    const { damage, critical, perfect, reward, wall } = result
    if (damage > bestHit) this.hud.record('★ Récord de puñetazo')
    if (boss && this.bossRig) {
      this.bossRig.react(!!reward)
      if (reward) {
        this.bossRig.update(0, { ...boss, phase: 2, open: true }, motion)
        this.hero.drawBoss(this.bossRig, this.bossTexture)
      } else this.drawBoss(0, true)
    }
    if (result.blocked) {
      this.controls.release()
      this.fx.burst(x, y, Math.min(u, l.heroHeight / 196), 0.58, 0x93a4c7)
      this.sfx.hit(66, false, false)
      this.fx.label(
        x - l.heroHeight * 0.2,
        y - l.heroHeight * 0.31,
        Math.min(u, l.heroHeight / 164),
        '¡Bloqueado!',
        '#ffb18a',
      )
      const missing = this.model.requirements
      const needs = []
      if (!missing.force) needs.push(wall.minForce + ' de fuerza base')
      if (!missing.fist) needs.push(FISTS[wall.minFist].name.toLowerCase())
      if (needs.length) this.hud.notify('Necesitas ' + needs.join(' y '))
      return
    }
    this.recoil = motion && !reward ? 100 : 0
    const finale = !!(reward && wall.boss)
    if (finale && this.finale) this.finale = { elapsed: 0, landed: true }
    const strong = finale || critical || perfect || this.model.active(0)
    if (finale || critical || this.model.active(0))
      this.fx.wave(x, y, l.heroHeight * this.player.growth, critical, motion)
    this.fx.burst(x, y, Math.min(u, l.heroHeight / 196), strong ? 1.19 : 0.76, critical ? 0xff3726 : 0xffb20a)
    this.fx.chips(x, y, wall.index, l, !!reward, motion)
    const tier = this.model.data.fist
    const elementalTier = wall.boss && reward ? [5, 11, 6, 7, 8, 9, 13, 14][wall.world] : tier
    if (motion) this.fx.power(elementalTier, x, y, l.heroHeight * this.player.growth, l.portrait)
    this.sfx.hit(materials[wall.index].pitch, strong, !!reward, tier)
    if (finale) this.sfx.impactFeedback('boss')
    else if (reward) this.sfx.impactFeedback('wall')
    else if (critical) this.sfx.impactFeedback('critical')
    if (motion)
      this.cameras.main.shake(reward ? 150 : strong ? 98 : 62, reward ? 0.008 : strong ? 0.005 : 0.0025, true)
    const title = finale ? '¡Jefe vencido!' : result.healing ? '¡La lava lo cura!' :
      result.guarded ? '¡Se protege!' : critical ? '¡Crítico!' : perfect ? '¡Perfecto!' : ''
    const labelX = l.portrait ? l.home : x + l.wallWidth * 0.15
    const labelY = l.portrait
      ? l.base - l.heroHeight * this.player.growth - 32 * u
      : l.base - l.wallHeight * 0.63
    const textScale = Math.min(u, l.heroHeight / 179)
    this.fx.label(
      labelX,
      labelY,
      textScale,
      (title ? title + '\n' : '') + '−' + (damage >= 1000000 ? (damage / 1e6).toFixed(1) + 'M' : damage),
      critical ? '#ff8754' : perfect ? '#ffea45' : '#ffffff',
      strong,
      'action',
    )
    if (reward) {
      if (motion) this.fx.shatter(this.wall, wall.index, l)
      this.wall.setVisible(false)
      this.cracks.clear()
      this.swap = { ms: 0, victory: this.model.data.broken % WALLS.length === 0 }
      this.fx.label(
        l.wallX + l.wallWidth * 0.34,
        l.base - l.wallHeight * 0.5,
        textScale,
        '+' + reward,
        '#ffdf40',
        true,
        'reward',
      )
      el('target').hidden = true
      const next = this.model.nextWeight
      if (wall.boss && !this.swap.victory) {
        const unlocked = '¡Mundo ' + (this.model.wall.world + 1) + '! ' + this.model.world.name
        this.hud.notify(unlocked)
        if (motion) this.fx.power(12, l.w * 0.5, l.base * 0.45, l.heroHeight * 1.6, l.portrait)
      } else if (!this.model.requirements.fist) {
        this.hud.notify(
          'Necesitas ' + FISTS[this.model.wall.minFist].name.toLowerCase() + ' para el siguiente muro',
        )
      } else if (next && this.model.data.coins >= next.price && this.model.data.coins - reward < next.price) {
        this.hud.notify('¡Pesas de ' + next.kg + ' kg disponibles en la tienda!')
      }
    } else {
      this.syncWall()
      this.wall.setAlpha(0.76)
      this.time.delayedCall(45, () => this.wall.setAlpha(1))
    }
    this.hud.refresh()
  }

  private updateWall(delta: number) {
    if (this.swap) {
      this.swap.ms += delta
      const t = clamp((this.swap.ms - (this.finale?.landed ? 225 : 87)) / 181)
      if (t > 0 && !this.wall.visible) {
        this.syncWall()
        this.wall.setVisible(true)
        if (!this.finale && (!this.bossRig || !this.model.data.motion)) el('target').hidden = false
      }
      this.wall.y = this.l.base - this.l.wallHeight * (1 - t * t) * 0.46
      this.wall.alpha = t
      if (t === 1 && !this.finale) {
        if (!this.bossRig || !this.model.data.motion) el('target').hidden = false
        const { victory } = this.swap
        this.swap = undefined
        if (victory) {
          this.hud.open('victory')
        }
      }
      return
    }
    const { wallX, unit } = this.l
    this.recoil = Math.max(0, this.recoil - delta)
    this.wall.x = this.cracks.x = wallX + (unit * 5 * this.recoil) / 100
  }

  private drawPlayer(delta: number) {
    const { l, player } = this
    player.rig.equip(this.model.data.fist)
    player.rig.dress(this.model.data.wardrobe.equipped)
    const contact = player.update(
      delta,
      l,
      this.model.active(0),
      this.model.data.weight,
      this.model.data.motion,
    )
    this.hero.draw(player.x, l.base, player.px, !!contact || !delta)
    if (contact) this.impact(contact)
    if (this.flash > 0 && (this.flash -= delta) <= 0) el('timing').classList.remove('flash')
    el('arrow').hidden = player.clip !== 'Idle' || this.model.active(0) || Math.abs(player.x - l.home) > 2
    this.shadows.clear().fillStyle(0x231433, 0.42)
    this.shadows.fillEllipse(l.rackX, l.base, l.rackWidth * 1.1, l.rackWidth * 0.073)
    if (this.wall.visible) this.shadows.fillEllipse(l.wallX, l.base, l.wallWidth * 1.2, l.wallWidth * 0.12)
    const h = l.heroHeight * player.growth
    this.shadows.fillStyle(0x211628, 0.29).fillEllipse(player.x, l.base, h * 0.57, h * 0.073)
    for (const foot of player.rig.soles) {
      const center = player.x + ((foot.min.x + foot.max.x) * player.px) / 2
      this.shadows
        .fillStyle(0x24152a, 0.54 * clamp(1 - foot.min.y * 6))
        .fillEllipse(center, l.base, (foot.max.x - foot.min.x) * player.px * 1.15, h * 0.037)
    }
  }

  private cinematicStep(delta: number) {
    const finale = this.finale
    if (!finale) return delta
    if (!this.model.data.motion || (finale.landed && finale.elapsed >= 940)) {
      this.finale = undefined
      this.cameras.main.setZoom(1)
      this.tweens.timeScale = 1
      return delta
    }
    finale.elapsed += delta
    const zoom = finale.landed ? 1 - clamp((finale.elapsed - 180) / 730) : clamp(finale.elapsed / 240)
    const slow = finale.landed ? 0.44 + 0.56 * clamp((finale.elapsed - 220) / 350) : 0.76
    this.cameras.main.setZoom(1 + zoom * (this.l.portrait ? .075 : .13))
    this.tweens.timeScale = slow
    return delta * slow
  }

  update(_time: number, dt: number) {
    if (!this.controls || this.hud.modal.open || document.hidden) return
    const delta = Math.min(dt, 150)
    this.clockMs += delta
    const boosted = this.model.data.remaining.some((s) => s > 0)
    const wasBig = this.model.active(0)
    this.model.tick(delta)
    if (boosted) {
      this.sinceSave += delta
      if (this.sinceSave >= 1000 || !this.model.data.remaining.some((s) => s > 0)) this.save()
      if (wasBig !== this.model.active(0)) this.hud.refresh()
    }
    const visualDelta = this.cinematicStep(delta)
    this.drawPlayer(visualDelta)
    this.updateWall(visualDelta)
    this.bossEntrance(visualDelta)
    if (this.wall.visible) this.drawBoss(visualDelta)
    this.controls.repeat(delta)
    this.fx.ambient(this.clockMs, visualDelta, this.l, this.model.data.motion, this.worldId)
    this.hud.update()
  }
}
