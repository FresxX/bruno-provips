import { Group, Object3D, Quaternion, Vector3 } from 'three'
import { buildWeight } from './equipment'

export class Dumbbells {
  private level = -1
  private grips: Object3D[]
  private rotation = new Quaternion()
  private axis = new Vector3(0, 1, 0)
  private local = new Quaternion()
  private active: Group[] = []

  constructor(
    readonly source: Group,
    node: (s: string) => Object3D,
  ) {
    this.grips = [node('Grip_R'), node('Grip_L')]
    this.palms = this.grips.map((grip, i) =>
      grip.worldToLocal(node('Mitten_fist_' + (i ? 'L' : 'R')).getWorldPosition(new Vector3())),
    )
  }
  private palms: Vector3[]

  update(level: number | undefined, yaw: number) {
    if (level !== undefined && this.level !== level) {
      this.active.forEach((w) => w.removeFromParent())
      const right = buildWeight(this.source, level)
      this.active = [right, right.clone()]
      this.level = level
      this.active.forEach((weight, i) => {
        this.grips[i].add(weight)
        weight.position.copy(this.palms[i])
      })
    }
    this.active.forEach((weight, i) => {
      if (level === undefined) {
        weight.visible = false
        return
      }
      weight.visible = true
      // Compensar la supinación para mantener el eje del mango horizontal.
      this.rotation.setFromAxisAngle(
        this.axis,
        yaw + (i ? -1 : 1) * (level >= 11 ? 1.48 : level >= 4 ? 1.24 : level >= 2 ? 0.69 : 0.39),
      )
      this.grips[i].getWorldQuaternion(this.local)
      weight.quaternion.copy(this.local.invert().multiply(this.rotation))
    })
  }
}
