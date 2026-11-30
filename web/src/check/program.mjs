/**
 * The program that checks a reader's code: their files, the topic's check.go, and a main.
 * Line numbers stay the same, so Go's errors point at the right place.
 * @param {{ name: string, text: string }[]} files
 */
export function program(files, check, module) {
  const main = (text) => text.replace(/^package\s+\w+/m, 'package main')
  return [
    ...files.map((f) => ({ name: f.name, text: main(f.text) })),
    { name: 'check.go', text: main(check) },
    { name: 'zz_main.go', text: `package main\n\nimport (\n\t"os"\n\t"runtime/debug"\n\n\tgodeck "${module}/check"\n)\n\nfunc main() {\n\tdebug.SetMaxStack(32 << 20) // a function that never stops calling itself\n\tgodeck.Report(os.Stderr, Check)\n}\n` },
  ]
}
