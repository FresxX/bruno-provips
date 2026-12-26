// Las paletas definen sombra, tono medio, luz, cielo y partícula de cada mundo.
export const WORLDS = [
  { name: 'Los comienzos', palette: [0x1d1834, 0x37804c, 0x92d934, 0x008aff, 0xfaff9c], income: 1 },
  { name: 'Fuerza bruta', palette: [0x211532, 0x914051, 0xffc550, 0xe64c43, 0xffdc77], income: 1 },
  { name: 'Mundo mineral', palette: [0x160f39, 0x3943a2, 0x40f8cf, 0x382461, 0xe39dff], income: 2 },
  { name: 'Infierno', palette: [0x190e25, 0x9e1d29, 0xff8e15, 0x430e29, 0xffd139], income: 3 },
  { name: 'Reino congelado', palette: [0x141b48, 0x438de3, 0xe2ffff, 0x2d56c4, 0x8cfff9], income: 4 },
  { name: 'Dimensión tecnológica', palette: [0x0b102b, 0x43328e, 0x03ffc1, 0x0c0b27, 0x2affd9], income: 6 },
  { name: 'Universo', palette: [0x130c31, 0x393197, 0xfb73c7, 0x100b31, 0xffcc79], income: 9 },
  { name: 'El infinito', palette: [0x120520, 0x6a22a7, 0xf8cb69, 0x100519, 0xfffbc3], income: 13 },
] as const

export const STAGES_PER_WORLD = 3
const BOSS_COIN_BONUS = 1.15
function wall(
  name: string,
  key: string,
  hp: number,
  minForce: number,
  minFist: number,
  coins: number,
  chips: number[],
  pitch: number,
  gravity = 900,
  length = 1.6,
) {
  return { name, key, hp, minForce, minFist, coins, chips, pitch, gravity, length }
}

export const WALLS = [
  wall('Cartón', 'carton', 60, 5, 0, 25, [0xffd17c, 0xbf6431, 0xffea9d], 130, 680),
  wall('Madera', 'madera', 320, 24, 0, 55, [0xf8a94b, 0x7d3519, 0xd56317], 106, 860, 3.2),
  wall('Ladrillo', 'ladrillo', 2800, 70, 1, 115, [0xff773f, 0xc53526, 0xffdfae], 79, 1300, 1.3),

  wall('Piedra', 'piedra', 14500, 190, 2, 145, [0xa0b1db, 0x3e4565, 0x6a7794], 69, 1520, 1),
  wall('Hormigón', 'hormigon', 48000, 410, 2, 200, [0xf4dfd1, 0x988384, 0xc0b3b0], 57, 1280, 1.25),
  wall('Acero', 'acero', 135000, 820, 3, 270, [0xc6f5ff, 0x81b0e1, 0xffcd48], 326, 800, 2.8),

  wall('Obsidiana', 'obsidiana', 320000, 1420, 3, 350, [0x402779, 0xa45bff, 0xfd81ff], 190, 810, 1.9),
  wall('Diamante', 'diamante', 675000, 2300, 4, 500, [0xd3ffff, 0x21cdf5, 0x30fff3], 430, 650, 2.1),
  wall('Oro solar', 'oro', 1280000, 3600, 5, 720, [0xffc02b, 0xfff899, 0xd96516], 357, 1200, 1),

  wall('Brasas', 'brasas', 1570000, 5400, 6, 820, [0xff4b12, 0xffc613, 0x63132e], 78),
  wall('Magma', 'magma', 2780000, 8150, 7, 960, [0xf84a09, 0xffe134, 0x25112f], 55),
  wall('Averno', 'averno', 5820000, 12000, 7, 1240, [0xf52119, 0xff920b, 0x351228], 49, 1200),

  wall('Hielo', 'hielo', 6450000, 17500, 8, 1210, [0x38bacf, 0x99f4ff, 0xffffff], 515, 710, 2.2),
  wall('Glaciar', 'glaciar', 10500000, 24000, 8, 1380, [0x267ce9, 0x87ceff, 0xffffff], 439, 680, 3.3),
  wall('Permafrost', 'permafrost', 23400000, 33000, 9, 1750, [0x1354ea, 0x8ae1ff, 0xffffff], 380, 780, 2.4),

  wall('Circuito', 'circuito', 25700000, 46000, 9, 1690, [0x28f59a, 0xdfff6a, 0x1f2446], 220),
  wall('Reactor', 'reactor', 46200000, 64000, 10, 1880, [0x39ccfc, 0x6b78a7, 0x172b53], 145),
  wall('Plasma', 'plasma', 87000000, 90000, 10, 2290, [0xf559ff, 0xe6a6ff, 0xffffff], 275, 530, 2.6),

  wall('Meteorito', 'meteorito', 98000000, 125000, 11, 2450, [0xa8a7b5, 0x544e66, 0xe7d5bd], 65, 490),
  wall('Sol', 'sol', 172000000, 174000, 12, 2700, [0xfffb78, 0xff6a00, 0xffe482], 159, 360),
  wall('Galaxia', 'galaxia', 360000000, 241000, 13, 3350, [0x8647ff, 0xd377ff, 0xffffff], 345, 300, 2),

  wall('Divinidad', 'divinidad', 395000000, 335000, 13, 3550, [0xffd94e, 0xfff9d1, 0xe1e6ff], 365, 470),
  wall('Vacío', 'vacio', 693000000, 467000, 14, 4100, [0x9a36ff, 0xe25cf9, 0x30274e], 66, 210, 2),
  wall(
    'Infinito',
    'infinito',
    1420000000,
    655000,
    14,
    5800,
    [0xffbf22, 0x51fff3, 0xff42db, 0xffffff],
    447,
    350,
    2.7,
  ),
].map((wall, index) => (index + 1) % STAGES_PER_WORLD === 0
  ? { ...wall, coins: Math.round(wall.coins * BOSS_COIN_BONUS) }
  : wall)

