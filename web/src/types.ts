import type { Story } from './story/story.mjs'

export type Mark = 'active' | 'compare' | 'swap' | 'target' | 'done' | 'dim'
export interface Cell { key?: string; v: string; mark?: Mark[] }
export interface Node { id: string; v: string; addr?: string; slot: number; free?: boolean; mark?: Mark[] }
export interface Edge { from: string; to: string; role?: string }
export interface Tag { label: string; at: string }
export interface View {
  name: string
  kind: 'array' | 'bars' | 'stack' | 'queue' | 'heap' | 'list' | 'tree' | 'graph' | 'buckets' | 'map' | 'grid' | 'value'
  cells?: Cell[]; nodes?: Node[]; edges?: Edge[]; tags?: Tag[]; rows?: number; cols?: number; both?: boolean; dir?: boolean
}
export interface Frame {
  file: string; line: number; note: string; views: View[] | null
  vars?: { k: string; v: string }[]; calls?: string[]; out: number
}
export interface Trace { frames: Frame[] | null; error?: string; out?: string }
export interface Input { name: string; type: 'ints' | 'int' | 'text' | 'graph'; default: string; max?: number }
export interface Demo { name: string; inputs: Input[] }
export interface SourceFile { name: string; lines: string[]; map: number[] }
export interface Topic {
  slug: string; category: string; path: string; title: string; summary: string
  complexity: [string, string][]; letters: [string, string][]; useWhen: string[]; watchOut: string[]
  files: SourceFile[]; demos: Demo[]; posterFrames: Frame[]; useCase: Story | null
}
export interface Category { id: string; title: string; color: string }
export interface Catalog { repo: string; categories: Category[]; topics: Topic[] }
