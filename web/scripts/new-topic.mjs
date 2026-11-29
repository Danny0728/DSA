// Creates the files for a topic: npm run new -- sorting/heap-sort
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { titleFrom } from './source.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const where = process.argv[2] ?? ''
if (!/^[a-z0-9-]+\/[a-z][a-z0-9-]*$/.test(where)) {
  console.error('Usage: npm run new -- <category>/<topic>, for example: npm run new -- sorting/heap-sort')
  process.exit(1)
}
const slug = where.split('/')[1]
const dir = path.join(root, 'dsa', where)
if (fs.existsSync(dir)) {
  console.error(`dsa/${where} already exists.`)
  process.exit(1)
}
const module = fs.readFileSync(path.join(root, 'go.mod'), 'utf8').match(/^module\s+(\S+)/m)[1]
const pkg = slug.replace(/-/g, '')
const title = titleFrom(slug)
const fn = slug.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join('')
const viz = `import "${module}/viz"`

fs.mkdirSync(dir, { recursive: true })
fs.writeFileSync(path.join(dir, `${slug.replace(/-/g, '_')}.go`), `// Package ${pkg} is one sentence that explains the idea.
package ${pkg}

${viz}

// ${fn} is a placeholder. Replace it with the real code.
func ${fn}(arr []int) {
	for i := range arr {
		viz.Step(viz.F("Look at %d.", arr[i]), viz.At("i", i), viz.Active(i))
	}
}
`)
fs.writeFileSync(path.join(dir, 'demo.go'), `package ${pkg}

${viz}

func init() {
	viz.Register("${slug}", viz.Demo{
		Name:   "Run",
		Inputs: []viz.Input{viz.Ints("numbers", "5, 3, 8, 1")},
		Run: func(in viz.In) {
			arr := in.Ints("numbers")
			viz.Watch("arr", &arr)
			${fn}(arr)
		},
	})
}
`)
fs.writeFileSync(path.join(dir, 'topic.json'), JSON.stringify({ title, summary: 'One sentence that explains the idea.', complexity: [['Time', 'O(n)'], ['Space', 'O(1)']], useWhen: [], watchOut: [] }, null, 2) + '\n')
// A draft stays off the site until you fill it in and delete the "draft" line.
fs.writeFileSync(path.join(dir, 'usecase.json'), `{
  "draft": true,
  "title": "A name for the story, such as Late, and you need a coffee",
  "problem": "Two sentences: where you are, and what is about to go wrong.",
  "map": [
    ["A thing in real life", "Its name in the code"]
  ],
  "alsoUsed": ["Another place it is used"],
  "items": [
    { "id": "a", "icon": "you", "label": "You", "at": [0, 0] },
    { "id": "b", "icon": "parcel", "label": "Parcel", "at": [1.4, 0], "hidden": true }
  ],
  "steps": [
    { "scene": "Saturday, 7:00 am", "say": "An ordinary day. You set off.", "active": ["a"] },
    { "scene": "Then this happens", "say": "Something goes wrong, and ${title.toLowerCase()} fixes it.", "show": ["b"], "link": [["a", "b"]], "code": "${fn}(arr)" }
  ]
}
`)
console.log(`Created dsa/${where}. Run "npm run dev" to see it.`)
