package viz

import (
	"fmt"
	"reflect"
)

// Opt adds detail to a single Step.
type Opt func(*step)

type step struct {
	tags   []tag
	marks  []mark
	keep   []mark
	window *window
	vars   []KV
	on     string // view that marks and tags are scoped to
}

type mark struct {
	view, kind string
	at         any
}

type tag struct {
	view, label string
	at          any
}

type window struct {
	view   string
	lo, hi int
}

// At labels a position: a slice index, a node pointer, or a graph vertex.
func At(label string, at any) Opt {
	return func(s *step) { s.tags = append(s.tags, tag{s.on, label, at}) }
}

func marker(kind string) func(...any) Opt {
	return func(at ...any) Opt {
		return func(s *step) {
			for _, a := range at {
				s.marks = append(s.marks, mark{s.on, kind, a})
			}
		}
	}
}

// The marks a Step can put on positions.
var (
	Active  = marker("active")  // being looked at
	Compare = marker("compare") // being compared
	Swap    = marker("swap")    // moving
	Target  = marker("target")  // pivot, goal, or reference value
	Done    = marker("done")    // finished
	Dim     = marker("dim")     // ruled out
)

// Keep makes marks stay for every later step, as in viz.Keep(viz.Done(i)).
func Keep(opts ...Opt) Opt {
	return func(s *step) {
		inner := &step{on: s.on}
		for _, o := range opts {
			o(inner)
		}
		s.keep = append(s.keep, inner.marks...)
	}
}

// On scopes options to a named view, for steps that draw several slices.
func On(view string, opts ...Opt) Opt {
	return func(s *step) {
		prev := s.on
		s.on = view
		for _, o := range opts {
			o(s)
		}
		s.on = prev
	}
}

// Window keeps indexes lo..hi bright and dims the rest.
func Window(lo, hi int) Opt {
	return func(s *step) { s.window = &window{s.on, lo, hi} }
}

// Var shows a named value beside the drawing.
func Var(name string, value any) Opt {
	return func(s *step) { s.vars = append(s.vars, KV{name, show(value)}) }
}

// Style changes how a watched value is drawn.
type Style func(*watch)

func style(kind string) Style { return func(w *watch) { w.style = kind } }

// Drawing styles for slices.
var (
	Bars    = style("bars")  // heights, for sorting
	AsStack = style("stack") // vertical pile, last on top
	AsQueue = style("queue") // a line with a front and a back
	AsHeap  = style("heap")  // a tree and the slice behind it
)

func show(v any) string {
	rv := reflect.ValueOf(v)
	if !rv.IsValid() {
		return "nil"
	}
	switch rv.Kind() {
	case reflect.Pointer:
		if rv.IsNil() {
			return "nil"
		}
		return label(rv.Elem())
	case reflect.String:
		return rv.String()
	}
	return fmt.Sprint(v)
}
