import { test as base, expect, type Page } from '@playwright/test'
import { newProgress, wallAt, type Progress } from '../src/game/progress'
import { POTIONS, WALLS, WEIGHTS } from '../src/game/balance'
import { SAVE_KEY } from '../src/game/save'

const test = base.extend<{ watchErrors: void }>({
  watchErrors: [
    async ({ page }, use) => {
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text())
      })
      page.on('response', (res) => {
        if (res.status() >= 400) errors.push(res.url())
      })
      await use()
      expect(errors).toEqual([])
    },
    { auto: true },
  ],
})

async function start(page: Page, initial?: Partial<Progress>) {
  await page.addInitScript(() => {
    try { localStorage.setItem('bruno-provips.character', 'bruno') } catch {}
  })
  if (initial)
    await page.addInitScript(
      ({ key, data }) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(data))
      },
      { key: SAVE_KEY, data: { ...newProgress(), ...initial } },
    )
  await page.goto('/')
  if (await page.evaluate(() => {
    try { return !localStorage.getItem('bruno-provips.character') } catch { return true }
  })) await page.getByRole('button', { name: 'Bruno', exact: true }).click()
  await expect(page.locator('#hud')).toBeVisible({ timeout: 20000 })
  await page.evaluate(() => document.fonts.ready)
}
async function state(page: Page): Promise<Progress> {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), SAVE_KEY)
}

async function readyToHit(page: Page) {
  await expect(page.locator('#target')).toBeVisible()
  await expect(page.locator('#recovery')).toHaveCSS('transform', 'matrix(0, 0, 0, 1, 0, 0)', {
    timeout: 12000,
  })
}

test('entrenamiento con ratón, golpe con teclado y guardado al recargar', async ({ page }) => {
  await start(page)
  await page.click('#train')
  await expect(page.locator('#force')).not.toHaveText('5')
  const afterLift = await state(page)
  expect(afterLift.force).toBeGreaterThan(5)
  await page.waitForTimeout(730)
  await page.keyboard.press('d')
  await expect(page.locator('#hp')).not.toHaveText('60 / 60')
  const afterHit = await state(page)
  expect(afterHit.hp).toBeLessThan(60)
  await page.reload()
  await expect(page.locator('#hud')).toBeVisible({ timeout: 20000 })
  await expect(page.locator('#hp')).toHaveText(afterHit.hp + ' / 60')
  expect(await state(page)).toEqual(afterHit)
})

test('mantener el ataque destruye el muro y abona las monedas', async ({ page }) => {
  await start(page)
  await page.keyboard.down('d')
  await expect.poll(async () => (await state(page)).broken, { timeout: 25000 }).toBe(1)
  await page.keyboard.up('d')
  await expect(page.locator('#target')).toBeVisible()
  await expect(page.locator('#material')).toContainText('Madera')
  const p = await state(page)
  expect(p.broken).toBe(1)
  expect(p.coins).toBe(WALLS[0].coins)
  expect(p.hp).toBe(WALLS[1].hp)
})

test('compras, pausa de pociones y caducidad tras recargar', async ({ page }) => {
  await start(page, { coins: 350, remaining: [2500, 0, 0], stock: [0, 1, 1] })
  await page.keyboard.press('t')
  await page.click('[value="upgrade"]')
  await page.click('[value="upgrade"]')
  await page.click('[value="0"]')
  const p = await state(page)
  expect(p.weight).toBe(2)
  expect(p.stock[0]).toBe(1)
  expect(p.coins).toBe(350 - WEIGHTS[1].price - WEIGHTS[2].price - POTIONS[0].price)
  await page.keyboard.press('a')
  await page.waitForTimeout(1100)
  expect(await state(page)).toEqual(p)
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog')).not.toBeVisible()
  await page.reload()
  await expect(page.locator('#kg')).toHaveText('30 kg', { timeout: 20000 })
  await expect(page.locator('#force')).toHaveClass(/boost/)
  await expect(page.locator('#force')).not.toHaveClass(/boost/, { timeout: 5500 })
  await expect(page.locator('#pot0 .timer')).toBeEmpty()
  expect((await state(page)).remaining[0]).toBe(0)
})

test.describe('Móvil', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  test('interacción táctil con el escenario, tres pociones y rotación', async ({ page }) => {
    await start(page)
    await page.touchscreen.tap(60, 540)
    await expect(page.locator('#force')).not.toHaveText('5')
    await page.waitForTimeout(710)
    await page.touchscreen.tap(307, 468)
    await expect(page.locator('#hp')).not.toHaveText('60 / 60')
    for (let i = 0; i < 3; i++) {
      await page.tap('#pot' + i)
      await expect(page.locator('#pot' + i + ' .timer')).toHaveText(/s$/)
    }
    expect((await state(page)).stock).toEqual([0, 0, 0])
    for (const [width, height] of [
      [320, 568],
      [393, 852],
      [844, 390],
      [768, 1024],
      [1366, 768],
    ]) {
      await page.setViewportSize({ width, height })
      await expect(page.locator('canvas')).toHaveAttribute('width', String(width))
      for (const id of ['#train', '#hit', '#inventory', '#shop', '#target', '#weight', '#settings']) {
        const box = await page.locator(id).boundingBox()
        expect(box).toBeTruthy()
        expect(box!.x).toBeGreaterThanOrEqual(0)
        expect(box!.y).toBeGreaterThanOrEqual(0)
        expect(box!.x + box!.width).toBeLessThanOrEqual(width)
        expect(box!.y + box!.height).toBeLessThanOrEqual(height)
      }
    }
    await page.tap('#settings')
    await expect(page.locator('dialog')).toBeVisible()
    await page.tap('.resume')
    await expect(page.locator('dialog')).not.toBeVisible()
  })
})

