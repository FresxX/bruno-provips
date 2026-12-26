import {
  Box3,
  DirectionalLight,
  HemisphereLight,
  OrthographicCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three'
import { buildCosmetic, buildGlove, buildTrophy, buildWeight, type GearKind } from './equipment'
import { COSMETICS } from '../game/wardrobe'
import { WORLDS } from '../game/balance'
import { HeroRig } from './heroRig'
import type { BossRig } from './bossRig'

// Un único plano ortográfico transparente. Phaser lo compone dentro del mundo,
// entre el muro y las partículas, con la misma cámara y el mismo temblor.
const SIDE = 208
const FIELD = 2.65
const TOP = 2.36

export class HeroRenderer {
  readonly image: Phaser.GameObjects.Image
  readonly canvas: HTMLCanvasElement
  private scene = new Scene()
  private camera = new OrthographicCamera(-FIELD / 2, FIELD / 2, TOP, TOP - FIELD, 0.1, 10)
  private renderer: WebGLRenderer
  private ctx: CanvasRenderingContext2D
  private surface: OffscreenCanvas | HTMLCanvasElement
  private renderedVersion = -1
  private lastFrame = -Infinity
  private rim = new DirectionalLight(0xd0eeff, 2.4)
  private thumbnails = new Map<string, string>()
  private bossScene = new Scene()
  private bossCamera = new OrthographicCamera(-1, 1, 3.13, -.05, .1, 10)

  constructor(
    arena: Phaser.Scene,
    public rig: HeroRig,
  ) {
    const texture = arena.textures.createCanvas('hero-model', SIDE, SIDE)!
    this.canvas = texture.canvas
    this.ctx = texture.context
    this.image = arena.add
      .image(0, 0, texture)
      .setOrigin(0.5, TOP / FIELD)
      .setDepth(6)
    this.surface =
      typeof OffscreenCanvas === 'function'
        ? new OffscreenCanvas(SIDE, SIDE)
        : document.createElement('canvas')
    this.renderer = new WebGLRenderer({
      canvas: this.surface,
      alpha: true,
      antialias: false,
      powerPreference: 'low-power',
    })
    this.renderer.setSize(SIDE, SIDE, false)
    this.camera.position.z = 5
    this.scene.add(rig.root, new HemisphereLight(0xf4fcff, 0xc0cef3, 1.94))
    const sunlight = new DirectionalLight(0xfff2da, 2.42)
    sunlight.position.set(-3, 6, 5)
    const rim = this.rim
    rim.position.set(3, 4, -3)
    const fill = new DirectionalLight(0xffffff, 1.05)
    fill.position.set(4, 1, 3)
    this.scene.add(sunlight, rim, fill)
    this.bossCamera.position.z = 5
    this.bossScene.add(new HemisphereLight(0xfff8ea, 0xa2adda, 2.0), sunlight.clone(), fill.clone())
    arena.events.once('shutdown', () => {
      this.renderer.dispose()
      this.rig.dispose()
    })
  }

  drawBoss(rig: BossRig, texture: Phaser.Textures.CanvasTexture) {
    this.bossScene.add(rig.root)
    this.renderer.render(this.bossScene, this.bossCamera)
    texture.context.clearRect(0, 0, texture.width, texture.height)
    texture.context.drawImage(this.surface, 0, 0, texture.width, texture.height)
    rig.root.removeFromParent()
  }

  replaceRig(rig: HeroRig) {
    this.rig.root.removeFromParent()
    this.rig.dispose()
    this.rig = rig
    this.scene.add(rig.root)
    this.renderedVersion = -1
  }

  lighting(world: number) {
    this.rim.color.setHex(world === 0 ? 0xd0eeff : WORLDS[world].palette[2])
    this.renderedVersion = -1
  }

  // El mismo contexto de WebGL sirve la tienda mientras el juego está pausado.
  preview(kind: GearKind | 'cosmetic' | 'trophy', level: number) {
    const key = kind + level
    const cached = this.thumbnails.get(key)
    if (cached) return cached
    const item = kind === 'trophy' ? buildTrophy()
      : kind === 'cosmetic' ? buildCosmetic(COSMETICS[level].id)
      : kind === 'fist' ? buildGlove(level) : buildWeight(this.rig.dumbbells.source, level)
    if (kind === 'cosmetic' || kind === 'trophy') item.rotation.set(.16, .43, 0)
    else item.rotation.set(0.26, kind === 'fist' ? 0.56 : -0.49, kind === 'fist' ? 2.48 : 0.47)
    const scene = new Scene()
    const light = new DirectionalLight(0xfff2d5, 2.8)
    light.position.set(-2, 4, 5)
    scene.add(item, light, new HemisphereLight(0xffffff, 0xabbcfc, 2))
    const box = new Box3().setFromObject(item, true)
    item.position.sub(box.getCenter(new Vector3()))
    const size = box.getSize(new Vector3())
    const d = Math.max(size.x, size.y) * 0.55
    const camera = new OrthographicCamera(-d, d, d, -d, 0.01, 8)
    camera.position.z = 3
    this.renderer.render(scene, camera)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 132
    canvas.getContext('2d')!.drawImage(this.surface, 0, 0, 132, 132)
    const src = canvas.toDataURL()
    this.thumbnails.set(key, src)
    return src
  }

  draw(x: number, base: number, px: number, forceFrame = false) {
    this.image.setPosition(x, base).setDisplaySize(FIELD * px, FIELD * px)
    if (this.renderedVersion === this.rig.poseVersion || this.renderer.getContext().isContextLost()) return
    // Keep simulation and contact at full speed. Limit GPU readbacks, which
    // are expensive when the browser composites WebGL into a 2D canvas.
    const now = performance.now()
    if (!forceFrame && this.renderedVersion !== -1 && now - this.lastFrame < 30) return
    this.lastFrame = now
    this.renderedVersion = this.rig.poseVersion
    this.renderer.render(this.scene, this.camera)
    // Contorno exterior en el mismo tono que el resto del pixel art. No
    // cambia los materiales, ni dibuja bordes entre piezas de la misma malla.
    const { ctx, surface } = this
    const frame = 'transferToImageBitmap' in surface ? surface.transferToImageBitmap() : surface
    ctx.clearRect(0, 0, SIDE, SIDE)
    const width = 2
    ctx.drawImage(frame, -width, 0)
    ctx.drawImage(frame, width, 0)
    ctx.drawImage(frame, 0, -width)
    ctx.drawImage(frame, 0, width)
    ctx.globalCompositeOperation = 'source-in'
    ctx.fillStyle = '#1b1529'
    ctx.fillRect(0, 0, SIDE, SIDE)
    ctx.globalCompositeOperation = 'source-over'
    ctx.drawImage(frame, 0, 0)
    if ('close' in frame) frame.close()
  }
}
