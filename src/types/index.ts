export type View = 'over' | 'sec' | 'seat' | 'big';
export type Source = { kind: 'yt'; id: string } | { kind: 'file' } | null;
export type Command = { a: 'toggle' } | { a: 'seek'; v: number } | { a: 'yt'; v: string };
export interface PartyState { src: Source; time: number; dur: number; playing: boolean }
export interface Member { id: string; name: string; char: string; seat: number | null; snack: string | null; bites: number; wave: number; since: number }
export interface SeatInfo { index: number; row: string; n: number; section: number }
