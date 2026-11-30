import type { ReactNode } from 'react'
const Icon = ({ children }: { children: ReactNode }) => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
)
export const PlayIcon = () => <Icon><path d="M6 3.8v12.4L16 10z" fill="currentColor" /></Icon>
export const PauseIcon = () => <Icon><path d="M7 4v12M13 4v12" strokeWidth="3.4" /></Icon>
export const NextIcon = () => <Icon><path d="m8 4.5 5.5 5.5L8 15.5" /></Icon>
export const PrevIcon = () => <Icon><path d="M12 4.5 6.5 10l5.5 5.5" /></Icon>
export const ReplayIcon = () => <Icon><path d="M4 10a6 6 0 1 0 2-4.5M4 3.5V7h3.5" /></Icon>
export const SearchIcon = () => <Icon><circle cx="8.8" cy="8.8" r="5.3" /><path d="m13 13 3.5 3.5" /></Icon>
export const MenuIcon = () => <Icon><path d="M3 6h14M3 10h14M3 14h9" /></Icon>
export const CopyIcon = () => <Icon><rect x="7" y="7" width="9.5" height="9.5" rx="2" /><path d="M4.5 13A1.5 1.5 0 0 1 3 11.5v-7A1.5 1.5 0 0 1 4.5 3h7A1.5 1.5 0 0 1 13 4.5" /></Icon>
export const CheckIcon = () => <Icon><path d="m4 10.5 4 4 8-9" /></Icon>
export const ThemeIcon = () => <Icon><circle cx="10" cy="10" r="6.5" /><path d="M10 3.5a6.5 6.5 0 0 1 0 13z" fill="currentColor" /></Icon>
export const CloseIcon = () => <Icon><path d="m5 5 10 10M15 5 5 15" /></Icon>
export const VoiceIcon = ({ on }: { on: boolean }) => <Icon><path d="M3 7.6v4.8h3l4.2 3.4V4.2L6 7.6z" fill="currentColor" />{on ? <path d="M13 7.4a3.6 3.6 0 0 1 0 5.2M15.4 5a7 7 0 0 1 0 10" /> : <path d="m13.4 7.8 4.2 4.4M17.6 7.8l-4.2 4.4" />}</Icon>
export const WorldIcon = () => <Icon><circle cx="10" cy="10" r="7" /><path d="M3 10h14M10 3c2.6 2 3.8 4.4 3.8 7s-1.2 5-3.8 7c-2.6-2-3.8-4.4-3.8-7S7.4 5 10 3z" /></Icon>
export const GapIcon = () => <Icon><path d="M4 5h12M4 15h12M4 10h2.5M13.5 10H16" /></Icon>
export const RoomIcon = () => <Icon><path d="M3 4.5h9.5v7H8l-3 3v-3H3zM15.5 8H17v6.5h-1.5V17l-2.6-2.5H10" /></Icon>
export const Logo = () => (
  <svg width="34" height="34" viewBox="0 0 32 32" aria-hidden="true">
    <rect width="32" height="32" rx="7" fill="#ffcb2e" />
    <rect x="5" y="11" width="10" height="10" rx="2.5" fill="#14161b" />
    <rect x="19" y="11" width="10" height="10" rx="5" fill="#14161b" />
    <path d="M15 16h4" stroke="#14161b" strokeWidth="2.6" />
  </svg>
)
