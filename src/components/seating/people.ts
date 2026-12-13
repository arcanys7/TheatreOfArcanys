import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Seat } from './seats';
import type { Member } from '../../types';

export const CHARACTERS = ['chef', 'elder', 'police-officer', 'farmer', 'shopkeeper', 'kid', 'firefighter', 'doctor', 'builder', 'mail-carrier', 'pilot', 'mechanic'];
export const ENTRANCE = new THREE.Vector3(-11.6, .1, -3.6); // side door by the left tunnel
const loader = new GLTFLoader(), cache = new Map<string, Promise<GLTF>>();
export const loadCharacter = (name: string) => { if (!cache.has(name)) cache.set(name, loader.loadAsync(`/models/characters/voxel-${name}.glb`)); return cache.get(name)!; };

export const SNACKS = { popcorn: ['🍿', .24], drink: ['🥤', .26], cupcake: ['🧁', .13], icecream: ['🍦', .19], burger: ['🍔', .15], pizza: ['🍕', .17] } as const;
export type Snacks = Record<string, THREE.Group>;

export async function loadSnacks(): Promise<Snacks> {
  const get = async (f: string) => (await loader.loadAsync(`/models/snacks/${f}.glb`)).scene;
  const [cinema, cupcake, icecream, burger, pizza] = await Promise.all(['cinema-snacks', 'cupcake', 'ice-cream-cone', 'burger', 'pizza'].map(get));
  const half = (drink: boolean) => {
    const c = cinema.clone(true), drop: THREE.Object3D[] = [];
    c.traverse(o => { if (o instanceof THREE.Mesh && /Cup|Lid|Straw/.test((o.material as THREE.Material).name) !== drink) drop.push(o); });
    drop.forEach(o => o.removeFromParent());
    return c;
  };
  const raw: Record<string, THREE.Object3D> = { popcorn: half(false), drink: half(true), cupcake, icecream, burger, pizza: pizza.getObjectByName('Slice') ?? pizza };
  return Object.fromEntries(Object.entries(raw).map(([name, o]) => {
    o.traverse(m => { if (m instanceof THREE.Mesh) { const t = m.material as THREE.MeshStandardMaterial; t.emissive.copy(t.color).multiplyScalar(.18); } });
    const box = new THREE.Box3().setFromObject(o), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
    o.position.sub(new THREE.Vector3(mid.x, box.min.y, mid.z));
    const inner = new THREE.Group(), outer = new THREE.Group(); inner.add(o); outer.add(inner);
    inner.scale.setScalar(SNACKS[name as keyof typeof SNACKS][1] / Math.max(size.x, size.y, size.z));
    return [name, outer];
  }));
}

interface Person { key: string; root: THREE.Group; model?: THREE.Object3D; mixer?: THREE.AnimationMixer; path: THREE.Vector3[]; seat: number | null; sat: number; bites: number; wave: number; eating: number; holding: number; waving: number; item?: THREE.Object3D; name: string; tag?: THREE.Sprite }

/** Small Roblox-style name above the head. */
function nameTag(name: string) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96;
  const g = c.getContext('2d')!; g.font = '700 52px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 10; g.strokeStyle = '#000c'; g.strokeText(name, 256, 48, 500); g.fillStyle = '#fff'; g.fillText(name, 256, 48, 500);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthWrite: false })); s.scale.set(1.9, .36, 1); s.position.y = 2.05;
  return s;
}

export class Crowd {
  private people = new Map<string, Person>();
  constructor(private scene: THREE.Scene, private snacks: () => Snacks | null) {}

