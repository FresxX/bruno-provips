import { STAGES_PER_WORLD, WALLS, WORLDS } from '../game/balance'

export const textures: Record<string, string> = {
  valley: 'art/valley.webp',
  portrait: 'art/portrait.webp',
  rack: 'art/rack.png',
  coin: 'ui/coin.png',
  ...Object.fromEntries(WORLDS.slice(1).map((_, i) => ['world' + (i + 1), 'art/world' + (i + 1) + '.webp'])),
  ...Object.fromEntries(WALLS.filter((_, i) => (i + 1) % STAGES_PER_WORLD !== 0)
    .map(({ key }) => [key, 'walls/' + key + '.png'])),
}

export const materials = WALLS
// Altura del borde de la plataforma, medida en cada ilustración.
export const floors = [0.852, 0.85, 0.784, 0.789, 0.846, 0.771, 0.827, 0.798]
