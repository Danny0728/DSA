export interface GoFile { name: string; text: string }
export function program(files: GoFile[], check: string, module: string): GoFile[]
