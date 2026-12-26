import { FISTS, POTIONS, RULES, WALLS, WEIGHTS, type PotionId } from '../game/balance'
import type { GameModel } from '../game/progress'
import type { GearKind } from './equipment'
import type { Layout } from './layout'
import { COSMETICS, type Cosmetic, type CosmeticId } from '../game/wardrobe'
import { asset } from './assets'

export const el = (id: string) => document.getElementById(id)!
const numberFormat = new Intl.NumberFormat('es-ES')
const number = (n: number) => numberFormat.format(n)
const shortNumber = (n: number) =>
  n < 10000 ? number(n) : n < 1e6 ? Math.floor(n / 1000) + 'k' : Math.floor(n / 1e6) + 'M'
const coin = `<img src="${asset('ui/coin.png')}" alt="monedas">`
type Panel = 'shop' | 'settings' | 'victory' | 'reset' | 'wardrobe' | 'records'
const WELCOME_KEY = 'bruno-provips.welcome'

export class Hud {
  readonly modal = el('modal') as HTMLDialogElement
  private cursor = el('cursor')
  private noticeTimeout = 0
  private recordTime = -Infinity
  private recordTimeout = 0
  private saved = true
  private timers = [-1, -1, -1]
  private panel?: Panel
  private revealed?: Cosmetic
  private browse = { fist: 0, weight: 0 }

  constructor(
    private model: GameModel,
    private onPause: (pause: boolean) => void,
    private onChange: (feedback: 'buy' | 'drink' | 'click' | 'chest') => void,
    private onRestart: () => void,
    private onCharacter: () => void,
    private preview: (kind: GearKind | 'cosmetic' | 'trophy', level: number) => string,
  ) {
    el('inventory').innerHTML = POTIONS.map(
      (p, i) => `
      <button class="tile potion" id="pot${i}" aria-keyshortcuts="${i + 1}">
        <img src="${asset('ui/' + p.key + '.png')}" alt="">
        <span class="count outlined"></span><span class="timer outlined"></span>
        <span class="tip"><em>${i + 1} · ${p.name}</em>${p.effect} · ${p.duration / 1000} s</span>
      </button>`,
    ).join('')
    POTIONS.forEach((_, i) => (el('pot' + i).onclick = () => this.drink(i as PotionId)))
    el('sweet').style.width = RULES.targetWidth * 100 + '%'
    el('weight').onclick = el('shop').onclick = () => this.open('shop')
    el('settings').onclick = () => this.open('settings')
    el('audio').onclick = () => this.toggle('sound')
    el('welcome-ok').onclick = () => this.dismissWelcome()
    el('wardrobe').onclick = () => this.open('wardrobe')
    el('open-earned-chest').onclick = () => {
      this.open('wardrobe', true)
    }
    el('chest-later').onclick = () => {
      el('chest-offer').hidden = true
      el('wardrobe').focus()
    }
    this.modal.onclose = () => {
      this.panel = undefined
      this.onPause(false)
    }
    this.modal.onclick = (e) => {
      const button = (e.target as HTMLElement).closest('button')
      if (!button) return
      const cmd = button.value
      if (this.panel === 'wardrobe' && (cmd === 'chest' || button.dataset.cosmetic)) {
        const scroll = this.modal.scrollTop
        if (cmd === 'chest') {
          const item = this.model.openChest()
          if (!item) return
          this.revealed = item
          this.onChange('chest')
        } else {
          if (!this.model.toggleCosmetic(button.dataset.cosmetic as CosmeticId)) return
          this.onChange('click')
        }
        this.refreshChests()
        this.drawPanel(undefined, cmd === 'chest')
        this.modal.scrollTop = scroll
        const next = cmd === 'chest' ? '[value="chest"]:enabled' : '[data-cosmetic="' + button.dataset.cosmetic + '"]'
        const focus = this.modal.querySelector<HTMLButtonElement>(next)
          ?? this.modal.querySelector<HTMLButtonElement>('[autofocus]')
        focus?.focus({ preventScroll: true })
        return
      }
      if (button.dataset.gear) {
        const kind = button.dataset.gear as GearKind
        this.browse[kind] += Number(button.dataset.step)
        this.drawPanel()
        this.modal
          .querySelector<HTMLButtonElement>(
            '[data-gear="' + kind + '"][data-step="' + button.dataset.step + '"]:enabled',
          )
          ?.focus()
        return
      }
      if (cmd === 'close') this.modal.close()
      else if (cmd === 'character') this.onCharacter()
      else if (cmd === 'reset' || cmd === 'settings' || cmd === 'wardrobe' || cmd === 'records') {
        this.open(cmd)
        this.modal.querySelector<HTMLButtonElement>('[autofocus]')?.focus()
      } else if (cmd === 'confirm-reset' && this.panel === 'reset') {
        this.onRestart()
        this.refresh()
        this.modal.close()
        this.notify('Nueva partida')
      } else if (cmd === 'fullscreen') void this.fullscreen()
      else if (cmd === 'sound' || cmd === 'motion' || cmd === 'vibration') this.toggle(cmd)
      else if (cmd === 'shop') this.open('shop')
      else {
        const ok =
          cmd === 'fist'
            ? this.model.upgradeFist()
            : cmd === 'upgrade'
              ? this.model.upgrade()
              : this.model.buy(Number(cmd) as PotionId)
        if (ok) {
          this.onChange('buy')
          this.refresh()
          this.drawPanel(cmd === 'upgrade' ? 'weight' : cmd === 'fist' ? 'fist' : undefined)
          this.modal.querySelector<HTMLButtonElement>('button[value="' + cmd + '"]:enabled')?.focus()
        }
      }
    }
    this.refresh()
    this.offerChest()
    if (!this.model.data.xp && !this.model.data.broken) {
      try { el('welcome').hidden = !!localStorage.getItem(WELCOME_KEY) }
      catch { el('welcome').hidden = false }
    }
    el('hud').hidden = false
    el('loading').hidden = true
  }

