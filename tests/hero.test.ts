import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { GameModel, newProgress } from '../src/game/progress'
import { RULES, WALLS, WEIGHTS, FISTS } from '../src/game/balance'
import { HeroRig } from '../src/view/heroRig'
import { HeroMotion } from '../src/view/heroMotion'
import { layout } from '../src/view/layout'
import { attacks, markers, heading, type Attack } from '../src/view/heroClips'

async function loadRig() {
  const loader = new GLTFLoader()
  const [hero, weight] = await Promise.all(
    ['heroe', 'mancuerna'].map(async (name) => {
      const file = await readFile(new URL('../public/assets/' + name + '.glb', import.meta.url))
      return loader.parseAsync(Uint8Array.from(file).buffer, '')
    }),
  )
  return new HeroRig(hero, weight)
}

test('cada variante llega al muro con la mano equipada y la guardia mantiene la posición', async () => {
  const rig = await loadRig()
  for (const [w, h] of [
    [1366, 768],
    [320, 568],
    [844, 390],
  ]) {
    const l = layout(w, h)
    const face = l.wallX - l.wallWidth / 2
    for (const level of FISTS.keys()) {
      const m = new GameModel(
        { ...newProgress(), broken: 23, hp: WALLS[23].hp, force: 750000, fist: level },
        () => 0.99,
      )
      rig.equip(level)
      const motion = new HeroMotion(rig)
      motion.resize(l)
      motion.update(0, l, false, 0, true)
      for (const dt of [16, 100]) {
        for (let i = 0; i < attacks.length; i++) {
          const hit = m.begin('hit', false)!
          motion.start(hit, RULES.swingMs, false)
          let impacts = 0
          for (let t = 0; t < 1100; t += dt) {
            m.tick(dt)
            const c = motion.update(dt, l, false, 0, true)
            if (!c) continue
            impacts++
            assert.equal(c.result, hit)
            assert.ok(Math.abs(motion.x + rig.contact(motion.clip as Attack).x * motion.px - face) < 0.01)
            assert.ok(m.confirm(hit))
          }
          assert.equal(impacts, 1, `Puños ${level}, ${w}×${h}, animación ${i} a ${dt} ms`)
          assert.equal(motion.clip, 'Guard')
          const x = motion.x
          motion.update(1000, l, false, 0, true)
          assert.equal(motion.x, x)
        }
      }
    }
  }
  for (const clip of ['SuperPunch', 'SuperLeft'] as const) {
    rig.sample(clip, markers[clip], heading[clip], 1, 0)
    assert.ok(rig.contact(clip).x > 0.8)
  }
})

test('las 15 mancuernas siguen el agarre incluso al descansar y celebrar', async () => {
  const rig = await loadRig()
  const l = layout(390, 844)
  const verifyGrip = () => {
    for (const side of ['R', 'L']) {
      const grip = rig.root.getObjectByName('Grip_' + side)!
      const weight = grip.children.find((child) => child.visible)
      assert.ok(weight)
      const a = weight.getWorldPosition(new Vector3())
      const b = rig.root.getObjectByName('Mitten_fist_' + side)!.getWorldPosition(new Vector3())
      assert.ok(a.distanceTo(b) < 1e-6)
    }
    assert.ok(Math.abs(Math.min(...rig.soles.map((b) => b.min.y))) < 1e-6)
  }
  for (const level of WEIGHTS.keys()) {
    const m = new GameModel({ ...newProgress(), weight: level, xp: 11 })
    const motion = new HeroMotion(rig)
    motion.resize(l)
    for (const expected of ['Lift', 'LiftLeft']) {
      motion.start(m.begin('train', false)!, RULES.liftMs, false)
      let count = 0
      for (let t = 0; t < 1800; t += 30) {
        m.tick(30)
        const contact = motion.update(30, l, false, level, true)
        verifyGrip()
        if (contact) {
          assert.equal(motion.clip, expected)
          assert.ok(m.confirm(contact.result))
          count++
        }
      }
      assert.equal(count, 1)
      assert.equal(motion.x, l.home)
      assert.equal(motion.clip, expected)
    }
  }
})
