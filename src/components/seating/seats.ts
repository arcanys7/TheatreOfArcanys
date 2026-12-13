import * as THREE from 'three';
import type { SeatInfo } from '../../types';
import { seatColor } from './design';
export const SECTIONS = ['Left Orchestra', 'Centre Orchestra', 'Right Orchestra', 'Left Terrace', 'Centre Terrace', 'Right Terrace']
  .map((name, i) => ({ id: (i < 3 ? 101 : 198) + i, name }));
export type Seat = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> & { userData: SeatInfo & { c: THREE.Vector3; base: THREE.Color } };

/** Splits one merged mesh into its connected pieces (one per chair). */
export function split(geo: THREE.BufferGeometry) {
  const p = geo.attributes.position, I = geo.index!.array, ids = new Map<string, number>(), par: number[] = [], w: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 1000)).join();
    if (!ids.has(k)) { ids.set(k, par.length); par.push(par.length); }
    w[i] = ids.get(k)!;
  }
  const f = (x: number) => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
  for (let i = 0; i < I.length; i += 3) { par[f(w[I[i]])] = f(w[I[i + 1]]); par[f(w[I[i + 1]])] = f(w[I[i + 2]]); }
  const parts = new Map<number, number[]>();
  for (let i = 0; i < I.length; i += 3) { const r = f(w[I[i]]); if (!parts.has(r)) parts.set(r, []); parts.get(r)!.push(I[i], I[i + 1], I[i + 2]); }
  return [...parts.values()].map(ix => {
    const g = new THREE.BufferGeometry();
    for (const n of ['position', 'normal']) { const a = geo.attributes[n]; g.setAttribute(n, new THREE.Float32BufferAttribute(ix.flatMap(i => [a.getX(i), a.getY(i), a.getZ(i)]), 3)); }
    g.computeBoundingBox();
    return g;
  });
}
export function makeSeats(shell: THREE.Mesh): Seat[] {
  const parts = split(shell.geometry).map(g => ({ g, c: g.boundingBox!.getCenter(new THREE.Vector3()) }));
  shell.visible = false;
  const rows = [...new Set(parts.map(a => Math.round(a.c.z * 10)))].sort((a, b) => a - b), seats: Seat[] = [];
  rows.forEach((z, row) => parts.filter(a => Math.round(a.c.z * 10) === z).sort((a, b) => a.c.x - b.c.x).forEach((a, i) => {
    const mat = (shell.material as THREE.MeshStandardMaterial).clone();
    const tint = seatColor(row, i); if (tint !== null) mat.color.set(tint);
    const m = new THREE.Mesh(a.g, mat) as unknown as Seat;
    m.userData = { index: seats.length, row: 'ABCDEFGHIJKL'[row], n: i + 1, section: (row > 5 ? 3 : 0) + (a.c.x < -5.2 ? 0 : a.c.x > 5.2 ? 2 : 1), c: a.c, base: mat.color.clone() };
    seats.push(m);
  }));
  return seats;
}
