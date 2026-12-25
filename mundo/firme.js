// A group that never moves once it is placed: land, plants, buildings. Three.js works out where every object is on every frame, seen or
// not, and there are hundreds of these. Its place and that of all in it are worked out once; only what turns (`moveis`) is asked again.
import * as THREE from 'three'

export class Firme extends THREE.Group {
  assentado = false
  moveis = []
  updateMatrixWorld(force) {
    if (!this.assentado) { this.assentado = true; super.updateMatrixWorld(true) } else for (const m of this.moveis) m.updateMatrixWorld(force)
  }
}
