export interface Thing {
  id: string; icon?: string; label?: string; at: [number, number]; form: 'tile' | 'chip' | 'stop' | 'figure' | 'slot'
  badge?: string; size?: number; hidden: boolean; tag: string; mark: '' | 'done' | 'dim'; active: boolean
}
export interface Zone { id: string; label?: string; at: [number, number]; size: [number, number]; hidden: boolean; active: boolean }
export interface Link { from: string; to: string; glow: boolean }
export interface Choice { pick: string; label: string; wrong?: Beat[] }
export interface Beat { scene: string; say: string; narrate: string; recording: string; choose: Choice[]; code: string; items: Thing[]; zones: Zone[]; links: Link[] }
export interface Story {
  title: string; problem: string; map?: [string, string][]; alsoUsed?: string[]
  arrows?: boolean; items: object[]; zones?: object[]; links?: [string, string][]; steps: object[]
}
export function playStory(story: Story): Beat[]
export function checkStory(story: Story): string[]
