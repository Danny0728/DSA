// Creates the files for a topic: npm run new -- sorting/heap-sort
// or for an interview question: npm run new -- interview/late-trains
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { titleFrom } from './source.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

/** The files of a new topic, by name. The code must compile as shown, without its viz calls. */
export function topicFiles(slug, module) {
  const pkg = slug.replace(/-/g, '')
  const title = titleFrom(slug)
  const fn = slug.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join('')
  const viz = `import "${module}/viz"`

  const files = {}
  files[`${slug.replace(/-/g, '_')}.go`] = `// Package ${pkg} is one sentence that explains the idea.
package ${pkg}

${viz}

// ${fn} is a placeholder. Replace it with the real code.
func ${fn}(arr []int) {
	for i := 0; i < len(arr); i++ {
		viz.Step(viz.F("Look at %d.", arr[i]), viz.At("i", i), viz.Active(i))
	}
}
`
  files['demo.go'] = `package ${pkg}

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
`
  files['check.go'] = `package ${pkg}

import (
	"${module}/check"
)

// Check says whether the code in this package gives the right answers.
func Check(t *check.T) {
	t.Case("${fn}([5 3 8 1])", []int{5, 3, 8, 1}, func() any {
		arr := []int{5, 3, 8, 1}
		${fn}(arr)
		return arr
	})
}
`
  files['check_test.go'] = `package ${pkg}

import (
	"testing"

	"${module}/check/checktest"
)

func TestCheck(t *testing.T) { checktest.Run(t, Check) }
`
  files['topic.json'] = JSON.stringify({ title, summary: 'One sentence that explains the idea.', complexity: [['Time', 'O(n)'], ['Space', 'O(1)']], useWhen: [], watchOut: [] }, null, 2) + '\n'
  // A draft stays off the site until you fill it in and delete the "draft" line.
  files['usecase.json'] = `{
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
`
  return files
}

/** The files of a new interview question, by name. A draft stays off the site until its "draft" line is deleted. */
export function questionFiles(slug, module) {
  const pkg = slug.replace(/-/g, '')
  const fn = slug.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join('')
  const doc = `// ${fn} says what it returns, in one sentence.`
  const files = {}
  files['question.json'] = `{
  "draft": true,
  "title": "${titleFrom(slug)}",
  "level": "Medium",
  "situation": "A short everyday story with the sizes involved, and a limit that rules the wrong options out. No company, structure or well-known name.",
  "example": { "in": "arr = 5 3 8", "out": "16" },
  "options": [
    { "pick": "The right structure", "right": true, "why": "The clue in the situation that points to it." },
    { "pick": "A wrong one", "why": "What goes wrong with it, with a number." },
    { "pick": "Another wrong one", "why": "What goes wrong with it." },
    { "pick": "A third wrong one", "why": "What goes wrong with it." }
  ],
  "hints": ["A nudge.", "The idea.", "Nearly the answer."],
  "cost": [["Time", "O(n)"], ["Space", "O(1)"]],
  "why": "Two or three sentences on why the answer works.",
  "followUps": [
    { "ask": "How would an interviewer make it harder?", "say": "What you would say." }
  ],
  "topics": ["binary-search"],
  "sources": [
    { "company": "", "role": "", "outcome": "", "date": "", "site": "", "link": "", "kind": "candidate", "checked": "" }
  ]
}
`
  files['answer.go'] = `// Package ${pkg} is one sentence about the answer.
package ${pkg}

${doc}
func ${fn}(arr []int) int {
	total := 0
	for _, v := range arr {
		total += v
	}
	return total
}
`
  files['starter.go'] = `//go:build ignore

package ${pkg}

${doc}
func ${fn}(arr []int) int {
	return 0
}
`
  files['check.go'] = `package ${pkg}

import (
	"${module}/check"
)

// Check says whether ${fn} gives the right answers.
// Use t.Fast for a case that must also finish within a limit, at least 20 times what the answer needs.
func Check(t *check.T) {
	t.Case("${fn}([5 3 8])", 16, func() any { return ${fn}([]int{5, 3, 8}) })
}
`
  files['check_test.go'] = `package ${pkg}

import (
	"testing"

	"${module}/check/checktest"
)

func TestCheck(t *testing.T) { checktest.Run(t, Check) }
`
  files['tries/wrong.go'] = `//go:build ignore

// want: fail

package main

// Forgets the last one.
func ${fn}(arr []int) int {
	total := 0
	for _, v := range arr[:len(arr)-1] {
		total += v
	}
	return total
}
`
  return files
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const where = process.argv[2] ?? ''
  if (!/^[a-z0-9-]+\/[a-z][a-z0-9-]*$/.test(where)) {
    console.error('Usage: npm run new -- <category>/<topic>, for example: npm run new -- sorting/heap-sort\nor:    npm run new -- interview/<name>')
    process.exit(1)
  }
  const [category, slug] = where.split('/')
  const question = category === 'interview'
  const place = question ? where : `dsa/${where}`
  const dir = path.join(root, place)
  if (fs.existsSync(dir)) {
    console.error(`${place} already exists.`)
    process.exit(1)
  }
  const module = fs.readFileSync(path.join(root, 'go.mod'), 'utf8').match(/^module\s+(\S+)/m)[1]
  for (const [name, text] of Object.entries(question ? questionFiles(slug, module) : topicFiles(slug, module))) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true })
    fs.writeFileSync(path.join(dir, name), text)
  }
  console.log(question ? `Created ${place}. Fill it in, then delete the "draft" line in question.json.` : `Created ${place}. Run "npm run dev" to see it.`)
}
