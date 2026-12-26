import test from 'node:test'
import assert from 'node:assert/strict'
import { GameModel, newProgress, wallAt } from '../src/game/progress'
import { FISTS, POTIONS, RULES, WALLS, WEIGHTS, WORLDS, STAGES_PER_WORLD } from '../src/game/balance'
import { decode } from '../src/game/save'

function perform(model: GameModel, action: 'hit' | 'train', manual = true) {
  const result = model.begin(action, manual)
  if (result) model.confirm(result)
  return result
}

test('no se guarda daño ni fuerza antes del contacto y no se puede cobrar dos veces', () => {
  const model = new GameModel({ ...newProgress(), hp: 1 })
  const hit = model.begin('hit')!
  assert.equal(model.data.hp, 1)
  assert.equal(model.data.coins, 0)
  assert.ok(model.confirm(hit))
  assert.equal(model.confirm(hit), false)
  assert.equal(model.data.coins, WALLS[0].coins)
  model.tick(model.attackMs)
  const train = model.begin('train')!
  assert.equal(model.data.xp, 0)
  assert.ok(model.confirm(train))
  assert.equal(model.data.xp, 1)
})

test('una repetición normal da fuerza y una perfecta duplica fuerza y XP', () => {
  const m = new GameModel()
  const base = m.force
  const gain = WEIGHTS[0].gain
  perform(m, 'train')
  assert.equal(m.data.xp, 1)
  assert.equal(m.force, base + gain)
  assert.equal(perform(m, 'train'), undefined)
  m.tick(RULES.sweepMs * 1.5)
  assert.equal(m.cursor, 0.5)
  perform(m, 'train')
  assert.equal(m.force, base + gain * 3)
  assert.equal(m.data.xp, 3)
  m.tick(RULES.sweepMs)
  perform(m, 'train', false)
  assert.equal(m.force, base + gain * 4)
})

test('subir de nivel al cruzar el umbral da fuerza adicional', () => {
  const m = new GameModel({ ...newProgress(), xp: RULES.xpPerLevel - 1 })
  const base = m.force
  m.tick(RULES.sweepMs * 0.5)
  perform(m, 'train')
  assert.equal(m.level, 2)
  assert.equal(m.force, base + (RULES.levelBonusReps + RULES.perfectLift) * m.weight.gain)
})

test('la ventana de precisión afecta también a los golpes', () => {
  const m = new GameModel(undefined, () => 0.99)
  m.tick(RULES.sweepMs / 2)
  perform(m, 'hit')
  assert.equal(m.data.hp, m.wall.hp - Math.round(m.force * RULES.perfectHit))
  assert.equal(perform(m, 'hit'), undefined)
})

test('Coloso multiplica daño, no altera la fuerza permanente y no se acumula', () => {
  const m = new GameModel({ ...newProgress(), stock: [2, 1, 1] }, () => 0.9)
  const base = m.force
  assert.ok(m.drink(0))
  assert.equal(m.drink(0), false)
  assert.equal(m.data.stock[0], 1)
  perform(m, 'hit')
  assert.equal(m.data.hp, m.wall.hp - base * POTIONS[0].factor)
  m.tick(POTIONS[0].duration)
  assert.equal(m.force, base)
})

test('Turbo acorta los intervalos y Crítica modifica la tirada hasta caducar', () => {
  const m = new GameModel(undefined, () => 0.5)
  m.drink(1)
  m.drink(2)
  assert.equal(m.attackMs, RULES.swingMs + m.fist.recoveryMs / POTIONS[1].factor)
  perform(m, 'hit', false)
  m.tick(m.attackMs)
  perform(m, 'hit', false)
  assert.equal(m.data.hp, m.wall.hp - 2 * m.force * RULES.criticalHit)
  m.tick(POTIONS[2].duration)
  assert.equal(m.attackMs, RULES.swingMs + m.fist.recoveryMs)
  const hp = m.data.hp
  perform(m, 'hit', false)
  assert.equal(m.data.hp, hp - m.force)
  assert.equal(m.drink(1), false)
})

