export type Outcome = 'solved' | 'hints' | 'missed'
/** Step 1 comes back after 3 days, and step 2 after 7. */
export interface Saved { result: Outcome; at: number; step?: 1 | 2 }
export interface Draft { text: string; picked: boolean; hints: number }
export function parse(text: string | null): Record<string, Saved>
export function add(results: Record<string, Saved>, id: string, result: Outcome, at: number): Record<string, Saved>
export function outcome(s: { hints: number; shown: boolean }): Outcome
export function dueAt(saved: Saved | null): number | null
export function review(before: Saved | null, result: Outcome, at: number): Saved
export function parseDrafts(text: string | null): Record<string, Draft>