  private spawn(m: Member): Person {
    const p: Person = { key: m.char, root: new THREE.Group(), path: [], seat: null, sat: 0, bites: m.bites, wave: m.wave, eating: 0, holding: 0, waving: 0, name: '' };
    p.root.position.copy(ENTRANCE); p.root.scale.setScalar(.55); p.root.rotation.y = Math.PI / 2; this.scene.add(p.root);
    void loadCharacter(m.char).then(gl => {
      p.model = gl.scene.clone(true); p.root.add(p.model); p.mixer = new THREE.AnimationMixer(p.model);
      const idle = THREE.AnimationClip.findByName(gl.animations, p.path.length ? 'Walk' : 'Idle'); if (idle) p.mixer.clipAction(idle).play();
    });
    return p;
  }
  /** Walks from wherever the character is now (entrance or the old chair) to the new chair. */
  private route(p: Person, s: Seat, old: Seat | null) {
    const c = s.userData.c, floor = c.y - .8, z = c.z - .65, aisle = (x: number) => (x < 0 ? -5.17 : 5.17);
    const end = [new THREE.Vector3(c.x, floor, z), new THREE.Vector3(c.x, c.y - .32, c.z + .02)];
    const start = p.root.position.clone(), path: THREE.Vector3[] = [];
    if (!old) path.push(new THREE.Vector3(-5.17, .1, -3.6), new THREE.Vector3(aisle(c.x), .1, -3.6), new THREE.Vector3(aisle(c.x), floor, z));
    else {
      if (!p.path.length) { start.set(start.x, old.userData.c.y - .8, old.userData.c.z - .65); path.push(start.clone()); } // stand up, step out
      if (Math.abs(start.z - z) > .1) path.push(new THREE.Vector3(aisle(start.x), start.y, start.z), new THREE.Vector3(aisle(start.x), floor, z));
    }
    p.path = [...path, ...end]; p.sat = 0;
    void loadCharacter(p.key).then(gl => {
      p.mixer?.stopAllAction();
      for (const n of ['Leg_L', 'Leg_R']) { const leg = p.model?.getObjectByName(n); if (leg) leg.rotation.x = 0; }
      const w = THREE.AnimationClip.findByName(gl.animations, 'Walk'); if (w) p.mixer?.clipAction(w).play();
    });
  }

  update(dt: number, time: number, members: Member[], seats: Seat[], hidden: string | null, arrived: (id: string) => void, playing: boolean) {
    for (const [id, p] of this.people) if (!members.some(m => m.id === id && m.char === p.key)) { this.scene.remove(p.root); this.people.delete(id); }
    for (const m of members) {
      let p = this.people.get(m.id);
      if (!p) this.people.set(m.id, (p = this.spawn(m)));
      if (m.seat !== p.seat && seats.length) { const old = p.seat === null ? null : seats[p.seat]; p.seat = m.seat; if (m.seat !== null) this.route(p, seats[m.seat], old); }
      if (m.bites !== p.bites) {
        p.bites = m.bites; p.eating = 1.6; p.holding = 6; p.item?.removeFromParent(); p.item = undefined;
        const src = m.snack ? this.snacks()?.[m.snack] : undefined;
        if (src) { p.item = src.clone(); p.item.scale.setScalar(2.6); if (m.snack === 'drink') p.item.rotation.y = Math.PI / 2; p.root.add(p.item); }
      }
      if (m.wave !== p.wave) { p.wave = m.wave; p.waving = 2.5; }
      p.eating = Math.max(0, p.eating - dt); p.holding = Math.max(0, p.holding - dt); p.waving = Math.max(0, p.waving - dt);
      const lift = Math.sin(p.eating / 1.6 * Math.PI);
      if (p.item) { p.item.visible = p.holding > 0; p.item.position.set(.45 - lift * .33, .5 + lift * .42, .3); }
      const wave = () => { const r = p!.model?.getObjectByName('Arm_R'); if (r) r.rotation.z = p!.waving > 0 ? -2.5 + Math.sin(time * 11) * .35 : 0; };
      if (m.name !== p.name) { p.name = m.name; p.tag?.removeFromParent(); p.tag = m.name ? nameTag(m.name.slice(0, 18)) : undefined; if (p.tag) p.root.add(p.tag); }
      if (p.tag) p.tag.visible = !playing;
      p.root.visible = m.id !== hidden;
      const next = p.path[0];
      if (next) {
        const d = next.clone().sub(p.root.position), dist = d.length(), step = dt * 4;
        if (dist > .001 && p.path.length > 1) p.root.rotation.y = Math.atan2(d.x, d.z);
        p.root.position.add(dist <= step ? d : d.multiplyScalar(step / dist));
        if (dist <= step) { p.path.shift(); if (!p.path.length) { p.mixer?.stopAllAction(); arrived(m.id); } }
        p.mixer?.update(dt); wave();
        continue;
      }
      if (p.seat === null || !p.model) { p.mixer?.update(dt); wave(); continue; }
      // seated pose: turn to the screen, fold the legs, breathe, look around
      p.sat = Math.min(1, p.sat + dt * 1.5); p.root.rotation.y = Math.PI;
      const part = (n: string) => p!.model!.getObjectByName(n);
      for (const n of ['Leg_L', 'Leg_R']) { const o = part(n); if (o) o.rotation.x = -Math.PI / 2 * p.sat; }
      const l = part('Arm_L'), r = part('Arm_R'), head = part('Head'), body = part('Body');
      if (l) l.rotation.x = -.6 - lift * 1.6;
      if (r) r.rotation.x = p.waving > 0 ? 0 : -.6;
      wave();
      if (head) head.rotation.y = Math.sin(time * .4 + p.seat) * .18;
      if (body) body.scale.y = 1 + Math.sin(time * 2 + p.seat) * .012;
    }
  }
}
