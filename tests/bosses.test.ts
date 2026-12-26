import assert from 'node:assert/strict'
import test from 'node:test'
import { BOSSES, bossMultiplier, bossState } from '../src/game/bosses'
import { GameModel, newProgress, wallAt } from '../src/game/progress'
import { STAGES_PER_WORLD } from '../src/game/balance'
import { decode } from '../src/game/save'

test('cada jefe concede un cofre en su primera vuelta y cada remate paga una sola vez', () => {
  for (const [world, boss] of BOSSES.entries()) {
    const broken = (world+1)*STAGES_PER_WORLD-1
    const wall = wallAt(broken)
    assert.equal(wall.encounter, boss)
    const game = new GameModel({...newProgress(), broken, hp:1, force:wall.minForce, fist:14}, () => .99)
    const previous = game.chests
    const hit = game.begin('hit', false)!
    assert.equal(game.data.hp, 1)
    assert.ok(game.confirm(hit))
    assert.equal(game.confirm(hit), false)
    assert.equal(game.chests, previous+1)
    assert.equal(game.data.coins, wall.coins)
  }
  assert.ok(bossMultiplier(BOSSES[5],bossState(BOSSES[5],2000,1,false), false) <
    bossMultiplier(BOSSES[5],bossState(BOSSES[5],0,1,false), false))
})

test('Magmator solo se cura una vez incluso tras guardar y recargar', () => {
  const broken = 11
  const wall = wallAt(broken)
  const game = new GameModel({...newProgress(),broken, hp:1_900_000, force:wall.minForce, fist:7}, () => .99)
  const first = game.begin('hit',false)!
  assert.ok(first.action === 'hit' && first.healing > 0)
  assert.ok(game.confirm(first))
  const restored = new GameModel(decode(JSON.stringify(game.data))!, () => .99)
  restored.data.hp = 1_900_000
  const second=restored.begin('hit',false)!
  assert.ok(second.action === 'hit' && second.healing === 0)
})
