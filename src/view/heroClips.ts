import {
  AnimationClip,
  Euler,
  MathUtils,
  Quaternion,
  QuaternionKeyframeTrack,
  VectorKeyframeTrack,
} from 'three'

export const attacks = ['Punch', 'LeftStraight', 'Hook', 'Hammer', 'PowerPunch'] as const
export type Attack = (typeof attacks)[number] | 'SuperPunch' | 'SuperLeft'
export type Lift = 'Lift' | 'LiftLeft'
export type Clip = Attack | Lift | 'Idle' | 'Run' | 'Walk' | 'Celebrate' | 'Guard' | 'LiftCheer'

export const strikeHand: Record<Attack, 'L' | 'R'> = {
  Punch: 'R',
  LeftStraight: 'L',
  Hook: 'L',
  Hammer: 'R',
  PowerPunch: 'R',
  SuperPunch: 'R',
  SuperLeft: 'L',
}
export const markers: Record<Attack | Lift, number> = {
  Punch: 0.3,
  LeftStraight: 0.36,
  Hook: 0.49,
  Hammer: 0.54,
  PowerPunch: 13 / 30,
  SuperPunch: 0.53,
  SuperLeft: 0.53,
  Lift: 16 / 30,
  LiftLeft: 16 / 30,
}
export const heading: Record<Clip, number> = {
  Punch: 59,
  LeftStraight: 88,
  Hook: 84,
  Hammer: 58,
  PowerPunch: 59,
  SuperPunch: 64,
  SuperLeft: 88,
  Lift: -9,
  LiftLeft: 9,
  LiftCheer: 0,
  Idle: 40,
  Walk: -62,
  Run: 62,
  Celebrate: 16,
  Guard: 61,
}

type Angles = [number, number, number]
type Arm = [Angles, Angles]
type Pose = { chest: Angles; head: Angles; l: Arm; r: Arm; shift: number; bend: number }
const guard: Pose = {
  chest: [5, -7, 0],
  head: [-3, 4, 0],
  l: [
    [-35, 8, -14],
    [-100, 0, 0],
  ],
  r: [
    [-32, -9, 16],
    [-100, 0, 0],
  ],
  shift: 0,
  bend: 10,
}
const rad = MathUtils.degToRad
function rotation([x, y, z]: Angles) {
  return new Quaternion().setFromEuler(new Euler(rad(x), rad(y), rad(z), 'YXZ')).toArray()
}

type Frame = [number, Partial<Pose>]
function strikingClip(name: string, frames: Frame[]) {
  const times = frames.map(([t]) => t)
  const poses = frames.map(([, pose]) => ({ ...guard, ...pose }))
  const track = (node: string, read: (p: Pose) => Angles) =>
    new QuaternionKeyframeTrack(
      node + '.quaternion',
      times,
      poses.flatMap((p) => rotation(read(p))),
    )
  const arms = (side: 'L' | 'R', key: 'l' | 'r') => [
    track('Shoulder_' + side, (p) => p[key][0]),
    track('Elbow_' + side, (p) => p[key][1]),
  ]
  return new AnimationClip(name, -1, [
    track('Chest', (p) => p.chest),
    track('Head', (p) => p.head),
    ...arms('R', 'r'),
    ...arms('L', 'l'),
    track('Hip_L', (p) => [-p.bend - 7, 0, 0]),
    track('Knee_L', (p) => [p.bend + 5, 0, 0]),
    track('Hip_R', (p) => [p.bend * 0.45, 0, 0]),
    track('Knee_R', (p) => [p.bend * 0.8, 0, 0]),
    new VectorKeyframeTrack(
      'Hips.position',
      times,
      poses.flatMap((p) => [0, 0.7 - p.bend * 0.002, p.shift]),
    ),
  ])
}

