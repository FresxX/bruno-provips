import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshStandardMaterial,
  OctahedronGeometry,
  SphereGeometry,
  TorusGeometry,
} from 'three'
import { FISTS, WEIGHTS } from '../game/balance'
import type { CosmeticId } from '../game/wardrobe'

export type GearKind = 'weight' | 'fist'
const tau = 2 * Math.PI
const metal = 0x34354c,
  silver = 0xd7e9ff,
  gold = 0xffbd20,
  ink = 0x17142f,
  white = 0xfffaff
const shapes = {
  block: new BoxGeometry(2, 2, 2),
  drum: new CylinderGeometry(1, 1, 2, 10),
  cone: new ConeGeometry(1, 2, 6),
  shard: new OctahedronGeometry(1),
  rock: new IcosahedronGeometry(1),
  ball: new SphereGeometry(1, 10, 7),
  hoop: new TorusGeometry(1, 0.076, 4, 20),
}
type Shape = keyof typeof shapes
const paints = new Map<number, MeshStandardMaterial>()
function paint(color: number, lit: boolean) {
  const key = color + (lit ? 0x1000000 : 0)
  if (!paints.has(key))
    paints.set(
      key,
      new MeshStandardMaterial({
        color,
        flatShading: true,
        metalness: lit ? 0 : 0.18,
        roughness: 0.48,
        emissive: lit ? color : 0,
        emissiveIntensity: 0.75,
      }),
    )
  return paints.get(key)!
}

export function part(
  parent: Group,
  shape: Shape,
  color: number,
  x: number,
  y: number,
  z: number,
  r: number,
  h = r,
  d = r,
  lit = false,
) {
  const mesh = new Mesh(shapes[shape], paint(color, lit))
  mesh.position.set(x, y, z)
  mesh.scale.set(r, h, d)
  parent.add(mesh)
  return mesh
}

function orbit(parent: Group, speed: number, tilt = 0) {
  const pivot = new Group()
  pivot.rotation.z = tilt
  pivot.userData.speed = speed
  parent.add(pivot)
  return pivot
}

function crown(
  parent: Group,
  shape: Shape,
  color: number,
  count: number,
  r: number,
  width: number,
  length: number,
  lit = false,
) {
  for (let i = 0; i < count; i++) {
    const a = (tau * i) / count
    const gem = part(parent, shape, color, 0, r * Math.cos(a), r * Math.sin(a), width, length, width, lit)
    gem.rotation.x = a
  }
}

function halo(g: Group, c: number, r: number, tilt: number) {
  const ring = part(g, 'hoop', c, 0, 0, 0, r, r, r, true)
  ring.rotation.x = tilt
  return ring
}

function core(g: Group, color: number, r: number) {
  part(g, 'ball', ink, 0, 0, 0, r)
  halo(g, color, r * 1.04, 0)
  halo(g, white, r * 1.14, 1.35)
  halo(g, color, r * 1.28, 1.34)
}

