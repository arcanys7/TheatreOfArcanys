import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { CSS3DObject, CSS3DRenderer } from 'three/examples/jsm/renderers/CSS3DRenderer.js';
import { makeSeats, SECTIONS, type Seat } from '../components/seating/seats';
import { Crowd, loadCharacter, loadSnacks } from '../components/seating/people';
import { GLOW } from '../components/seating/design';
import { makeCurtain } from '../components/cinema/curtain';
import type { Member, View } from '../types';

export interface SceneState { view: View; section: number; seat: number | null; me: Member | null; friends: Member[]; playing: boolean; eye: boolean }
interface Props { state: SceneState; onScreen(el: HTMLDivElement): void; onSection(i: number): void; onSeat(i: number): void; onHover(text: string): void; onArrive(): void; shake(): number }
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
// GLSL: gently twinkling city lights around the building
const cityShader = {
  uniforms: { t: { value: 0 } },
  vertexShader: `uniform float t; varying float a; void main(){ a=.65+.35*sin(t+position.x*3.+position.z); vec4 p=modelViewMatrix*vec4(position,1.); gl_PointSize=60./-p.z; gl_Position=projectionMatrix*p; }`,
  fragmentShader: `varying float a; void main(){ gl_FragColor=vec4(1.,.77,.54,a); }`, transparent: true,
};

