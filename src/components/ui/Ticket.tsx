import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export const inviteLink = (code: string) => `${import.meta.env.VITE_PUBLIC_URL || location.origin + location.pathname}?room=${code}`;

export default function Ticket({ code, guest, onJoin, onClose }: { code: string; guest: boolean; onJoin(): void; onClose(): void }) {
  const link = inviteLink(code), [qr, setQr] = useState(''), [copied, setCopied] = useState(false);
  useEffect(() => { void QRCode.toDataURL(link, { margin: 1, width: 360, color: { dark: '#1b1414', light: '#00000000' } }).then(setQr); }, [link]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onClose(); } };
    addEventListener('keydown', esc, true); return () => removeEventListener('keydown', esc, true);
  }, [onClose]);
  return (<div className="veil" role="dialog" aria-label="Watch party ticket">
    <div className="ticket">
      <div className="words"><b>ARCANYS Theatre</b><span>{guest ? 'You are invited to a watch party' : 'Watch party · Admit friends'}</span><strong>{code}</strong><span>{guest ? 'Press Join to take your seat' : 'Scan or share the link'}</span></div>
      {qr && <img src={qr} alt={`QR code for ${link}`} />}
    </div>
    <div className="btns">
      {guest ? <button className="go" onClick={onJoin}>Join watch party</button>
        : <button className="go" onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true), () => prompt('Copy this link', link))}>{copied ? 'Link copied' : 'Copy invite link'}</button>}
      <button onClick={onClose}>{guest ? 'Not now' : 'Close'}</button>
    </div>
    {/\/\/(localhost|127\.)/.test(link) && <p>This is a localhost link, so it only opens on this computer. Deploy the site before sending it to friends.</p>}
  </div>);
}