test('si el navegador bloquea el almacenamiento se puede seguir jugando', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new DOMException('Storage blocked', 'SecurityError')
      },
    })
  })
  await start(page)
  await page.keyboard.press('a')
  await expect(page.locator('#force')).not.toHaveText('5')
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog')).toContainText('Guardado local no disponible')
  await page.click('[value="motion"]')
  await expect(page.locator('#hud')).toHaveClass(/still/)
  await page.click('[value="sound"]')
  await expect(page.locator('#audio')).toHaveAttribute('aria-pressed', 'false')
})

test('transiciones de los 24 materiales y victoria, sin encadenar golpes en pausa', async ({ page }) => {
  test.setTimeout(140000)
  await start(page, { force: WALLS.at(-1)!.hp, fist: 14 })
  for (const wall of WALLS) {
    await expect(page.locator('#material')).toContainText(wallAt(WALLS.indexOf(wall)).encounter?.name ?? wall.name)
    await readyToHit(page)
    await page.keyboard.press('d')
    await expect.poll(async () => (await state(page)).broken).toBe(WALLS.indexOf(wall) + 1)
  }
  await expect(page.locator('dialog')).toContainText('¡Victoria!')
  const p = await state(page)
  expect(p.broken).toBe(WALLS.length)
  expect(p.coins).toBe(WALLS.reduce((a, w) => a + w.coins, 0))
  await page.click('.resume')
  await expect(page.locator('#material')).toContainText('Cartón')
})

test('Piedra detiene el golpe, comprar hierro y entrenar habilita el contacto', async ({ page }) => {
  await start(page, { broken: 3, hp: 14500, force: 189, fist: 1, coins: 90, weight: 1 })
  await page.keyboard.press('d')
  await expect(page.locator('#notice')).toContainText('puños de hierro')
  expect((await state(page)).hp).toBe(14500)
  await page.click('#shop')
  await page.click('[value="fist"]')
  await page.click('[value="close"].resume')
  await expect(page.locator('#need-fist')).toHaveClass(/met/)
  await expect(page.locator('#need-force')).not.toHaveClass(/met/)
  await page.waitForTimeout(640)
  await page.click('#train')
  await expect(page.locator('#need-force')).toHaveClass(/met/)
  await page.waitForTimeout(600)
  await page.evaluate(() => {
    for (let i = 0; i < 100; i++) document.querySelector<HTMLButtonElement>('#hit')!.click()
  })
  expect((await state(page)).hp).toBe(14500)
  await expect.poll(async () => (await state(page)).hp).toBeLessThan(14500)
  const hp = (await state(page)).hp
  await page.waitForTimeout(1300)
  expect((await state(page)).hp).toBe(hp)
})

test('cancelación y confirmación de reinicio con equipo avanzado y preferencias', async ({ page }) => {
  await start(page, {
    broken: 20,
    hp: 8125000,
    force: 257000,
    weight: 12,
    fist: 12,
    coins: 20000,
    sound: false,
    motion: false,
  })
  const original = await state(page)
  await page.click('#settings')
  await page.click('[value="reset"]')
  await page.click('[value="settings"]')
  expect(await state(page)).toEqual(original)
  await page.click('[value="reset"]')
  await page.click('[value="confirm-reset"]')
  await expect(page.locator('#material')).toContainText('Cartón')
  await page.reload()
  await expect(page.locator('#force')).toHaveText('5')
  expect(await state(page)).toEqual({ ...newProgress(), sound: false, motion: false })
  await page.click('#train')
  await expect(page.locator('#force')).not.toHaveText('5')
})

test.describe('Catálogo táctil', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 740 } })
  test('vista previa de nivel bloqueado, compra y transformación con equipo cósmico', async ({ page }) => {
    await start(page, { broken: 20, hp: 360000000, weight: 12, fist: 12, coins: 6500, force: 251000 })
    await page.tap('#shop')
    await page.tap('[data-gear="fist"][data-step="1"]')
    await expect(page.locator('[value="fist"]')).toBeDisabled()
    await expect(page.locator('dialog')).toContainText('Rompe 22 muros')
    await expect(page.locator('.gear img').first()).toHaveAttribute('src', /^data:image\/png/)
    await page.tap('[data-gear="fist"][data-step="-1"]')
    await page.tap('[value="fist"]')
    await page.tap('[value="upgrade"]')
    await page.tap('.resume')
    await page.tap('#pot0')
    await readyToHit(page)
    await page.tap('#hit')
    await expect.poll(async () => (await state(page)).hp).toBeLessThan(360000000)
    const p = await state(page)
    expect([p.fist, p.weight]).toEqual([13, 13])
  })
})
