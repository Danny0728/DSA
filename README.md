# Godeck

Data structures and algorithms in Go, with a website that shows each one running. The code is on the left. On the right, that same code runs on your input, one step at a time.

![A linked list being reversed: the running line is highlighted on the left while the links flip on the right](docs/linked-list.gif)

The visuals are not drawn by hand. The Go code in this repo is compiled to WebAssembly, runs in your browser, and records what happens to its data. There is no server.

- Play, pause and step through every run, with the running line highlighted
- Change the input and run the code again
- Hear a real life story for each topic, acted out step by step by a narrator you can mute
- Search, or browse by category
- Light and dark themes, and a phone layout

| Home | Quick sort, light | Breadth-first search, dark |
| --- | --- | --- |
| ![Home page with a coloured card for each topic](docs/home.png) | ![Quick sort with bars and the call stack](docs/quick-sort.png) | ![Breadth-first search with the graph, queue and visit order](docs/breadth-first-search.png) |

## Topics

| Category | Topics |
| --- | --- |
| Lists, stacks and queues | [Linked list](dsa/linear/linked-list), [Doubly linked list](dsa/linear/doubly-linked-list), [Stack](dsa/linear/stack), [Queue](dsa/linear/queue) |
| Hashing | [Hash table](dsa/hashing/hash-table) |
| Trees and heaps | [Binary tree](dsa/trees/binary-tree), [Binary search tree](dsa/trees/binary-search-tree), [Min heap](dsa/trees/min-heap) |
| Graphs | [Breadth-first search](dsa/graphs/breadth-first-search), [Depth-first search](dsa/graphs/depth-first-search) |
| Searching | [Binary search](dsa/searching/binary-search) |
| Sorting | [Selection sort](dsa/sorting/selection-sort), [Merge sort](dsa/sorting/merge-sort), [Quick sort](dsa/sorting/quick-sort) |
| Recursion | [Divide and conquer](dsa/recursion/divide-and-conquer) |

## Run it

