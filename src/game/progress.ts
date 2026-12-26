import {
  FISTS,
  POTIONS,
  RULES,
  WALLS,
  WEIGHTS,
  WORLDS,
  STAGES_PER_WORLD,
  type Action,
  type PotionId,
} from './balance'
import { COSMETICS, chestCount, type CosmeticId, type Wardrobe } from './wardrobe'
import { BOSSES, bossMultiplier, bossState } from './bosses'

export interface Progress {
  version: 2
  previous: number
  force: number
  xp: number
  coins: number
  broken: number
  hp: number
  weight: number
  fist: number
  stock: number[]
  remaining: number[]
  sound: boolean
  motion: boolean
  vibration: boolean
  bestHit?: number
  wardrobe: Wardrobe
  bossRecovered?: number
}

export function newProgress(): Progress {
  return {
    version: 2,
    previous: 0,
    force: RULES.startForce,
    xp: 0,
    coins: 0,
    broken: 0,
    hp: WALLS[0].hp,
    weight: 0,
    fist: 0,
    stock: POTIONS.map(() => RULES.initialPotions),
    remaining: POTIONS.map(() => 0),
    sound: true,
    motion: true,
    vibration: true,
    wardrobe: { owned: [], equipped: {} },
  }
}

export function wallAt(broken: number) {
  const index = broken % WALLS.length
  const round = Math.floor(broken / WALLS.length)
  const wall = WALLS[index]
  // Las vueltas extra conservan todo el equipo.
  const hp =
    round === 0
      ? wall.hp
      : Math.round(
          WALLS[WALLS.length - 1].hp * RULES.extraRoundHp ** Math.min(round - 1, 25) * (1 + index * 0.04),
        )
  const world = Math.floor(index / STAGES_PER_WORLD)
  const boss = (index + 1) % STAGES_PER_WORLD === 0
  return { ...wall, index, hp, round, world, boss, encounter: boss ? BOSSES[world] : undefined }
}

export type Result =
  | { action: 'train'; gain: number; coins: number; levelUp: boolean; perfect: boolean }
  | {
      action: 'hit'
      damage: number
      critical: boolean
      perfect: boolean
      reward: number
      blocked: boolean
      guarded: boolean
      healing: number
      wall: ReturnType<typeof wallAt>
    }

export class GameModel {
  private phase = 0
  private executing = 0
  private recovery = 0
  private cycleMs = 0
  private transition = 0
  private pending?: Result
  private bossMs = 0

  constructor(
    readonly data = newProgress(),
    private random = Math.random,
  ) {}

  restart() {
    const { sound, motion, vibration } = this.data
    Object.assign(this.data, newProgress(), { sound, motion, vibration })
    delete this.data.bestHit
    delete this.data.bossRecovered
    this.bossMs = 0
    this.pending = undefined
    this.phase = this.executing = this.recovery = this.transition = this.cycleMs = 0
  }

  get wall() {
    return wallAt(this.data.broken)
  }
  get level() {
    return 1 + Math.floor(this.data.xp / RULES.xpPerLevel)
  }
  get totalBroken() {
    return this.data.previous + this.data.broken
  }
  get records() {
    return {
      hit: this.data.bestHit ?? 0,
      force: this.data.force,
      walls: this.totalBroken,
      bosses: Math.floor(this.data.broken / STAGES_PER_WORLD),
      accessories: this.data.wardrobe.owned.length,
    }
  }

  get champion() {
    return this.data.broken >= WALLS.length
  }
  get chests() {
    return chestCount(this.data.broken, this.data.xp, this.data.wardrobe)
  }

  openChest() {
    if (!this.chests) return
    const remaining = COSMETICS.filter(item => !this.data.wardrobe.owned.includes(item.id))
    const item = remaining[Math.min(remaining.length - 1, Math.floor(this.random() * remaining.length))]
    if (!item) return
    this.data.wardrobe.owned.push(item.id)
    return item
  }

  toggleCosmetic(id: CosmeticId) {
    const item = COSMETICS.find(item => item.id === id)
    if (!item || !this.data.wardrobe.owned.includes(id)) return false
    const { equipped } = this.data.wardrobe
    if (equipped[item.slot] === id) delete equipped[item.slot]
    else equipped[item.slot] = id
    return true
  }
  get world() {
    return WORLDS[this.wall.world]
  }
  get boss() {
    const wall = this.wall
    if (!wall.encounter) return
    return bossState(wall.encounter, this.bossMs, this.data.hp / wall.hp, this.data.bossRecovered === this.data.broken)
  }
  unlocked(item: { unlock: number }) {
    return this.data.broken >= item.unlock
  }
  potionPrice(id: PotionId) {
    return POTIONS[id].price * this.world.income
  }
  get weight() {
    return WEIGHTS[this.data.weight]
  }
  get nextWeight() {
    return WEIGHTS[this.data.weight + 1]
  }
  get fist() {
    return FISTS[this.data.fist]
  }
  get nextFist() {
    return FISTS[this.data.fist + 1]
  }
  get requirements() {
    const wall = this.wall
    // Los consumibles solo potencian el daño, nunca habilitan un material.
    return { force: this.data.force >= wall.minForce, fist: this.data.fist >= wall.minFist }
  }
  get repCoins() {
    const income = this.world.income
    if (this.requirements.fist || this.data.coins >= this.nextFist.price) return income
    return Math.max(income, RULES.catchUpCoins, Math.ceil(this.nextFist.price / RULES.catchUpReps))
  }
  get cursor() {
    return 1 - Math.abs(1 - this.phase / RULES.sweepMs)
  }
  get perfect() {
    return Math.abs(this.cursor - 0.5) <= RULES.targetWidth / 2
  }
  get force() {
    return this.data.force * (this.active(0) ? POTIONS[0].factor : 1)
  }
  get attackMs() {
    return RULES.swingMs + this.fist.recoveryMs / (this.active(1) ? POTIONS[1].factor : 1)
  }
  get attackRemaining() {
    return this.cycleMs ? (this.executing + this.recovery) / this.cycleMs : 0
  }
  active(id: PotionId) {
    return this.data.remaining[id] > 0
  }

