package viz

import (
	"fmt"
	"strconv"
	"strings"
)

// Demo is one thing a visitor can run on a topic's page.
type Demo struct {
	Name   string
	Inputs []Input
	Run    func(in In)
}

// Input is a field the visitor can edit before running a demo.
type Input struct {
	Name    string `json:"name"`
	Type    string `json:"type"` // ints, int, text, graph
	Default string `json:"default"`
	Max     int    `json:"max,omitempty"`
}

// Ints is a list of whole numbers, such as "4, 8, 15".
func Ints(name, def string) Input { return Input{Name: name, Type: "ints", Default: def, Max: 16} }

// Int is one whole number.
func Int(name string, def int) Input {
	return Input{Name: name, Type: "int", Default: strconv.Itoa(def)}
}

// Text is a short string.
func Text(name, def string) Input { return Input{Name: name, Type: "text", Default: def, Max: 60} }

// Edges is an undirected graph, such as "A-B, A-C, B-D".
func Edges(name, def string) Input { return Input{Name: name, Type: "graph", Default: def, Max: 24} }

// In holds the values the visitor entered.
type In map[string]string

// Ints reads a list of numbers.
func (in In) Ints(name string) []int {
	out := []int{}
	for _, f := range split(in[name]) {
		n, err := strconv.Atoi(f)
		if err != nil {
			panic(fmt.Sprintf("%s: %q is not a whole number", name, f))
		}
		out = append(out, n)
	}
	return out
}

// Int reads one number.
func (in In) Int(name string) int {
	n, err := strconv.Atoi(strings.TrimSpace(in[name]))
	if err != nil {
		panic(fmt.Sprintf("%s: %q is not a whole number", name, in[name]))
	}
	return n
}

// Text reads a string.
func (in In) Text(name string) string { return strings.TrimSpace(in[name]) }

// Words reads a comma-separated list.
func (in In) Words(name string) []string { return split(in[name]) }

// Graph reads an undirected adjacency list.
func (in In) Graph(name string) map[string][]string {
	g := map[string][]string{}
	for _, e := range split(in[name]) {
		a, b, ok := strings.Cut(e, "-")
		a, b = strings.TrimSpace(a), strings.TrimSpace(b)
		if !ok || a == "" || b == "" {
			panic(fmt.Sprintf("%s: write edges like A-B, not %q", name, e))
		}
		g[a] = append(g[a], b)
		g[b] = append(g[b], a)
	}
	return g
}

func split(s string) []string {
	return strings.FieldsFunc(s, func(r rune) bool { return r == ',' || r == ' ' })
}

var topics = map[string][]Demo{}

// Register attaches demos to a topic. The slug is the topic's folder name.
func Register(slug string, demos ...Demo) {
	if _, dup := topics[slug]; dup {
		panic("viz: topic registered twice: " + slug)
	}
	topics[slug] = demos
}

// Topics lists every registered topic.
func Topics() map[string][]Demo { return topics }

// Play records one demo.
func Play(slug string, demo int, in In) Trace {
	ds := topics[slug]
	if demo < 0 || demo >= len(ds) {
		return Trace{Error: "unknown demo"}
	}
	return Record(func() { ds[demo].Run(in) })
}