  resize(l: Layout) {
    document.documentElement.style.fontSize = l.unit * 10 + 'px'
    const g = el('game')
    g.classList.toggle('portrait', l.portrait)
    const variables = {
      'wall-x': l.wallX,
      'wall-y': l.base - l.wallHeight,
      floor: l.base,
      'rack-x': l.rackX,
      'rack-y': l.base - l.rackWidth * 0.55,
      'hero-y': l.base - l.heroHeight,
      home: l.home,
    }
    for (const [k, v] of Object.entries(variables)) g.style.setProperty('--' + k, v + 'px')
  }

  refresh() {
    this.refreshChests()
    const { data: p, wall, level, weight, nextWeight, nextFist, requirements } = this.model
    const force = p.force
    el('hud').classList.toggle('compact', force >= 1000 || p.coins >= 1000)
    el('force').textContent = shortNumber(force)
    el('force').title = number(force) + ' de fuerza'
    el('force').classList.toggle('boost', this.model.active(0))
    el('level').textContent = 'NV. ' + level
    el('xp').style.setProperty('--xp', ((p.xp % RULES.xpPerLevel) / RULES.xpPerLevel) * 100 + '%')
    el('coins').textContent = shortNumber(p.coins)
    el('coins').title = number(p.coins) + ' monedas'
    el('kg').textContent = weight.kg + ' kg'
    el('weight').classList.toggle('max', !nextWeight)
    el('shop').classList.toggle(
      'ready',
      [nextWeight, nextFist].some((item) => item && this.model.unlocked(item) && p.coins >= item.price),
    )
    const requirement = (id: string, label: string, desc: string, ready: boolean) => {
      const box = el(id)
      box.classList.toggle('met', ready)
      box.querySelector('b')!.textContent = label
      box.setAttribute('aria-label', (ready ? 'Cumples el requisito de ' : 'Necesitas ') + desc)
    }
    requirement('need-force', number(wall.minForce), wall.minForce + ' de fuerza base', requirements.force)
    requirement('need-fist', FISTS[wall.minFist].label, FISTS[wall.minFist].name, requirements.fist)
    el('region').innerHTML = '<b>' + (wall.world + 1) + '</b> · ' + this.model.world.name
    el('target').classList.toggle('boss', wall.boss)
    el('target').classList.toggle('late', wall.index >= 8)
    el('material').innerHTML = wall.encounter
      ? `<span>JEFE</span> ${wall.encounter.name}`
      : `<span>${wall.index + 1}/${WALLS.length}</span> · ${wall.name}`
    el('material').title = wall.encounter?.tip ?? wall.name
    el('life').style.transform = 'scaleX(' + p.hp / wall.hp + ')'
    el('life').classList.toggle('low', p.hp / wall.hp < 0.25)
    el('health').setAttribute('aria-valuenow', String(p.hp))
    el('health').setAttribute('aria-valuemax', String(wall.hp))
    const hpFormat =
      wall.hp < 1e6
        ? number
        : (n: number) => (n < 1e6 ? shortNumber(n) : number(Math.floor(n / 100000) / 10) + 'M')
    el('hp').textContent = hpFormat(p.hp) + ' / ' + hpFormat(wall.hp)
    el('audio').setAttribute('aria-pressed', String(p.sound))
    el('audio').title = p.sound ? 'Silenciar (M)' : 'Activar sonido (M)'
    el('hud').classList.toggle('still', !p.motion)
    POTIONS.forEach((pot, i) => {
      const btn = el('pot' + i)
      btn.classList.toggle('empty', !p.stock[i] && !p.remaining[i])
      btn.setAttribute('aria-label', `Poción ${pot.name}, ${pot.effect}, ${p.stock[i]} disponibles`)
      btn.querySelector('.count')!.textContent = String(p.stock[i])
    })
    this.update()
  }

