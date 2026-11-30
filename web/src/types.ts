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
  files: SourceFile[]; demos: Demo[]; posterFrames: Frame[]; useCase: Story | null; breaks: number
}
export interface Break { file: string; line: number; func: string; fails: string; demo: number; trace: Trace }
export interface Breaks { check: string; breaks: Break[] }
export interface Category { id: string; title: string; color: string }
export interface Catalog { repo: string; categories: Category[]; topics: Topic[]; questions: QuestionCard[] }
export interface QuestionCard { slug: string; title: string; level: 'Easy' | 'Medium' | 'Hard'; topics: string[]; companies: string[] }
export interface Source { company: string; role?: string; outcome?: string; date: string; site: string; link: string; kind: 'candidate' | 'compiled'; checked: string; dead?: boolean }
export interface QuestionPage {
  situation: string; example: { in: string; out: string }
  options: { pick: string; right?: boolean; why: string }[]
  hints: string[]; cost: [string, string][]; letters: [string, string][]; why: string
  followUps: { ask: string; say: string }[]
  knownAs?: { name: string; link: string }; sources: Source[]
  starter: string; answer: string; check: string
}
