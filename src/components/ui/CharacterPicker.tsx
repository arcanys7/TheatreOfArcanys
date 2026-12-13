import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { CHARACTERS, loadCharacter } from '../seating/people';

export default function CharacterPicker({ current, name, onName, onPick, onClose }: { current: string | null; name: string; onName(n: string): void; onPick(name: string): void; onClose(): void }) {
  const [pics, setPics] = useState<Record<string, string>>({});
  useEffect(() => {
    const R = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }), C = new THREE.PerspectiveCamera(30, 1, .1, 20);
    R.setSize(200, 200); C.position.set(1.4, 1.5, 4); C.lookAt(0, .85, 0);
    void (async () => {
      for (const name of CHARACTERS) {
        const S = new THREE.Scene(); S.add(new THREE.HemisphereLight(0xffffff, 0x554466, 3), (await loadCharacter(name)).scene.clone(true));
        R.render(S, C); const url = R.domElement.toDataURL(); setPics(p => ({ ...p, [name]: url }));
      }
      R.dispose(); R.forceContextLoss();
    })();
  }, []);
  return (<div className="sheet" role="dialog" aria-label="Choose your character">
    <div className="row"><h2>Choose your character</h2><button className="ib" title="Close" aria-label="Close" onClick={onClose}>✕</button></div>
    <input className="name" value={name} maxLength={18} placeholder="Your username" aria-label="Your username" onChange={e => onName(e.target.value)} />
    <div className="cards">{CHARACTERS.map(n => (
      <button key={n} className={n === current ? 'on' : ''} onClick={() => onPick(n)}>
        {pics[n] ? <img src={pics[n]} alt="" /> : <i />}{n.replace('-', ' ')}
      </button>))}</div>
  </div>);
}
