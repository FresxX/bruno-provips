import { RULES, STAGES_PER_WORLD, WORLDS } from './balance'

export const COSMETICS = [
  { id: 'dino', name: 'Casco Rex', slot: 'head' },
  { id: 'crown', name: 'Corona solar', slot: 'head' },
  { id: 'shades', name: 'Gafas arcade', slot: 'eyes' },
  { id: 'horns', name: 'Cuernos infernales', slot: 'head' },
  { id: 'wings', name: 'Alas de cristal', slot: 'back' },
  { id: 'rocket', name: 'Mochila cohete', slot: 'back' },
  { id: 'visor', name: 'Casco futurista', slot: 'head' },
  { id: 'fire', name: 'Aura de brasas', slot: 'aura' },
  { id: 'ice', name: 'Aura glacial', slot: 'aura' },
  { id: 'orbit', name: 'Aura estelar', slot: 'aura' },
] as const

export type Cosmetic = (typeof COSMETICS)[number]
export type CosmeticId = Cosmetic['id']
export type Outfit = Partial<Record<Cosmetic['slot'], CosmeticId>>
export interface Wardrobe {
  owned: CosmeticId[]
  equipped: Outfit
}

export function chestCount(broken: number, xp: number, wardrobe: Wardrobe) {
  const worlds = Math.min(WORLDS.length, Math.floor(broken / STAGES_PER_WORLD))
  const level = 1 + Math.floor(xp / RULES.xpPerLevel)
  const milestones = Number(level >= 5) + Number(level >= 15)
  return Math.max(0, worlds + milestones - wardrobe.owned.length)
}

export function decodeWardrobe(raw: unknown): Wardrobe {
  const input = raw as { owned?: unknown[]; equipped?: Outfit } | undefined
  const owned = COSMETICS.filter(item => Array.isArray(input?.owned) && input.owned.includes(item.id))
  const equipped: Outfit = {}
  for (const { id, slot } of owned) if (input?.equipped?.[slot] === id) equipped[slot] = id
  return { owned: owned.map(item => item.id), equipped }
}