function weightEnd(level: number, side: number) {
  const g = new Group()
  const color = WEIGHTS[level].color
  const r = 0.145 + level * 0.009
  g.position.x = side * (level < 5 ? 0.115 : 0.122 + r * 0.88)
  if (side < 0) g.rotation.y = Math.PI
  function disk(x: number, radius: number, halfWidth: number, c: number, lit = false) {
    part(g, 'drum', c, x, 0, 0, radius, halfWidth, radius, lit).rotation.z = Math.PI / 2
  }
  if (level <= 2) {
    const radii = level === 1 ? [0.115, 0.094] : [0.167, 0.151, 0.117]
    const thick = level === 1 ? 0.052 : 0.062
    radii.forEach((v, i) => {
      disk((i + 0.5) * thick, v, thick * 0.48, level === 1 ? 0x303f70 : 0x4d318c)
      disk((i + 0.5) * thick, v + 0.003, thick * 0.16, color)
    })
    disk(0.012 + thick * radii.length, level === 1 ? 0.06 : 0.084, 0.018, color)
    disk(0.039 + thick * radii.length, level === 1 ? 0.039 : 0.055, 0.013, level === 1 ? silver : 0xff5934)
  } else if (level === 3) {
    for (let i = 0; i < 4; i++) disk(0.035 + i * 0.067, r - i * 0.013, 0.031, i % 2 ? metal : color)
    disk(0.284, 0.065, 0.028, silver)
    for (let i = 0; i < 6; i++)
      part(g, 'rock', silver, 0.26, 0.092 * Math.sin((i * tau) / 6), 0.092 * Math.cos((i * tau) / 6), 0.025)
  } else if (level === 4) {
    const cog = orbit(g, 1)
    cog.position.x = 0.101
    disk(0.1, r, 0.1, metal)
    crown(cog, 'block', color, 10, r, 0.081, 0.035)
    disk(0.223, r * 0.76, 0.026, color)
    disk(0.263, r * 0.51, 0.02, ink)
    disk(0.295, r * 0.28, 0.018, silver)
  } else if (level === 5) {
    part(g, 'rock', 0x1d9cff, 0, 0, 0, r)
    crown(g, 'shard', color, 6, 0.138, 0.093, 0.132, true)
    part(g, 'shard', 0xcaffff, 0.136, 0, 0, 0.135, 0.157, 0.157, true)
  } else if (level === 6 || level === 7) {
    part(g, 'rock', 0x471636, 0, 0, 0, r)
    const crust = orbit(g, 0.63)
    crown(crust, 'rock', 0xd62a13, 7, 0.139, 0.109, 0.089)
    crown(crust, 'shard', color, 7, 0.16, 0.054, 0.126, true)
    part(g, 'rock', gold, 0.163, 0, 0, 0.095, 0.123, 0.123, true)
    if (level === 7) {
      for (const s of [-1, 0, 1]) {
        const flame = part(
          g,
          'shard',
          s ? 0xff4711 : gold,
          0.024,
          0.195,
          s * 0.105,
          0.108,
          s ? 0.15 : 0.22,
          0.094,
          true,
        )
        flame.rotation.x = 0.24 * s
      }
      disk(0.245, 0.061, 0.018, white, true)
    }
  } else if (level === 8) {
    part(g, 'rock', 0x3072f4, 0, 0, 0, r)
    crown(g, 'shard', color, 7, 0.153, 0.083, 0.176, true)
    crown(g, 'cone', white, 5, 0.157, 0.054, 0.099)
    part(g, 'shard', white, 0.21, 0, 0, 0.144, 0.105, 0.105, true)
  } else if (level === 9) {
    disk(0, r, 0.12, 0x2545ba)
    disk(0, r * 1.07, 0.038, 0x39faff, true)
    for (const s of [-1, 1]) disk(0.143 * s, r * 0.83, 0.025, color)
    const rotor = orbit(g, 3.8)
    crown(rotor, 'block', color, 6, r, 0.047, 0.069, true)
    part(g, 'ball', 0x71ffff, 0.155, 0, 0, 0.099, 0.156, 0.156, true)
  } else if (level === 10) {
    part(g, 'block', metal, 0, 0, 0, 0.168, 0.218, 0.218)
    for (const y of [-0.14, 0, 0.14]) {
      part(g, 'block', silver, 0.05, y, 0, 0.155, 0.05, 0.235)
      part(g, 'block', color, 0.08, y, 0, 0.14, 0.018, 0.24, true)
    }
    disk(0.206, 0.16, 0.039, 0x112941)
    disk(0.248, 0.104, 0.022, color, true)
  } else if (level === 11) {
    part(g, 'rock', 0x51436a, 0, 0, 0, r * 0.91)
    const rocks = orbit(g, 1.9)
    crown(rocks, 'rock', 0x886bd2, 6, 0.309, 0.07, 0.07)
    halo(g, color, r * 1.04, 0.55)
    halo(g, white, r * 1.13, -0.45)
    part(g, 'shard', color, 0.177, 0, 0, 0.16, 0.121, 0.121, true)
  } else if (level === 12) {
    g.rotation.z = 0.14 * side
    part(g, 'ball', side > 0 ? 0xda6339 : 0x1774dd, 0, 0, 0, r * 0.93)
    for (const s of [-1, 1]) {
      part(g, 'drum', side > 0 ? gold : 0x56efc3, 0, 0.077 * s, 0, r * 0.918, 0.025)
    }
    halo(g, side > 0 ? 0xffde87 : color, r * 1.33, 1.33)
    const moon = orbit(g, -1.34)
    part(moon, 'rock', silver, 0, 0.368, 0, 0.055)
  } else if (level === 13) {
    part(g, 'rock', 0xff5423, 0, 0, 0, r * 0.94)
    const rays = orbit(g, 1.2)
    crown(rays, 'cone', gold, 10, 0.261, 0.079, 0.12, true)
    halo(g, color, 0.321, 0.34)
    part(g, 'ball', 0xffdd66, 0.126, 0, 0, 0.161, 0.2, 0.2, true)
  } else {
    g.rotation.z = -0.12 * side
    core(g, color, r * 0.94)
    const stars = orbit(g, -2.3)
    crown(stars, 'shard', 0xef73ff, 6, 0.349, 0.041, 0.067, true)
  }
  return g
}

