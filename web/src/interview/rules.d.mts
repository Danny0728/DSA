import type { Saved } from '../progress-core.mjs'
export type Status = 'new' | 'due' | 'later' | 'solved'
type SavedOf = (slug: string) => Saved | null
export function status(saved: Saved | null, now: number): Status
export function dueIn(saved: Saved, now: number): number
export function counts(slugs: string[], savedOf: SavedOf, now: number): { all: number; new: number; redo: number; solved: number }
export function next(slugs: string[], savedOf: SavedOf, now: number, current: string | null, random?: () => number): string | null
