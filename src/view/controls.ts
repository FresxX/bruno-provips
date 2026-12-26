import type { Action, PotionId } from '../game/balance'
import { el, type Hud } from './hud'
import type { Layout } from './layout'

const keys: Record<string, Action> = {
  KeyA: 'train',
  KeyD: 'hit',
  Space: 'hit',
  ArrowLeft: 'train',
  ArrowRight: 'hit',
}

export class Controls {
  private press?: { source: string | number; action: Action; heldMs: number }

  constructor(
    private hud: Hud,
    private layout: () => Layout,
    private act: (action: Action, manual: boolean) => void,
    unlock: () => void,
  ) {
    window.addEventListener('keydown', (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || hud.modal.open) return
      if (e.code === 'Space' && document.activeElement?.matches('button:focus-visible')) return
      if (keys[e.code]) e.preventDefault()
      if (e.repeat) return
      unlock()
      if (keys[e.code]) this.start(keys[e.code], e.code)
      if (e.code === 'KeyT') this.hud.open('shop')
      if (e.code === 'KeyM') this.hud.toggle('sound')
      if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault()
        this.hud.open('settings')
      }
      if (/^(Digit|Numpad)[1-3]$/.test(e.code)) this.hud.drink((Number(e.code.slice(-1)) - 1) as PotionId)
    })
    window.addEventListener('keyup', (e) => this.release(e.code))
    window.addEventListener('blur', () => this.release())
    window.addEventListener('pointerdown', unlock, { capture: true })
    for (const id of ['train', 'hit', 'world'] as const) {
      const area = el(id)
      area.onpointerdown = (e) => {
        if (e.button !== 0 || this.hud.modal.open) return
        const action = id === 'world' ? this.zone(e.clientX, e.clientY) : id
        if (!action) return
        e.preventDefault()
        area.setPointerCapture(e.pointerId)
        this.start(action, e.pointerId)
      }
      area.onlostpointercapture = (e) => this.release(e.pointerId)
      if (id !== 'world')
        area.onclick = (e) => {
          if (e.detail === 0 && !this.hud.modal.open) this.act(id, true)
        }
    }
    el('world').onpointermove = (e) => {
      el('world').style.cursor = this.zone(e.clientX, e.clientY) ? 'pointer' : 'default'
    }
    el('game').oncontextmenu = (e) => e.preventDefault()
    window.addEventListener('pointerup', (e) => this.release(e.pointerId))
    window.addEventListener('pointercancel', (e) => this.release(e.pointerId))
  }

  private zone(x: number, y: number): Action | undefined {
    const l = this.layout()
    if (y > l.base + 10) return
    if (Math.abs(l.rackX - x) < l.rackWidth * 0.58 && y > l.base - l.rackWidth * 0.62) return 'train'
    if (Math.abs(l.wallX - x) < l.wallWidth * 0.62 && y > l.base - l.wallHeight * 1.03) return 'hit'
  }

  private start(action: Action, source: string | number) {
    this.release()
    this.press = { source, action, heldMs: 0 }
    el(action).classList.add('held')
    this.act(action, true)
  }

  repeat(delta: number) {
    if (!this.press) return
    this.press.heldMs += delta
    if (this.press.heldMs >= 240) this.act(this.press.action, false)
  }

  release(source?: string | number) {
    if (!this.press || (source !== undefined && this.press.source !== source)) return
    el(this.press.action).classList.remove('held')
    this.press = undefined
  }
}
