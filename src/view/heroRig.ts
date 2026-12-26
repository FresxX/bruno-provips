import { AnimationAction, AnimationMixer, Box3, Group, LoopOnce, Mesh, Object3D, Vector3 } from 'three'
import { WEIGHTS } from '../game/balance'
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js'

import { additionalPunches, curlClip, strikeHand, type Clip, type Attack } from './heroClips'
import { buildCosmetic, buildGlove } from './equipment'
import type { Outfit } from '../game/wardrobe'
import { Dumbbells } from './dumbbells'
import { CHARACTERS, type CharacterId } from './characters'
import { asset } from './assets'
import { markers, type Lift } from './heroClips'

export class HeroRig {
  readonly root = new Group()
  readonly height: number
  readonly dumbbells: Dumbbells
  readonly feet: Object3D[]
  readonly soles = [new Box3(), new Box3()]
  readonly hands: Object3D[]
  private mixer: AnimationMixer
  private actions = new Map<string, AnimationAction>()
  private lifts: AnimationAction[][] = []
  private current?: AnimationAction
  private outgoing?: AnimationAction
  private fade = 1
  private vertex = new Vector3()
  private point = new Vector3()
  private gloves = [new Group(), new Group()]
  private equipped = 0
  private mounts: Record<keyof Outfit, Group>
  private outfit: Outfit = {}
  private hood: Object3D[] = []
  private lastYaw = NaN
  poseVersion = 0

  static async load(id: CharacterId = 'bruno') {
    const loader = new GLTFLoader()
    const [hero, weight] = await Promise.all(
      [CHARACTERS[id].asset, 'mancuerna'].map((name) => loader.loadAsync(asset('assets/' + name + '.glb'))),
    )
    return new HeroRig(hero, weight, id)
  }

  constructor(hero: GLTF, equipment: GLTF, readonly id: CharacterId = 'bruno') {
    const visual = hero.scene
    this.root.add(visual)
    const node = (name: string) => {
      const part = visual.getObjectByName(name)
      if (!part) throw new Error('Falta el nodo ' + name)
      return part
    }
    this.root.scale.setScalar(CHARACTERS[id].scale)
    this.height = new Box3().setFromObject(this.root, true).getSize(new Vector3()).y
    this.hands = [node('Hand_L'), node('Hand_R')]
    this.hands.forEach((hand, i) => hand.add(this.gloves[i]))
    this.feet = [node('Foot_L'), node('Foot_R')]
    const head = node('Head')
    if (id === 'monstruo')
      this.hood = head.children.filter(part => /^(Monster_|Striped_horn|HatFlap|Ivory_arch)/.test(part.name))
    this.mounts = { head: new Group(), eyes: new Group(), back: new Group(), aura: new Group() }
    this.mounts.head.position.set(0, .54, 0)
    this.mounts.eyes.position.set(0, .292, .236)
    this.mounts.back.position.set(0, .16, -.22)
    head.add(this.mounts.head, this.mounts.eyes)
    node('Chest').add(this.mounts.back)
    this.root.add(this.mounts.aura)
    this.dumbbells = new Dumbbells(equipment.scene, node)
    this.mixer = new AnimationMixer(visual)
    const source = (name: string) => {
      const clip = hero.animations.find((c) => c.name === name)
      if (!clip) throw new Error('Falta la animación ' + name)
      return clip
    }
    const clips = ['Idle', 'Run', 'Walk', 'Celebrate', 'Punch', 'PowerPunch'].map(source)
    const native = Object.entries(CHARACTERS[id].attacks).map(([slot, config]) => {
      const clip = source(config.clip).clone()
      clip.name = slot
      return clip
    })
    for (const clip of [...clips, ...additionalPunches(), ...native]) {
      const action = this.mixer.clipAction(clip).setLoop(LoopOnce, 1)
      action.clampWhenFinished = true
      this.actions.set(clip.name, action)
    }
    const curl = source('Lift')
    this.lifts = WEIGHTS.map((_, level) =>
      (['Lift', 'LiftLeft', 'LiftCheer'] as const).map((variant) => {
        const action = this.mixer.clipAction(curlClip(curl, variant, level)).setLoop(LoopOnce, 1)
        action.clampWhenFinished = true
        return action
      }),
    )
    this.actions.set('Lift', this.lifts[0][0])
    this.actions.set('LiftLeft', this.lifts[0][1])
    this.actions.set('LiftCheer', this.lifts[0][2])
  }

  duration(name: Clip) {
    return this.actions.get(name)!.getClip().duration
  }

  marker(name: Attack | Lift) {
    const native: Partial<Record<Attack | Lift, { marker: number }>> = CHARACTERS[this.id].attacks
    return native[name]?.marker ?? markers[name]
  }

