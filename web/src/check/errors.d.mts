import type { GoFile } from './program.mjs'
export interface CompileError { file: string; line: number; text: string }
export function compileErrors(text: string, files: GoFile[]): CompileError[]