test('los precios, el límite de inventario y los bloqueos por avance se respetan', () => {
  const m = new GameModel()
  assert.equal(m.upgrade(), false)
  assert.equal(m.buy(2), false)
  m.data.coins = 10000
  assert.ok(m.upgrade())
  assert.equal(m.data.coins, 10000 - WEIGHTS[1].price)
  assert.ok(m.upgrade())
  assert.equal(m.upgrade(), false)
  assert.equal(m.data.weight, 2)
  perform(m, 'train')
  assert.equal(m.force, RULES.startForce + WEIGHTS[2].gain)
  const before = m.data.coins
  while (m.buy(2)) {}
  assert.equal(m.data.stock[2], RULES.maxStock)
  assert.equal(m.data.coins, before - POTIONS[2].price * (RULES.maxStock - 1))
})

test('los 24 muros se pueden romper desde cero y cada premio se paga una vez', () => {
  const m = new GameModel(undefined, () => 0.99)
  let seconds = 0
  const advance = (ms: number) => {
    m.tick(ms)
    seconds += ms / 1000
  }
  const repetitions = [4, 8, 10, 17, 26, 38, 44, 55]
  for (const [index, wall] of WALLS.entries()) {
    assert.equal(m.wall.hp, wall.hp)
    assert.equal(m.wall.index, index)
    while (m.data.fist < wall.minFist) {
      assert.ok(m.unlocked(m.nextFist))
      if (!m.upgradeFist()) {
        perform(m, 'train', false)
        advance(RULES.liftMs)
      }
    }
    while (m.upgrade()) {}
    const start = seconds
    for (let i = 0; i < (repetitions[index] ?? 0) || m.data.force < wall.minForce; i++) {
      perform(m, 'train', false)
      advance(RULES.liftMs)
      while (m.upgrade()) {}
    }
    const before = m.data.coins
    for (let i = 0; i < 500 && m.data.broken === index; i++) {
      const attack = perform(m, 'hit', false)
      assert.equal(attack?.action, 'hit')
      assert.equal(m.begin('hit'), undefined)
      advance(m.attackMs)
    }
    assert.equal(m.data.broken, index + 1)
    assert.equal(m.data.hp, wallAt(index + 1).hp)
    assert.equal(m.data.coins, before + wall.coins)
    console.log(wall.name, m.data.weight, m.data.fist, m.data.coins, Math.round(seconds - start), 's')
    advance(RULES.transitionMs)
  }
  assert.ok(seconds >= 900 && seconds <= 2100)
  assert.equal(m.wall.round, 1)
  assert.equal(m.data.weight, WEIGHTS.length - 1)
  assert.equal(m.data.fist, FISTS.length - 1)
  console.log('Vuelta sin críticos, perfectos ni pociones', Math.round(seconds), 's')
})

test('ni 100 pulsaciones por segundo ni Turbo interrumpen la ejecución y recuperación', () => {
  for (const fist of FISTS.keys())
    for (const turbo of [true, false]) {
      const m = new GameModel({ ...newProgress(), broken: 7, force: 2500, hp: WALLS[7].hp, fist }, () => 0.99)
      if (turbo) m.drink(1)
      const interval = m.attackMs
      const first = m.begin('hit', false)!
      assert.ok(interval > RULES.swingMs)
      for (let ms = 0; ms < Math.ceil(interval); ms++) {
        assert.equal(m.begin('hit'), undefined)
        assert.equal(m.begin('train'), undefined)
        if (ms === 190) assert.ok(m.confirm(first))
        m.tick(1)
      }
      const hp = m.data.hp
      m.tick(interval * 2)
      assert.equal(m.data.hp, hp)
      assert.ok(m.begin('hit'))
    }
})

test('Piedra exige fuerza base y puños de hierro independientemente de las pociones', () => {
  const wall = WALLS[3]
  for (const [force, fist] of [
    [189, 4],
    [1000, 1],
    [190, 2],
  ]) {
    const m = new GameModel({ ...newProgress(), broken: 3, hp: wall.hp, force, fist }, () => 0)
    m.drink(0)
    m.drink(2)
    const hit = perform(m, 'hit')!
    assert.ok(hit.action === 'hit')
    assert.equal(hit.blocked, force < 190 || fist < 2)
    assert.equal(m.data.hp, hit.blocked ? wall.hp : wall.hp - 4 * 190 * 1.8)
  }
})