export default function Auditorium(props: Props) {
  const host = useRef<HTMLDivElement>(null), live = useRef(props);
  live.current = props;
  useEffect(() => {
    const el = host.current!, css = new CSS3DRenderer(), R = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    R.setPixelRatio(Math.min(devicePixelRatio, 2)); el.append(css.domElement, R.domElement);
    const S = new THREE.Scene(), CS = new THREE.Scene(), C = new THREE.PerspectiveCamera(45, 1, .1, 600), clip = new THREE.Plane(V(0, -1, 0), 7.4);
    R.clippingPlanes = [clip];
    const sun = new THREE.DirectionalLight(0xffe2bd, 1.9); sun.position.set(8, 20, -4);
    const lights: THREE.Light[] = [new THREE.HemisphereLight(0xfff1e0, 0x403050, 3.1), sun];
    for (const [x, z] of [[-8, 2], [8, 2], [0, 11], [0, -6]]) { const l = new THREE.PointLight(0xffb878, 2.2, 22, 0); l.position.set(x, 8, z); lights.push(l); }
    const full = lights.map(l => l.intensity), chairLight = new THREE.PointLight(0xffd66b, 0, 4);
    S.add(...lights, chairLight);
    // video screen: a DOM layer behind the canvas, seen through a transparent hole
    const screen = document.createElement('div'); screen.className = 'scr';
    const so = new CSS3DObject(screen); so.position.set(0, 4.9, -11.9); so.scale.setScalar(12.8 / 1280); CS.add(so);
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(12.8, 7.2), new THREE.MeshBasicMaterial({ color: 0, opacity: 0, blending: THREE.NoBlending }));
    hole.position.copy(so.position); S.add(hole);
    const pts = Array.from({ length: 2400 }, () => { const a = Math.random() * 6.283, r = 26 + Math.random() ** 1.5 * 110; return V(Math.cos(a) * r, -.3, Math.sin(a) * r); });
    const city = new THREE.ShaderMaterial(cityShader); S.add(new THREE.Points(new THREE.BufferGeometry().setFromPoints(pts), city));

    let snacks: Awaited<ReturnType<typeof loadSnacks>> | null = null, curtain: ((t: number) => void) | null = null, open = 0, opening = 0, held: THREE.Object3D | null = null, acted = 0, hold = 0;
    const crowd = new Crowd(S, () => snacks);
    S.add(C);
    let arm: THREE.Object3D | null = null, waved = 0, waving = 0, armOf = '';
    void loadSnacks().then(s => { snacks = s; });
    let seats: Seat[] = [], centres: THREE.Vector3[] = [], hits: THREE.Mesh[] = [], level = .45, hover: Seat | null = null, hoverSec = -1;
    new GLTFLoader().load('/models/theater-auditorium.glb', gl => {
      let shell: THREE.Mesh | undefined, drape: THREE.Mesh | undefined;
      gl.scene.traverse(o => {
        if (!(o instanceof THREE.Mesh)) return;
        const m = o.material as THREE.MeshStandardMaterial;
        if (m.name === 'Seat_Red') shell = o;
        if (m.name === 'Curtain_Red') drape = o;
        // walls: draw both sides and keep a faint tone so they do not vanish in the dark
        if (/Wall|Black|Carpet|Stage/.test(m.name)) { m.side = THREE.DoubleSide; m.emissive.copy(m.color).multiplyScalar(.14); }
        if (m.name === 'Lamp') m.emissive.set(0xffb860);
      });
      seats = makeSeats(shell!); S.add(gl.scene, ...seats); curtain = makeCurtain(drape!, S);
      centres = SECTIONS.map((_, i) => { const l = seats.filter(s => s.userData.section === i); return l.reduce((v, s) => v.add(s.userData.c), V(0, 0, 0)).divideScalar(l.length); });
      hits = centres.map((c, i) => { const h = new THREE.Mesh(new THREE.BoxGeometry(i % 3 === 1 ? 8.8 : 4.5, .8, 8.6)); h.position.copy(c); h.rotation.x = -Math.atan(.32 / 1.4); h.visible = false; h.userData.i = i; S.add(h); return h; });
      key = '';
    }, undefined, () => live.current.onHover('The model could not be loaded. Reload to try again.'));

    let yaw = 0, pitch = 0, key = '', tween: { t: number; p: THREE.Vector3; l: THREE.Vector3; f: number; h: number; to: ReturnType<typeof pose> } | null = null;
    const look = V(0, 0, 1); C.position.set(0, 46, 40);
    function pose() {
      const { view, section, seat } = live.current.state, k = Math.max(1, 1.25 / C.aspect);
      if (view === 'sec') { const c = centres[section]; return { p: V(c.x * .6, c.y + (c.z < 5 ? 6.5 : 4.6), Math.max(-5.4, c.z - 10)), l: c.clone(), f: C.aspect < 1 ? 78 : 50, h: 30 }; }
      if (view === 'big') return { p: V(0, 4.9, -.5), l: V(0, 4.9, -12), f: C.aspect < 1 ? 2 * Math.atan(6.7 / 11.4 / C.aspect) * 57.3 : 40, h: 30 };
      if (view === 'seat' && seat !== null) {
        const c = seats[seat].userData.c, eye = live.current.state.eye;
        const p = c.clone().add(eye ? V(0, .66, -.08) : V(0, 1.15, 1.45)), d = V(0, eye ? 4.4 : (c.y + 4.9) / 2, -12).sub(p).normalize();
        yaw = Math.atan2(d.x, d.z); pitch = Math.asin(d.y);
        return { p, l: p.clone().add(d), f: C.aspect < 1 ? 84 : 62, h: 30 };
      }
      return { p: V(0, 31 * k, 27 * k), l: V(0, 0, 1.5), f: 42, h: 7.4 };
    }
    const size = () => { const w = el.clientWidth, h = el.clientHeight; R.setSize(w, h); css.setSize(w, h); C.aspect = w / h; C.updateProjectionMatrix(); key = ''; };
    addEventListener('resize', size); size(); css.render(CS, C); live.current.onScreen(screen);

    const ray = new THREE.Raycaster(), dom = R.domElement;
    let down: number[] | null = null, last = [0, 0];
    const cast = (e: PointerEvent, list: THREE.Object3D[]) => { ray.setFromCamera(new THREE.Vector2(e.clientX / el.clientWidth * 2 - 1, 1 - e.clientY / el.clientHeight * 2), C); return ray.intersectObjects(list, false)[0]?.object; };
    dom.onpointerdown = e => { down = last = [e.clientX, e.clientY]; dom.setPointerCapture(e.pointerId); };
    dom.onpointercancel = () => { down = null; };
    dom.onpointermove = e => {
      const { view } = live.current.state;
      if (view === 'seat') { if (down && !tween) { yaw += (e.clientX - last[0]) * .004; pitch = Math.max(-1, Math.min(1, pitch + (e.clientY - last[1]) * .003)); last = [e.clientX, e.clientY]; } return; }
      hover = null; hoverSec = -1;
      if (view === 'over') { const h = cast(e, hits); if (h) hoverSec = h.userData.i; }
      if (view === 'sec') hover = (cast(e, seats) as Seat) ?? null;
      dom.style.cursor = hover || hoverSec >= 0 ? 'pointer' : '';
      live.current.onHover(hover && live.current.state.friends.some(f => f.seat === hover!.userData.index) ? 'A friend is sitting here' : hover ? `Row ${hover.userData.row} · Seat ${hover.userData.n}` : hoverSec >= 0 ? SECTIONS[hoverSec].name : '');
    };
    dom.onpointerup = e => {
      const moved = !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 7; down = null;
      const { view, section } = live.current.state;
      if (moved || tween) return;
      if (view === 'over') { const h = cast(e, hits); if (h) live.current.onSection(h.userData.i); }
      if (view === 'sec') { const s = cast(e, seats) as Seat | undefined; if (s) s.userData.section === section ? live.current.onSeat(s.userData.index) : live.current.onSection(s.userData.section); }
      hover = null; hoverSec = -1; live.current.onHover('');
    };

    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let prev = performance.now();
    const tmp = new THREE.Color();
    R.setAnimationLoop(now => {
      const dt = Math.min(.05, (now - prev) / 1000), ease = 1 - Math.exp(-dt * 5); prev = now;
      const { view, section, seat, me, friends, playing, eye } = live.current.state;
      const taken = friends.map(f => f.seat);
      crowd.update(dt, now / 1000, me ? [me, ...friends] : friends, seats, view === 'seat' && eye && me ? me.id : null, id => { if (id === me?.id) live.current.onArrive(); }, playing);
      // curtains: a short pause, then a slow seven second sweep
      const show = seat !== null && (view === 'seat' || view === 'big');
      opening = show ? Math.min(8, opening + dt) : Math.max(0, Math.min(8, opening) - dt * 2.5);
      open = Math.min(1, Math.max(0, (opening - 1) / 7)); curtain?.(open * open * (3 - 2 * open));
      // first-person wave: show your character's own arm in front of the camera
      if (me && me.char !== armOf) {
        armOf = me.char; arm?.removeFromParent(); arm = null;
        void loadCharacter(me.char).then(gl => {
          if (armOf !== me.char) return;
          const a = gl.scene.getObjectByName('Arm_R')?.clone(true); if (!a) return;
          a.traverse(o => { if (o instanceof THREE.Mesh) { const m = (o.material as THREE.MeshStandardMaterial).clone(); m.emissive.copy(m.color).multiplyScalar(.25); o.material = m; } });
          a.scale.setScalar(.55); a.visible = false; C.add(a); arm = a;
        });
      }
      if (me && me.wave !== waved) { waved = me.wave; waving = 2.5; }
      waving = Math.max(0, waving - dt);
      if (arm) { arm.visible = view === 'seat' && eye && waving > 0; arm.position.set(.3, -.36, -.75); arm.rotation.set(0, 0, Math.PI + Math.sin(now / 90) * .4); }
      if (me && me.bites !== acted) {
        acted = me.bites; hold = 6; held?.removeFromParent();
        held = me.snack && snacks ? snacks[me.snack].clone() : null;
        if (held) { if (me.snack === 'drink') held.rotation.y = -Math.PI / 2; C.add(held); }
      }
      hold = Math.max(0, hold - dt);
      if (held) {
        const up = hold > 4.4 ? Math.sin((6 - hold) / 1.6 * Math.PI) : 0;
        held.visible = view === 'seat' && eye && hold > 0;
        held.position.set(.22 * (1 - up * .8), -.28 + up * .12, -.6 + up * .2); held.rotation.x = up * .7;
      }
      level += ((playing ? .07 : .45) - level) * (1 - Math.exp(-dt * 1.6));
      lights.forEach((l, i) => (l.intensity = full[i] * level));
      city.uniforms.t.value = now / 600;
      for (const m of seats) {
        const u = m.userData; let c: THREE.ColorRepresentation = u.base, g = 0;
        if (view === 'over' && hoverSec === u.section) { c = 0xff7a5c; g = .25; }
        if (view === 'sec' && u.section === section) { c = GLOW.section; g = .22; }
        if (m === hover) g = .55;
        if (taken.includes(u.index)) { c = GLOW.friend; g = .9; }
        if (u.index === seat) { c = GLOW.mine; g = view === 'seat' ? .2 : 1.3; }
        m.material.emissive.lerp(tmp.set(c).multiplyScalar(g), ease);
      }
      if (seat !== null && seats[seat]) chairLight.position.copy(seats[seat].userData.c).add(V(0, .7, -.3));
      chairLight.intensity += ((seat !== null && view !== 'seat' ? 6 : 0) - chairLight.intensity) * ease;
      const next = `${view}-${section}-${seat}-${eye}`;
      if (seats.length && next !== key) { key = next; tween = { t: now, p: C.position.clone(), l: look.clone(), f: C.fov, h: clip.constant, to: pose() }; }
      if (tween) {
        const k = Math.min(1, Math.max(0, (now - tween.t) / 2200)), e = k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2, to = tween.to;
        C.position.lerpVectors(tween.p, to.p, e); C.position.y += Math.sin(e * Math.PI) * 1.5; look.lerpVectors(tween.l, to.l, e);
        C.fov = tween.f + (to.f - tween.f) * e; C.updateProjectionMatrix();
        clip.constant = view === 'over' ? (k < .7 ? tween.h : 7.4) : 30;
        if (k === 1) tween = null;
      } else if (view === 'seat') look.lerp(V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).add(C.position), 1 - Math.exp(-dt * 12));
      C.lookAt(look);
      const power = (view === 'seat' || view === 'big') && !calm ? live.current.shake() : 0, rest = C.position.clone();
      if (power > 0) { C.position.x += (Math.random() - .5) * .035 * power; C.position.y += (Math.random() - .5) * .035 * power; }
      css.render(CS, C); R.render(S, C); C.position.copy(rest);
    });
    return () => { R.setAnimationLoop(null); R.dispose(); removeEventListener('resize', size); el.replaceChildren(); };
  }, []);
  return <div ref={host} className="stage" />;
}
