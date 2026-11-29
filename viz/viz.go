// Package viz records an algorithm while it runs, so the website can replay it.
//
// Calls are no-ops unless a recording is in progress, and the website hides
// every statement that starts with "viz." from the code it displays. That means
// the code a learner reads is exactly the code that produced the animation.
//
//	viz.Watch("nums", &nums)                          // draw this value
//	viz.Step("Look at the middle", viz.At("mid", mid)) // take a snapshot
//
// A Step belongs to the line of code directly above it.
package viz

import (
	"fmt"
	"path"
	"runtime"
	"runtime/debug"
	"strings"
)

// MaxSteps stops a runaway demo before it floods the page.
const MaxSteps = 1500

// Trace is everything the page needs to replay one run.
type Trace struct {
	Frames []Frame `json:"frames"`
	Error  string  `json:"error,omitempty"`
}

// Frame is the state of the world at one Step.
type Frame struct {
	File  string   `json:"file"`
	Line  int      `json:"line"`
	Note  string   `json:"note"`
	Views []View   `json:"views"`
	Vars  []KV     `json:"vars,omitempty"`
	Calls []string `json:"calls,omitempty"`
	Out   int      `json:"out"`
}

// KV is a named value shown beside the drawing.
type KV struct {
	K string `json:"k"`
	V string `json:"v"`
}

type abort struct{}

type recorder struct {
	trace   Trace
	watches []*watch
	calls   []string
	kept    []mark
	quiet   bool
}

var rec *recorder

// OutLen reports how many bytes the program has printed. The wasm host sets it.
var OutLen = func() int { return 0 }

// F formats a note. It exists so algorithms don't need to import fmt for notes.
func F(format string, args ...any) string { return fmt.Sprintf(format, args...) }

// Record runs fn and returns what it did. Panics become Trace.Error.
func Record(fn func()) (t Trace) {
	// Nodes are identified by address, so memory must not be reused mid-run.
	old := debug.SetGCPercent(-1)
	rec = &recorder{}
	defer func() {
		t = rec.trace
		if r := recover(); r != nil {
			if _, ok := r.(abort); ok {
				t.Error = fmt.Sprintf("Stopped after %d steps. Try a smaller input.", MaxSteps)
			} else {
				t.Error = fmt.Sprint(r)
			}
		}
		rec = nil
		debug.SetGCPercent(old)
	}()
	fn()
	return
}

// Watch draws the value that ptr points to in every following step. The drawing
// is chosen from the Go type: slices become arrays, structs with Next or
// Left/Right become lists and trees, map[K][]K becomes a graph, and so on.
// Watching the same name again replaces the earlier value.
func Watch(name string, ptr any, styles ...Style) {
	if rec == nil {
		return
	}
	w := &watch{name: name, ptr: ptr}
	for _, s := range styles {
		s(w)
	}
	for i, old := range rec.watches {
		if old.name == name {
			rec.watches[i] = w
			return
		}
	}
	rec.watches = append(rec.watches, w)
}

// Unwatch stops drawing a value.
func Unwatch(name string) {
	if rec == nil {
		return
	}
	for i, w := range rec.watches {
		if w.name == name {
			rec.watches = append(rec.watches[:i], rec.watches[i+1:]...)
			return
		}
	}
}

// Step takes a snapshot of every watched value.
func Step(note string, opts ...Opt) {
	if rec == nil || rec.quiet {
		return
	}
	if len(rec.trace.Frames) >= MaxSteps {
		panic(abort{})
	}
	s := &step{}
	for _, o := range opts {
		o(s)
	}
	for _, m := range s.keep {
		rec.kept = append(rec.kept, m)
	}
	f := Frame{Note: note, Vars: s.vars, Out: OutLen()}
	f.Calls = append(f.Calls, rec.calls...)
	if _, file, line, ok := runtime.Caller(1); ok {
		file = strings.ReplaceAll(file, "\\", "/")
		f.File, f.Line = path.Base(path.Dir(file))+"/"+path.Base(file), line
	}
	marks := append(append([]mark{}, rec.kept...), s.marks...)
	owner := firstOwner(rec.watches)
	for _, w := range rec.watches {
		f.Views = append(f.Views, w.snapshot(s, marks, w.name == owner))
	}
	rec.trace.Frames = append(rec.trace.Frames, f)
}

// Quiet runs fn without taking steps, for setting up a demo.
func Quiet(fn func()) {
	if rec != nil {
		rec.quiet = true
		defer func() {
			if rec != nil {
				rec.quiet = false
			}
		}()
	}
	fn()
}

// Call pushes a function onto the call stack panel. Use it as
//
//	defer viz.Call("sort(%d, %d)", lo, hi)()
func Call(format string, args ...any) func() {
	if rec == nil {
		return func() {}
	}
	r := rec
	r.calls = append(r.calls, fmt.Sprintf(format, args...))
	return func() {
		if n := len(r.calls); n > 0 {
			r.calls = r.calls[:n-1]
		}
	}
}

// firstOwner names the view that plain indexes refer to: the first one drawn
// from a slice. Use On to point at another view.
func firstOwner(ws []*watch) string {
	for _, w := range ws {
		if w.indexable() {
			return w.name
		}
	}
	return ""
}
