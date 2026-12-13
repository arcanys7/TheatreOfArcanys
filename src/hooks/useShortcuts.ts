import { useEffect, useRef } from 'react';
export interface Actions { toggle(): void; seek(by: number): void; volume(by: number): void; mute(): void; big(): void; ui(): void; back(): void }

export function useShortcuts(actions: Actions) {
  const a = useRef(actions); a.current = actions;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === 'Escape') { t.blur?.(); return a.current.back(); }
      if (e.metaKey || e.ctrlKey || e.altKey || (t.tagName === 'INPUT' && (t as HTMLInputElement).type !== 'range')) return;
      const k = e.key.toLowerCase(), step = e.shiftKey ? 10 : 5;
      const run: Record<string, () => void> = {
        ' ': () => a.current.toggle(), k: () => a.current.toggle(), arrowleft: () => a.current.seek(-step), arrowright: () => a.current.seek(step),
        j: () => a.current.seek(-10), l: () => a.current.seek(10), arrowup: () => a.current.volume(5), arrowdown: () => a.current.volume(-5),
        m: () => a.current.mute(), f: () => a.current.big(), u: () => a.current.ui(),
      };
      if (!run[k]) return;
      e.preventDefault(); if (t.tagName === 'BUTTON' || t.tagName === 'INPUT') t.blur(); run[k]();
    };
    // a click inside the YouTube frame takes the keyboard; hand it back
    const reclaim = setInterval(() => { const f = document.activeElement as HTMLElement | null; if (f?.tagName === 'IFRAME') f.blur(); }, 600);
    addEventListener('keydown', onKey);
    return () => { removeEventListener('keydown', onKey); clearInterval(reclaim); };
  }, []);
}
