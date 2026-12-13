import { useState } from 'react';
import Ticket from './Ticket';
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), n => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[n % 31]).join('');

export default function PartyPanel({ code, status, onJoin }: { code: string; status: string; onJoin(code: string, host: boolean): void }) {
  const invited = (new URLSearchParams(location.search).get('room') ?? '').toUpperCase().slice(0, 6);
  const [text, setText] = useState(''), [typing, setTyping] = useState(false), [ticket, setTicket] = useState(invited.length === 6), [hosting, setHosting] = useState(false);
  const invite = () => { if (!code) { setHosting(true); onJoin(newCode(), true); } setTicket(true); };
  const join = () => { onJoin(text, false); setTyping(false); };
  const guest = !hosting && invited.length === 6;
  return (<>
    <div className="invite">
      {(!code || hosting) && <button onClick={invite}>INVITE</button>}
      {!code && (typing
        ? <input autoFocus value={text} maxLength={6} size={8} placeholder="CODE ⏎" aria-label="Party code" onChange={e => setText(e.target.value.toUpperCase())} onKeyDown={e => e.key === 'Enter' && join()} />
        : <button onClick={() => setTyping(true)}>JOIN</button>)}
      <p aria-live="polite">{status}</p>
    </div>
    {ticket && (guest || code) && <Ticket code={guest ? invited : code} guest={guest} onClose={() => setTicket(false)} onJoin={() => { onJoin(invited, false); setTicket(false); }} />}
  </>);
}
