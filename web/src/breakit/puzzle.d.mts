import type { Break } from '../types'
import type { Saved } from '../progress-core.mjs'
export function without(lines: string[], line: number): string[]
export function lineAfterRemoval(line: number, removed: number): number
export function idOf(slug: string, b: Break, lines: string[]): string
export function pick(ids: string[], resultOf: (id: string) => Saved | null, current: string | null, random?: () => number): string | null