  equip(level: number) {
    if (level === this.equipped) return
    this.equipped = level
    this.poseVersion++
    const right = buildGlove(level)
    this.gloves.forEach((glove, i) => {
      glove.clear()
      if (level) glove.add(i ? right : right.clone())
    })
  }

  get extension() {
    return this.equipped ? 0.018 + this.equipped * 0.014 : 0
  }

  dress(outfit: Outfit) {
    let changed = false
    for (const slot of ['head', 'eyes', 'back', 'aura'] as const) {
      if (outfit[slot] === this.outfit[slot]) continue
      changed = true
      const mount = this.mounts[slot]
      mount.clear()
      const id = outfit[slot]
      if (id) mount.add(buildCosmetic(id))
      this.outfit[slot] = id
      if (slot === 'head') this.hood.forEach(part => { part.visible = !id })
      if (slot === 'aura') mount.position.y = (.04 - this.root.position.y) / this.root.scale.y
      this.poseVersion++
    }
    if (changed) this.root.updateMatrixWorld(true)
  }

  animateGear(clock: number) {
    if (this.equipped < 11 && this.gloves[0].visible && !this.outfit.aura) return
    let changed = false
    this.root.traverseVisible((obj) => {
      if (obj.userData.spin) obj.rotation.y = clock * .001 * obj.userData.spin
      else if (obj.userData.speed) obj.rotation.x = clock * .001 * obj.userData.speed
      else return
      changed = true
    })
    if (changed) {
      this.root.updateMatrixWorld(true)
      this.poseVersion++
    }
  }

  // Solo avanza un clip. Durante una transición se interpola desde la última
  // pose congelada, sin que el clip saliente dispare otro evento.
  sample(name: Clip, seconds: number, yaw: number, blendStep: number, equipment: number) {
    const lifting = name === 'Lift' || name === 'LiftLeft' || name === 'LiftCheer'
    const next = lifting
      ? this.lifts[equipment][name === 'Lift' ? 0 : name === 'LiftLeft' ? 1 : 2]
      : this.actions.get(name)!
    // Reutilizar la pose de guardia durante la recuperación y las pausas largas.
    if (next === this.current && !this.outgoing && next.time === seconds && this.lastYaw === yaw) return
    this.lastYaw = yaw
    this.poseVersion++
    if (next !== this.current) {
      this.outgoing?.stop()
      this.outgoing = this.current
      this.current = next
      this.fade = this.outgoing ? 0 : 1
      next.reset().play()
      next.paused = true
    }
    this.fade = Math.min(1, this.fade + blendStep)
    if (this.outgoing) {
      this.outgoing.setEffectiveWeight(1 - this.fade)
      if (this.fade === 1) {
        this.outgoing.stop()
        this.outgoing = undefined
      }
    }
    next.setEffectiveWeight(this.fade)
    next.time = Math.min(seconds, next.getClip().duration)
    this.mixer.update(0)
    this.root.rotation.y = (yaw * Math.PI) / 180
    for (const glove of this.gloves) glove.visible = !lifting
    this.dumbbells.update(lifting ? equipment : undefined, this.root.rotation.y)
    this.root.position.y = 0
    this.root.updateMatrixWorld(true)
    for (let i = 0; i < 2; i++) this.soles[i].setFromObject(this.feet[i], true)
    const floor = Math.min(this.soles[0].min.y, this.soles[1].min.y)
    // Conservar el salto de victoria, corrigiendo únicamente la penetración.
    const offset = name === 'Celebrate' ? Math.max(0.009, -floor) : -floor
    this.root.position.y = offset
    this.mounts.aura.position.y = (.04 - offset) / this.root.scale.y
    for (const bounds of this.soles) {
      bounds.min.y += offset
      bounds.max.y += offset
    }
    this.root.updateMatrixWorld(true)
  }

  // Extremo del puño equipado en la proyección ortográfica del juego.
  contact(clip: Attack) {
    const part = this.hands[strikeHand[clip] === 'R' ? 1 : 0]
    this.point.set(-Infinity, 0, 0)
    part.traverseVisible((obj) => {
      if (!(obj instanceof Mesh)) return
      const position = obj.geometry.getAttribute('position')
      for (let i = 0; i < position.count; ++i) {
        this.vertex.fromBufferAttribute(position, i).applyMatrix4(obj.matrixWorld)
        if (this.vertex.x > this.point.x) this.point.copy(this.vertex)
      }
    })
    return this.point
  }

  dispose() {
    this.mixer.stopAllAction()
    this.root.traverse((n) => {
      if (!(n instanceof Mesh)) return
      n.geometry.dispose()
      for (const mat of [n.material].flat()) mat.dispose()
    })
  }
}
