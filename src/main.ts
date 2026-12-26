import Phaser from 'phaser'
import '@fontsource/jersey-10/latin-400.css'
import './view/style.css'
import './view/modal.css'
import { Arena } from './view/arena'

import { HeroRig } from './view/heroRig'
import { pickCharacter, selectedCharacter } from './view/characters'

async function loadHero() {
  const saved = selectedCharacter()
  if (saved) return HeroRig.load(saved)
  let rig: HeroRig | undefined
  await pickCharacter(undefined, async (id) => { rig = await HeroRig.load(id) })
  return rig!
}

loadHero()
  .then(
    (rig) =>
      new Phaser.Game({
        type: Phaser.CANVAS,
        parent: 'world',
        backgroundColor: '#19122b',
        scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
        render: { pixelArt: true, roundPixels: true },
        scene: new Arena(rig),
        audio: { noAudio: true },
        fps: { smoothStep: false },
        input: { keyboard: false, mouse: false, touch: false },
        banner: false,
      }),
  )
  .catch((error) => {
    document.getElementById('loading')!.textContent = 'No se pudo cargar el personaje. Recarga la página.'
    console.error(error)
  })
