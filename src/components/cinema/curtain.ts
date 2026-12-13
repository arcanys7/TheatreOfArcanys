import * as THREE from 'three';
import { split } from '../seating/seats';

/** Cuts the curtain into its panels and returns a function that opens (1) or closes (0) them. */
export function makeCurtain(mesh: THREE.Mesh, scene: THREE.Scene) {
  mesh.visible = false;
  const mat = mesh.material as THREE.MeshStandardMaterial; mat.side = THREE.DoubleSide; mat.emissive.copy(mat.color).multiplyScalar(.08);
  const moves = split(mesh.geometry).map(g => {
    const c = g.boundingBox!.getCenter(new THREE.Vector3()), box = g.boundingBox!, m = new THREE.Mesh(g, mat); scene.add(m);
    if (Math.abs(c.x) > 3) { // side drape: stretches from its outer edge
      const edge = c.x > 0 ? box.max.x : box.min.x, width = box.max.x - box.min.x;
      g.translate(-edge, 0, 0); m.position.x = edge;
      const closed = Math.abs(edge) / width;
      return (t: number) => { m.scale.x = closed + (.6 - closed) * t; };
    }
    // top valance rises, but a narrow band stays under the arch, above every seat's view of the screen
    if (c.y > 6) { const rise = Math.max(0, 7.95 - box.min.y); return (t: number) => { m.position.y = t * rise; }; }
    return () => {};
  });
  return (t: number) => moves.forEach(f => f(t));
}