  tick(ms: number) {
    if (this.data.broken % STAGES_PER_WORLD === STAGES_PER_WORLD - 1) this.bossMs += ms
    this.phase = (this.phase + ms) % (2 * RULES.sweepMs)
    const rest = Math.max(0, ms - this.executing)
    this.executing = Math.max(0, this.executing - ms)
    this.recovery = Math.max(0, this.recovery - rest)
    this.transition = Math.max(0, this.transition - ms)
    const { remaining } = this.data
    for (let i = 0; i < remaining.length; ++i) remaining[i] = Math.max(0, remaining[i] - ms)
  }

  // La intención fija precisión, equipo y bonificaciones al pulsar. Solo el
  // contacto (o la cima del levantamiento) confirma los cambios guardables.
  begin(action: Action, manual = true): Result | undefined {
    if (this.pending || this.executing > 0 || this.recovery > 0 || (action === 'hit' && this.transition > 0))
      return
    const p = this.data
    const perfect = manual && this.perfect
    if (action === 'train') {
      this.executing = RULES.liftMs
      this.cycleMs = 0
      const levelUp = (p.xp % RULES.xpPerLevel) + (perfect ? 2 : 1) >= RULES.xpPerLevel
      const gain =
        this.weight.gain * ((perfect ? RULES.perfectLift : 1) + (levelUp ? RULES.levelBonusReps : 0))
      this.pending = { action, perfect, gain, levelUp, coins: this.repCoins }
      return this.pending
    }
    this.executing = RULES.swingMs
    this.cycleMs = this.attackMs
    this.recovery = this.cycleMs - this.executing
    const required = this.requirements
    const blocked = !required.force || !required.fist
    const critical = !blocked && this.random() < (this.active(2) ? POTIONS[2].factor : RULES.criticalChance)
    const wall = this.wall
    const boss = this.boss
    const multiplier = boss && wall.encounter ? bossMultiplier(wall.encounter, boss, perfect) : 1
    const damage = blocked
      ? 0
      : Math.round(
          this.force *
            (1 + this.fist.bonus / 100) *
            (critical ? RULES.criticalHit : 1) *
            (perfect ? RULES.perfectHit : 1) *
            multiplier,
        )
    const reward = p.hp <= damage ? wall.coins : 0
    const healing = wall.encounter?.rule === 'heal' && p.bossRecovered !== p.broken
      && !reward && p.hp > wall.hp * .32 && p.hp - damage <= wall.hp * .32
      ? Math.round(wall.hp * .09) : 0
    if (reward) this.transition = RULES.transitionMs
    this.pending = { action, damage, critical, perfect: !blocked && perfect, reward, wall, blocked,
      guarded: !blocked && multiplier < .75, healing }
    return this.pending
  }

  confirm(result: Result) {
    if (!this.pending || this.pending !== result) return false
    this.pending = undefined
    const p = this.data
    if (result.action === 'hit' && result.damage > (p.bestHit ?? 0)) p.bestHit = result.damage
    if (result.action === 'train') {
      p.xp += result.perfect ? 2 : 1
      p.force += result.gain
      p.coins += result.coins
    } else if (result.reward) {
      p.broken++
      this.bossMs = 0
      delete p.bossRecovered
      p.coins += result.reward
      p.hp = this.wall.hp
    } else {
      p.hp += result.healing - result.damage
      if (result.healing) p.bossRecovered = p.broken
    }
    return true
  }

  upgrade() {
    const next = this.nextWeight
    if (!next || !this.unlocked(next) || this.data.coins < next.price) return false
    this.data.coins -= next.price
    this.data.weight++
    return true
  }

  upgradeFist() {
    const next = this.nextFist
    if (!next || !this.unlocked(next) || this.data.coins < next.price) return false
    this.data.coins -= next.price
    this.data.fist++
    return true
  }

  buy(id: PotionId) {
    const price = this.potionPrice(id)
    if (this.data.stock[id] >= RULES.maxStock || this.data.coins < price) return false
    this.data.coins -= price
    this.data.stock[id]++
    return true
  }

  drink(id: PotionId) {
    if (this.active(id) || this.data.stock[id] <= 0) return false
    this.data.stock[id]--
    this.data.remaining[id] = POTIONS[id].duration
    return true
  }
}