// Las variantes se articulan en el espacio local de los pivotes del GLB.
// El signo de la rotación axial cambia al golpear con el brazo opuesto.
function superPunch(left: boolean) {
  const s = left ? -1 : 1
  const arm = (shoulder: Angles, elbow: Angles): Partial<Pose> => {
    const mirror = ([x, y, z]: Angles): Angles => [x, y * s, z * s]
    const strike: Arm = [mirror(shoulder), mirror(elbow)]
    const retract: Arm = [mirror([-35, 14, -20]), [-94, 0, 0]]
    return left ? { l: strike, r: retract } : { r: strike, l: retract }
  }
  return strikingClip(left ? 'SuperLeft' : 'SuperPunch', [
    [0, {}],
    [
      0.23,
      {
        ...arm([36, 19, 30], [-106, 0, 0]),
        chest: [16, 34 * s, -12 * s],
        head: [-9, -27 * s, 4 * s],
        bend: 27,
        shift: -0.13,
      },
    ],
    [
      0.37,
      {
        ...arm([22, 18, 28], [-103, 0, 0]),
        chest: [14, 30 * s, -10 * s],
        head: [-8, -21 * s, 5 * s],
        bend: 25,
        shift: -0.1,
      },
    ],
    [0.46, { ...arm([-54, 5, 16], [-64, 0, 0]), chest: [4, 0, -6 * s], bend: 17, shift: 0.02 }],
    [
      0.53,
      {
        ...arm([-110, 16, 2], [-3, 0, 0]),
        chest: [10, -19 * s, 7 * s],
        head: [-11, 12 * s, -6 * s],
        shift: 0.14,
        bend: 5,
      },
    ],
    [
      0.62,
      {
        ...arm([-114, 16, 3], [-6, 0, 0]),
        chest: [12, -20 * s, 6 * s],
        head: [-12, 9 * s, -6 * s],
        shift: 0.125,
        bend: 7,
      },
    ],
    [0.84, { ...arm([-51, 12, 16], [-77, 0, 0]), chest: [8, -8 * s, 3 * s], shift: 0.03, bend: 14 }],
    [1, {}],
  ])
}

export function additionalPunches() {
  return [
    strikingClip('Guard', [
      [0, {}],
      [1, {}],
    ]),
    strikingClip('LeftStraight', [
      [0, {}],
      [
        0.17,
        {
          l: [
            [-7, -18, -20],
            [-110, 0, 0],
          ],
          chest: [3, -27, 4],
          head: [-4, 9, -3],
          bend: 14,
          shift: -0.044,
        },
      ],
      [
        0.26,
        {
          l: [
            [-45, -4, -12],
            [-59, 0, 0],
          ],
          chest: [5, 0, 0],
          head: [-6, -10, 0],
          shift: 0.011,
        },
      ],
      [
        0.36,
        {
          l: [
            [-96, -18, 0],
            [-4, 0, 0],
          ],
          chest: [7, 22, -4],
          head: [-7, -39, 3],
          shift: 0.07,
        },
      ],
      [
        0.45,
        {
          l: [
            [-95, -18, 0],
            [-10, 0, 0],
          ],
          chest: [7, 20, -4],
          head: [-6, -38, 3],
          shift: 0.06,
        },
      ],
      [
        0.71,
        {
          l: [
            [-36, -10, -14],
            [-91, 0, 0],
          ],
          chest: [2, 2, 0],
          bend: 14,
        },
      ],
      [1, {}],
    ]),
    strikingClip('Hook', [
      [0, {}],
      [
        0.21,
        {
          l: [
            [-20, -60, -20],
            [-98, 0, 0],
          ],
          chest: [12, -35, 12],
          head: [-7, 21, -4],
          bend: 24,
          shift: -0.052,
        },
      ],
      [
        0.34,
        {
          l: [
            [-68, -69, -6],
            [-39, 0, 69],
          ],
          chest: [10, -20, 9],
          head: [-7, 14, -6],
          bend: 21,
          shift: -0.01,
        },
      ],
      [
        0.49,
        {
          l: [
            [-81, -49, 0],
            [-12, 0, 76],
          ],
          chest: [4, 20, -11],
          head: [-4, -35, 5],
          shift: 0.105,
          bend: 9,
        },
      ],
      [
        0.61,
        {
          l: [
            [-88, -19, 0],
            [-20, 0, 78],
          ],
          chest: [7, 24, -14],
          head: [-8, -42, 7],
          shift: 0.065,
          bend: 12,
        },
      ],
      [
        0.82,
        {
          l: [
            [-44, 5, -11],
            [-86, 0, 0],
          ],
          chest: [9, 7, -4],
          bend: 16,
        },
      ],
      [1, {}],
    ]),
    strikingClip('Hammer', [
      [0, {}],
      [
        0.2,
        {
          r: [
            [-108, 15, 28],
            [-50, 0, 0],
          ],
          chest: [-4, 8, -6],
          head: [1, -9, 0],
          shift: -0.06,
        },
      ],
      [
        0.35,
        {
          r: [
            [-152, 14, 24],
            [-40, 0, 0],
          ],
          chest: [-11, 14, -8],
          head: [6, -12, 4],
          bend: 4,
          shift: -0.08,
        },
      ],
      [
        0.43,
        {
          r: [
            [-135, 11, 15],
            [-26, 0, 0],
          ],
          chest: [-4, -2, 0],
          bend: 9,
          shift: -0.006,
        },
      ],
      [
        0.54,
        {
          r: [
            [-75, 10, 4],
            [-14, 0, 0],
          ],
          chest: [15, -14, 9],
          head: [-7, 14, -5],
          bend: 22,
          shift: 0.09,
        },
      ],
      [
        0.64,
        {
          r: [
            [-63, 10, 8],
            [-14, 0, 0],
          ],
          chest: [18, -17, 7],
          head: [-5, 16, -3],
          bend: 24,
          shift: 0.069,
        },
      ],
      [
        0.83,
        {
          r: [
            [-41, 0, 16],
            [-79, 0, 0],
          ],
          chest: [9, -7, 3],
          bend: 16,
        },
      ],
      [1, {}],
    ]),
    superPunch(false),
    superPunch(true),
  ]
}