You need [Go](https://go.dev/dl/) and [Node.js](https://nodejs.org/) 22 or newer.

```sh
git clone https://github.com/Danny0728/DSA.git
cd DSA/web
npm install
npm run dev
```

Open the address it prints. The page reloads when you save Go code.

| Keys on a topic page | |
| --- | --- |
| <kbd>Space</kbd> | Play or pause |
| <kbd>←</kbd> <kbd>→</kbd> | Step back or forward |
| <kbd>/</kbd> | Search |

## Add a topic

From `web`:

```sh
npm run new -- sorting/insertion-sort
```

This creates a folder under `dsa/`. The side panel, search, home page and topic page pick it up with no front-end changes.

```
dsa/sorting/insertion-sort/
  insertion_sort.go        the code people read
  demo.go                  the inputs and runs (not shown on the site)
  topic.json               title, summary, complexity, advice
  usecase.json             the real life use case, a draft until you finish it
  insertion_sort_test.go   tests, which you add yourself (not shown on the site)
```

Only the code file is required. With just that, the page shows the code without a visual.

- **New category:** create a folder under `dsa/`. To choose its title, colour and position, add it to [`dsa/categories.json`](dsa/categories.json). The colours are yellow, pink, green, sky, orange, coral, lime and aqua.
- **Big O letters:** `n`, `V`, `E`, `height`, `log n` and `amortised` are explained for you. To say what a letter means in your topic, add `"letters": { "n": "nodes in the list" }` to `topic.json`. The build asks for it if you use a letter it does not know.
- **Order:** put `"order": 1` in a `topic.json` to move it up in its category.
- **Names:** topic folder names must be unique, and the name in `viz.Register` must match the folder.

## Make it move

Watch a value in `demo.go`. Then add a step after each line worth explaining:

```go
// demo.go
viz.Watch("arr", &arr)

// the code people read
mid := (low + high) / 2
viz.Step("Look in the middle.", viz.At("mid", mid), viz.Compare(mid))
```

The site hides every statement that starts with `viz.` and highlights the line above it. Outside the site, these calls do nothing.

The Go type decides the drawing:

| Go value | Drawing |
| --- | --- |
| `[]int`, `[]string` | Cells, or bars, a stack, a queue or a heap with `viz.Bars`, `viz.AsStack`, `viz.AsQueue`, `viz.AsHeap` |
| `[][]int` | Grid |
| Struct with `Next`, or `Next` and `Prev` | Linked list |
| Struct with `Left` and `Right`, or child slices or maps | Tree |
| `[]*Node` | Hash buckets with chains |
| `map[K][]K` | Graph |
| `map[K]V` | Key and value pairs |

<details>
<summary><b>Everything you can put in a step</b></summary>

| Option | What it does |
| --- | --- |
| `viz.At("i", i)` | Labels an index, node or vertex |
| `viz.Active(i)` | Marks what is being looked at |
| `viz.Compare(i, j)` | Marks what is being compared |
| `viz.Swap(i, j)` | Marks what is moving |
| `viz.Target(i)` | Marks a pivot or goal |
| `viz.Done(i)` | Marks what is finished |
| `viz.Dim(i)` | Marks what is ruled out |
| `viz.Keep(viz.Done(i))` | Keeps a mark for the rest of the run |
| `viz.Window(lo, hi)` | Dims everything outside a range |
| `viz.Var("sum", sum)` | Shows a value |
| `viz.On("queue", ...)` | Picks the drawing the marks apply to |

`defer viz.Call("sort(%d, %d)", lo, hi)()` shows the call stack. `viz.Quiet(func() { ... })` sets up a demo without recording it.

</details>

## Add a real life use case

A `usecase.json` in a topic's folder adds the **Real life use case** button to its page. Tell it as a short story about "you": an ordinary day, something goes wrong, the structure fixes it, and the day ends. It puts things on a board and changes them step by step, with no front-end code:

```json
{
  "title": "The road trip playlist",
  "problem": "You and Riya are driving to the beach...",
  "map": [["A song", "Node"], ["What plays after it", "Next"]],
  "alsoUsed": ["Chains inside hash tables"],
  "items": [
    { "id": "a", "icon": "song", "label": "Sunrise", "at": [0, 0] },
    { "id": "b", "icon": "song", "label": "Skyline", "at": [1.3, 0], "hidden": true }
  ],
  "steps": [
    { "scene": "On the highway", "say": "Sunrise is playing.", "tag": { "a": "Now playing" }, "active": ["a"] },
    { "say": "Riya shouts: play Skyline next!", "show": ["b"], "link": [["a", "b"]], "code": "curr.Next = node" }
  ]
}
```

`npm run new` creates one as a draft. Delete its `"draft": true` line to publish it. The build checks the file and says what to fix. Any topic in [`dsa/`](dsa) has a full example.

<details>
<summary><b>Everything a use case can do</b></summary>

| In an item | What it does |
| --- | --- |
| `icon` | A picture from [`props.mjs`](web/src/story/props.mjs), or any emoji |
| `at` | Its place as `[column, row]`. Decimals are fine, and tiles fit at 0.8 columns apart |
| `form` | `tile` (the default), `chip`, `stop`, `figure` or `slot` |
| `badge` | A small number in the corner |
| `size` | The height of a `figure`, where 1 is normal |
| `hidden` | Starts out of sight |

| In a step | What it does |
| --- | --- |
| `say`, `code` | The sentence, and the matching line of Go |
| `narrate` | What the narrator says aloud, when it should differ from `say` |
| `choose` | Stops and asks the reader for the next move. See below |
| `scene` | The time or place, such as `"4:40 pm, the road"`. It stays until the next `scene`, and the view moves to fit each one |
| `only` | Clears the board down to the things listed, for the start of a scene |
| `active`, `glow` | Highlights things or links for this step only |
| `done`, `dim`, `clear` | Marks things as finished or ruled out, or removes the mark |
| `show`, `hide` | Brings things in or takes them away |
| `move` | `{ "a": [2, 0] }` slides a thing to a new place |
| `set` | `{ "a": { "label": "New" } }` changes its label, icon or badge |
| `tag` | `{ "a": "Now playing" }` puts a label above it. `""` removes it |
| `link`, `unlink` | Adds or removes lines, as `[["a", "b"]]` |

At the top level, `links` sets the starting lines, `"arrows": false` draws them without arrowheads, and `zones` adds shaded areas: `{ "id": "shelf", "label": "Shelf", "at": [2, 0], "size": [3, 1] }`. Zones can be `hidden`, shown and highlighted like items.

A choice lists what the reader can click. An entry with `wrong` plays its own steps, then rewinds. An entry without it carries on with the story:

```json
{ "say": "Carry on from Bridge, or go back for Park?", "choose": [
  { "pick": "b", "label": "Carry on", "wrong": [{ "say": "You took the long way. The gate is closed." }] },
  { "pick": "p", "label": "Go back for Park" }
] }
```

### Record the narrator

Each story is read aloud by a recorded voice ([Kokoro](https://huggingface.co/hexgrad/Kokoro-82M), free and on your own computer). A story with no recordings, or with a line changed since they were made, is read by the browser's own voice instead, so a new story works straight away.

To record, from `web`:

```sh
npm run voice
```

It records only new or changed lines into `web/public/voice` and deletes old ones. Commit that folder with the story. It needs Python with `pip install kokoro-onnx soundfile`, [ffmpeg](https://ffmpeg.org/), and `kokoro-v1.0.onnx` and `voices-v1.0.bin` from the [kokoro-onnx releases](https://github.com/thewh1teagle/kokoro-onnx/releases). To use files outside the default places, create `web/.voice.json`, which is not committed:

```json
{ "python": "C:/path/to/python.exe", "models": "C:/path/to/folder" }
```

The folder holds `models/kokoro-v1.0.onnx` and `voices/voices-v1.0.bin`. The voice itself is set in [`voice-lines.mjs`](web/scripts/voice-lines.mjs). Changing it records every line again.

</details>

## How it fits together

| Path | What it does |
| --- | --- |
| [`dsa/`](dsa) | The topics: Go code, demos and descriptions |
| [`viz/`](viz) | Records each step of a run |
| [`cmd/wasm/`](cmd/wasm) | Exposes the topics to the browser |
| [`web/`](web) | The site: React, TypeScript and Vite |
| [`main.go`](main.go) | Runs some topics from the command line |

The build scans `dsa/`, compiles it to WebAssembly and runs every demo once. It fails if the code does not compile, a demo panics or a use case has a mistake.

```sh
go test ./...                             # Go tests, from the repo root
cd web && npm test && npm run build       # script tests and production build
go run . --binaryTree=preorder            # command line, from the repo root
go run . --help                           # all command-line options
```

## Deploy

Every push to `main` tests, builds and deploys the site to GitHub Pages. If a check fails, the live site stays as it was. Turn Pages on once: **Settings > Pages > Source: GitHub Actions**.

## Credits

This started as Go exercises from *Grokking Algorithms* by Aditya Bhargava.