test('incluso sin dinero ni puños, entrenar permite desbloquear cualquier muro', () => {
  for (const [index, wall] of WALLS.entries()) {
    const m = new GameModel({ ...newProgress(), broken: index, hp: wall.hp, force: wall.minForce })
    for (let reps = 0; !m.requirements.fist && reps < 420; reps++) {
      if (!m.upgradeFist()) {
        assert.ok(m.repCoins >= RULES.catchUpCoins)
        perform(m, 'train')
        m.tick(RULES.liftMs)
      }
    }
    assert.ok(m.requirements.fist)
    assert.ok(m.data.coins >= 0)
    const before = m.data.hp
    perform(m, 'hit')
    assert.ok(m.data.hp < before || m.data.broken > index)
  }
})

test('las partidas antiguas conservan estadísticas, inventario y resistencia', () => {
  for (const broken of [0, 2, 3, 7, 9]) {
    const old = {
      ...newProgress(),
      force: 219,
      coins: 31,
      broken,
      hp: 14,
      weight: 1,
      remaining: [1145, 0, 50],
    }
    const { fist, version, previous, ...legacy } = old
    const loaded = decode(JSON.stringify(legacy))
    assert.ok(loaded)
    if (broken < 8) assert.deepEqual(loaded, { ...old, fist: WALLS[broken].minFist })
    else {
      assert.equal(loaded.broken, 8)
      assert.equal(new GameModel(loaded).totalBroken, broken)
      assert.equal(loaded.hp, Math.round((old.hp * WALLS[8].hp) / (WALLS[7].hp * 1.1)))
      assert.equal(loaded.fist, 4)
      assert.equal(loaded.weight, 1)
      assert.deepEqual(decode(JSON.stringify(loaded)), loaded)
    }
  }
})

test('la carga admite progreso parcial y rechaza valores incoherentes', () => {
  const progress = { ...newProgress(), broken: 4, hp: 971, remaining: [4953, 0, 7822] }
  assert.deepEqual(decode(JSON.stringify(progress)), progress)
  for (const invalid of [
    null,
    '',
    '{',
    JSON.stringify({}),
    JSON.stringify({ ...progress, hp: 0 }),
    JSON.stringify({ ...progress, weight: WEIGHTS.length }),
    JSON.stringify({ ...progress, remaining: [1, 2, -1] }),
    JSON.stringify({ ...progress, stock: [] }),
    JSON.stringify({ ...progress, coins: -1 }),
  ]) {
    assert.equal(decode(invalid), null)
  }
})

test('los ocho mundos tienen final, y hay que conseguir el material anterior para comprar', () => {
  assert.equal(WORLDS.length * STAGES_PER_WORLD, WALLS.length)
  for (const [index, wall] of WALLS.entries()) {
    if (index) assert.ok(wall.minForce > WALLS[index - 1].minForce && wall.hp > WALLS[index - 1].hp)
    assert.ok(FISTS[wall.minFist].unlock <= index)
    if (wallAt(index).boss) assert.ok(wall.hp > WALLS[index - 1].hp * 1.7)
  }
  for (const kind of ['weight', 'fist'] as const) {
    const game = new GameModel({ ...newProgress(), coins: 999999 })
    const buy = () => (kind === 'weight' ? game.upgrade() : game.upgradeFist())
    const list = kind === 'weight' ? WEIGHTS : FISTS
    for (const [i, item] of list.entries()) {
      if (i === 0) continue
      if (item.unlock) {
        game.data.broken = item.unlock - 1
        assert.equal(buy(), false)
      }
      game.data.broken = item.unlock
      const coins = game.data.coins
      assert.ok(buy())
      assert.equal(game.data.coins, coins - item.price)
      assert.equal(game.data[kind], i)
    }
    assert.equal(buy(), false)
  }
})