export type Power =
  | 'plain'
  | 'shock'
  | 'crystal'
  | 'fire'
  | 'ice'
  | 'electric'
  | 'gravity'
  | 'divine'
  | 'cosmic'
  | 'void'
function fist(
  name: string,
  label: string,
  price: number,
  unlock: number,
  bonus: number,
  recoveryMs: number,
  color: number,
  power: Power,
) {
  return { name, label, price, unlock, bonus, recoveryMs, color, power }
}
export const FISTS = [
  fist('Manos desnudas', 'Manos', 0, 0, 0, 300, 0xffb20a, 'plain'),
  fist('Guantes reforzados', 'Reforzados', 35, 0, 35, 265, 0xd33934, 'plain'),
  fist('Puños de hierro', 'Hierro', 90, 0, 80, 230, 0x8799ad, 'plain'),
  fist('Puños de titanio', 'Titanio', 180, 0, 130, 195, 0x7d74ef, 'shock'),
  fist('Puños de cristal', 'Cristal', 300, 0, 200, 165, 0x29e4ff, 'crystal'),
  fist('Acero con pinchos', 'Acero', 420, 8, 270, 158, 0x92b7de, 'shock'),
  fist('Puños de diamante', 'Diamante', 500, 9, 350, 152, 0x40ffd9, 'crystal'),
  fist('Puños de magma', 'Magma', 650, 10, 450, 146, 0xff5217, 'fire'),
  fist('Puños glaciales', 'Glacial', 850, 12, 570, 140, 0x62c5ff, 'ice'),
  fist('Puños eléctricos', 'Voltio', 1180, 14, 710, 134, 0xffe527, 'electric'),
  fist('Puños mecánicos', 'Meca', 1480, 16, 870, 128, 0xff7930, 'shock'),
  fist('Puños gravitatorios', 'Gravedad', 1920, 18, 1060, 122, 0xa47ffa, 'gravity'),
  fist('Puños divinos', 'Divino', 2260, 19, 1290, 116, 0xffca39, 'divine'),
  fist('Puños cósmicos', 'Cosmos', 2510, 20, 1570, 110, 0xff53c6, 'cosmic'),
  fist('Puños del infinito', 'Infinito', 3350, 22, 1900, 104, 0xb55aff, 'void'),
]

function weight(name: string, kg: number, gain: number, price: number, unlock: number, color: number) {
  return { name, kg, gain, price, unlock, color }
}
export const WEIGHTS = [
  weight('Clásica', 5, 2, 0, 0, 0xff9941),
  weight('Deportivo', 15, 5, 45, 0, 0x40dbff),
  weight('Campeona', 30, 12, 200, 0, 0xffbe15),
  weight('Hierro', 50, 20, 210, 5, 0xb3cadd),
  weight('Industrial', 85, 34, 290, 7, 0xff9918),
  weight('Diamante', 125, 50, 365, 8, 0x30ffe1),
  weight('Magma', 200, 74, 430, 9, 0xff4711),
  weight('Infernal', 300, 105, 580, 11, 0xffbf1c),
  weight('Glacial', 450, 165, 740, 12, 0x7ffaff),
  weight('Eléctrica', 650, 240, 980, 14, 0xfff428),
  weight('Mecánica', 1000, 350, 1230, 16, 0x60ffab),
  weight('Gravitatoria', 2000, 500, 1650, 17, 0xc675ff),
  weight('Planetaria', 4000, 750, 1820, 18, 0x48ceff),
  weight('Estelar', 8000, 1150, 2230, 20, 0xff87cb),
  weight('Del vacío', 16000, 1900, 2960, 22, 0xa24bff),
]

export const RULES = {
  startForce: 5,
  swingMs: 430,
  catchUpCoins: 3,
  catchUpReps: 28,
  liftMs: 640,
  transitionMs: 480,
  sweepMs: 860,
  targetWidth: 0.22,
  perfectLift: 2,
  perfectHit: 1.5,
  criticalChance: 0.08,
  criticalHit: 2,
  xpPerLevel: 12,
  levelBonusReps: 3,
  initialPotions: 1,
  maxStock: 9,
  extraRoundHp: 1.65,
}

export const POTIONS = [
  {
    name: 'Coloso',
    key: 'coloso',
    price: 65,
    duration: 15000,
    factor: 2,
    effect: 'Tamaño extra y daño ×2',
  },
  { name: 'Turbo', key: 'turbo', price: 50, duration: 12000, factor: 2, effect: 'Mitad de recuperación' },
  { name: 'Crítica', key: 'critica', price: 45, duration: 15000, factor: 0.65, effect: '65 % de críticos' },
] as const
export type PotionId = 0 | 1 | 2
export type Action = 'train' | 'hit'