  update() {
    const cue = el('boss-cue')
    const boss = this.model.boss
    cue.hidden = !boss
    if (boss) {
      const text = boss.hint
      if (cue.textContent !== text) cue.textContent = text
      cue.classList.toggle('open', boss.open)
    }
    this.cursor.style.left = this.model.cursor * 100 + '%'
    el('recovery').style.transform = 'scaleX(' + this.model.attackRemaining + ')'
    for (let i = 0; i < POTIONS.length; i++) {
      const seconds = Math.ceil(this.model.data.remaining[i] / 1000)
      if (seconds === this.timers[i]) continue
      this.timers[i] = seconds
      const btn = el('pot' + i)
      btn.classList.toggle('active', !!seconds)
      btn.querySelector('.timer')!.textContent = seconds ? seconds + 's' : ''
    }
  }

  drink(id: PotionId) {
    if (this.modal.open) return
    const pot = POTIONS[id]
    if (this.model.active(id)) {
      this.notify(pot.name + ' · ' + pot.effect)
    } else if (this.model.drink(id)) {
      this.onChange('drink')
      this.notify(pot.name + ' · ' + pot.effect + ' · ' + pot.duration / 1000 + ' s')
      this.refresh()
    } else this.open('shop')
  }

  notify(text: string) {
    const box = el('notice')
    box.textContent = text
    box.hidden = false
    clearTimeout(this.noticeTimeout)
    this.noticeTimeout = window.setTimeout(() => (box.hidden = true), 1650)
  }

  dismissWelcome() {
    const welcome = el('welcome')
    if (welcome.hidden) return
    welcome.hidden = true
    try { localStorage.setItem(WELCOME_KEY, '1') } catch { /* Puede jugar sin almacenamiento. */ }
  }

  record(text: string) {
    const now = performance.now()
    if (now - this.recordTime < 6500) return
    this.recordTime = now
    const box = el('record-toast')
    box.textContent = text
    box.hidden = false
    clearTimeout(this.recordTimeout)
    this.recordTimeout = window.setTimeout(() => { box.hidden = true }, 1700)
  }

  private refreshChests() {
    const count = this.model.chests
    const badge = el('wardrobe').querySelector('b')!
    badge.textContent = String(count)
    badge.hidden = !count
    el('wardrobe').setAttribute('aria-label', count ? 'Vestuario, ' + count + (count === 1 ? ' cofre' : ' cofres') : 'Vestuario')
    if (!count) el('chest-offer').hidden = true
  }

