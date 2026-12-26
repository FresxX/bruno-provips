export const CHARACTERS = {
  bruno: { name: 'Bruno', asset: 'heroe', preview: 'vista-personaje', scale: 1, attacks: {} },
  monstruo: {
    name: 'Elias', asset: 'heroe-monstruo', preview: 'vista-heroe-monstruo', scale: .92,
    attacks: {
      LeftStraight: { clip: 'PunchLeft', marker: .30 },
      PowerPunch: { clip: 'PowerPunch', marker: .45 },
    },
  },
} as const

export type CharacterId = keyof typeof CHARACTERS
const key = 'bruno-provips.character'
let selected: CharacterId | undefined
export function selectedCharacter() {
  if (selected) return selected
  try {
    const saved = localStorage.getItem(key)
    if (saved && Object.hasOwn(CHARACTERS, saved)) return saved as CharacterId
  } catch { /* El juego admite almacenamiento bloqueado. */ }
}

export function saveCharacter(id: CharacterId) {
  selected = id
  try { localStorage.setItem(key, id) } catch { /* Selección para esta sesión. */ }
}

export function pickCharacter(active?: CharacterId, apply?: (id: CharacterId) => Promise<void>) {
  const dialog = document.createElement('dialog')
  dialog.className = 'character-picker'
  dialog.setAttribute('aria-label', 'Seleccionar personaje')
  dialog.innerHTML = `<section class="panel">
    <h2 class="outlined">Elige personaje</h2>
    <div class="character-grid">${Object.entries(CHARACTERS).map(([id, hero]) =>
      `<button class="tile character-card" value="${id}" aria-pressed="${id === active}">
        <img src="${asset('assets/' + hero.preview + '.png')}" alt="">
        <span>${hero.name}</span>
      </button>`).join('')}</div>
    <p role="status"></p>
    ${active ? '<button class="purchase blue resume" value="cancel">Volver</button>' : ''}
  </section>`
  document.body.append(dialog)
  return new Promise<CharacterId | undefined>(resolve => {
    let choice: CharacterId | undefined
    let busy = false
    dialog.oncancel = (event) => {
      if (!active || busy) event.preventDefault()
    }
    dialog.onclose = () => { dialog.remove(); resolve(choice) }
    dialog.onclick = async (event) => {
      const button = (event.target as HTMLElement).closest('button')
      if (!button || busy) return
      if (button.value === 'cancel') { dialog.close(); return }
      const id = button.value as CharacterId
      const status = dialog.querySelector('p')!
      busy = true
      status.textContent = 'Cargando…'
      for (const control of dialog.querySelectorAll('button')) control.disabled = true
      try {
        await apply?.(id)
        choice = id
        saveCharacter(id)
        dialog.close()
      } catch {
        busy = false
        status.textContent = 'No se pudo cargar el personaje. Inténtalo otra vez.'
        for (const control of dialog.querySelectorAll('button')) control.disabled = false
      }
    }
    dialog.showModal()
  })
}
import { asset } from './assets'