export function buildWeight(source: Group, level: number) {
  if (!level) {
    const original = source.clone()
    original.scale.setScalar(0.91)
    return original
  }
  const g = new Group()
  const bar = source.getObjectByName('Grip_bar')!.clone()
  bar.scale.x *= level < 5 ? 1.12 : 2.55
  g.add(bar, weightEnd(level, -1), weightEnd(level, 1))
  return g
}

// Eje -Y de la muñeca hacia los nudillos. El manguito queda en el pivote
// original incluso en los guanteletes de mayor tamaño.
export function buildGlove(level: number) {
  const g = new Group()
  if (!level) return g
  const color = FISTS[level].color
  const center = new Group()
  const r = 0.1 + level * 0.008
  center.position.y = -0.065 - (r - 0.1) * 0.52
  g.add(center)
  part(g, 'drum', metal, 0, 0.015, 0, r * 0.87, 0.051)
  part(g, 'drum', level > 10 ? gold : silver, 0, 0.054, 0, r * 0.9, 0.014)
  const base = [
    0,
    color,
    color,
    color,
    0x2454e4,
    metal,
    0x178bbd,
    0x49142a,
    0x2373e3,
    0x292868,
    0x303f5c,
    0x403165,
    0xfffcdd,
    0x4e1f86,
    ink,
  ][level]
  const mechanical = level === 2 || level === 5 || level === 10
  if (![7, 9, 12, 14].includes(level))
    part(center, mechanical ? 'block' : 'ball', base, 0, 0, 0, r, r * 1.04, r * 0.96)
  const knuckles = (shape: Shape, c: number, n: number, size: number, depth: number, lit = false) => {
    for (let i = 0; i < n; i++) {
      const m = part(center, shape, c, (i - (n - 1) / 2) * size * 1.6, -r * 0.94, 0, size, depth, size, lit)
      m.rotation.z = Math.PI + (i - (n - 1) / 2) * 0.18
    }
  }
  switch (level) {
    case 1:
      part(center, 'ball', color, 0, 0.015, 0.075, 0.061)
      break
    case 2:
      for (const s of [-1, 1])
        for (const x of [-0.065, 0.065]) part(center, 'rock', silver, x, -0.045, 0.112 * s, 0.036)
      knuckles('block', metal, 3, 0.044, 0.026)
      break
    case 3:
      knuckles('drum', silver, 3, 0.047, 0.05)
      halo(center, 0x8660ff, 0.131, 0.5)
      break
    case 4:
      crown(center, 'shard', color, 6, 0.109, 0.052, 0.059, true)
      break
    case 5:
      knuckles('cone', silver, 3, 0.052, 0.102)
      part(center, 'drum', color, 0, 0.015, 0, 0.215, 0.025)
      break
    case 6:
      knuckles('shard', color, 3, 0.072, 0.126, true)
      part(center, 'rock', 0xb6ffff, 0, 0, 0, 0.172)
      break
    case 7: // Dragón de magma
      part(center, 'rock', 0x7d2126, 0, -.015, 0, .172, .156, .163)
      part(center, 'block', 0xfc581c, 0, -.16, .038, .114, .089, .129)
      part(center, 'block', 0x3e192e, 0, -.17, -.101, .112, .073, .045)
      for (const side of [-1, 1]) {
        part(center, 'shard', gold, side*.118, -.083, .115, .052, .029, .028, true).rotation.z = side*.34
        part(center, 'cone', 0xffdf8c, side*.137, .129, .039, .058, .129).rotation.z = side*-.37
        part(center, 'cone', 0xfff0cf, side*.08, -.228, -.053, .025, .049).rotation.x = Math.PI*.58
        part(center, 'block', 0xffc42b, side*.107, -.013, .145, .025, .05, .02, true).rotation.z = side*.48
      }
      part(center, 'shard', color, 0, .044, .16, .068, .089, .049, true)
      break
    case 8:
      crown(center, 'shard', 0x43f2ff, 7, 0.149, 0.061, 0.122, true)
      knuckles('shard', white, 3, 0.068, 0.142, true)
      break
    case 9: // Tiburón eléctrico
      part(center, 'rock', 0x376fbc, 0, -.042, 0, .158, .235, .167)
      part(center, 'ball', 0xd7f9ff, 0, -.128, -.041, .139, .144, .124)
      part(center, 'block', 0x152135, 0, -.218, -.057, .108, .039, .062)
      for(const side of [-1, 1]) {
        part(center, 'cone', 0x43c9ea, side*.163, -.005, 0, .074, .131, .043).rotation.z = side*-1.09
        part(center, 'rock', 0xffe536, side*.121, -.159, .078, .041, .028, .035, true)
        for(const offset of [0, .046]) part(center,'cone',white,side*(.04+offset),-.218,-.044,.021,.029)
      }
      part(center,'cone',0x1d8bef,0,.022,.172,.091,.114,.066).rotation.x = Math.PI/2
      break
    case 10:
      knuckles('block', silver, 4, 0.055, 0.084)
      part(center,'block',0x293853,0,-.045,0,.25,.13,.177)
      for (const s of [-1, 1]) {
        part(center, 'block', color, 0, 0.012, 0.175 * s, 0.176, 0.124, 0.038)
        part(center, 'block', 0x52fee5, 0, 0.012, 0.214 * s, 0.09, 0.028, 0.012, true)
        part(center,'drum',silver,s*.209,-.078,0,.068,.088)
      }
      break
    case 11:
      crown(orbit(center, 2), 'rock', color, 6, 0.244, 0.056, 0.055)
      halo(center, white, 0.201, 0.89)
      halo(center, color, 0.235, -0.76)
      break
    case 12: { // Cohete dorado
      part(center,'drum',white,0,-.063,0,.145,.154)
      part(center,'cone',gold,0,-.259,0,.145,.101).rotation.z = Math.PI
      part(center,'drum',0xff7222,0,.075,0,.157,.046)
      for(const side of [-1,1])
        part(center,'shard',0xea582a,side*.138,.061,0,.113,.14,.075).rotation.z = side*.39
      part(center,'ball',0x42caff,0,-.081,.127,.069,.086,.038,true)
      const exhaust = orbit(center, 2.6)
      part(exhaust,'shard',gold,0,.197,0,.066,.12,.068,true)
      halo(center, gold, .2, 1.57).position.y=.103
      break
    }
    case 13:
      part(center, 'rock', 0x7d43db, 0, 0, 0, 0.216)
      crown(orbit(center, 1.33), 'shard', color, 7, 0.223, 0.058, 0.098, true)
      halo(center, 0x5de9ff, 0.262, -0.64)
      knuckles('shard', white, 3, 0.076, 0.094, true)
      break
    case 14:
      part(center,'ball',0x080613,0,-.034,0,.185,.19,.185)
      halo(center,0xff983c,.253,.73)
      halo(center,0xfff1b3,.224,.73)
      halo(center,color,.276,-.88)
      crown(orbit(center, -1.5), 'shard', 0xff5dde, 5, 0.262, 0.044, 0.081, true)
      break
  }
  return g
}

