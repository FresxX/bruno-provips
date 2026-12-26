export const BOSSES = [
  { name: 'El Ladrillotes', shape: 'brick', rule: 'plates', base: 0xad4d35, trim: 0xffc15d, glow: 0xff842f, tip: 'El golpe verde rompe la armadura' },
  { name: 'Coloso de Piedra', shape: 'stone', rule: 'guard', base: 0x555d77, trim: 0xa1adbc, glow: 0x54f1d3, tip: 'Golpea cuando se abra el escudo' },
  { name: 'Rey Diamante', shape: 'gem', rule: 'gem', base: 0x29659d, trim: 0x86eeff, glow: 0x96fff0, tip: 'Golpea cuando brille el diamante' },
  { name: 'Magmator', shape: 'lava', rule: 'heal', base: 0x472637, trim: 0xce5833, glow: 0xff681c, tip: 'La lava lo cura una sola vez' },
  { name: 'Glacius', shape: 'ice', rule: 'frost', base: 0x427aca, trim: 0xd5f8ff, glow: 0x67dbff, tip: 'El golpe verde rompe el hielo' },
  { name: 'Titan-9000', shape: 'robot', rule: 'core', base: 0x34446a, trim: 0xb5c4db, glow: 0x44ffce, tip: 'Ataca cuando se abra el núcleo' },
  { name: 'Devoramundos', shape: 'space', rule: 'orbit', base: 0x382365, trim: 0xa774df, glow: 0xf779ff, tip: 'Ataca entre los fragmentos' },
  { name: 'Corazón del Infinito', shape: 'infinity', rule: 'phases', base: 0x382d51, trim: 0xffdb82, glow: 0xffc13e, tip: 'Cambia de ritmo al perder fuerza' },
] as const

export type Boss = (typeof BOSSES)[number]

export function bossState(boss: Boss, ms: number, ratio: number, recovered: boolean) {
  const phase = ratio > .66 ? 0 : ratio > .33 ? 1 : 2
  // Cada ciclo empieza con la apertura. Los golpes absorbidos aún hacen daño.
  const window = (cycle: number, open: number) => ms % cycle < open
  let open = true
  let hint: string
  switch (boss.rule) {
    case 'plates':
      hint = phase === 2 ? '¡Sin armadura!' : 'Verde = rompe armadura'
      break
    case 'guard':
      open = window(2900, 1830)
      hint = open ? '¡Escudo abierto!' : 'Escudo cerrado'
      break
    case 'gem':
      open = window(2880, 1320)
      hint = open ? '¡Brilla el diamante!' : 'Verde = acierta al diamante'
      break
    case 'heal':
      hint = recovered ? '¡Lava agotada!' : 'Se cura una vez'
      break
    case 'frost':
      open = phase === 2 || window(2750, 1580)
      hint = open ? '¡Hielo agrietado!' : 'Verde = quiebra el hielo'
      break
    case 'core':
      open = window(phase === 2 ? 2000 : 3020, phase === 2 ? 1150 : 1580)
      hint = open ? '¡Núcleo abierto!' : 'Núcleo cubierto'
      break
    case 'orbit':
      open = phase === 0 || window(2400, 1330)
      hint = open ? '¡Órbita despejada!' : 'Rocas protegiéndolo'
      break
    case 'phases':
      open = window(3250 - phase * 490, 1800 - phase * 275)
      hint = open ? '¡Corazón al descubierto!' : 'Protección del infinito'
      break
  }
  return { phase, open, hint }
}

export function bossMultiplier(boss: Boss, state: ReturnType<typeof bossState>, perfect: boolean) {
  if (boss.rule === 'plates') return perfect ? 1.4 : [.76, .9, 1.12][state.phase]
  if (boss.rule === 'gem') return perfect || state.open ? 1.45 : .72
  if (boss.rule === 'heal') return state.phase === 2 ? 1.2 : 1
  if (boss.rule === 'frost' && perfect) return 1.4
  return state.open ? 1.28 : boss.rule === 'guard' ? .42 : .5
}