  offerChest() {
    if (this.model.chests) el('chest-offer').hidden = false
  }

  saveStatus(ok: boolean) {
    if (this.saved && !ok) this.notify('Guardado local no disponible')
    this.saved = ok
  }

  toggle(setting: 'sound' | 'motion' | 'vibration') {
    this.model.data[setting] = !this.model.data[setting]
    if (setting === 'vibration' && !this.model.data.vibration) navigator.vibrate?.(0)
    this.onChange('click')
    this.refresh()
    if (this.modal.open) {
      this.drawPanel()
      this.modal.querySelector<HTMLButtonElement>('button[value="' + setting + '"]')?.focus()
    }
  }

  private async fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      const status = this.modal.querySelector('[data-screen-status]')
      if (status) status.textContent = 'Este navegador no permite la pantalla completa aquí.'
      return
    }
    if (this.panel === 'settings') {
      this.drawPanel()
      this.modal.querySelector<HTMLButtonElement>('[value="fullscreen"]')?.focus()
    }
  }

  open(panel: Panel, openChest = false) {
    this.revealed = undefined
    this.browse = { fist: 0, weight: 0 }
    this.panel = panel
    this.onPause(true)
    if (panel === 'wardrobe') {
      el('chest-offer').hidden = true
      if (openChest) {
        this.revealed = this.model.openChest()
        if (this.revealed) this.onChange('chest')
      }
      this.refreshChests()
    }
    this.drawPanel(undefined, !!this.revealed)
    if (!this.modal.open) this.modal.showModal()
  }

  private trophy() {
    return `<div class="trophy">
      <img src="${this.preview('trophy', 0)}" alt="">
      <strong>Trofeo del Infinito</strong>
    </div>`
  }

  private equipment(kind: GearKind, won?: GearKind) {
    const isFist = kind === 'fist'
    const list = isFist ? FISTS : WEIGHTS
    const owned = this.model.data[kind]
    const full = owned === list.length - 1
    const step = this.browse[kind]
    const index = Math.min(owned + 1 + step, list.length - 1)
    const gear = list[index]
    const available = this.model.unlocked(gear)
    const ready = !full && !step && available && this.model.data.coins >= gear.price
    const requirement = [
      step ? 'Antes, ' + list[index - 1].name : '',
      !available ? 'Rompe ' + gear.unlock + ' muros' : '',
    ]
      .filter(Boolean)
      .join(' · ')
    const details =
      'gain' in gear
        ? gear.kg + ' kg · +' + gear.gain + ' de fuerza'
        : '+' + gear.bonus + ' % daño · ' + gear.recoveryMs + ' ms'
    const bought = won === kind
    const label = isFist ? 'Combate' : 'Pesas'
    return `
      <h3 class="gear-nav ${bought ? 'won' : ''}"><span>${bought ? '★ ' : label + ' · '}${list[owned].name}</span>
        <button data-gear="${kind}" data-step="-1" aria-label="${label} anterior" ${step === 0 ? 'disabled' : ''}>‹</button>
        <i>${index + 1}/${list.length}</i>
        <button data-gear="${kind}" data-step="1" aria-label="${label} siguiente" ${index === list.length - 1 ? 'disabled' : ''}>›</button>
      </h3>
      <div class="item gear"><img src="${this.preview(kind, index)}" alt=""><div>
        <strong>${gear.name}</strong><small>${details}</small>
        ${requirement ? '<em>' + requirement + '</em>' : ''}</div>
        <button class="purchase ${ready ? 'orange' : ''}" value="${isFist ? 'fist' : 'upgrade'}" ${ready ? '' : 'disabled'}>${full ? 'Máx.' : coin + gear.price}</button>
      </div>`
  }

  private drawPanel(won?: GearKind, opening = false) {
    const { data: p, level } = this.model
    let title: string
    let contents: string
    if (this.panel === 'shop') {
      title = 'Tienda'
      const purchase = (id: string | number, cost: number, full = false) => `
        <button class="purchase ${full || p.coins < cost ? '' : 'orange'}" value="${id}"
          ${full || p.coins < cost ? 'disabled' : ''}>${full ? 'Máx.' : coin + cost}</button>`
      contents = `
        <div class="purse">${coin} ${shortNumber(p.coins)}</div>
        ${this.equipment('fist', won)}
        ${this.equipment('weight', won)}
        <h3>Pociones</h3>
        ${POTIONS.map(
          (v, i) => `
          <div class="item"><img src="${asset('ui/' + v.key + '.png')}" alt=""><div>
            <strong>${v.name} <i>×${p.stock[i]}</i></strong>
            <small>${v.effect} · ${v.duration / 1000} s</small></div>
            ${purchase(i, this.model.potionPrice(i as PotionId), p.stock[i] >= RULES.maxStock)}</div>`,
        ).join('')}`
    } else if (this.panel === 'wardrobe') {
      title = 'Vestuario'
      const { owned, equipped } = p.wardrobe
      const reward = this.revealed
      const wearingReward = reward && equipped[reward.slot] === reward.id
      contents = `
        <div class="chest-row ${opening && p.motion ? 'chest-opening' : ''}">
          <div class="treasure" aria-hidden="true"><i></i><b></b></div>
          <div class="chest-action">
            <button class="purchase orange" value="chest" ${this.model.chests ? '' : 'disabled'}>
              ${this.model.chests ? 'Abrir cofre · ' + this.model.chests : 'Sin cofres'}
            </button>
            <small>Rompe muros y sube de nivel para ganar cofres.</small>
          </div>
        </div>
        <div class="chest-reward">${reward ? `<img alt="" src="${this.preview('cosmetic', COSMETICS.indexOf(reward))}">
          <div><p role="status">${wearingReward ? '¡Ya lo llevas!' : '¡Has ganado ' + reward.name + '!'}</p>
          <button type="button" autofocus class="purchase ${wearingReward ? 'blue' : 'orange'}" data-cosmetic="${reward.id}"
            aria-label="${(wearingReward ? 'Quitar ' : 'Poner ') + reward.name}">${wearingReward ? 'Quitar' : 'Poner ahora'}</button></div>` : ''}</div>
        <h3>Mi ropa · ${owned.length}/${COSMETICS.length}</h3>
        ${owned.length ? '<p class="wardrobe-help">Toca «Poner» para vestir a tu personaje. Toca «Quitar» para cambiar.</p>' : ''}
        ${owned.length ? `<div class="wardrobe-grid">${COSMETICS.map((item, index) => {
          if (!owned.includes(item.id)) return ''
          const active = equipped[item.slot] === item.id
          return `<button class="tile outfit-card" data-cosmetic="${item.id}" aria-pressed="${active}"
            aria-label="${active ? 'Quitar' : 'Poner'} ${item.name}">
            <img src="${this.preview('cosmetic', index)}" alt="">
            <span>${item.name}</span><small>${active ? '✓ Puesto · Quitar' : 'Poner'}</small>
          </button>`
        }).join('')}</div>` : '<p>Abre tu primer cofre para desbloquear un accesorio.</p>'}`
    } else if (this.panel === 'records') {
      title = 'Mis récords'
      const { hit, force, walls, bosses, accessories } = this.model.records
      contents = `
        ${this.model.champion ? this.trophy() : ''}
        <dl class="records">
          <div><dt>Mayor daño de un puñetazo</dt><dd>${number(hit)}</dd></div>
          <div><dt>Fuerza máxima</dt><dd>${number(force)}</dd></div>
          <div><dt>Muros destruidos</dt><dd>${number(walls)}</dd></div>
          <div><dt>Jefes derrotados</dt><dd>${number(bosses)}</dd></div>
          <div><dt>Accesorios coleccionados</dt><dd>${accessories}/${COSMETICS.length}</dd></div>
        </dl>`
    } else if (this.panel === 'settings') {
      title = 'Pausa'
      contents = `
        <div class="tally">Nivel ${level} · ${this.model.totalBroken} muros destruidos</div>
        <div class="options">
          <button class="purchase" value="sound" aria-pressed="${p.sound}">Sonido ${p.sound ? 'sí' : 'no'}</button>
          <button class="purchase" value="motion" aria-pressed="${p.motion}">Sacudida ${p.motion ? 'sí' : 'no'}</button>
        </div>
        <div class="options">
          <button class="purchase" value="vibration" aria-pressed="${p.vibration}" ${typeof navigator.vibrate === 'function' ? '' : 'disabled'}>
            Vibración ${typeof navigator.vibrate === 'function' ? (p.vibration ? 'sí' : 'no') : 'no disponible'}
          </button>
          ${document.fullscreenEnabled ? `<button class="purchase" value="fullscreen">${document.fullscreenElement ? 'Salir de pantalla completa' : 'Pantalla completa'}</button>` : ''}
        </div>
        <small data-screen-status role="status"></small>
        <button class="purchase blue settings-link" value="records">Mis récords</button>
        <h3>Cómo jugar</h3>
        <p>Entrena con <kbd>A</kbd> y encadena puñetazos con <kbd>D</kbd>. Mantén pulsado para repetir.</p>
        <p>Pulsa en la zona verde para lograr un perfecto y ganar el doble de fuerza o hacer un 50 % más de daño.</p>
        <p>Necesitas fuerza base y puños adecuados. Ahora ganas ${this.model.repCoins} moneda${this.model.repCoins === 1 ? '' : 's'} por repetición. Entrenar da más monedas si te faltan para los puños requeridos.</p>
        <p>Tienda <kbd>T</kbd> · Pociones <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd></p>
        <small>${this.saved ? 'Progreso guardado en este navegador' : 'Guardado local no disponible'}</small>
        <div class="options">
          <button class="purchase blue" value="character">Cambiar personaje</button>
          <button class="purchase blue" value="wardrobe">Vestuario${this.model.chests ? ' · ' + this.model.chests : ''}</button>
        </div>
        <button class="restart" value="reset">Reiniciar partida</button>`
    } else if (this.panel === 'reset') {
      title = '¿Reiniciar?'
      contents = `<p>Volverás al primer muro con 5 de fuerza. Se reiniciarán las monedas, los objetos y los récords de esta partida. Conservarás tus ajustes.</p>
      <button class="purchase danger resume" value="confirm-reset">Sí, reiniciar partida</button>`
    } else {
      title = '¡Victoria!'
      const first = p.broken === WALLS.length
      const confetti = first && p.motion ? `<div class="confetti" aria-hidden="true">${Array.from({ length: 24 }, (_, i) =>
        `<i style="--x:${(i * 43) % 100}%;--delay:${(i % 7) * .068}s;--tone:${[43, 171, 312, 211][i % 4]};--spin:${i % 2 ? 340 : -290}deg"></i>`).join('')}</div>` : ''
      contents = `
        ${confetti}
        <div class="win">${first ? this.trophy() + '<p>¡Felicidades! Has vencido al Corazón del Infinito y conquistado los ocho mundos.</p>'
          : `<p>Has superado los ${WALLS.length} muros de la vuelta ${this.model.wall.round}.</p>`}
        <div class="tally">${this.model.totalBroken} muros · ${number(p.force)} de fuerza</div>
        <p>La siguiente vuelta conserva tus mejoras y trae muros más resistentes.</p></div>
        ${this.model.chests ? '<button class="purchase orange settings-link" value="wardrobe">Abrir cofres</button>' : ''}`
    }
    this.modal.innerHTML = `
      <section class="panel">
        <h2 id="modal-heading" class="outlined">${title}</h2>
        <button class="tile close" value="close" aria-label="Cerrar">×</button>
        ${contents}
        <button class="purchase blue resume" value="${this.panel === 'reset' || this.panel === 'records' ? 'settings' : 'close'}" ${this.revealed ? '' : 'autofocus'}>${this.panel === 'victory' ? 'Seguir jugando' : this.panel === 'reset' ? 'Cancelar' : this.panel === 'records' ? 'Volver' : 'Volver al juego'}</button>
      </section>`
  }
}