export function buildCosmetic(id: CosmeticId) {
  const g = new Group()
  switch (id) {
    case 'dino':
      part(g, 'ball', 0x519c24, 0, .01, 0, .25, .139, .215)
      part(g, 'block', 0x83c734, 0, -.019, .19, .151, .07, .129)
      for (const side of [-1,1]) {
        part(g, 'ball', 0xffe956, side*.131, .085, .172, .045)
        part(g, 'ball', ink, side*.131, .09, .208, .026)
        part(g, 'cone', white, side*.11, -.091, .273, .033, .04).rotation.z = Math.PI
      }
      for (const z of [-.126, -.02, .08]) part(g, 'cone',0xffa327,0,.126,z,.053,.077)
      break
    case 'crown':
      part(g,'drum',gold,0,-.018,0,.226,.051)
      for(let i=0;i<6;i++) {
        const a=i*tau/6
        part(g,'cone',gold,.185*Math.sin(a),.068,.185*Math.cos(a),.069,.107)
      }
      part(g,'shard',0x56f7ff,0,.028,.22,.059,.084,.032,true)
      break
    case 'shades':
      part(g,'block',ink,0,0,0,.227,.028,.039)
      for(const s of [-1,1]){
        part(g,'block',ink,s*.117,0,.014,.105,.061,.041)
        part(g,'block',0xff258e,s*.117,0,.057,.086,.04,.013,true)
        part(g,'block',0xffdfff,s*.118,.012,.072,.054,.009,.006,true).rotation.z=.22
      }
      break
    case 'horns':
      part(g,'drum',ink,0,-.034,0,.21,.036)
      for(const s of [-1,1]){
        part(g,'cone',0xcc2a53,.156*s,.058,0,.08,.113).rotation.z=-s*.49
        part(g,'cone',gold,.215*s,.144,0,.044,.077).rotation.z=s*.37
      }
      break
    case 'wings':
      part(g,'rock',0x4267cb,0,0,0,.173,.16,.08)
      for(const s of [-1,1]) for(let i=0;i<3;i++){
        const feather=part(g,'shard',i%2?0x54f5ff:0x9b85ff,s*(.29+i*.033),.12-i*.161,0,.089,.29-i*.032,.064,true)
        feather.rotation.z=-s*(.87+i*.24)
      }
      break
    case 'rocket':
      part(g,'block',metal,0,0,0,.168,.184,.076)
      for(const s of [-1,1]){
        part(g,'drum',silver,.129*s,0,-.075,.085,.184)
        part(g,'cone',0xff5b39,.129*s,.211,-.075,.091,.09)
        part(g,'shard',gold,.129*s,-.223,-.075,.06,.12,.06,true)
      }
      break
    case 'visor':
      part(g,'ball',0x4437a4,0,.042,0,.232,.149,.206)
      part(g,'block',metal,0,-.014,.146,.208,.073,.102)
      part(g,'block',0x42f5e1,0,-.007,.251,.173,.035,.01,true)
      break
    case 'fire':
    case 'ice':
    case 'orbit': {
      const color=id==='fire'?0xff8234:id==='ice'?0x7af7ff:0xc391ff
      halo(g,color,.44,Math.PI/2)
      const particles = new Group()
      particles.userData.spin = id==='ice' ? -.9 : 1.45
      for(let i=0;i<7;i++){
        const a=i*tau/7
        part(particles,id==='orbit'?'rock':'shard',color,.42*Math.cos(a),.055+i%3*.045,.42*Math.sin(a),
          .033,id==='orbit'?.036:.085,.032,true)
      }
      g.add(particles)
      break
    }
  }
  return g
}

export function buildTrophy() {
  const cup = new Group()
  part(cup,'block',0x342052,0,.07,0,.29,.07,.19)
  part(cup,'block',gold,0,.138,0,.25,.032,.162)
  part(cup,'drum',gold,0,.244,0,.067,.111)
  part(cup,'cone',gold,0,.465,0,.264,.207).rotation.z = Math.PI
  part(cup,'drum',0xffe98e,0,.67,0,.267,.037)
  part(cup,'drum',0x78483a,0,.709,0,.197,.005)
  for (const side of [-1, 1]) {
    part(cup,'hoop',gold,.245*side,.529,0,.122,.115,.122)
    part(cup,'shard',0xfff0ac,.22*side,.634,.067,.047,.072,.038,true)
  }
  part(cup,'shard',0x65fff2,0,.557,.212,.088,.113,.048,true)
  return cup
}
