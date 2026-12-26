import { FISTS, POTIONS, RULES, WALLS, WEIGHTS } from './balance'
import { newProgress, wallAt, type Progress } from './progress'
import { decodeWardrobe } from './wardrobe'

export const SAVE_KEY = 'wallbreaker.v1'
function valid(n: unknown, min: number, max = Number.MAX_SAFE_INTEGER): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= min && n <= max
}

export function decode(raw: string | null): Progress | null {
  try {
    if (!raw) return null
    const p = JSON.parse(raw)
    // Las ocho primeras etapas mantienen su resistencia original. Si el jugador
    // ya dio otra vuelta, llevar el porcentaje restante al primer muro nuevo.
    if (p.version === undefined && valid(p.broken, 0)) {
      p.version = 2
      p.previous = 0
      if (p.fist === undefined) p.fist = p.broken >= 8 ? 4 : wallAt(p.broken).minFist
      if (p.broken >= 8) {
        const oldMax = Math.round(
          WALLS[7].hp *
            RULES.extraRoundHp ** Math.min(Math.floor(p.broken / 8) - 1, 25) *
            (1 + (p.broken % 8) * 0.1),
        )
        if (!valid(p.hp, 1, oldMax)) return null
        p.previous = p.broken - 8
        p.broken = 8
        p.hp = Math.max(1, Math.round((p.hp / oldMax) * WALLS[8].hp))
      }
    }
    if (
      p.version !== 2 ||
      !valid(p.previous, 0) ||
      !valid(p.force, 1) ||
      !valid(p.xp, 0) ||
      !valid(p.coins, 0) ||
      !valid(p.broken, 0) ||
      !valid(p.hp, 1, wallAt(p.broken).hp) ||
      !valid(p.weight, 0, WEIGHTS.length - 1) ||
      !valid(p.fist, 0, FISTS.length - 1) ||
      typeof p.sound !== 'boolean' ||
      typeof p.motion !== 'boolean' ||
      !Array.isArray(p.stock) ||
      !Array.isArray(p.remaining) ||
      p.stock.length !== POTIONS.length ||
      p.remaining.length !== POTIONS.length ||
      !POTIONS.every(
        (pot, i) => valid(p.stock[i], 0, RULES.maxStock) && valid(p.remaining[i], 0, pot.duration),
      )
    )
      return null
    p.wardrobe = decodeWardrobe(p.wardrobe)
    if (typeof p.vibration !== 'boolean') p.vibration = true
    if (!valid(p.bestHit, 1)) delete p.bestHit
    if (p.bossRecovered !== p.broken || !wallAt(p.broken).boss) delete p.bossRecovered
    return p
  } catch {
    return null
  }
}

export function loadProgress() {
  const initial = newProgress()
  initial.motion = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  try {
    return decode(localStorage.getItem(SAVE_KEY)) ?? initial
  } catch {
    return initial
  }
}

export function saveProgress(data: Progress) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...data, remaining: data.remaining.map(Math.ceil) }))
    return true
  } catch {
    return false
  }
}