// Usar la curva de flexión exportada para ambos codos. A mayor carga se
// separan los codos y los discos del torso. Los pies no cambian de pivote.
export function curlClip(source: AnimationClip, variant: Lift | 'LiftCheer', level: number) {
  const elbow = source.tracks.find((t) => t.name === 'Elbow_R.quaternion')!
  const times = elbow.times
  const load = Math.min(level, 2)
  const wide = level < 3 ? 0 : level < 5 ? 9 : level >= 11 ? 25 : 15
  const cheer = variant === 'LiftCheer'
  const side = variant === 'LiftLeft' ? -1 : 1
  const values: Record<string, number[]> = {}
  const add = (node: string, angles: Angles) => (values[node] ??= []).push(...rotation(angles))
  const q = new Quaternion()
  for (let i = 0; i < times.length; i++) {
    q.fromArray(elbow.values, i * 4)
    const flex = MathUtils.radToDeg(q.angleTo(new Quaternion()))
    const effort = MathUtils.clamp((flex - 12) / 108, 0, 1)
    const strain = Math.sin(times[i] * 34) * effort * load * 0.43
    add(
      'Chest',
      cheer ? [-9 * effort, 0, 0] : [3 - 9 * effort - strain, -side * effort * 6, side * effort * (3 + load)],
    )
    add(
      'Head',
      cheer ? [-12 * effort, 0, 0] : [-2 + effort * 13 + strain, side * effort * 11, -side * effort * 4],
    )
    for (const s of [-1, 1]) {
      const arm = s === 1 ? 'R' : 'L'
      const lift = s === side || cheer ? effort : 0
      add('Shoulder_' + arm, [
        -8 - lift * (cheer ? 45 : 10 + load * 2),
        s * (12 + load * 3 + lift * (cheer ? 46 : 20)),
        s * (17 + load * 6 + wide),
      ])
      add('Elbow_' + arm, [-14 - lift * (100 - load * 3 - wide * 0.5) + strain, 0, 0])
      add('Hand_' + arm, [lift * 7, 0, 0])
    }
  }
  return new AnimationClip(
    variant,
    source.duration,
    Object.entries(values).map(([name, v]) => new QuaternionKeyframeTrack(name + '.quaternion', times, v)),
  )
}
